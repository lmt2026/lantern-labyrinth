// input.js — keyboard, swipe and on-screen pad.
// Held keys chain steps smoothly (hold to keep walking); a quick tap
// queues exactly one step. Both feed game.heldDir / game.queuedDir.

const KEY_DIRS = {
  ArrowUp: "n", KeyW: "n",
  ArrowRight: "e", KeyD: "e",
  ArrowDown: "s", KeyS: "s",
  ArrowLeft: "w", KeyA: "w",
};

export function attachInput(game, canvas, dpad, hooks = {}) {
  const held = new Set();

  const refreshHeld = () => {
    const dirs = [...held];
    game.heldDir = dirs.length ? dirs[dirs.length - 1] : null;
    if (dpad) {
      dpad.querySelectorAll("button[data-dir]").forEach((b) => {
        b.classList.toggle("pressed", held.has(b.dataset.dir));
      });
    }
  };

  window.addEventListener("keydown", (ev) => {
    const dir = KEY_DIRS[ev.code];
    if (dir) {
      ev.preventDefault();
      if (!held.has(dir)) {
        held.add(dir);
        game.queuedDir = dir;
        refreshHeld();
      }
      return;
    }
    if (ev.code === "KeyR") hooks.onRestart?.();
    if (ev.code === "KeyM") hooks.onMute?.();
    if (ev.code === "Enter" || ev.code === "Space") hooks.onConfirm?.();
  });
  window.addEventListener("keyup", (ev) => {
    const dir = KEY_DIRS[ev.code];
    if (dir) {
      held.delete(dir);
      refreshHeld();
    }
  });
  window.addEventListener("blur", () => {
    held.clear();
    refreshHeld();
  });

  // Swipe on the maze: one step per swipe, direction by dominant axis.
  let touchStart = null;
  canvas.addEventListener("pointerdown", (ev) => {
    touchStart = { x: ev.clientX, y: ev.clientY };
  });
  canvas.addEventListener("pointerup", (ev) => {
    if (!touchStart) return;
    const dx = ev.clientX - touchStart.x;
    const dy = ev.clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) < 18) return;
    game.queuedDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "e" : "w") : (dy > 0 ? "s" : "n");
  });

  // On-screen pad: press-and-hold walks, tap steps once.
  if (dpad) {
    dpad.querySelectorAll("button[data-dir]").forEach((btn) => {
      const dir = btn.dataset.dir;
      const press = (ev) => {
        ev.preventDefault();
        held.add(dir);
        game.queuedDir = dir;
        refreshHeld();
      };
      const release = () => {
        held.delete(dir);
        refreshHeld();
      };
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointerleave", release);
      btn.addEventListener("pointercancel", release);
    });
  }
}
