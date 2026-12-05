// Smoke test: the hand-in program must produce a dossier, a playable game
// and four screenshots — run with `node test/smoke.mjs` (Node 22+).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(join(tmpdir(), 'farlight-smoke-'));
let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures += 1;
};

const run = spawnSync('node', ['main.ts'], {
  cwd: root,
  env: { ...process.env, MAKEFUN_OUTPUT_DIR: out },
  encoding: 'utf-8',
});
check(run.status === 0, 'main.ts exits 0');
if (run.status !== 0) console.log(run.stderr);

const dossierPath = join(out, 'dossier.json');
check(existsSync(dossierPath), 'dossier.json written');
if (existsSync(dossierPath)) {
  const dossier = JSON.parse(readFileSync(dossierPath, 'utf-8'));
  check(typeof dossier === 'object', 'dossier.json parses');
}
check(existsSync(join(out, 'game', 'index.html')), 'game/index.html handed in');
const shots = existsSync(join(root, 'screenshots'))
  ? readdirSync(join(root, 'screenshots')).filter((n) => !n.startsWith('.'))
  : [];
check(shots.length >= 3 && shots.length <= 4, `screenshots/ holds ${shots.length} images (3–4)`);
for (const name of shots) {
  check(existsSync(join(out, 'screenshots', name)), `screenshots/${name} handed in`);
}

rmSync(out, { recursive: true, force: true });
if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log('smoke test: all checks passed');
