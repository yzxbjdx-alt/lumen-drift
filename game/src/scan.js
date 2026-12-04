// scan.js — one job: the verbs that make exploring pay. Scanning answers
// with a pulse, docking collects a finding, and the rescue tug saves a
// ship that ran dry. Each function takes the shared game state and the
// sound effects, and returns a short message for the banner.

import { BODIES, SYSTEM, bodyPosition, nextFinding } from './system.js';

export function nearestBody(ship, time) {
  let best = null;
  let bestDist = Infinity;
  for (const body of BODIES) {
    const p = bodyPosition(body, time);
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - body.radius;
    if (d < bestDist) {
      bestDist = d;
      best = { body, pos: p, dist: d };
    }
  }
  return best;
}

// Fire the scanner: a pulse that answers with what is in range, and a
// signal when a world is close enough to read. Costs a little fuel.
export function tryScan(state, sfx) {
  if (state.scanCooldown > 0) return null;
  if (state.ship.fuel < 2) return 'Scanner needs fuel.';
  state.ship.fuel -= 2;
  state.scanCooldown = 3;
  state.scanPulse = { t: 0, range: SYSTEM.scanRange };
  sfx.ping();
  const near = nearestBody(state.ship, state.time);
  if (near && near.dist < SYSTEM.signalRange) {
    const finding = nextFinding(near.body, state.collected);
    if (finding) {
      return `Signal from ${near.body.name}: ${finding.title} — dock to collect it.`;
    }
    return `${near.body.name} is fully surveyed. Nothing new on the scope.`;
  }
  const inRange = BODIES.filter((b) => {
    const p = bodyPosition(b, state.time);
    return Math.hypot(p.x - state.ship.x, p.y - state.ship.y) < SYSTEM.scanRange + b.radius;
  });
  if (inRange.length === 0) return 'Scan complete. Empty space — nothing in range.';
  return `Scan complete. ${inRange.map((b) => b.name).join(', ')} in range.`;
}

// Dock with the nearest body: collect its next finding, or refuel at Haven.
export function tryDock(state, sfx) {
  const near = nearestBody(state.ship, state.time);
  if (!near || near.dist > SYSTEM.dockRange) {
    return 'Too far to dock. Fly closer to a world or a station.';
  }
  const body = near.body;
  if (body.id === 'haven') {
    if (state.ship.fuel >= 99.5) return 'Tanks already full.';
    state.ship.fuel = 100;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.dockedAt = 'haven';
    sfx.dock();
    return 'Docked at Haven Station. Tanks refuelled to 100%.';
  }
  const finding = nextFinding(body, state.collected);
  if (!finding) return `${body.name} holds nothing new — already surveyed.`;
  state.collected.add(finding.id);
  state.data += finding.data;
  if (finding.relic) state.relics += 1;
  state.ship.vx *= 0.2;
  state.ship.vy *= 0.2;
  state.dockedAt = body.id;
  sfx.discover();
  if (state.collected.size >= state.totalFindings) {
    state.complete = true;
  }
  return finding.relic
    ? `RELIC — ${finding.title}: ${finding.text}`
    : `${finding.title}: ${finding.text}`;
}

// Out of fuel and far from home: the tug tows the skiff back to Haven for
// a share of the survey data. Takes a few seconds, then the ship is back.
export function tryBeacon(state, sfx) {
  if (state.rescueAt !== null) return 'Rescue tug already on its way.';
  if (state.ship.fuel > 0) return 'Tanks are not empty — the tug only flies for a dry ship.';
  const cost = Math.min(15, state.data);
  state.data -= cost;
  state.rescueAt = state.time + 3;
  state.rescueCost = cost;
  sfx.beacon();
  return `Distress beacon lit. The tug is coming — ${cost} survey data for the tow.`;
}

// Finish a rescue once its timer runs out.
export function finishRescue(state) {
  const haven = BODIES.find((b) => b.id === 'haven');
  const p = bodyPosition(haven, state.time);
  state.ship.x = p.x + haven.radius + 90;
  state.ship.y = p.y;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.fuel = 60;
  state.ship.targetId = null;
  state.ship.waypoint = null;
  state.rescueAt = null;
  state.dockedAt = null;
  return `Tug delivered you to Haven Station. Tanks at 60%.`;
}
