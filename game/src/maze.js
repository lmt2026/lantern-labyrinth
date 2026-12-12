// maze.js — hedge-maze generation and pathfinding.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is a recursive-backtracker carve plus "braiding" (knocking a
// few extra walls down) so the maze has loops to outwit the wasps with,
// instead of one forced corridor.

export const DIRS = {
  n: { dx: 0, dy: -1, opposite: "s" },
  e: { dx: 1, dy: 0, opposite: "w" },
  s: { dx: 0, dy: 1, opposite: "n" },
  w: { dx: -1, dy: 0, opposite: "e" },
};
export const DIR_NAMES = Object.keys(DIRS);

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}
export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}
export function cellAt(maze, x, y) {
  return maze.cells[cellIndex(maze, x, y)];
}

// Directions you can actually walk from a cell (no hedge in the way).
export function openDirs(maze, x, y) {
  const cell = cellAt(maze, x, y);
  return DIR_NAMES.filter((d) => !cell.walls[d]);
}

export function generateMaze(cols, rows, rng, braidChance = 0.14) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells };

  // Recursive backtracker (iterative, so big mazes cannot blow the stack).
  const stack = [cellAt(maze, 0, 0)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIR_NAMES.filter((d) => {
      const nx = current.x + DIRS[d].dx;
      const ny = current.y + DIRS[d].dy;
      return inBounds(maze, nx, ny) && !cellAt(maze, nx, ny).visited;
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const next = cellAt(maze, current.x + DIRS[dir].dx, current.y + DIRS[dir].dy);
    current.walls[dir] = false;
    next.walls[DIRS[dir].opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: open some dead ends into loops. Loops make chases fair and give
  // skilled players shortcuts worth hunting for.
  for (const cell of cells) {
    const open = openDirs(maze, cell.x, cell.y);
    if (open.length === 1 && rng.chance(braidChance)) {
      const closed = DIR_NAMES.filter((d) => {
        const nx = cell.x + DIRS[d].dx;
        const ny = cell.y + DIRS[d].dy;
        return cell.walls[d] && inBounds(maze, nx, ny);
      });
      if (closed.length) {
        const dir = rng.pick(closed);
        const other = cellAt(maze, cell.x + DIRS[dir].dx, cell.y + DIRS[dir].dy);
        cell.walls[dir] = false;
        other.walls[DIRS[dir].opposite] = false;
      }
    }
  }
  for (const cell of cells) delete cell.visited;
  return maze;
}

// Breadth-first distances + parents from a start cell, through open hedges.
export function bfs(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const prev = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const d of openDirs(maze, x, y)) {
      const nx = x + DIRS[d].dx;
      const ny = y + DIRS[d].dy;
      const ni = cellIndex(maze, nx, ny);
      if (dist[ni] === -1) {
        dist[ni] = dist[cellIndex(maze, x, y)] + 1;
        prev[ni] = cellIndex(maze, x, y);
        queue.push([nx, ny]);
      }
    }
  }
  return { dist, prev };
}

// Shortest walkable path between two cells, as a list of {x, y} inclusive.
export function pathBetween(maze, sx, sy, tx, ty) {
  const { dist, prev } = bfs(maze, sx, sy);
  const target = cellIndex(maze, tx, ty);
  if (dist[target] === -1) return [];
  const path = [];
  for (let at = target; at !== -1; at = prev[at]) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
  }
  return path.reverse();
}

// The cell farthest (by walking distance) from a start — where the gate goes.
export function farthestCell(maze, sx, sy) {
  const { dist } = bfs(maze, sx, sy);
  let best = 0;
  for (let i = 1; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
  return { x: best % maze.cols, y: Math.floor(best / maze.cols), distance: dist[best] };
}

// Dead ends (one way in, one way out) — good hiding spots for keys.
export function deadEnds(maze) {
  return maze.cells.filter((c) => openDirs(maze, c.x, c.y).length === 1);
}
