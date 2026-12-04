// main.js — one job: run the game. It builds the state, reads keyboard and
// mouse, steps the ship, keeps the camera on it, and paints each frame.
// Everything it needs lives in the other src/ files.

import { SYSTEM, BODIES, bodyPosition, totalFindings, totalRelics } from './system.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { createLog, addLog, renderLog, renderHud, currentSol } from './log.js';
import { tryScan, tryDock, tryBeacon, finishRescue } from './scan.js';
import { createSfx } from './audio.js';
import { drawScene } from './render.js';
import { mulberry32, scatterPoints, nebulaBlobs } from './rng.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = createSfx();

// Fixed seed: the same stars and nebula on every load.
const skyRand = mulberry32(20261204);
const stars = scatterPoints(skyRand, 900, 5200);
const nebula = nebulaBlobs(skyRand, 7, 4600);

const els = {
  fuelBar: document.getElementById('fuel-bar'),
  fuelText: document.getElementById('fuel-text'),
  dataText: document.getElementById('data-text'),
  relicText: document.getElementById('relic-text'),
  solText: document.getElementById('sol-text'),
  surveyText: document.getElementById('survey-text'),
  speedText: document.getElementById('speed-text'),
  objectiveText: document.getElementById('objective-text'),
  logPanel: document.getElementById('log-panel'),
  banner: document.getElementById('banner'),
  title: document.getElementById('title-overlay'),
  complete: document.getElementById('complete-overlay'),
  completeScore: document.getElementById('complete-score'),
};

const state = {
  mode: 'title', // title | play
  time: 0,
  animTime: 0,
  frozen: false,
  ship: createShip(),
  log: createLog(),
  collected: new Set(),
  data: 0,
  relics: 0,
  totalFindings: totalFindings(),
  totalRelics: totalRelics(),
  solSeconds: SYSTEM.solSeconds,
  solLimit: SYSTEM.solLimit,
  scanCooldown: 0,
  scanPulse: null,
  banner: null,
  bannerUntil: 0,
  dockedAt: null,
  rescueAt: null,
  rescueCost: 0,
  complete: false,
  speed: 0,
  nextHint: 'Scan a world, then dock to survey it.',
};

const view = { x: state.ship.x, y: state.ship.y, zoom: 0.6, w: 0, h: 0, animTime: 0 };
let overview = false;

