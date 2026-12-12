// main.ts — Lantern Labyrinth hand-in program (Node 22, stdlib only).
//
// The game is the static site in game/ beside this file: plain HTML, CSS
// and ES modules that a desktop browser plays offline. This program hands
// it in — it copies game/ and screenshots/ to /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the vendored make.fun library, the summary the judges read.
//
// The copy embeds no timestamps and the dossier builder is deterministic,
// so two runs write byte-identical output, as the rules require.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// The scorer's caps: at most 4 screenshots of 256 KiB each, and the game
// tree well inside the file/byte limits. Lantern Labyrinth is ~10 small
// source files and 4 staged screenshots, so these are never close.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log("Lantern Labyrinth handed in: game/ + screenshots/ + dossier.json ->", out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error("dossier refused:", err.message);
  process.exitCode = 1;
}
