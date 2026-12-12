// main.js — bootstrap: wires the Game to the page (HUD, overlays, sound,
// campaign dots), runs the frame loop, and stages deterministic scenes
// for screenshots via ?shot=cover|play|win|deep.

import { Game, formatTime, formatPar } from "./game.js";
import { LEVELS } from "./levels.js";
import { viewFor, prerenderGarden, drawScene, drawMinimap } from "./render.js";
import { attachInput } from "./input.js";

const $ = (id) => document.getElementById(id);
const canvas = $("game");
const ctx = canvas.getContext("2d");
const minimapCtx = $("minimap").getContext("2d");

// --- tiny synth sfx (no audio assets) -------------------------------------
let audio = null;
let muted = false;
function beep(freq, dur = 0.12, type = "sine", gain = 0.05, slideTo = null) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const SFX = {
  step: () => beep(210, 0.045, "triangle", 0.012),
  bump: () => beep(120, 0.07, "square", 0.02),
  pickup: () => { beep(880, 0.1, "sine", 0.045); setTimeout(() => beep(1320, 0.14, "sine", 0.04), 70); },
  key: () => { beep(659, 0.12, "triangle", 0.05); setTimeout(() => beep(988, 0.18, "triangle", 0.05), 100); },
  thorn: () => beep(300, 0.16, "sawtooth", 0.035, 150),
  sting: () => beep(720, 0.22, "sawtooth", 0.045, 240),
  locked: () => beep(196, 0.16, "square", 0.03),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.24, "triangle", 0.055), i * 130)),
  click: () => beep(520, 0.06, "triangle", 0.03),
};

// --- game + view ------------------------------------------------------------
const game = new Game((event) => {
  SFX[event]?.();
  if (event === "win") showWin();
});
let view = null;
let garden = null;

function rebuildView() {
  view = viewFor(canvas, game.maze);
  garden = prerenderGarden(game, view);
}

function fitCanvas() {
  const stage = $("stage");
  const availW = stage.clientWidth - 20;
  const availH = stage.clientHeight - 20;
  const scale = Math.min(availW / canvas.width, availH / canvas.height, 1.15);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}
window.addEventListener("resize", fitCanvas);

// --- HUD + overlays ---------------------------------------------------------
function syncHud() {
  const cfg = game.level;
  $("hudLevel").textContent = `Level ${game.levelIndex + 1} · ${cfg.name}`;
  $("hudTime").textContent = formatTime(game.timer);
  $("hudSteps").textContent = String(game.steps);
  $("hudFireflies").textContent = `${game.firefliesGot} / ${game.fireflies.length}`;
  const keyEl = $("hudKey");
  if (!cfg.needKey) { keyEl.textContent = "open gate"; keyEl.classList.remove("got"); }
  else if (game.hasKey) { keyEl.textContent = "🗝 in hand"; keyEl.classList.add("got"); }
  else { keyEl.textContent = "find it!"; keyEl.classList.remove("got"); }
  $("hudPar").textContent = formatPar(cfg.par);

  const dots = $("campaignDots");
  dots.innerHTML = LEVELS.map((lv, i) => {
    const stars = game.stars[i];
    const cls = i === game.levelIndex ? "cdot current" : stars ? "cdot done" : "cdot";
    const label = stars ? "★".repeat(stars) : String(i + 1);
    return `<div class="${cls}" title="${lv.name}">${label}</div>`;
  }).join("");
  const totalStars = Object.values(game.stars).reduce((a, b) => a + b, 0);
  $("campaignText").textContent = totalStars
    ? `${totalStars} of ${LEVELS.length * 3} stars. Beat par + every firefly for three.`
    : "Beat par and gather every firefly for three stars.";

  document.querySelectorAll("#levelButtons button").forEach((b, i) => {
    b.classList.toggle("current", i === game.levelIndex);
  });
}

