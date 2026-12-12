// game.js — Lantern Labyrinth rules and state.
// One Game object owns the current maze, the explorer, the lantern-lit
// explored map, hazards, pickups, the clock and the star rating.
// Rendering (render.js) only reads this state; input (input.js) only
// sets held/queued directions. That split keeps every rule testable
// headlessly, which is how the screenshots and self-tests drive it.

import { makeRng } from "./rng.js";
import { DIRS, generateMaze, bfs, pathBetween, farthestCell, deadEnds, cellIndex } from "./maze.js";
import { LEVELS } from "./levels.js";

const PLAYER_SPEED = 6.4;   // cells per second
const WASP_SPEED = 2.3;     // cells per second along its patrol
const LANTERN_DEPTH = 4;    // BFS depth the lantern light reaches
export const THORN_PENALTY = 3;
export const STING_PENALTY = 5;

export class Game {
  constructor(onEvent = () => {}) {
    this.onEvent = onEvent;
    this.levelIndex = 0;
    this.state = "title"; // title | playing | won
    this.stars = {};      // levelIndex -> 1..3, best kept
    this.heldDir = null;
    this.queuedDir = null;
    this.time = 0;        // animation clock, always runs
    this.startLevel(0);
  }

  get level() { return LEVELS[this.levelIndex]; }

  startLevel(index, seedOverride = null) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const cfg = this.level;
    const seed = seedOverride ?? `lantern-${this.levelIndex}-${Date.now() % 100000}`;
    this.seed = seed;
    const rng = makeRng(seed);
    this.rng = rng;
    this.maze = generateMaze(cfg.cols, cfg.rows, rng, cfg.braid);

    this.start = { x: 0, y: cfg.rows - 1 };
    const far = farthestCell(this.maze, this.start.x, this.start.y);
    this.exit = { x: far.x, y: far.y };
    this.solution = pathBetween(this.maze, this.start.x, this.start.y, this.exit.x, this.exit.y);

    // Brass key: a dead end well away from both start and gate.
    this.key = null;
    this.hasKey = !cfg.needKey;
    if (cfg.needKey) {
      const { dist } = bfs(this.maze, this.start.x, this.start.y);
      const spots = deadEnds(this.maze)
        .filter((c) => !(c.x === this.start.x && c.y === this.start.y))
        .filter((c) => !(c.x === this.exit.x && c.y === this.exit.y))
        .sort((a, b) => dist[cellIndex(this.maze, b.x, b.y)] - dist[cellIndex(this.maze, a.x, a.y)]);
      const spot = spots[Math.min(1, spots.length - 1)] || far;
      this.key = { x: spot.x, y: spot.y, taken: false };
    }

    const takenCells = new Set([
      cellIndex(this.maze, this.start.x, this.start.y),
      cellIndex(this.maze, this.exit.x, this.exit.y),
      ...(this.key ? [cellIndex(this.maze, this.key.x, this.key.y)] : []),
    ]);
    const scatter = (count, minDist) => {
      const { dist } = bfs(this.maze, this.start.x, this.start.y);
      const pool = this.maze.cells
        .filter((c) => !takenCells.has(cellIndex(this.maze, c.x, c.y)))
        .filter((c) => dist[cellIndex(this.maze, c.x, c.y)] >= minDist);
      rng.shuffle(pool);
      const picked = pool.slice(0, count);
      for (const c of picked) takenCells.add(cellIndex(this.maze, c.x, c.y));
      return picked;
    };

    this.fireflies = scatter(cfg.fireflies, 3).map((c, i) => ({
      x: c.x, y: c.y, taken: false, phase: rng.range(0, Math.PI * 2), id: i,
    }));
    this.thorns = new Set(scatter(cfg.thorns, 4).map((c) => cellIndex(this.maze, c.x, c.y)));

    // Wasps patrol a fixed loop between two distant cells.
    this.wasps = [];
    for (let i = 0; i < cfg.wasps; i++) {
      const a = scatter(1, 6)[0] || this.exit;
      const b = farthestCell(this.maze, a.x, a.y);
      const route = pathBetween(this.maze, a.x, a.y, b.x, b.y);
      this.wasps.push({
        route, leg: 0, t: rng.range(0, 1), dirSign: 1, pause: 0,
        x: a.x + 0.5, y: a.y + 0.5, phase: rng.range(0, Math.PI * 2),
      });
    }

