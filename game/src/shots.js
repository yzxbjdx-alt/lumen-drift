// shots.js — one job: the four staged poses the screenshots are taken
// from. Each pose sets the same state a real player could reach, then the
// game renders it frozen, so a headless browser captures a true frame of
// the game — never a mock-up. Names match shots.json.

import { bodyPosition, bodyById } from './system.js';
import { addLog } from './log.js';

// Shared opening entries, so the log reads like a real mission.
function openLog(state) {
  addLog(state.log, 'Departed Haven Station. The Reach is open.', state.time, state.solSeconds);
}

function placeShipNear(state, bodyId, offsetX, offsetY, heading) {
  const body = bodyById(bodyId);
  const p = bodyPosition(body, state.time);
  state.ship.x = p.x + offsetX;
  state.ship.y = p.y + offsetY;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.heading = heading;
}

export function applyShot(state, name) {
  state.mode = 'play';
  state.frozen = true; // render this frame as-is; no live clock in a shot
  state.time = 150; // fixed mission time, so orbits sit still for the shot
  state.animTime = 12.4; // fixed animation phase for flame and pulse
  state.log.entries.length = 0;
  state.collected.clear();
  state.data = 0;
  state.relics = 0;
  state.ship.targetId = null;
  state.ship.waypoint = null;
  state.scanPulse = null;
  state.banner = null;

  if (name === 'start') {
    // Cover pose: the game itself, just launched — ship, station, star and
    // the first world in one frame. (The title screen still opens on a
    // plain load; it just is not the cover.)
    state.mode = 'play';
    state.ship.fuel = 100;
    placeShipNear(state, 'haven', 150, 40, Math.PI / 2);
    openLog(state);
    state.banner = 'Departed Haven Station. The Reach is open.';
    state.nextHint = 'Scan a world, then dock to survey it.';
    return;
  }

  if (name === 'flight') {
    state.ship.fuel = 71;
    state.data = 40;
    state.collected.add('ember-1');
    state.collected.add('ember-2');
    placeShipNear(state, 'thale', -620, -260, 0.5);
    state.ship.vx = 260;
    state.ship.vy = 105;
    state.speed = 281;
    state.ship.thrusting = true;
    state.ship.targetId = 'thale';
    openLog(state);
    addLog(state.log, 'Ember surveyed: basalt glass fields, magma vent choir. +50 data.', state.time, state.solSeconds);
    addLog(state.log, 'Autopilot set for Thale. 71% fuel — the long way costs.', state.time, state.solSeconds);
    state.nextHint = 'Reach Thale and dock to survey its seas.';
    return;
  }

  if (name === 'discovery') {
    state.ship.fuel = 54;
    state.data = 130;
    for (const id of ['ember-1', 'ember-2', 'thale-1', 'thale-2', 'vireo-1']) state.collected.add(id);
    state.relics = 1;
    placeShipNear(state, 'vireo', -180, -140, 0.9);
    state.ship.vx = 40;
    state.ship.vy = 18;
    state.speed = 44;
    state.scanPulse = { t: 0.7, range: 780 };
    openLog(state);
    addLog(state.log, 'Ember surveyed: basalt glass fields, magma vent choir. +50 data.', state.time, state.solSeconds);
    addLog(state.log, 'Thale surveyed: tide-locked seas. A drowned arch — a RELIC. +60 data.', state.time, state.solSeconds, 'relic');
    addLog(state.log, 'Vireo canopy surveyed. +20 data.', state.time, state.solSeconds);
    addLog(state.log, 'Signal from Vireo: Spore lanterns — dock to collect it.', state.time, state.solSeconds);
    state.banner = 'Signal from Vireo: Spore lanterns — dock to collect it.';
    state.nextHint = 'Dock at Vireo to collect the spore lanterns.';
    return;
  }

  if (name === 'docked') {
    // Later mission time, so Ember has orbited clear of the log panel
    // and the objective line.
    state.time = 340;
    state.ship.fuel = 100;
    state.data = 210;
    for (const id of ['ember-1', 'ember-2', 'thale-1', 'thale-2', 'vireo-1', 'vireo-2', 'sable-1', 'karga-1']) {
      state.collected.add(id);
    }
    state.relics = 2;
    placeShipNear(state, 'haven', 150, 40, Math.PI / 2);
    state.dockedAt = 'haven';
    openLog(state);
    addLog(state.log, 'Ember surveyed: basalt glass fields, magma vent choir. +50 data.', state.time, state.solSeconds);
    addLog(state.log, 'Thale surveyed: tide-locked seas. A drowned arch — a RELIC. +60 data.', state.time, state.solSeconds, 'relic');
    addLog(state.log, 'Vireo surveyed: canopy sea, spore lanterns. +50 data.', state.time, state.solSeconds);
    addLog(state.log, 'Sable surveyed: singing dunes. +20 data.', state.time, state.solSeconds);
    addLog(state.log, 'Karga surveyed: warm ice. +30 data.', state.time, state.solSeconds);
    addLog(state.log, 'Docked at Haven Station. Tanks refuelled to 100%.', state.time, state.solSeconds);
    addLog(state.log, 'Half the Reach mapped. Nyx waits at the far edge.', state.time, state.solSeconds);
    state.banner = 'Docked at Haven Station. Tanks refuelled to 100%.';
    state.nextHint = 'Push outward — Nyx and Relay K-7 still wait.';
    return;
  }

  // Unknown shot name: fall back to the opening pose.
  state.ship.fuel = 100;
  placeShipNear(state, 'haven', 150, 40, Math.PI / 2);
  openLog(state);
}
