// world.js — builds the sector: star, planets on orbits, station, derelict,
// anomalies and the asteroid belt. One job: turn a seed into a place.

import { CONFIG, PLANETS, STATION, DERELICT, ANOMALY_NAMES } from './config.js';
import { mulberry32 } from './random.js';

export function createSector(seed) {
  const rng = mulberry32(seed);
  const twoPi = Math.PI * 2;

  // Planets: fixed fiction, seeded starting angles, slow orbital drift.
  const planets = PLANETS.map((def, index) => {
    const angle = (index / PLANETS.length) * twoPi + rng() * 0.7;
    const orbitSpeed = (0.008 + rng() * 0.01) * (index % 2 === 0 ? 1 : -1);
    return {
      ...def,
      angle,
      orbitSpeed,
      surveyed: false,
      // A few seeded surface marks so each world reads as a place.
      craters: Array.from({ length: 7 }, () => ({
        a: rng() * twoPi,
        d: rng() * 0.55,
        r: 0.06 + rng() * 0.1,
      })),
    };
  });

  const stationAngle = rng() * twoPi;
  const station = {
    ...STATION,
    angle: stationAngle,
    orbitSpeed: 0.02,
  };

  const derelictAngle = rng() * twoPi;
  const derelict = {
    ...DERELICT,
    angle: derelictAngle,
    orbitSpeed: -0.012,
    surveyed: false,
  };

  const anomalies = ANOMALY_NAMES.map((def, index) => {
    const angle = rng() * twoPi;
    const orbitRadius = 1300 + rng() * 2100;
    return {
      ...def,
      id: `anomaly-${index}`,
      kind: 'Anomaly',
      orbitRadius,
      size: 34,
      angle,
      orbitSpeed: 0.008 + rng() * 0.008,
      surveyed: false,
      pulse: rng() * twoPi,
    };
  });

  // The asteroid belt: drifting rocks between Glacies and Zephyr.
  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidCount; i++) {
    const angle = rng() * twoPi;
    const orbitRadius = CONFIG.asteroidBeltInner + rng() * (CONFIG.asteroidBeltOuter - CONFIG.asteroidBeltInner);
    asteroids.push({
      angle,
      orbitRadius,
      orbitSpeed: 0.015 + rng() * 0.015,
      size: 10 + rng() * 22,
      spin: (rng() - 0.5) * 1.2,
      rotation: rng() * twoPi,
      mined: false,
      vertices: Array.from({ length: 7 }, () => 0.7 + rng() * 0.5),
    });
  }

  // Three layers of background stars for parallax.
  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i++) {
      starfield.push({
        x: (rng() - 0.5) * CONFIG.worldRadius * 2,
        y: (rng() - 0.5) * CONFIG.worldRadius * 2,
        layer,
        size: 0.6 + rng() * 1.6,
        twinkle: rng() * twoPi,
      });
    }
  }

  return {
    seed,
    planets,
    station,
    derelict,
    anomalies,
    asteroids,
    starfield,
    time: 0, // orbital clock, seconds
  };
}

// Advance every orbit by dt seconds.
export function advanceSector(sector, dt) {
  sector.time += dt;
  const step = (body) => { body.angle += body.orbitSpeed * dt; };
  sector.planets.forEach(step);
  step(sector.station);
  step(sector.derelict);
  sector.anomalies.forEach(step);
  sector.asteroids.forEach((rock) => {
    rock.angle += rock.orbitSpeed * dt;
    rock.rotation += rock.spin * dt;
  });
}

// World position of a body that orbits the star.
export function bodyPosition(body) {
  return {
    x: Math.cos(body.angle) * body.orbitRadius,
    y: Math.sin(body.angle) * body.orbitRadius,
  };
}

// Every surveyable target in the sector, planets first.
export function surveyTargets(sector) {
  return [...sector.planets, sector.derelict, ...sector.anomalies];
}

export function surveyedCount(sector) {
  const planets = sector.planets.filter((p) => p.surveyed).length;
  const sites = (sector.derelict.surveyed ? 1 : 0) + sector.anomalies.filter((a) => a.surveyed).length;
  return { planets, sites, total: planets + sites };
}
