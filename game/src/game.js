// game.js — the rules of the run: surveys, mining, docking, flares, rescue,
// winning and losing. One job: decide what happens when the pilot acts.

import { CONFIG } from './config.js';
import {
  applyThrust, applyBrake, integrateShip, followWaypoint,
  spawnThrustParticles, updateThrustParticles, damageHull,
  refuelShip, repairShip, launchShip,
} from './ship.js';
import { advanceSector, bodyPosition, surveyTargets } from './world.js';
import { addLogEntry } from './log.js';
import {
  thrustDirection, wasPressed, isHeld,
} from './input.js';
import {
  playScanPing, playDiscovery, playClick, playAlarm, playDock,
  setThrustSound, toggleMute,
} from './audio.js';

export function createGame(sector, ship) {
  return {
    sector,
    ship,
    phase: 'title', // title | playing | paused | victory | gameover
    science: 0,
    credits: 60, // the mission starts with a small purse
    missionSeconds: 0,
    scan: null, // { target, progress, kind: 'survey' }
    mining: null, // { rock, progress }
    docking: false,
    scooping: false,
    flare: { state: 'idle', timer: CONFIG.flareEverySeconds, warned: false },
    floatingTexts: [],
    lastPingAt: 0,
    rank: null,
  };
}

export function startRun(game) {
  const { sector, ship } = game;
  launchShip(ship, sector);
  game.phase = 'playing';
  game.science = 0;
  game.credits = 60;
  game.missionSeconds = 0;
  game.scan = null;
  game.mining = null;
  game.floatingTexts = [];
  game.flare = { state: 'idle', timer: CONFIG.flareEverySeconds, warned: false };
  game.rank = null;
  for (const planet of sector.planets) planet.surveyed = false;
  sector.derelict.surveyed = false;
  for (const anomaly of sector.anomalies) anomaly.surveyed = false;
  for (const rock of sector.asteroids) rock.mined = false;
  addLogEntry(game.log, 0, 'Launch', 'The Farlight leaves Orion Gate. The Reach is waiting.');
}

export function rankForTime(seconds) {
  if (seconds <= CONFIG.rankTimes.S) return 'S';
  if (seconds <= CONFIG.rankTimes.A) return 'A';
  if (seconds <= CONFIG.rankTimes.B) return 'B';
  return 'C';
}

function addFloatingText(game, x, y, text, color) {
  game.floatingTexts.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
}

function updateFloatingTexts(game, dt) {
  for (const text of game.floatingTexts) {
    text.y -= 24 * dt;
    text.life -= dt;
  }
  game.floatingTexts = game.floatingTexts.filter((t) => t.life > 0);
}

function nearestSurveyTarget(game) {
  const { ship, sector } = game;
  let best = null;
  let bestDist = Infinity;
  for (const target of surveyTargets(sector)) {
    if (target.surveyed) continue;
    const pos = bodyPosition(target);
    const dist = Math.hypot(pos.x - ship.x, pos.y - ship.y) - target.size;
    const range = target.kind === 'Anomaly' ? CONFIG.siteRange : CONFIG.surveyRange;
    if (dist < range && dist < bestDist) {
      best = target;
      bestDist = dist;
    }
  }
  return best;
}

function nearestMineableRock(game) {
  const { ship, sector } = game;
  let best = null;
  let bestDist = Infinity;
  for (const rock of sector.asteroids) {
    if (rock.mined) continue;
    const pos = bodyPosition(rock);
    const dist = Math.hypot(pos.x - ship.x, pos.y - ship.y);
    if (dist < CONFIG.mineRange + rock.size && dist < bestDist) {
      best = rock;
      bestDist = dist;
    }
  }
  return best;
}

function completeSurvey(game, target) {
  const { ship } = game;
  target.surveyed = true;
  game.science += target.science;
  game.credits += target.credits;
  const pos = bodyPosition(target);
  addFloatingText(game, pos.x, pos.y - target.size - 30, `+${target.science} Science`, '#7dffa8');
  addFloatingText(game, pos.x, pos.y - target.size - 8, `+${target.credits} cr`, '#ffd166');
  addLogEntry(
    game.log, game.missionSeconds,
    `Surveyed ${target.name}`,
    `${target.resource} secured. ${target.blurb}`,
  );
  if (target.id === 'anomaly-1') {
    // Comet Vessa: cracking the comet fills the tanks as well.
    refuelShip(ship, 25);
    addFloatingText(game, pos.x, pos.y - target.size - 52, '+25 Fuel', '#7dc8ff');
  }
  playDiscovery(game.audio);
  game.banner = { title: `DISCOVERY — ${target.name.toUpperCase()}`, detail: `${target.resource} · +${target.science} Science · +${target.credits} cr` };
  if (game.science >= CONFIG.scienceToWin) {
    game.phase = 'victory';
    game.rank = rankForTime(game.missionSeconds);
    addLogEntry(game.log, game.missionSeconds, 'Sector Charted', `100 Science. The Veridian Reach is mapped — rank ${game.rank}.`);
  }
}

