// hud.js — the cockpit panels around the canvas: status bars, counters,
// objectives and the discovery log. One job: keep the fiction readable.

import { CONFIG } from './config.js';
import { formatMissionTime } from './log.js';

export function createHudElements() {
  const $ = (id) => document.getElementById(id);
  return {
    fuelBar: $('fuel-bar'),
    fuelText: $('fuel-text'),
    hullBar: $('hull-bar'),
    hullText: $('hull-text'),
    creditsText: $('credits-text'),
    scienceText: $('science-text'),
    scienceBar: $('science-bar'),
    timeText: $('time-text'),
    objectiveText: $('objective-text'),
    logList: $('log-list'),
    prompt: $('prompt'),
    banner: $('banner'),
    flareWarning: $('flare-warning'),
    minimap: $('minimap'),
  };
}

function setBar(bar, fraction) {
  if (!bar) return;
  bar.style.width = `${Math.max(0, Math.min(100, fraction * 100))}%`;
  bar.classList.toggle('low', fraction < 0.25);
  bar.classList.toggle('critical', fraction < 0.12);
}

export function updateHud(hud, state) {
  const { ship, science, credits, missionSeconds, sector } = state;
  setBar(hud.fuelBar, ship.fuel / CONFIG.fuelMax);
  hud.fuelText.textContent = `${Math.round(ship.fuel)} / ${CONFIG.fuelMax}`;
  setBar(hud.hullBar, ship.hull / CONFIG.hullMax);
  hud.hullText.textContent = `${Math.round(ship.hull)} / ${CONFIG.hullMax}`;
  hud.creditsText.textContent = `${credits} cr`;
  hud.scienceText.textContent = `${science} / ${CONFIG.scienceToWin} Science`;
  setBar(hud.scienceBar, science / CONFIG.scienceToWin);
  hud.timeText.textContent = formatMissionTime(missionSeconds);
  const surveyed = sector.planets.filter((p) => p.surveyed).length;
  hud.objectiveText.textContent =
    `Survey ${surveyed}/${sector.planets.length} worlds · ` +
    `${sector.derelict.surveyed ? 'Wayfarer-9 salvaged' : 'Wayfarer-9 awaits'} · ` +
    `${sector.anomalies.filter((a) => a.surveyed).length}/${sector.anomalies.length} anomalies`;
}

// The right-hand log panel, newest first.
export function renderLog(hud, log) {
  if (!hud.logList) return;
  hud.logList.innerHTML = log.entries
    .slice(0, 8)
    .map((entry) => (
      `<div class="log-entry"><span class="log-time">${entry.time}</span>` +
      `<strong>${entry.title}</strong><span>${entry.detail}</span></div>`
    ))
    .join('');
}

// The context line under the canvas: what E does right now.
export function setPrompt(hud, text) {
  if (hud.prompt) hud.prompt.textContent = text;
}

// A big centre banner for a discovery, fading on its own.
let bannerTimer = 0;
export function showBanner(hud, title, detail) {
  if (!hud.banner) return;
  hud.banner.innerHTML = `<strong>${title}</strong><span>${detail}</span>`;
  hud.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => hud.banner.classList.remove('show'), 3600);
}

export function setFlareWarning(hud, active, secondsLeft) {
  if (!hud.flareWarning) return;
  hud.flareWarning.classList.toggle('show', active);
  if (active) {
    hud.flareWarning.textContent =
      `⚠ SOLAR FLARE IN ${Math.ceil(secondsLeft)}s — clear the inner system or brace for impact`;
  }
}

// The sector minimap: planets, sites, ship and waypoint at a glance.
export function drawMinimap(hud, sector, ship) {
  const canvas = hud.minimap;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const scale = size / (CONFIG.worldRadius * 2 + 600);
  const toMap = (x, y) => ({
    x: size / 2 + x * scale,
    y: size / 2 + y * scale,
  });
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.fillRect(0, 0, size, size);
  // Star.
  ctx.fillStyle = '#ffc44d';
  const star = toMap(0, 0);
  ctx.beginPath();
  ctx.arc(star.x, star.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Orbits.
  ctx.strokeStyle = 'rgba(120, 150, 200, 0.18)';
  ctx.lineWidth = 1;
  for (const planet of sector.planets) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, planet.orbitRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Planets.
  for (const planet of sector.planets) {
    const p = toMap(Math.cos(planet.angle) * planet.orbitRadius, Math.sin(planet.angle) * planet.orbitRadius);
    ctx.fillStyle = planet.surveyed ? '#7dffa8' : planet.palette[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, planet.surveyed ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Station, derelict, anomalies.
  const dot = (body, color, sizePx) => {
    const p = toMap(Math.cos(body.angle) * body.orbitRadius, Math.sin(body.angle) * body.orbitRadius);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, sizePx, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(sector.station, '#9fd8ff', 3.5);
  dot(sector.derelict, '#f2d492', 3);
  for (const anomaly of sector.anomalies) dot(anomaly, '#c9b8ff', 2.5);
  // Waypoint.
  if (ship.waypoint) {
    const t = ship.waypoint.target
      ? { x: Math.cos(ship.waypoint.target.angle) * ship.waypoint.target.orbitRadius,
          y: Math.sin(ship.waypoint.target.angle) * ship.waypoint.target.orbitRadius }
      : ship.waypoint;
    const p = toMap(t.x, t.y);
    ctx.strokeStyle = '#7dffa8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The ship.
  const s = toMap(ship.x, ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 5);
  ctx.lineTo(s.x + 4, s.y + 4);
  ctx.lineTo(s.x - 4, s.y + 4);
  ctx.closePath();
  ctx.fill();
}