    this.player = {
      cx: this.start.x, cy: this.start.y,       // cell we stand in / left
      x: this.start.x + 0.5, y: this.start.y + 0.5, // smooth position, cell units
      tx: null, ty: null,                        // move target cell
      facing: "e", moving: false, walkPhase: 0,
    };
    this.prevCell = { ...this.start };
    this.explored = new Set();
    this.lit = new Set();
    this.trail = [cellIndex(this.maze, this.start.x, this.start.y)];
    this.timer = 0;
    this.steps = 0;
    this.started = false;
    this.floaters = [];
    this.flash = 0;        // red penalty vignette, decays
    this.invuln = 0;       // sting grace period
    this.lockedNoteAt = -10;
    this.result = null;
    this.reveal();
  }

  // The lantern lights passages up to LANTERN_DEPTH steps away, plus a
  // little spill over the hedge tops. Lit cells join the explored map
  // forever — that is the map filling in as you walk.
  reveal() {
    const { cx, cy } = this.player;
    const lit = new Set();
    const queue = [[cx, cy, 0]];
    lit.add(cellIndex(this.maze, cx, cy));
    for (let head = 0; head < queue.length; head++) {
      const [x, y, d] = queue[head];
      if (d >= LANTERN_DEPTH) continue;
      const cell = this.maze.cells[cellIndex(this.maze, x, y)];
      for (const name of Object.keys(DIRS)) {
        if (cell.walls[name]) continue;
        const nx = x + DIRS[name].dx;
        const ny = y + DIRS[name].dy;
        const ni = cellIndex(this.maze, nx, ny);
        if (!lit.has(ni)) {
          lit.add(ni);
          queue.push([nx, ny, d + 1]);
        }
      }
    }
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < this.maze.cols && ny < this.maze.rows) {
          lit.add(cellIndex(this.maze, nx, ny));
        }
      }
    }
    this.lit = lit;
    for (const i of lit) this.explored.add(i);
  }

  get firefliesGot() { return this.fireflies.filter((f) => f.taken).length; }
  get exploredPct() { return Math.round((100 * this.explored.size) / (this.maze.cols * this.maze.rows)); }

  floater(x, y, text, color = "#ffe9a8") {
    this.floaters.push({ x, y, text, color, born: this.time });
  }

  // Ask to walk one cell. Returns true if the hedge lets us through.
  tryStep(dir) {
    const p = this.player;
    if (p.moving || this.state !== "playing") return false;
    const cell = this.maze.cells[cellIndex(this.maze, p.cx, p.cy)];
    if (cell.walls[dir]) {
      this.onEvent("bump");
      return false;
    }
    p.facing = dir;
    p.tx = p.cx + DIRS[dir].dx;
    p.ty = p.cy + DIRS[dir].dy;
    p.moving = true;
    this.started = true;
    return true;
  }

  arrive() {
    const p = this.player;
    this.prevCell = { x: p.cx, y: p.cy };
    p.cx = p.tx; p.cy = p.ty;
    p.tx = p.ty = null;
    p.moving = false;
    this.steps++;
    this.trail.push(cellIndex(this.maze, p.cx, p.cy));
    this.reveal();
    this.onEvent("step");

    for (const f of this.fireflies) {
      if (!f.taken && f.x === p.cx && f.y === p.cy) {
        f.taken = true;
        this.floater(p.cx + 0.5, p.cy, "✦ firefly " + this.firefliesGot + "/" + this.fireflies.length, "#c6ffa8");
        this.onEvent("pickup");
      }
    }
    if (this.key && !this.key.taken && this.key.x === p.cx && this.key.y === p.cy) {
      this.key.taken = true;
      this.hasKey = true;
      this.floater(p.cx + 0.5, p.cy, "🗝 brass key!", "#ffd75e");
      this.onEvent("key");
    }
    if (this.thorns.has(cellIndex(this.maze, p.cx, p.cy))) {
      this.timer += THORN_PENALTY;
      this.flash = 1;
      this.floater(p.cx + 0.5, p.cy, `🌿 thorns +${THORN_PENALTY}s`, "#ff9d8a");
      this.onEvent("thorn");
    }
    if (p.cx === this.exit.x && p.cy === this.exit.y) {
      if (this.hasKey) this.win();
      else if (this.time - this.lockedNoteAt > 2) {
        this.lockedNoteAt = this.time;
        this.floater(p.cx + 0.5, p.cy, "🔒 locked — find the brass key", "#ffd75e");
        this.onEvent("locked");
      }
    }
  }

  win() {
    this.state = "won";
    const cfg = this.level;
    const allFlies = this.firefliesGot === this.fireflies.length;
    let stars = 1;
    if (this.timer <= cfg.par) stars = 2;
    if (this.timer <= cfg.par * 1.25 && allFlies) stars = 3;
    if (this.timer <= cfg.par && allFlies) stars = 3;
    this.result = {
      time: this.timer, steps: this.steps, stars,
      fireflies: this.firefliesGot, firefliesTotal: this.fireflies.length,
      exploredPct: this.exploredPct, par: cfg.par,
      campaignDone: this.levelIndex === LEVELS.length - 1,
    };
    if (!this.stars[this.levelIndex] || stars > this.stars[this.levelIndex]) {
      this.stars[this.levelIndex] = stars;
    }
    this.onEvent("win");
  }

  sting(wasp) {
    this.timer += STING_PENALTY;
    this.flash = 1;
    this.invuln = 1.6;
    this.floater(this.player.x, this.player.y - 0.6, `🐝 sting +${STING_PENALTY}s`, "#ffb35e");
    this.onEvent("sting");
    // Knocked back the way we came, if that cell is not where the wasp sits.
    const back = this.prevCell;
    if (!(back.x === this.player.cx && back.y === this.player.cy)) {
      this.player.cx = back.x;
      this.player.cy = back.y;
      this.player.x = back.x + 0.5;
      this.player.y = back.y + 0.5;
      this.player.moving = false;
      this.player.tx = this.player.ty = null;
      this.reveal();
    }
    wasp.pause = 0.7;
  }

  update(dt) {
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt * 1.8);
    this.invuln = Math.max(0, this.invuln - dt);
    this.floaters = this.floaters.filter((f) => this.time - f.born < 1.6);
    if (this.state !== "playing") return;
    if (this.started) this.timer += dt;

    // Wasps glide along their patrol route, pausing at each end.
    for (const wasp of this.wasps) {
      if (wasp.pause > 0) { wasp.pause -= dt; continue; }
      wasp.t += (WASP_SPEED * dt * wasp.dirSign);
      while (wasp.t >= 1 || wasp.t <= 0) {
        if (wasp.t >= 1) { wasp.t -= 1; wasp.leg++; }
        if (wasp.t <= 0 && wasp.dirSign < 0) { wasp.t += 1; wasp.leg--; }
        if (wasp.leg >= wasp.route.length - 1) {
          wasp.leg = wasp.route.length - 2;
          wasp.dirSign = -1; wasp.t = 1; wasp.pause = 0.45;
          break;
        }
        if (wasp.leg < 0) {
          wasp.leg = 0; wasp.dirSign = 1; wasp.t = 0; wasp.pause = 0.45;
          break;
        }
      }
      const a = wasp.route[Math.max(0, wasp.leg)];
      const b = wasp.route[Math.min(wasp.route.length - 1, wasp.leg + 1)];
      const t = Math.max(0, Math.min(1, wasp.t));
      wasp.x = a.x + 0.5 + (b.x - a.x) * t;
      wasp.y = a.y + 0.5 + (b.y - a.y) * t;
      if (this.invuln <= 0 && this.started) {
        const dx = wasp.x - this.player.x;
        const dy = wasp.y - this.player.y;
        if (dx * dx + dy * dy < 0.2) this.sting(wasp);
      }
    }

    // Explorer: smooth glide between cells, chained while a key is held.
    const p = this.player;
    if (!p.moving) {
      const dir = this.queuedDir || this.heldDir;
      this.queuedDir = null;
      if (dir) this.tryStep(dir);
    }
    if (p.moving) {
      const targetX = p.tx + 0.5;
      const targetY = p.ty + 0.5;
      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = PLAYER_SPEED * dt;
      p.walkPhase += dt * 11;
      if (step >= dist) {
        p.x = targetX; p.y = targetY;
        this.arrive();
        const dir = this.queuedDir || this.heldDir;
        this.queuedDir = null;
        if (dir && this.state === "playing") this.tryStep(dir);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  // Stage a deterministic mid-run scene for screenshots: walk the explorer
  // along the solution path so the explored map, trail, HUD counters and
  // pickups all show a believable run in progress.
  stageProgress(fraction, timerSeconds) {
    const path = this.solution;
    const idx = Math.max(1, Math.min(path.length - 1, Math.floor(fraction * (path.length - 1))));
    this.state = "playing";
    this.started = true;
    for (let i = 0; i <= idx; i++) {
      const cell = path[i];
      this.player.cx = cell.x;
      this.player.cy = cell.y;
      this.player.x = cell.x + 0.5;
      this.player.y = cell.y + 0.5;
      this.trail.push(cellIndex(this.maze, cell.x, cell.y));
      this.reveal();
      for (const f of this.fireflies) {
        if (Math.abs(f.x - cell.x) + Math.abs(f.y - cell.y) <= 1) f.taken = true;
      }
    }
    if (this.key && fraction >= 0.4) {
      this.key.taken = true;
      this.hasKey = true;
    }
    const next = path[Math.min(path.length - 1, idx + 1)];
    const here = path[idx];
    this.player.facing = next.x > here.x ? "e" : next.x < here.x ? "w" : next.y > here.y ? "s" : "n";
    this.prevCell = path[Math.max(0, idx - 1)];
    this.steps = Math.round(idx * 1.35);
    this.timer = timerSeconds;
    // Park wasps mid-patrol so they read in the frame.
    for (const wasp of this.wasps) {
      wasp.leg = Math.floor(wasp.route.length / 2);
      const a = wasp.route[wasp.leg];
      wasp.x = a.x + 0.5;
      wasp.y = a.y + 0.5;
      wasp.pause = 999;
      this.explored.add(cellIndex(this.maze, a.x, a.y));
    }
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
}
export function formatPar(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