function updateFlare(game, dt) {
  const flare = game.flare;
  flare.timer -= dt;
  if (flare.state === 'idle' && flare.timer <= 0 && game.missionSeconds > 30) {
    flare.state = 'warning';
    flare.timer = CONFIG.flareWarningSeconds;
    playAlarm(game.audio);
  } else if (flare.state === 'warning' && flare.timer <= 0) {
    flare.state = 'active';
    flare.timer = CONFIG.flareDurationSeconds;
    addLogEntry(game.log, game.missionSeconds, 'Solar Flare', 'Veridian is flaring — the inner system burns.');
  } else if (flare.state === 'active') {
    const shipR = Math.hypot(game.ship.x, game.ship.y);
    if (shipR < 1600) {
      damageHull(game.ship, (CONFIG.flareInnerDamage / CONFIG.flareDurationSeconds) * dt, game.missionSeconds);
    }
    if (flare.timer <= 0) {
      flare.state = 'idle';
      flare.timer = CONFIG.flareEverySeconds;
    }
  }
}

function checkAsteroidCollisions(game) {
  const { ship, sector } = game;
  for (const rock of sector.asteroids) {
    if (rock.mined) continue;
    const pos = bodyPosition(rock);
    const dx = ship.x - pos.x;
    const dy = ship.y - pos.y;
    const dist = Math.hypot(dx, dy);
    const minDist = rock.size + CONFIG.shipRadius;
    if (dist < minDist && dist > 0.01) {
      const dealt = damageHull(ship, CONFIG.asteroidHitDamage, game.missionSeconds);
      if (dealt > 0) {
        // Bounce off the rock and shake the camera.
        const nx = dx / dist;
        const ny = dy / dist;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.6 * into * nx;
          ship.vy -= 1.6 * into * ny;
        }
        addFloatingText(game, ship.x, ship.y - 30, `-${dealt} Hull`, '#ff6b6b');
        addLogEntry(game.log, game.missionSeconds, 'Hull Strike', 'An asteroid clipped the Farlight.');
      }
    }
  }
}

function promptFor(game) {
  const { ship, sector } = game;
  if (ship.fuel <= 0) return 'OUT OF FUEL — press R for a rescue drone (50 cr)';
  if (game.scooping) return 'SCOOPING HELIUM-3 from Zephyr…';
  if (game.docking) return 'DOCKED at Orion Gate — refuelling and repairs…';
  const target = nearestSurveyTarget(game);
  if (target) return `Press E to survey ${target.name} — ${target.kind} · ${target.resource}`;
  const rock = nearestMineableRock(game);
  if (rock) return 'Hold E to mine this asteroid (+8 cr)';
  if (ship.waypoint) return 'Autopilot engaged — X to cancel, click a world to retarget';
  return 'WASD thrust · click a world to fly there · E survey · Space brake';
}