const keys = { up: false, down: false, left: false, right: false };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  canvas.style.width = `${view.w}px`;
  canvas.style.height = `${view.h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function showBanner(text, seconds = 4) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
  els.banner.textContent = text;
  els.banner.classList.add('show');
}

function hideBanner() {
  state.banner = null;
  els.banner.classList.remove('show');
}

function startGame() {
  if (state.mode === 'play') return;
  state.mode = 'play';
  els.title.classList.add('hidden');
  if (state.log.entries.length === 0) {
    addLog(state.log, 'Departed Haven Station. The Reach is open.', state.time, state.solSeconds);
  }
}

function nearestUnsurveyedHint() {
  let best = null;
  let bestDist = Infinity;
  for (const body of BODIES) {
    const left = body.findings.filter((f) => !state.collected.has(f.id)).length;
    if (left === 0) continue;
    const p = bodyPosition(body, state.time);
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = { body, left };
    }
  }
  if (!best) return 'Survey complete — the Reach is mapped.';
  return `Survey ${best.body.name} — ${best.left} finding${best.left > 1 ? 's' : ''} left there.`;
}

function doScan() {
  if (state.mode !== 'play') return;
  const msg = tryScan(state, sfx);
  if (msg) showBanner(msg, 4);
}

function doDock() {
  if (state.mode !== 'play') return;
  const before = state.collected.size;
  const msg = tryDock(state, sfx);
  if (msg) {
    const isRelic = msg.startsWith('RELIC');
    addLog(state.log, msg, state.time, state.solSeconds, isRelic ? 'relic' : 'info');
    showBanner(msg, 5);
    renderLog(state.log, els.logPanel);
    if (state.complete) {
      sfx.fanfare();
      const sols = currentSol(state.time, state.solSeconds);
      const score = state.data + state.relics * 50 - Math.round(sols) * 5;
      els.completeScore.textContent = `Survey data ${state.data} · Relics ${state.relics} · ${sols.toFixed(1)} sols · Score ${score}`;
      els.complete.classList.remove('hidden');
    }
  }
}

function doBeacon() {
  if (state.mode !== 'play') return;
  const msg = tryBeacon(state, sfx);
  if (msg) {
    addLog(state.log, msg, state.time, state.solSeconds, 'warn');
    showBanner(msg, 4);
    renderLog(state.log, els.logPanel);
  }
}

// ---- Input: keyboard ----
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] !== undefined) {
    keys[KEYMAP[e.code]] = true;
    state.dockedAt = null;
    e.preventDefault();
  }
  if (e.code === 'Space') {
    doScan();
    e.preventDefault();
  }
  if (e.code === 'KeyE') doDock();
  if (e.code === 'KeyR') doBeacon();
  if (e.code === 'KeyM') toggleView();
  if (e.code === 'Enter' || e.code === 'Space') startGame();
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code] !== undefined) keys[KEYMAP[e.code]] = false;
});

// ---- Input: mouse ----
function screenToWorld(cx, cy) {
  return {
    x: (cx - view.w / 2) / view.zoom + view.x,
    y: (cy - view.h / 2) / view.zoom + view.y,
  };
}

canvas.addEventListener('click', (e) => {
  startGame();
  const world = screenToWorld(e.clientX, e.clientY);
  // Clicking a world sets the autopilot; clicking empty space sets a waypoint.
  let clicked = null;
  let clickedDist = Infinity;
  for (const body of BODIES) {
    const p = bodyPosition(body, state.time);
    const d = Math.hypot(p.x - world.x, p.y - world.y);
    if (d < body.radius + 30 && d < clickedDist) {
      clickedDist = d;
      clicked = body;
    }
  }
  if (clicked) {
    state.ship.targetId = clicked.id;
    state.ship.waypoint = null;
    state.dockedAt = null;
    showBanner(`Autopilot set for ${clicked.name}.`, 2.5);
  } else {
    state.ship.targetId = null;
    state.ship.waypoint = world;
    state.dockedAt = null;
    showBanner('Waypoint set.', 2);
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.88 : 1.14;
  view.zoom = Math.max(0.15, Math.min(1.3, view.zoom * factor));
}, { passive: false });

function toggleView() {
  overview = !overview;
  document.getElementById('btn-view').textContent = overview ? 'CLOSE VIEW [M]' : 'SYSTEM VIEW [M]';
}

// ---- Buttons (mouse play) ----
document.getElementById('btn-scan').addEventListener('click', doScan);
document.getElementById('btn-dock').addEventListener('click', doDock);
document.getElementById('btn-beacon').addEventListener('click', doBeacon);
document.getElementById('btn-view').addEventListener('click', toggleView);
document.getElementById('btn-sound').addEventListener('click', (e) => {
  const on = sfx.toggle();
  e.currentTarget.textContent = on ? 'SOUND ON' : 'SOUND OFF';
});
document.getElementById('btn-continue').addEventListener('click', () => {
  els.complete.classList.add('hidden');
});
document.getElementById('btn-restart').addEventListener('click', () => window.location.reload());
document.getElementById('btn-launch').addEventListener('click', startGame);

// ---- The loop ----
let last = performance.now();
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = state.frozen ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.mode === 'play' && !state.frozen) {
    state.time += dt;
    state.animTime += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.scanPulse) {
      state.scanPulse.t += dt;
      if (state.scanPulse.t > 1.6) state.scanPulse = null;
    }
    if (state.banner && state.time > state.bannerUntil) hideBanner();

    // Autopilot target in world space.
    let autopilot = null;
    if (state.ship.targetId) {
      const body = BODIES.find((b) => b.id === state.ship.targetId);
      if (body) autopilot = bodyPosition(body, state.time);
    } else if (state.ship.waypoint) {
      autopilot = state.ship.waypoint;
      const d = Math.hypot(autopilot.x - state.ship.x, autopilot.y - state.ship.y);
      if (d < 60) state.ship.waypoint = null;
    }
    stepShip(state.ship, keys, dt, autopilot);
    state.speed = shipSpeed(state.ship);

    if (state.rescueAt !== null && state.time >= state.rescueAt) {
      const msg = finishRescue(state);
      addLog(state.log, msg, state.time, state.solSeconds, 'warn');
      showBanner(msg, 4);
      renderLog(state.log, els.logPanel);
    }
    state.nextHint = nearestUnsurveyedHint();
  }

  // Camera: ease toward the ship; zoom out for the system view.
  const targetZoom = overview ? 0.16 : 0.6;
  view.zoom += (targetZoom - view.zoom) * 0.06;
  view.x += (state.ship.x - view.x) * 0.08;
  view.y += (state.ship.y - view.y) * 0.08;
  view.animTime = state.animTime;

  drawScene(ctx, state, view, stars, nebula);
  renderHud(state, els);
  frames += 1;
  if (frames === 2) {
    // First painted frame: the shot harness can capture now.
    renderLog(state.log, els.logPanel);
    window.__shotReady = true;
  }
}

// Read-only handle for play-testing and debugging (no game logic reads it).
window.__lumen = { state, view };

// ---- Screenshot poses: ?shot=start|flight|discovery|docked ----
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot);
  view.x = state.ship.x;
  view.y = state.ship.y;
  view.zoom = shot === 'start' ? 0.6 : 0.55;
  view.animTime = state.animTime;
  if (state.banner) {
    els.banner.textContent = state.banner;
    els.banner.classList.add('show');
  }
  if (state.mode === 'title') {
    els.title.classList.remove('hidden');
  } else {
    els.title.classList.add('hidden');
  }
  renderLog(state.log, els.logPanel);
  renderHud(state, els);
  drawScene(ctx, state, view, stars, nebula);
  window.__shotReady = true;
} else {
  renderLog(state.log, els.logPanel);
  requestAnimationFrame(frame);
}
