// ship.js — the survey skiff Farlight: thrust, drift, fuel, hull, autopilot.
// One job: move the ship like a ship, and keep the cost of moving honest.

import { CONFIG } from './config.js';

export function createShip() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up at launch
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    thrusting: false,
    braking: false,
    waypoint: null, // { x, y } or { target } — a body the pilot clicked
    invulnerableUntil: 0,
    thrustParticles: [],
    shake: 0,
  };
}

// Put the ship beside the home station at the start of a run.
export function launchShip(ship, sector) {
  const station = sector.station;
  const sx = Math.cos(station.angle) * station.orbitRadius;
  const sy = Math.sin(station.angle) * station.orbitRadius;
  ship.x = sx + 140;
  ship.y = sy + 60;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.atan2(sy - ship.y, sx - ship.x) + Math.PI / 2;
  ship.fuel = CONFIG.fuelMax;
  ship.hull = CONFIG.hullMax;
  ship.waypoint = null;
}

function burnFuel(ship, dt) {
  ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
}

// Manual thrust in one of the four directions, relative to the screen.
export function applyThrust(ship, dx, dy, dt) {
  if (ship.fuel <= 0) return false;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return false;
  const nx = dx / len;
  const ny = dy / len;
  ship.vx += nx * CONFIG.shipAccel * dt;
  ship.vy += ny * CONFIG.shipAccel * dt;
  ship.angle = Math.atan2(ny, nx) + Math.PI / 2;
  ship.thrusting = true;
  burnFuel(ship, dt);
  return true;
}

// Steer toward the waypoint and burn until close, then cut the engines.
export function followWaypoint(ship, dt) {
  if (!ship.waypoint) return false;
  const target = ship.waypoint.target
    ? { x: Math.cos(ship.waypoint.target.angle) * ship.waypoint.target.orbitRadius,
        y: Math.sin(ship.waypoint.target.angle) * ship.waypoint.target.orbitRadius }
    : ship.waypoint;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 120) {
    ship.waypoint = null;
    return false;
  }
  // Slow down as we arrive, so the ship does not overshoot and circle.
  const speed = Math.hypot(ship.vx, ship.vy);
  const want = Math.min(CONFIG.shipMaxSpeed, dist * 0.9);
  if (speed < want && ship.fuel > 0) {
    applyThrust(ship, dx / dist, dy / dist, dt);
    return true;
  }
  return false;
}

// The brake: kill drift fast, at no fuel cost.
export function applyBrake(ship, dt) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 5) {
    ship.vx = 0;
    ship.vy = 0;
    return;
  }
  const decel = CONFIG.brakePower * dt;
  const scale = Math.max(0, (speed - decel) / speed);
  ship.vx *= scale;
  ship.vy *= scale;
  ship.braking = true;
}

export function integrateShip(ship, dt) {
  // Mild drag so a long drift settles; drift itself stays visible.
  const drag = Math.max(0, 1 - CONFIG.shipDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector has an edge: the star's gravity turns the ship back gently.
  const r = Math.hypot(ship.x, ship.y);
  const limit = CONFIG.worldRadius + 300;
  if (r > limit) {
    ship.x = (ship.x / r) * limit;
    ship.y = (ship.y / r) * limit;
    ship.vx *= -0.3;
    ship.vy *= -0.3;
  }
  ship.thrusting = false;
  ship.braking = false;
  ship.shake = Math.max(0, ship.shake - dt * 3);
}

// Engine exhaust particles, spawned while thrusting.
export function spawnThrustParticles(ship, dt, count) {
  for (let i = 0; i < count; i++) {
    const back = ship.angle + Math.PI;
    const spread = (Math.random() - 0.5) * 0.9;
    const speed = 120 + Math.random() * 140;
    ship.thrustParticles.push({
      x: ship.x + Math.cos(back + spread) * 14,
      y: ship.y + Math.sin(back + spread) * 14,
      vx: Math.cos(back + spread) * speed - ship.vx * 0.4,
      vy: Math.sin(back + spread) * speed - ship.vy * 0.4,
      life: 0.35 + Math.random() * 0.3,
      maxLife: 0.65,
      size: 2 + Math.random() * 3,
    });
  }
  if (ship.thrustParticles.length > 220) {
    ship.thrustParticles.splice(0, ship.thrustParticles.length - 220);
  }
}

export function updateThrustParticles(ship, dt) {
  for (const p of ship.thrustParticles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  ship.thrustParticles = ship.thrustParticles.filter((p) => p.life > 0);
}

export function damageHull(ship, amount, nowSeconds) {
  if (nowSeconds < ship.invulnerableUntil) return 0;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerableUntil = nowSeconds + 0.8;
  ship.shake = 1;
  return amount;
}

export function refuelShip(ship, amount) {
  ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + amount);
}

export function repairShip(ship, amount) {
  ship.hull = Math.min(CONFIG.hullMax, ship.hull + amount);
}
