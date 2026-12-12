// render.js — all canvas painting for Lantern Labyrinth.
// The static garden (stone floor + hedge walls) is pre-rendered once per
// level; each frame adds the trail, pickups, creatures, then the night:
// unexplored cells stay near-black, explored cells dim, and the lantern
// pool around the explorer glows warm. The exit gate throws a beacon of
// light over the hedges, so the goal is marked from anywhere in the maze.

import { makeRng } from "./rng.js";
import { cellIndex } from "./maze.js";

export function viewFor(canvas, maze) {
  const pad = 26;
  const cell = Math.floor(Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows));
  const w = cell * maze.cols;
  const h = cell * maze.rows;
  return { cell, ox: Math.round((canvas.width - w) / 2), oy: Math.round((canvas.height - h) / 2), w, h };
}

const px = (view, x) => view.ox + x * view.cell;
const py = (view, y) => view.oy + y * view.cell;

// Pre-render floor + hedges. Leaf speckle uses its own seeded rng so the
// garden looks identical on every load of the same level seed.
export function prerenderGarden(game, view) {
  const { maze, level } = game;
  const pal = level.palette;
  const c = document.createElement("canvas");
  c.width = view.ox * 2 + view.w;
  c.height = view.oy * 2 + view.h;
  const ctx = c.getContext("2d");
  const rng = makeRng(game.seed + "-leaves");
  const cell = view.cell;

  // Night lawn around the maze.
  const lawn = ctx.createRadialGradient(c.width / 2, c.height / 2, 80, c.width / 2, c.height / 2, c.width * 0.72);
  lawn.addColorStop(0, "#16301f");
  lawn.addColorStop(1, "#08170f");
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(190,230,170,${rng.range(0.04, 0.16)})`;
    ctx.beginPath();
    ctx.arc(rng.range(0, c.width), rng.range(0, c.height), rng.range(0.7, 1.9), 0, Math.PI * 2);
    ctx.fill();
  }

  // Stone floor tiles.
  for (const cl of maze.cells) {
    ctx.fillStyle = (cl.x + cl.y) % 2 ? pal.floor : pal.floorAlt;
    ctx.fillRect(px(view, cl.x), py(view, cl.y), cell, cell);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(px(view, cl.x) + 2, py(view, cl.y) + 2, cell - 4, 3);
    if (rng.chance(0.3)) {
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.beginPath();
      ctx.arc(px(view, cl.x) + rng.range(6, cell - 6), py(view, cl.y) + rng.range(6, cell - 6), rng.range(1.5, 3.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hedge walls: thick rounded strokes with leafy speckle on top.
  const hedge = (x1, y1, x2, y2) => {
    ctx.lineCap = "round";
    ctx.strokeStyle = pal.hedgeDark;
    ctx.lineWidth = Math.max(7, cell * 0.34);
    ctx.beginPath(); ctx.moveTo(x1, y1 + 2); ctx.lineTo(x2, y2 + 2); ctx.stroke();
    ctx.strokeStyle = pal.hedge;
    ctx.lineWidth = Math.max(5.5, cell * 0.27);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const len = Math.hypot(x2 - x1, y2 - y1);
    const dots = Math.max(3, Math.floor(len / 5));
    for (let i = 0; i < dots; i++) {
      const t = rng();
      const lx = x1 + (x2 - x1) * t + rng.range(-cell * 0.11, cell * 0.11);
      const ly = y1 + (y2 - y1) * t + rng.range(-cell * 0.11, cell * 0.11);
      ctx.fillStyle = rng.chance(0.72) ? pal.leaf : "#a8d88a";
      ctx.globalAlpha = rng.range(0.35, 0.95);
      ctx.beginPath();
      ctx.arc(lx, ly, rng.range(1.4, Math.max(2, cell * 0.075)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  for (const cl of maze.cells) {
    const x = px(view, cl.x), y = py(view, cl.y);
    if (cl.walls.n) hedge(x, y, x + cell, y);
    if (cl.walls.w) hedge(x, y, x, y + cell);
    if (cl.x === maze.cols - 1 && cl.walls.e) hedge(x + cell, y, x + cell, y + cell);
    if (cl.y === maze.rows - 1 && cl.walls.s) hedge(x, y + cell, x + cell, y + cell);
  }

  // Start flagstone.
  ctx.fillStyle = "rgba(255,233,168,0.20)";
  ctx.beginPath();
  ctx.arc(px(view, game.start.x + 0.5), py(view, game.start.y + 0.5), cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function drawExitGate(ctx, game, view) {
  const { cell } = view;
  const cx = px(view, game.exit.x + 0.5);
  const base = py(view, game.exit.y + 0.92);
  const w = cell * 0.78;
  const h = cell * 0.95;
  // Stone arch.
  ctx.fillStyle = "#8d93a8";
  ctx.strokeStyle = "#565d75";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, base);
  ctx.lineTo(cx - w / 2, base - h * 0.55);
  ctx.quadraticCurveTo(cx - w / 2, base - h, cx, base - h);
  ctx.quadraticCurveTo(cx + w / 2, base - h, cx + w / 2, base - h * 0.55);
  ctx.lineTo(cx + w / 2, base);
  ctx.lineTo(cx + w * 0.3, base);
  ctx.lineTo(cx + w * 0.3, base - h * 0.5);
  ctx.quadraticCurveTo(cx + w * 0.3, base - h * 0.78, cx, base - h * 0.78);
  ctx.quadraticCurveTo(cx - w * 0.3, base - h * 0.78, cx - w * 0.3, base - h * 0.5);
  ctx.lineTo(cx - w * 0.3, base);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Glowing doorway.
  const glow = ctx.createLinearGradient(0, base - h * 0.78, 0, base);
  glow.addColorStop(0, game.hasKey ? "#fff3b0" : "#cbb98a");
  glow.addColorStop(1, game.hasKey ? "#ffb52e" : "#8a7a52");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.3, base);
  ctx.lineTo(cx - w * 0.3, base - h * 0.5);
  ctx.quadraticCurveTo(cx - w * 0.3, base - h * 0.78, cx, base - h * 0.78);
  ctx.quadraticCurveTo(cx + w * 0.3, base - h * 0.78, cx + w * 0.3, base - h * 0.5);
  ctx.lineTo(cx + w * 0.3, base);
  ctx.closePath();
  ctx.fill();
  if (!game.hasKey) {
    // Padlock on the locked gate.
    ctx.fillStyle = "#5d4a1a";
    ctx.fillRect(cx - cell * 0.11, base - h * 0.42, cell * 0.22, cell * 0.2);
    ctx.strokeStyle = "#e8c766";
    ctx.lineWidth = Math.max(2, cell * 0.05);
    ctx.beginPath();
    ctx.arc(cx, base - h * 0.42, cell * 0.09, Math.PI, 0);
    ctx.stroke();
  }
  // Star marker above the arch.
  drawStar(ctx, cx, base - h - cell * 0.16, cell * 0.17, "#ffd75e");
}

export function drawStar(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(255,196,64,0.9)";
  ctx.shadowBlur = r * 0.9;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExplorer(ctx, game, view) {
  const { cell } = view;
  const p = game.player;
  const cx = px(view, p.x);
  const cy = py(view, p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * cell * 0.05 : Math.sin(game.time * 2.2) * cell * 0.015;
  const flip = p.facing === "w" ? -1 : 1;
  const blink = game.invuln > 0 && Math.floor(game.time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(cx, cy - bob);
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.36 + bob, cell * 0.26, cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = "#1f7a72";
  ctx.strokeStyle = "#124f49";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.34);
  ctx.quadraticCurveTo(cell * 0.3, -cell * 0.05, cell * 0.27, cell * 0.36);
  ctx.quadraticCurveTo(0, cell * 0.46, -cell * 0.27, cell * 0.36);
  ctx.quadraticCurveTo(-cell * 0.3, -cell * 0.05, 0, -cell * 0.34);
  ctx.fill(); ctx.stroke();
  // Scarf.
  ctx.fillStyle = "#e0533d";
  ctx.beginPath();
  ctx.ellipse(0, -cell * 0.13, cell * 0.17, cell * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + hood.
  ctx.fillStyle = "#f6cfa3";
  ctx.beginPath();
  ctx.arc(flip * cell * 0.03, -cell * 0.26, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17635c";
  ctx.beginPath();
  ctx.arc(0, -cell * 0.3, cell * 0.2, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(0, -cell * 0.52, -cell * 0.2, -cell * 0.3);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = "#26303a";
  ctx.beginPath();
  ctx.arc(flip * cell * 0.09, -cell * 0.26, Math.max(1.4, cell * 0.028), 0, Math.PI * 2);
  ctx.arc(flip * cell * 0.005, -cell * 0.26, Math.max(1.4, cell * 0.028), 0, Math.PI * 2);
  ctx.fill();
  // Lantern arm.
  const lx = flip * cell * 0.34;
  const ly = cell * 0.08 + Math.sin(game.time * 3.1) * cell * 0.02;
  ctx.strokeStyle = "#124f49";
  ctx.lineWidth = Math.max(3, cell * 0.09);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(flip * cell * 0.16, cell * 0.02);
  ctx.lineTo(lx, ly - cell * 0.14);
  ctx.stroke();
  const lamp = ctx.createRadialGradient(lx, ly, 1, lx, ly, cell * 0.2);
  lamp.addColorStop(0, "#fff8cf");
  lamp.addColorStop(0.55, "#ffd75e");
  lamp.addColorStop(1, "#c97a12");
  ctx.fillStyle = lamp;
  ctx.strokeStyle = "#6d4c0e";
  ctx.lineWidth = 1.6;
  const lw = cell * 0.17, lh = cell * 0.22;
  ctx.beginPath();
  ctx.roundRect(lx - lw / 2, ly - lh / 2, lw, lh, 3);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawWasp(ctx, game, view, wasp) {
  const { cell } = view;
  const cx = px(view, wasp.x);
  const cy = py(view, wasp.y) - cell * 0.12 + Math.sin(game.time * 6 + wasp.phase) * cell * 0.045;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.3, cell * 0.2, cell * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings.
  const flap = Math.sin(game.time * 34 + wasp.phase) * 0.5;
  ctx.fillStyle = "rgba(220,240,255,0.75)";
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.rotate(s * (0.7 + flap * 0.35));
    ctx.beginPath();
    ctx.ellipse(s * cell * 0.17, -cell * 0.13, cell * 0.17, cell * 0.07, s * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Striped body.
  ctx.fillStyle = "#f7c948";
  ctx.strokeStyle = "#7a5410";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, cell * 0.24, cell * 0.17, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#33302a";
  for (const off of [-0.11, 0.02, 0.14]) {
    ctx.fillRect(cell * off - cell * 0.035, -cell * 0.155, cell * 0.07, cell * 0.31);
  }
  // Stinger + angry eye.
  ctx.fillStyle = "#33302a";
  ctx.beginPath();
  ctx.moveTo(cell * 0.24, 0);
  ctx.lineTo(cell * 0.38, cell * 0.045);
  ctx.lineTo(cell * 0.24, cell * 0.09);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.arc(-cell * 0.16, -cell * 0.05, Math.max(1.6, cell * 0.04), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, game, view, garden) {
  const { maze, cell } = { maze: game.maze, cell: view.cell };
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(garden, 0, 0);

  // Explored trail: dotted golden path of everywhere you have walked.
  ctx.fillStyle = "rgba(255,215,94,0.5)";
  const seenTrail = new Set();
  for (const i of game.trail) {
    if (seenTrail.has(i)) continue;
    seenTrail.add(i);
    const x = i % maze.cols, y = Math.floor(i / maze.cols);
    ctx.beginPath();
    ctx.arc(px(view, x + 0.5), py(view, y + 0.5), Math.max(2, cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }

  // Thorns (only where the map is known).
  ctx.strokeStyle = "#7a2e2e";
  ctx.lineWidth = Math.max(1.6, cell * 0.045);
  ctx.lineCap = "round";
  for (const i of game.thorns) {
    if (!game.explored.has(i)) continue;
    const x = i % maze.cols, y = Math.floor(i / maze.cols);
    const cx = px(view, x + 0.5), cy = py(view, y + 0.5);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * cell * 0.3, cy - Math.sin(a) * cell * 0.3);
      ctx.quadraticCurveTo(cx, cy, cx + Math.cos(a + 0.7) * cell * 0.3, cy + Math.sin(a + 0.7) * cell * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = "#c0392b";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, cell * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass key.
  if (game.key && !game.key.taken && game.explored.has(cellIndex(maze, game.key.x, game.key.y))) {
    const cx = px(view, game.key.x + 0.5);
    const cy = py(view, game.key.y + 0.5) + Math.sin(game.time * 2.6) * cell * 0.05;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.6);
    ctx.strokeStyle = "#ffd75e";
    ctx.fillStyle = "#ffd75e";
    ctx.shadowColor = "rgba(255,196,64,0.9)";
    ctx.shadowBlur = 12;
    ctx.lineWidth = Math.max(2.4, cell * 0.07);
    ctx.beginPath();
    ctx.arc(-cell * 0.16, 0, cell * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-cell * 0.04, 0);
    ctx.lineTo(cell * 0.3, 0);
    ctx.stroke();
    ctx.fillRect(cell * 0.16, 0, cell * 0.06, cell * 0.14);
    ctx.fillRect(cell * 0.27, 0, cell * 0.06, cell * 0.18);
    ctx.restore();
  }

  drawExitGate(ctx, game, view);

  // Fireflies.
  for (const f of game.fireflies) {
    if (f.taken || !game.explored.has(cellIndex(maze, f.x, f.y))) continue;
    const cx = px(view, f.x + 0.5) + Math.sin(game.time * 1.7 + f.phase) * cell * 0.16;
    const cy = py(view, f.y + 0.5) + Math.cos(game.time * 2.3 + f.phase) * cell * 0.14;
    const pulse = 0.75 + 0.25 * Math.sin(game.time * 4 + f.phase);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.34 * pulse);
    g.addColorStop(0, "rgba(230,255,190,0.95)");
    g.addColorStop(0.35, "rgba(168,255,120,0.55)");
    g.addColorStop(1, "rgba(168,255,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.34 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eaffc9";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const wasp of game.wasps) {
    const cellOfWasp = cellIndex(maze, Math.floor(wasp.x), Math.floor(wasp.y));
    if (game.explored.has(cellOfWasp)) drawWasp(ctx, game, view, wasp);
  }
  drawExplorer(ctx, game, view);

  // Night: unexplored near-black, explored dim, lantern-lit clear.
  for (const cl of maze.cells) {
    const i = cellIndex(maze, cl.x, cl.y);
    const alpha = game.lit.has(i) ? 0.05 : game.explored.has(i) ? 0.38 : 0.90;
    ctx.fillStyle = `rgba(5,10,26,${alpha})`;
    ctx.fillRect(px(view, cl.x) - 0.5, py(view, cl.y) - 0.5, cell + 1, cell + 1);
  }
  // Darkness beyond the hedge border.
  ctx.fillStyle = "rgba(5,10,26,0.55)";
  ctx.fillRect(0, 0, ctx.canvas.width, view.oy);
  ctx.fillRect(0, view.oy + view.h, ctx.canvas.width, ctx.canvas.height - view.oy - view.h);
  ctx.fillRect(0, view.oy, view.ox, view.h);
  ctx.fillRect(view.ox + view.w, view.oy, ctx.canvas.width - view.ox - view.w, view.h);

  // Warm lantern pool.
  const lx = px(view, game.player.x);
  const ly = py(view, game.player.y);
  const pool = ctx.createRadialGradient(lx, ly, cell * 0.2, lx, ly, cell * 3.7);
  pool.addColorStop(0, "rgba(255,214,110,0.42)");
  pool.addColorStop(0.55, "rgba(255,190,80,0.18)");
  pool.addColorStop(1, "rgba(255,190,80,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 3.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  // Exit beacon: a shaft of light over the hedges, visible from anywhere,
  // so the goal is always marked even in unexplored dark.
  const ex = px(view, game.exit.x + 0.5);
  const ey = py(view, game.exit.y + 0.5);
  const beam = ctx.createLinearGradient(0, ey - cell * 3.4, 0, ey);
  beam.addColorStop(0, "rgba(255,215,94,0)");
  beam.addColorStop(1, `rgba(255,215,94,${0.30 + 0.08 * Math.sin(game.time * 2.4)})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - cell * 0.1, ey - cell * 3.4);
  ctx.lineTo(ex + cell * 0.1, ey - cell * 3.4);
  ctx.lineTo(ex + cell * 0.42, ey);
  ctx.lineTo(ex - cell * 0.42, ey);
  ctx.closePath();
  ctx.fill();
  const starY = Math.max(view.oy + cell * 0.55, ey - cell * 0.62 + Math.sin(game.time * 2.4) * 2);
  drawStar(ctx, ex, starY, cell * 0.2, "#ffd75e");
  ctx.font = `700 ${Math.max(11, cell * 0.34)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a8";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 5;
  ctx.fillText("EXIT", ex, Math.max(view.oy + cell * 0.34, ey - cell * 0.98));
  ctx.shadowBlur = 0;

  // Floating event text (+3s thorns, firefly counts, ...).
  ctx.textAlign = "center";
  for (const f of game.floaters) {
    const age = game.time - f.born;
    const alpha = Math.max(0, 1 - age / 1.6);
    ctx.font = `800 ${Math.max(13, cell * 0.42)}px "Segoe UI", sans-serif`;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = f.color;
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 6;
    ctx.fillText(f.text, px(view, f.x), py(view, f.y) - age * cell * 0.55);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // Penalty flash + gentle vignette.
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(200,40,30,${game.flash * 0.20})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  const vig = ctx.createRadialGradient(
    ctx.canvas.width / 2, ctx.canvas.height / 2, ctx.canvas.height * 0.42,
    ctx.canvas.width / 2, ctx.canvas.height / 2, ctx.canvas.width * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

// The side-panel map: only explored ground is drawn, so it visibly fills
// in as the lantern explores. Exit star and explorer are always marked.
export function drawMinimap(ctx, game) {
  const { maze } = game;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#08131f";
  ctx.fillRect(0, 0, W, H);
  const pad = 12;
  const cell = Math.min((W - pad * 2) / maze.cols, (H - pad * 2) / maze.rows);
  const ox = (W - cell * maze.cols) / 2;
  const oy = (H - cell * maze.rows) / 2;

  for (const cl of maze.cells) {
    const i = cellIndex(maze, cl.x, cl.y);
    if (!game.explored.has(i)) continue;
    ctx.fillStyle = game.lit.has(i) ? "#3f6b4a" : "#274434";
    ctx.fillRect(ox + cl.x * cell, oy + cl.y * cell, cell, cell);
  }
  ctx.strokeStyle = "rgba(190,230,170,0.85)";
  ctx.lineWidth = Math.max(1.2, cell * 0.14);
  ctx.lineCap = "round";
  for (const cl of maze.cells) {
    const i = cellIndex(maze, cl.x, cl.y);
    if (!game.explored.has(i)) continue;
    const x = ox + cl.x * cell, y = oy + cl.y * cell;
    ctx.beginPath();
    if (cl.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (cl.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    if (cl.x === maze.cols - 1 && cl.walls.e) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    if (cl.y === maze.rows - 1 && cl.walls.s) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
    ctx.stroke();
  }
  // Fireflies + key, once their ground is known.
  ctx.fillStyle = "#b8ff9e";
  for (const f of game.fireflies) {
    if (f.taken || !game.explored.has(cellIndex(maze, f.x, f.y))) continue;
    ctx.beginPath();
    ctx.arc(ox + (f.x + 0.5) * cell, oy + (f.y + 0.5) * cell, Math.max(1.8, cell * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.key && !game.key.taken && game.explored.has(cellIndex(maze, game.key.x, game.key.y))) {
    ctx.fillStyle = "#e8a93d";
    ctx.beginPath();
    ctx.arc(ox + (game.key.x + 0.5) * cell, oy + (game.key.y + 0.5) * cell, Math.max(2.6, cell * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  // Exit star, always marked.
  drawStar(ctx, ox + (game.exit.x + 0.5) * cell, oy + (game.exit.y + 0.5) * cell, Math.max(6, cell * 0.42), "#ffd75e");
  // Explorer with lantern ring.
  const pxp = ox + game.player.x * cell;
  const pyp = oy + game.player.y * cell;
  ctx.strokeStyle = "rgba(255,215,94,0.8)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pxp, pyp, Math.max(6, cell * 0.5) + Math.sin(game.time * 3) * 1.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(pxp, pyp, Math.max(3, cell * 0.24), 0, Math.PI * 2);
  ctx.fill();

  ctx.font = "600 12px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#a9c6a4";
  ctx.fillText(`explored ${game.exploredPct}%`, pad, H - 6);
}
