// log.js — the captain's log: every discovery, stamped with mission time.
// One job: remember what was found, and show it back in order.

export function createLog() {
  return { entries: [] };
}

export function formatMissionTime(seconds) {
  const total = Math.floor(seconds);
  const sol = Math.floor(total / 360) + 1;
  const within = total % 360;
  const hh = String(Math.floor(within / 60)).padStart(2, '0');
  const mm = String(Math.floor((within % 60) / 6) * 6).padStart(2, '0');
  return `Sol ${sol} ${hh}:${mm}`;
}

export function addLogEntry(log, missionSeconds, title, detail) {
  log.entries.unshift({
    time: formatMissionTime(missionSeconds),
    title,
    detail,
  });
  if (log.entries.length > 30) log.entries.length = 30;
  return log.entries[0];
}
