// render.js — everything the player sees of the sector, drawn on one canvas.
// One job: make space, planets and the ship read as places at a glance.

import { CONFIG } from './config.js';
import { bodyPosition } from './world.js';

// The camera follows the ship; world units become screen pixels through it.
export function createCamera() {
  return { x: 0, y: 0, zoom: CONFIG.cameraZoom };
}

export function worldToScreen(camera, canvas, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + canvas.width / 2,
    y: (wy - camera.y) * camera.zoom + canvas.height / 2,
  };
}

export function screenToWorld(camera, canvas, sx, sy) {
  return {
    x: (sx - canvas.width / 2) / camera.zoom + camera.x,
    y: (sy - canvas.height / 2) / camera.zoom + camera.y,
  };
}

// Labels stay on the canvas: clamp them inside the frame so a world at the
// edge never leaves half a word hanging off the screen. A label is skipped
// outright when its world is off-screen — a floating name with no world
// under it is worse than none. Labels also stay below the top bar (y >= 78).
function labelPosition(canvas, anchorX, anchorY, labelX, labelY) {
  if (anchorX < 0 || anchorX > canvas.width || anchorY < 0 || anchorY > canvas.height) return null;
  return {
    x: Math.max(120, Math.min(canvas.width - 120, labelX)),
    y: Math.max(88, Math.min(canvas.height - 10, labelY)),
  };
}

function drawStarfield(ctx, camera, canvas, sector, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const star of sector.starfield) {
    const depth = 0.25 + star.layer * 0.25;
    const sx = (((star.x - camera.x * depth) % 2400) + 2400) % 2400 - 600;
    const sy = (((star.y - camera.y * depth) % 1600) + 1600) % 1600 - 400;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 2 + star.twinkle);
    ctx.globalAlpha = twinkle * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#8fa8cc';
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, camera, canvas, time) {
  const pos = worldToScreen(camera, canvas, 0, 0);
  const r = CONFIG.starRadius * camera.zoom;
  const pulse = 1 + 0.03 * Math.sin(time * 1.4);
  const glow = ctx.createRadialGradient(pos.x, pos.y, r * 0.2, pos.x, pos.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 140, 40, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(pos.x - r * 0.25, pos.y - r * 0.25, r * 0.1, pos.x, pos.y, r * pulse);
  body.addColorStop(0, '#fff7d6');
  body.addColorStop(0.55, '#ffc44d');
  body.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 200, 0.9)';
  ctx.font = `600 ${Math.max(11, 13 * camera.zoom + 4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const starLabel = labelPosition(canvas, pos.x, pos.y, pos.x, pos.y + r + 22);
  if (starLabel) ctx.fillText('VERIDIAN', starLabel.x, starLabel.y);
}

function drawPlanet(ctx, camera, canvas, planet, time) {
  const pos = bodyPosition(planet);
  const screen = worldToScreen(camera, canvas, pos.x, pos.y);
  const r = planet.size * camera.zoom;
  if (screen.x < -r - 80 || screen.x > canvas.width + r + 80 || screen.y < -r - 80 || screen.y > canvas.height + r + 80) {
    return;
  }
  const [light, dark, accent, deep] = planet.palette;
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(screen.x, screen.y, r * 0.7, screen.x, screen.y, r * 1.45);
  halo.addColorStop(0, `${accent}33`);
  halo.addColorStop(1, `${accent}00`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  // Body: light from the star side.
  const body = ctx.createRadialGradient(
    screen.x - r * 0.4, screen.y - r * 0.4, r * 0.1, screen.x, screen.y, r,
  );
  body.addColorStop(0, light);
  body.addColorStop(0.6, dark);
  body.addColorStop(1, deep);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: craters and bands.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (const crater of planet.craters) {
    const cx = screen.x + Math.cos(crater.a) * crater.d * r;
    const cy = screen.y + Math.sin(crater.a) * crater.d * r;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.id === 'zephyr') {
    // Gas giant bands and ring.
    ctx.strokeStyle = 'rgba(247, 224, 168, 0.5)';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    ctx.ellipse(screen.x, screen.y, r * 1.7, r * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 176, 106, 0.35)';
    ctx.lineWidth = Math.max(3, r * 0.12);
    for (const band of [-0.4, 0.1, 0.45]) {
      ctx.beginPath();
      ctx.moveTo(screen.x - r * 0.95, screen.y + band * r);
      ctx.quadraticCurveTo(screen.x, screen.y + (band + 0.18) * r, screen.x + r * 0.95, screen.y + band * r);
      ctx.stroke();
    }
  }
  if (planet.id === 'nadir') {
    // The rogue world shimmers: a faint violet pulse.
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
    ctx.strokeStyle = `rgba(201, 184, 255, ${0.25 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, r + 8 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Surveyed worlds wear a small green check in their label.
  ctx.font = `600 ${Math.max(12, 14 * camera.zoom + 4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.surveyed ? '#7dffa8' : '#e8f1ff';
  const mark = planet.surveyed ? ' ✓' : '';
  const nameLabel = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 20);
  if (nameLabel) ctx.fillText(`${planet.name}${mark}`, nameLabel.x, nameLabel.y);
  ctx.font = `${Math.max(10, 11 * camera.zoom + 3)}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(190, 210, 235, 0.75)';
  const kindLabel = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 36);
  if (kindLabel) ctx.fillText(planet.kind, kindLabel.x, kindLabel.y);
  if (planet.surveyRangeRing) {
    ctx.strokeStyle = 'rgba(125, 255, 168, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, CONFIG.surveyRange * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, camera, canvas, station) {
  const pos = bodyPosition(station);
  const screen = worldToScreen(camera, canvas, pos.x, pos.y);
  const r = station.size * camera.zoom;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(station.angle * 0.5);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#1c2f4a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c4a6e';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillRect(-r * 0.08, -r * 1.15, r * 0.16, r * 0.7);
  }
  ctx.restore();
  ctx.font = `600 ${Math.max(12, 14 * camera.zoom + 4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bfe3ff';
  const stationLabel = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 20);
  if (stationLabel) ctx.fillText('ORION GATE', stationLabel.x, stationLabel.y);
  ctx.font = `${Math.max(10, 11 * camera.zoom + 3)}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(160, 200, 240, 0.75)';
  const stationSub = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 36);
  if (stationSub) ctx.fillText('Home Station — dock to refuel', stationSub.x, stationSub.y);
}

