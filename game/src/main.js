// main.js — boots the game, runs the loop, wires the overlays.
// One job: turn the modules above into a game you can actually play.

import { CONFIG, SHIP_NAME, SECTOR_NAME, MISSION_BRIEF } from './config.js';
import { createSector } from './world.js';
import { createShip } from './ship.js';
import { createInput, attachInput, endFrameInput, wasPressed } from './input.js';
import { createAudio, ensureAudio, setThrustSound } from './audio.js';
import { createLog } from './log.js';
import { createGame, startRun, updateGame, rankForTime } from './game.js';
import { createCamera, screenToWorld, renderWorld } from './render.js';
import {
  createHudElements, updateHud, renderLog, setPrompt,
  showBanner, setFlareWarning, drawMinimap,
} from './hud.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : (Date.now() % 2147483647);
const shot = params.get('shot');
const shotMode = shot === 'start' || shot === 'play' || shot === 'survey' || shot === 'win';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sector = createSector(seed);
const ship = createShip();
const input = createInput();
const audio = createAudio();
const log = createLog();
const game = createGame(sector, ship);
game.log = log;
game.audio = audio;
const camera = createCamera();
const hud = createHudElements();

attachInput(input, canvas);

// Overlays: title, pause, victory, game over.
const overlays = {
  title: document.getElementById('title-screen'),
  pause: document.getElementById('pause-screen'),
  victory: document.getElementById('victory-screen'),
  gameover: document.getElementById('gameover-screen'),
};

function showOnly(name) {
  for (const [key, element] of Object.entries(overlays)) {
    if (element) element.classList.toggle('hidden', key !== name);
  }
}

function fillEndScreen(element, title, lines) {
  if (!element) return;
  element.querySelector('.end-title').textContent = title;
  element.querySelector('.end-stats').innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
}

document.getElementById('launch-button').addEventListener('click', () => {
  ensureAudio(audio);
  startRun(game);
  showOnly(null);
});
document.getElementById('resume-button').addEventListener('click', () => {
  game.phase = 'playing';
  showOnly(null);
});
for (const id of ['restart-victory', 'restart-gameover']) {
  document.getElementById(id).addEventListener('click', () => {
    ensureAudio(audio);
    startRun(game);
    showOnly(null);
  });
}

if (shotMode) {
  applyShot(game, log, shot);
  if (shot === 'start') showOnly('title');
  else if (shot === 'win') {
    showOnly('victory');
    fillEndScreen(overlays.victory, 'SECTOR CHARTED', [
      `Rank ${game.rank} — charted in ${Math.floor(game.missionSeconds / 60)}:${String(Math.floor(game.missionSeconds % 60)).padStart(2, '0')}`,
      `${game.science} Science · ${game.credits} credits · 7 worlds surveyed`,
      'Every world of the Veridian Reach now carries your name.',
    ]);
  } else showOnly(null);
} else {
  showOnly('title');
}

// Keep the canvas at its internal resolution; CSS scales it to the window.
function resizeCanvas() {
  const stage = document.getElementById('stage');
  const rect = stage.getBoundingClientRect();
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
let lastBanner = null;
let lastLogLength = -1;
let titleOrbit = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  // Phase keys are handled here, once per frame, before the run updates:
  // a single press must never both pause and resume in the same frame.
  // Each handled key is consumed so the run below cannot see it again.
  if (game.phase === 'title' && wasPressed(input, 'enter')) {
    ensureAudio(audio);
    startRun(game);
    showOnly(null);
    input.pressed.delete('enter');
  } else if (game.phase === 'playing' && (wasPressed(input, 'p') || wasPressed(input, 'escape'))) {
    game.phase = 'paused';
    setThrustSound(audio, false);
    input.pressed.delete('p');
    input.pressed.delete('escape');
  } else if (game.phase === 'paused' && (wasPressed(input, 'p') || wasPressed(input, 'escape') || wasPressed(input, 'enter'))) {
    game.phase = 'playing';
    input.pressed.delete('p');
    input.pressed.delete('escape');
    input.pressed.delete('enter');
  } else if ((game.phase === 'victory' || game.phase === 'gameover') && wasPressed(input, 'r')) {
    ensureAudio(audio);
    startRun(game);
    showOnly(null);
    input.pressed.delete('r');
  }

  // Clicks need world coordinates under the current camera.
  if (input.click) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = input.click.x * scaleX;
    const cy = input.click.y * scaleY;
    input.clickWorld = screenToWorld(camera, { width: canvas.width, height: canvas.height }, cx, cy);
  }

  if (!shotMode) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(game, input, audio, log, STEP);
      accumulator -= STEP;
    }
  }

  // Title screen: drift the camera slowly around the star while we wait.
  if (game.phase === 'title') {
    titleOrbit += elapsed * 0.05;
    camera.x = Math.cos(titleOrbit) * 900;
    camera.y = Math.sin(titleOrbit) * 900;
  } else {
    camera.x = ship.x;
    camera.y = ship.y;
  }

  // Overlays follow the phase.
  if (!shotMode) {
    if (game.phase === 'paused') showOnly('pause');
    else if (game.phase === 'victory') {
      showOnly('victory');
      fillEndScreen(overlays.victory, 'SECTOR CHARTED', [
        `Rank ${game.rank} — charted in ${Math.floor(game.missionSeconds / 60)}:${String(Math.floor(game.missionSeconds % 60)).padStart(2, '0')}`,
        `${game.science} Science · ${Math.floor(game.credits)} credits · 7 worlds surveyed`,
        'Every world of the Veridian Reach now carries your name.',
      ]);
    } else if (game.phase === 'gameover') {
      showOnly('gameover');
      const surveyed = sector.planets.filter((p) => p.surveyed).length;
      fillEndScreen(overlays.gameover, 'SHIP LOST', [
        `${game.science} Science banked · ${surveyed} worlds surveyed`,
        'The Farlight broke apart. The Reach keeps its secrets — for now.',
      ]);
    } else if (game.phase === 'playing') showOnly(null);
  }

  // HUD: bars, log, minimap, prompt, flare warning.
  const hudState = game.hudState ?? {
    ship, science: game.science, credits: Math.floor(game.credits),
    missionSeconds: game.missionSeconds, sector,
  };
  updateHud(hud, hudState);
  if (log.entries.length !== lastLogLength) {
    renderLog(hud, log);
    lastLogLength = log.entries.length;
  }
  setPrompt(hud, game.prompt ?? MISSION_BRIEF);
  drawMinimap(hud, sector, ship);
  const flare = game.flare;
  setFlareWarning(
    hud,
    flare.state === 'warning',
    flare.state === 'warning' ? flare.timer : 0,
  );
  if (game.banner && game.banner !== lastBanner) {
    showBanner(hud, game.banner.title, game.banner.detail);
    lastBanner = game.banner;
  }

  renderWorld(ctx, camera, canvas, sector, ship, game.scan, game.floatingTexts, flare, game.missionSeconds);
  endFrameInput(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// A handle for automated playtests (and for curious pilots).
window.__farlight = { game, ship, sector, log, CONFIG, SECTOR_NAME, SHIP_NAME, rankForTime };