function showTitle() {
  game.state = "title";
  $("titleOverlay").classList.remove("hidden");
  $("winOverlay").classList.add("hidden");
}
function startPlay() {
  $("titleOverlay").classList.add("hidden");
  $("winOverlay").classList.add("hidden");
  game.state = "playing";
  SFX.click();
}
function loadLevel(index, seed = null) {
  game.startLevel(index, seed);
  rebuildView();
  syncHud();
}
function showWin() {
  const r = game.result;
  $("winTitle").textContent = r.campaignDone ? "🏆 Labyrinth conquered!" : "★ Gate reached!";
  $("winStars").innerHTML =
    "★".repeat(r.stars) + `<span class="dim">${"★".repeat(3 - r.stars)}</span>`;
  $("winStats").innerHTML =
    `Time <b>${formatTime(r.time)}</b> (par ${formatPar(r.par)}) · ${r.steps} steps<br>` +
    `Fireflies ${r.fireflies}/${r.firefliesTotal} · map explored ${r.exploredPct}%` +
    (r.campaignDone ? "<br>All five mazes cleared — replay any of them for three stars." : "");
  $("btnNext").textContent = r.campaignDone ? "↻ Play again" : "Next maze →";
  $("winOverlay").classList.remove("hidden");
  syncHud();
}

// Level picker on the title card.
$("levelButtons").innerHTML = LEVELS.map(
  (lv, i) => `<button type="button" data-level="${i}">${i + 1}. ${lv.name}</button>`
).join("");
$("levelButtons").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-level]");
  if (!btn) return;
  loadLevel(Number(btn.dataset.level));
  startPlay();
});

$("btnPlay").addEventListener("click", startPlay);
$("btnRestart").addEventListener("click", () => { loadLevel(game.levelIndex); startPlay(); });
$("btnMenu").addEventListener("click", showTitle);
$("btnWinMenu").addEventListener("click", showTitle);
$("btnReplay").addEventListener("click", () => { loadLevel(game.levelIndex); startPlay(); });
$("btnNext").addEventListener("click", () => {
  loadLevel(game.result?.campaignDone ? 0 : game.levelIndex + 1);
  startPlay();
});
function toggleMute() {
  muted = !muted;
  $("btnMute").textContent = muted ? "♪ Sound off" : "♪ Sound on";
}
$("btnMute").addEventListener("click", toggleMute);

attachInput(game, canvas, $("dpad"), {
  onRestart: () => { if (game.state !== "title") { loadLevel(game.levelIndex); startPlay(); } },
  onMute: toggleMute,
  onConfirm: () => {
    if (game.state === "title") startPlay();
    else if (game.state === "won") $("btnNext").click();
  },
});

// --- deterministic screenshot staging ---------------------------------------
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot === "cover") {
  loadLevel(2, "lantern-cover");
  game.stageProgress(0.55, 83.4);
  game.state = "title"; // title card over a live, half-explored maze
  showTitle();
} else if (shot === "play") {
  loadLevel(3, "lantern-play");
  game.stageProgress(0.6, 127.8);
  $("titleOverlay").classList.add("hidden");
} else if (shot === "win") {
  loadLevel(1, "lantern-win");
  game.stageProgress(0.98, 58.2);
  for (const f of game.fireflies) f.taken = true; // a perfect run: three stars
  game.timer = 58.2;
  game.win();
  $("titleOverlay").classList.add("hidden");
  showWin();
} else if (shot === "deep") {
  loadLevel(4, "lantern-deep");
  game.stageProgress(0.55, 96.2);
  $("titleOverlay").classList.add("hidden");
} else {
  loadLevel(0);
  showTitle();
}
fitCanvas();
syncHud();

// --- frame loop ---------------------------------------------------------------
let last = performance.now();
let hudAt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  drawScene(ctx, game, view, garden);
  drawMinimap(minimapCtx, game);
  if (now - hudAt > 120) {
    hudAt = now;
    syncHud();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless self-tests (movement, win path, staging checks).
window.__lantern = { game, loadLevel, startPlay };