function drawDerelict(ctx, camera, canvas, derelict, time) {
  const pos = bodyPosition(derelict);
  const screen = worldToScreen(camera, canvas, pos.x, pos.y);
  const r = derelict.size * camera.zoom;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(Math.sin(time * 0.4) * 0.15);
  ctx.fillStyle = derelict.surveyed ? '#3d5a3a' : '#5a4632';
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.3);
  ctx.lineTo(r * 0.6, -r * 0.3);
  ctx.lineTo(r, 0);
  ctx.lineTo(r * 0.6, r * 0.3);
  ctx.lineTo(-r, r * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.font = `600 ${Math.max(12, 14 * camera.zoom + 4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = derelict.surveyed ? '#7dffa8' : '#f2d492';
  const derelictLabel = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 20);
  if (derelictLabel) ctx.fillText(`Wayfarer-9${derelict.surveyed ? ' ✓' : ''}`, derelictLabel.x, derelictLabel.y);
}

function drawAnomaly(ctx, camera, canvas, anomaly, time) {
  const pos = bodyPosition(anomaly);
  const screen = worldToScreen(camera, canvas, pos.x, pos.y);
  const r = anomaly.size * camera.zoom;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3 + anomaly.pulse);
  ctx.strokeStyle = `rgba(201, 184, 255, ${0.4 + pulse * 0.5})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, r * (0.9 + pulse * 0.5), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(160, 130, 255, ${0.5 + pulse * 0.4})`;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `600 ${Math.max(11, 13 * camera.zoom + 3)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = anomaly.surveyed ? '#7dffa8' : '#d9ccff';
  const anomalyLabel = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 22);
  if (anomalyLabel) ctx.fillText(`${anomaly.name}${anomaly.surveyed ? ' ✓' : ''}`, anomalyLabel.x, anomalyLabel.y);
  ctx.font = `${Math.max(10, 11 * camera.zoom + 3)}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(200, 180, 255, 0.75)';
  const anomalySub = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y + r + 38);
  if (anomalySub) ctx.fillText('Unknown Signal', anomalySub.x, anomalySub.y);
}

function drawAsteroids(ctx, camera, canvas, sector) {
  ctx.fillStyle = '#8b93a3';
  ctx.strokeStyle = '#5d6575';
  ctx.lineWidth = 1;
  for (const rock of sector.asteroids) {
    if (rock.mined) continue;
    const pos = bodyPosition(rock);
    const screen = worldToScreen(camera, canvas, pos.x, pos.y);
    const r = rock.size * camera.zoom;
    if (screen.x < -r - 20 || screen.x > canvas.width + r + 20 || screen.y < -r - 20 || screen.y > canvas.height + r + 20) continue;
    ctx.beginPath();
    for (let i = 0; i < rock.vertices.length; i++) {
      const a = (i / rock.vertices.length) * Math.PI * 2 + rock.rotation;
      const rr = r * rock.vertices[i];
      const px = screen.x + Math.cos(a) * rr;
      const py = screen.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawShip(ctx, camera, canvas, ship, time) {
  const screen = worldToScreen(camera, canvas, ship.x, ship.y);
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(ship.angle); // the hull is drawn nose-up; angle already points along travel
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flicker = 0.8 + Math.random() * 0.5;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + 26 * flicker);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 40, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + 26 * flicker);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // The hull: a slim survey skiff silhouette.
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#7fa8cc';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 10);
  ctx.lineTo(5, 6);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit and stripe.
  ctx.fillStyle = '#35c8e8';
  ctx.beginPath();
  ctx.arc(0, -6, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3d';
  ctx.fillRect(-5, 2, 10, 2.4);
  ctx.restore();
  // Thrust particles behind the ship.
  for (const p of ship.thrustParticles) {
    const ps = worldToScreen(camera, canvas, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(ps.x, ps.y, p.size * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWaypoint(ctx, camera, canvas, ship) {
  if (!ship.waypoint) return;
  const target = ship.waypoint.target
    ? bodyPosition(ship.waypoint.target)
    : ship.waypoint;
  const from = worldToScreen(camera, canvas, ship.x, ship.y);
  const to = worldToScreen(camera, canvas, target.x, target.y);
  ctx.strokeStyle = 'rgba(125, 255, 168, 0.65)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(to.x, to.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(to.x, to.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#7dffa8';
  ctx.fill();
}

function drawScanRing(ctx, camera, canvas, scan) {
  if (!scan) return;
  const pos = bodyPosition(scan.target);
  const screen = worldToScreen(camera, canvas, pos.x, pos.y);
  const r = (scan.target.size + 26) * camera.zoom;
  ctx.strokeStyle = 'rgba(125, 255, 168, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * scan.progress);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 255, 168, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `600 15px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dffa8';
  const scanLabel = labelPosition(canvas, screen.x, screen.y, screen.x, screen.y - r - 12);
  if (scanLabel) ctx.fillText(`SURVEYING ${scan.target.name.toUpperCase()} — ${Math.round(scan.progress * 100)}%`, scanLabel.x, scanLabel.y);
}