// One fixed step of the run. Called at 60 Hz from the main loop.
export function updateGame(game, input, audio, log, dt) {
  game.audio = audio;
  game.log = log;
  if (game.phase !== 'playing') return;

  game.missionSeconds += dt;
  advanceSector(game.sector, dt);
  updateFlare(game, dt);
  updateFloatingTexts(game, dt);

  const { ship } = game;
  const dir = thrustDirection(input);
  let thrusting = false;
  if (dir.dx !== 0 || dir.dy !== 0) {
    ship.waypoint = null; // manual thrust takes over from autopilot
    thrusting = applyThrust(ship, dir.dx, dir.dy, dt);
  } else if (ship.waypoint) {
    thrusting = followWaypoint(ship, dt);
  }
  if (isHeld(input, ' ')) applyBrake(ship, dt);
  if (thrusting) spawnThrustParticles(ship, dt, 3);
  integrateShip(ship, dt);
  updateThrustParticles(ship, dt);
  setThrustSound(audio, thrusting);

  // Click a world to fly there; click empty space to fly to a point.
  if (input.clickWorld) {
    const { x, y } = input.clickWorld;
    let clicked = null;
    let bestDist = 110;
    const bodies = [...game.sector.planets, game.sector.station, game.sector.derelict, ...game.sector.anomalies];
    for (const body of bodies) {
      const pos = bodyPosition(body);
      const d = Math.hypot(pos.x - x, pos.y - y);
      if (d < bestDist) {
        clicked = body;
        bestDist = d;
      }
    }
    ship.waypoint = clicked ? { target: clicked } : { x, y };
    playClick(audio);
  }
  if (wasPressed(input, 'x')) ship.waypoint = null;

  // Helium-3 scooping: flying close to Zephyr fills the tanks on its own.
  const zephyr = game.sector.planets.find((p) => p.id === 'zephyr');
  const zephyrPos = bodyPosition(zephyr);
  const zephyrDist = Math.hypot(zephyrPos.x - ship.x, zephyrPos.y - ship.y);
  game.scooping = zephyrDist < zephyr.size + 90;
  if (game.scooping) refuelShip(ship, CONFIG.fuelScoopPerSecond * dt);

  // Docking at Orion Gate: free refuel, slow repairs while credits last.
  const stationPos = bodyPosition(game.sector.station);
  const stationDist = Math.hypot(stationPos.x - ship.x, stationPos.y - ship.y);
  const wasDocked = game.docking;
  game.docking = stationDist < CONFIG.dockRange;
  if (game.docking) {
    refuelShip(ship, 25 * dt);
    if (ship.hull < CONFIG.hullMax && game.credits > 0) {
      const cost = Math.min(game.credits, 0.6 * dt);
      game.credits -= cost;
      repairShip(ship, 8 * dt);
    }
    if (!wasDocked) playDock(audio);
  }

  // Survey: E starts a scan in range; it runs itself while the ship stays close.
  // The nearest surveyable world wears a dashed range ring, so the scan answers.
  const target = nearestSurveyTarget(game);
  for (const candidate of surveyTargets(game.sector)) {
    candidate.surveyRangeRing = candidate === target;
  }
  if (game.scan) {
    // A running scan is forgiving: the world drifts, so the lock holds a
    // little wider than the range that starts one.
    const scanPos = bodyPosition(game.scan.target);
    const scanDist = Math.hypot(scanPos.x - ship.x, scanPos.y - ship.y) - game.scan.target.size;
    if (scanDist > CONFIG.surveyRange + 140) game.scan = null; // drifted away — the scan is lost
  }
  if (!game.scan && target && wasPressed(input, 'e')) {
    game.scan = { target, progress: 0, kind: 'survey' };
    playScanPing(audio);
  }
  if (game.scan) {
    game.scan.progress += dt / CONFIG.surveySeconds;
    if (game.missionSeconds - game.lastPingAt > 0.8) {
      game.lastPingAt = game.missionSeconds;
      playScanPing(audio);
    }
    if (game.scan.progress >= 1) {
      const done = game.scan.target;
      game.scan = null;
      completeSurvey(game, done);
    }
  }

  // Mining: hold E beside a rock.
  const rock = nearestMineableRock(game);
  if (game.mining && (!rock || rock !== game.mining.rock)) game.mining = null;
  if (rock && isHeld(input, 'e') && !game.scan) {
    if (!game.mining) game.mining = { rock, progress: 0 };
    game.mining.progress += dt / CONFIG.mineSeconds;
    if (game.mining.progress >= 1) {
      rock.mined = true;
      game.mining = null;
      game.credits += CONFIG.mineCredits;
      addFloatingText(game, rock ? bodyPosition(rock).x : ship.x, ship.y - 30, `+${CONFIG.mineCredits} cr`, '#ffd166');
      playClick(audio);
    }
  } else if (!isHeld(input, 'e')) {
    game.mining = null;
  }

  // Rescue: out of fuel, a drone can reach you — for a price.
  if (ship.fuel <= 0 && wasPressed(input, 'r')) {
    if (game.credits >= CONFIG.rescueCost) {
      game.credits -= CONFIG.rescueCost;
      refuelShip(ship, CONFIG.rescueFuel);
      addLogEntry(game.log, game.missionSeconds, 'Rescue Drone', `A drone refuelled the Farlight for ${CONFIG.rescueCost} cr.`);
    } else {
      game.credits = 0;
      refuelShip(ship, 20);
      addLogEntry(game.log, game.missionSeconds, 'Rescue Drone', 'No credits left — the drone came anyway. The Reach is generous today.');
    }
    playDock(audio);
  }

  checkAsteroidCollisions(game);

  // Mute lives here; pause is owned by main.js so one press cannot
  // pause and resume in the same frame.
  if (wasPressed(input, 'm')) {
    const muted = toggleMute(audio);
    addLogEntry(game.log, game.missionSeconds, 'Audio', muted ? 'Sound muted.' : 'Sound on.');
  }

  if (ship.hull <= 0) {
    game.phase = 'gameover';
    setThrustSound(audio, false);
    addLogEntry(game.log, game.missionSeconds, 'Ship Lost', 'The Farlight broke apart. The Reach keeps its secrets.');
  }

  game.prompt = promptFor(game);
  game.hudState = {
    ship, science: game.science, credits: Math.floor(game.credits),
    missionSeconds: game.missionSeconds, sector: game.sector,
  };
}
