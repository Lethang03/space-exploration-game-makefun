// FARLIGHT — hand-in program (Node 22, standard library only).
//
// The game is the static files under game/ plus the screenshots/ this entry
// was photographed with. This program copies both into the output directory
// and writes output/dossier.json, the summary the judge reads, using the
// vendored make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: the dossier text cap shapes the
// bytes; the rest refuse an entry the scorer would refuse outright.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function countTree(root) {
  let files = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(path).size;
      }
    }
  };
  walk(root);
  return { files, bytes };
}

// A plain-English report of every cap this entry breaks, for the maker to fix.
function refusalDetails() {
  const problems = [];
  const game = countTree(join(out, 'game'));
  if (game.files > caps.game_max_files) {
    problems.push(`game/ holds ${game.files} files (max ${caps.game_max_files})`);
  }
  if (game.bytes > caps.game_max_bytes) {
    problems.push(`game/ comes to ${game.bytes} bytes (max ${caps.game_max_bytes})`);
  }
  if (!existsSync(join(out, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'))
    : [];
  if (shots.length === 0) problems.push('screenshots/ holds no image');
  if (shots.length > caps.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} images (max ${caps.screenshots.max})`);
  }
  for (const name of shots) {
    const size = lstatSync(join(out, 'screenshots', name)).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
    }
  }
  return problems;
}

copyEntry();
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`FARLIGHT handed in: ${out}/dossier.json written.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = refusalDetails();
  console.error('main.ts: no dossier.json written — buildDossier refuses this entry:');
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.length === 0) console.error(`  ${err.message}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