function drawFloatingTexts(ctx, camera, canvas, texts) {
  ctx.textAlign = 'center';
  for (const text of texts) {
    const screen = worldToScreen(camera, canvas, text.x, text.y);
    ctx.globalAlpha = Math.max(0, text.life / text.maxLife);
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, screen.x, screen.y);
  }
  ctx.globalAlpha = 1;
}

function drawFlareVignette(ctx, canvas, flare) {
  if (!flare || !flare.active) return;
  const g = ctx.createRadialGradient(
    canvas.width / 2, canvas.height / 2, canvas.height * 0.3,
    canvas.width / 2, canvas.height / 2, canvas.height * 0.75,
  );
  g.addColorStop(0, 'rgba(255, 80, 30, 0)');
  g.addColorStop(1, 'rgba(255, 80, 30, 0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// The whole frame: starfield, star, belt, planets, sites, ship, effects.
export function renderWorld(ctx, camera, canvas, sector, ship, scan, floatingTexts, flare, time) {
  ctx.save();
  if (ship.shake > 0) {
    const mag = ship.shake * 6;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawStarfield(ctx, camera, canvas, sector, time);
  drawStar(ctx, camera, canvas, time);
  drawAsteroids(ctx, camera, canvas, sector);
  for (const planet of sector.planets) drawPlanet(ctx, camera, canvas, planet, time);
  drawStation(ctx, camera, canvas, sector.station);
  drawDerelict(ctx, camera, canvas, sector.derelict, time);
  for (const anomaly of sector.anomalies) drawAnomaly(ctx, camera, canvas, anomaly, time);
  drawWaypoint(ctx, camera, canvas, ship);
  drawShip(ctx, camera, canvas, ship, time);
  drawScanRing(ctx, camera, canvas, scan);
  drawFloatingTexts(ctx, camera, canvas, floatingTexts);
  ctx.restore();
  drawFlareVignette(ctx, canvas, flare);
}
