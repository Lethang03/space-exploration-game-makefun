// shots.js — deterministic states for the screenshots, driven by ?shot=.
// One job: put the game into its best-looking moment on demand, every time.

import { CONFIG } from './config.js';
import { advanceSector, bodyPosition } from './world.js';
import { launchShip, spawnThrustParticles } from './ship.js';
import { addLogEntry } from './log.js';
import { startRun } from './game.js';

// Settle the sector's orbits so planets sit apart, as if mid-mission.
function settleSector(sector, seconds) {
  for (let i = 0; i < Math.floor(seconds * 10); i++) advanceSector(sector, 0.1);
}

function seedLog(log, entries) {
  for (const [time, title, detail] of entries) addLogEntry(log, time, title, detail);
}

function parkShipNear(game, body, distance, angle) {
  const pos = bodyPosition(body);
  game.ship.x = pos.x + Math.cos(angle) * (body.size + distance);
  game.ship.y = pos.y + Math.sin(angle) * (body.size + distance);
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.angle = Math.atan2(pos.y - game.ship.y, pos.x - game.ship.x) + Math.PI / 2;
}

export function applyShot(game, log, shot) {
  const sector = game.sector;
  const ship = game.ship;
  settleSector(sector, 40);

  if (shot === 'start') {
    // Title screen: the ship rests by Orion Gate, the Reach spread out behind.
    game.phase = 'title';
    launchShip(ship, sector);
    seedLog(log, [
      [0, 'Launch', 'The Farlight leaves Orion Gate. The Reach is waiting.'],
    ]);
    return;
  }

  if (shot === 'play') {
    // Mid-flight: burning toward Thalassa, autopilot line drawn, log filling up.
    startRun(game);
    const thalassa = sector.planets.find((p) => p.id === 'thalassa');
    parkShipNear(game, thalassa, 300, Math.PI * 0.9);
    ship.waypoint = { target: thalassa };
    ship.fuel = 72;
    ship.thrusting = true;
    spawnThrustParticles(ship, 0.016, 14);
    game.science = 28;
    game.credits = 214;
    game.missionSeconds = 214;
    sector.planets.find((p) => p.id === 'ember').surveyed = true;
    sector.planets.find((p) => p.id === 'glacies').surveyed = true;
    seedLog(log, [
      [190, 'Surveyed Ember', 'Obsidian Glass secured. Rivers of molten glass under a sulphur sky.'],
      [214, 'Surveyed Glacies', 'Deep Ice Cores secured. The cores hold bubbles of air from a warmer age.'],
    ]);
    game.prompt = 'Autopilot engaged — X to cancel, click a world to retarget';
    return;
  }

  if (shot === 'survey') {
    // The discovery landing: scan ring at 62% over Verdant, log full of finds.
    startRun(game);
    const verdant = sector.planets.find((p) => p.id === 'verdant');
    parkShipNear(game, verdant, 210, -Math.PI * 0.6);
    ship.fuel = 58;
    game.science = 42;
    game.credits = 306;
    game.missionSeconds = 342;
    sector.planets.find((p) => p.id === 'ember').surveyed = true;
    sector.planets.find((p) => p.id === 'thalassa').surveyed = true;
    sector.planets.find((p) => p.id === 'kharos').surveyed = true;
    game.scan = { target: verdant, progress: 0.62, kind: 'survey' };
    seedLog(log, [
      [120, 'Surveyed Ember', 'Obsidian Glass secured. Rivers of molten glass under a sulphur sky.'],
      [235, 'Surveyed Thalassa', 'Abyssal Samples secured. Something large moves under the ice shelf.'],
      [310, 'Surveyed Kharos', 'Relic Shards secured. The shards hum when the sun sets.'],
    ]);
    game.prompt = 'SURVEYING VERDANT — hold formation…';
    return;
  }

  if (shot === 'win') {
    // Sector charted: every world surveyed, rank S, victory over the map.
    startRun(game);
    for (const planet of sector.planets) planet.surveyed = true;
    sector.derelict.surveyed = true;
    for (const anomaly of sector.anomalies) anomaly.surveyed = true;
    game.science = CONFIG.scienceToWin;
    game.credits = 612;
    game.missionSeconds = 542;
    game.rank = 'S';
    game.phase = 'victory';
    game.prompt = 'Sector charted — the Veridian Reach is yours.';
    const nadir = sector.planets.find((p) => p.id === 'nadir');
    parkShipNear(game, nadir, 260, Math.PI * 0.75);
    seedLog(log, [
      [120, 'Surveyed Ember', 'Obsidian Glass secured.'],
      [235, 'Surveyed Thalassa', 'Abyssal Samples secured.'],
      [310, 'Surveyed Kharos', 'Relic Shards secured.'],
      [420, 'Surveyed Nadir', 'The Signal secured. A dead world broadcasting a welcome.'],
      [542, 'Sector Charted', '100 Science. The Veridian Reach is mapped — rank S.'],
    ]);
    return;
  }
}
