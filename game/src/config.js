// FARLIGHT — Survey of the Veridian Reach
// config.js — every tuning number and every named place in the sector.
// One job: hold the fiction and the balance in one readable place.

export const CONFIG = {
  worldRadius: 4200, // playable sector, in world units, from the star
  starRadius: 220,
  innerDangerRadius: 620, // heat shimmer zone around the star
  cameraZoom: 0.62,
  shipAccel: 300, // thrust acceleration, units / s^2
  shipMaxSpeed: 560,
  shipDrag: 0.1, // gentle damping so drift settles but never feels glued
  shipRadius: 16,
  brakePower: 420, // Space brake deceleration
  fuelMax: 100,
  fuelBurnPerSecond: 5.5, // full thrust
  fuelScoopPerSecond: 3.0, // Helium-3 scooping at Zephyr
  hullMax: 100,
  asteroidHitDamage: 7,
  flareInnerDamage: 14, // total hull lost in a flare inside the inner zone
  flareWarningSeconds: 8,
  flareDurationSeconds: 6,
  flareEverySeconds: 95,
  surveySeconds: 2.4, // how long a scan takes once in range
  surveyRange: 300, // distance from a planet centre that allows a survey
  siteRange: 260, // distance that allows a site survey
  dockRange: 230, // distance that allows docking at Orion Gate
  mineRange: 110, // distance that allows mining an asteroid
  mineSeconds: 1.2,
  mineCredits: 8,
  scienceToWin: 100,
  rescueCost: 50, // credits for a rescue drone refuel
  rescueFuel: 30,
  repairCost: 40,
  rankTimes: { S: 600, A: 900, B: 1320 }, // mission seconds for each rank
  asteroidCount: 90,
  asteroidBeltInner: 2350,
  asteroidBeltOuter: 2780,
};

// Every planet in the Reach: its fiction, its look, its survey reward.
// Radii are orbital distances from the star; angles are seeded at runtime.
export const PLANETS = [
  {
    id: 'ember', name: 'Ember', kind: 'Lava World',
    orbitRadius: 700, size: 62, science: 14, credits: 90,
    resource: 'Obsidian Glass',
    palette: ['#ff5a1f', '#b3200e', '#ff9a3d', '#3a0d05'],
    blurb: 'Rivers of molten glass under a sulphur sky. The survey drone reads a lattice no volcano should grow.',
  },
  {
    id: 'thalassa', name: 'Thalassa', kind: 'Ocean World',
    orbitRadius: 1150, size: 84, science: 14, credits: 110,
    resource: 'Abyssal Samples',
    palette: ['#1e6fd9', '#0a3d7a', '#5ec8e8', '#062544'],
    blurb: 'One ocean, no land, and something large moving under the ice shelf at the pole.',
  },
  {
    id: 'verdant', name: 'Verdant', kind: 'Jungle World',
    orbitRadius: 1600, size: 92, science: 14, credits: 100,
    resource: 'Xenospore Blooms',
    palette: ['#3fae4a', '#14632a', '#a8e063', '#0a2e12'],
    blurb: 'A canopy that breathes in rhythm. Spore clouds drift in patterns that almost spell.',
  },
  {
    id: 'kharos', name: 'Kharos', kind: 'Desert World',
    orbitRadius: 2050, size: 78, science: 16, credits: 130,
    resource: 'Relic Shards',
    palette: ['#d9a441', '#8a5a1d', '#f2d492', '#4a2c08'],
    blurb: 'Buried arches, older than the Reach itself. The shards hum when the sun sets.',
  },
  {
    id: 'glacies', name: 'Glacies', kind: 'Ice World',
    orbitRadius: 2500, size: 70, science: 14, credits: 90,
    resource: 'Deep Ice Cores',
    palette: ['#bfe8ff', '#5a9ec9', '#ffffff', '#1d4258'],
    blurb: 'Kilometres of blue ice. The cores hold bubbles of air from a warmer age.',
  },
  {
    id: 'zephyr', name: 'Zephyr', kind: 'Gas Giant',
    orbitRadius: 3000, size: 150, science: 14, credits: 80,
    resource: 'Helium-3',
    palette: ['#e8b06a', '#a06a2e', '#f7e0a8', '#5e3a12'],
    blurb: 'Banded storms wider than worlds. Scoop the upper clouds for Helium-3 — and mind the winds.',
    scoopable: true,
  },
  {
    id: 'nadir', name: 'Nadir', kind: 'Rogue World',
    orbitRadius: 3600, size: 60, science: 18, credits: 150,
    resource: 'The Signal',
    palette: ['#8a7bd8', '#3d2d7a', '#c9b8ff', '#17103a'],
    blurb: 'It should not be here. A dead world broadcasting a welcome in no language we know.',
  },
];

// Named sites that are not planets: the station, the derelict, the anomalies.
export const STATION = {
  id: 'orion-gate', name: 'Orion Gate', kind: 'Home Station',
  orbitRadius: 900, size: 46,
  blurb: 'Your home berth. Dock to refuel and patch the hull.',
};

export const DERELICT = {
  id: 'wayfarer-9', name: 'Wayfarer-9', kind: 'Derelict Station',
  orbitRadius: 1900, size: 40, science: 8, credits: 80,
  resource: 'Salvage Manifest',
  blurb: 'A colony ship, silent for forty years. Her logs end mid-sentence — but her cargo holds.',
};

export const ANOMALY_NAMES = [
  { name: 'The Choir', science: 15, credits: 60, resource: 'Harmonic Artifact',
    blurb: 'A floating lattice singing in chords. It answers every scan with a new harmony.' },
  { name: 'Comet Vessa', science: 10, credits: 40, resource: 'Comet Ice',
    blurb: 'A bright comet, rich in water ice. Crack it open and the tanks fill themselves.' },
  { name: 'The Hollow', science: 15, credits: 60, resource: 'Dark Survey',
    blurb: 'A patch of sky where the stars go quiet. The instruments insist nothing is there.' },
];

export const SHIP_NAME = 'Farlight';
export const CAPTAIN_NAME = 'Captain Mara Venn';
export const SECTOR_NAME = 'the Veridian Reach';
export const MISSION_BRIEF =
  'Chart every world of the Veridian Reach. Survey planets, salvage the derelict, ' +
  'and chase the anomalies — reach 100 Science and the sector is yours.';
