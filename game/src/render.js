// render.js — one job: everything the player sees on the canvas. The
// starfield, the star, the worlds, the stations, the skiff and the scan
// pulse are all drawn here in code; there are no image assets.

import { SYSTEM, BODIES, bodyPosition } from './system.js';
import { mulberry32 } from './rng.js';

// Surface detail per body, seeded from its name so it never changes.
const surfaceCache = new Map();
function surfaceFor(body) {
  if (surfaceCache.has(body.id)) return surfaceCache.get(body.id);
  let seed = 7;
  for (const ch of body.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = mulberry32(seed);
  const marks = [];
  const count = body.kind === 'planet' ? 14 : 0;
  for (let i = 0; i < count; i++) {
    marks.push({
      a: rand() * Math.PI * 2,
      d: Math.sqrt(rand()) * 0.72,
      r: 0.05 + rand() * 0.16,
      dark: rand() > 0.45,
    });
  }
  const bands = [];
  for (let i = 0; i < 3; i++) {
    bands.push({ y: (rand() - 0.5) * 1.1, h: 0.06 + rand() * 0.12, alpha: 0.10 + rand() * 0.12 });
  }
  const detail = { marks, bands };
  surfaceCache.set(body.id, detail);
  return detail;
}

function drawStarfield(ctx, view, stars, nebula) {
  // Deep-space backdrop.
  const g = ctx.createRadialGradient(
    view.w / 2, view.h / 2, 0, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.7,
  );
  g.addColorStop(0, '#0a1226');
  g.addColorStop(1, '#03040a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);

  // Nebula blobs drift slower than the camera (parallax 0.15).
  for (const b of nebula) {
    const sx = (b.x - view.x * 0.15) * view.zoom + view.w / 2;
    const sy = (b.y - view.y * 0.15) * view.zoom + view.h / 2;
    const r = b.r * view.zoom;
    if (sx < -r || sx > view.w + r || sy < -r || sy > view.h + r) continue;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    rg.addColorStop(0, `hsla(${b.hue}, 70%, 55%, ${b.alpha})`);
    rg.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }

  // Stars, parallax 0.5, with a slow twinkle.
  for (const s of stars) {
    const sx = (s.x - view.x * 0.5) * view.zoom + view.w / 2;
    const sy = (s.y - view.y * 0.5) * view.zoom + view.h / 2;
    if (sx < 0 || sx > view.w || sy < 0 || sy > view.h) continue;
    const tw = 0.75 + 0.25 * Math.sin(view.animTime * 1.4 + s.twinkle);
    ctx.globalAlpha = s.bright * tw;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.size * view.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, view, time) {
  const sx = (0 - view.x) * view.zoom + view.w / 2;
  const sy = (0 - view.y) * view.zoom + view.h / 2;
  const r = SYSTEM.star.radius * view.zoom;
  if (sx < -r * 3 || sx > view.w + r * 3 || sy < -r * 3 || sy > view.h + r * 3) return;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 170, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 3.2, sy - r * 3.2, r * 6.4, r * 6.4);
  const body = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.25, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.55, '#ffd166');
  body.addColorStop(1, '#ff8c1a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 16, 32, 0.85)';
  ctx.font = `600 ${Math.max(13, 15 * view.zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('VERIDIA', sx, sy + r + 26);
}

function drawBody(ctx, view, body, time, state) {
  const p = bodyPosition(body, time);
  const sx = (p.x - view.x) * view.zoom + view.w / 2;
  const sy = (p.y - view.y) * view.zoom + view.h / 2;
  const r = body.radius * view.zoom;
  if (sx < -r - 200 || sx > view.w + r + 200 || sy < -r - 200 || sy > view.h + r + 200) return;

  // Faint orbit ring, centred on the star.
  ctx.strokeStyle = 'rgba(160, 190, 230, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc((0 - view.x) * view.zoom + view.w / 2, (0 - view.y) * view.zoom + view.h / 2, body.orbit * view.zoom, 0, Math.PI * 2);
  ctx.stroke();

  if (body.kind === 'station') {
    drawStation(ctx, sx, sy, r, body, time, view);
  } else {
    drawPlanet(ctx, sx, sy, r, body, view);
  }

  // Surveyed worlds wear a small green tick beside the name.
  const surveyed = body.findings.every((f) => state.collected.has(f.id));
  const label = surveyed ? `✓ ${body.name}` : body.name;
  ctx.fillStyle = surveyed ? '#8fe6a0' : 'rgba(223, 233, 255, 0.92)';
  ctx.font = `600 ${Math.max(12, 14 * view.zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label.toUpperCase(), sx, sy + r + 22);
  ctx.fillStyle = 'rgba(160, 190, 230, 0.75)';
  ctx.font = `${Math.max(11, 12 * view.zoom)}px system-ui, sans-serif`;
  ctx.fillText(body.blurb, sx, sy + r + 40);

  // Docking hint when the skiff is close and not already docked here.
  const shipDist = Math.hypot(state.ship.x - p.x, state.ship.y - p.y) - body.radius;
  if (shipDist < SYSTEM.dockRange + 40 && state.dockedAt !== body.id) {
    ctx.strokeStyle = 'rgba(143, 230, 160, 0.8)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8fe6a0';
    ctx.font = `600 ${Math.max(12, 13 * view.zoom)}px system-ui, sans-serif`;
    ctx.fillText('PRESS E TO DOCK', sx, sy - r - 16);
  }
}

function drawPlanet(ctx, sx, sy, r, body, view) {
  const [light, dark, atmo] = body.palette;
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  g.addColorStop(0, light);
  g.addColorStop(0.7, dark);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // Clip the surface detail to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  const detail = surfaceFor(body);
  for (const band of detail.bands) {
    ctx.fillStyle = `rgba(255, 255, 255, ${band.alpha})`;
    ctx.fillRect(sx - r, sy + band.y * r - (band.h * r) / 2, r * 2, band.h * r);
  }
  for (const m of detail.marks) {
    const mx = sx + Math.cos(m.a) * m.d * r;
    const my = sy + Math.sin(m.a) * m.d * r;
    ctx.fillStyle = m.dark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 255, 255, 0.20)';
    ctx.beginPath();
    ctx.arc(mx, my, m.r * r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side shading.
  const shade = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 10, 0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  // Atmosphere rim.
  ctx.strokeStyle = atmo;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.5, 2.5 * view.zoom);
  ctx.beginPath();
  ctx.arc(sx, sy, r + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawStation(ctx, sx, sy, r, body, time, view) {
  ctx.save();
  ctx.translate(sx, sy);
  if (body.id === 'haven') {
    // Ring station: a hub, spokes and a slow-spinning ring.
    ctx.rotate(time * 0.12);
    ctx.strokeStyle = body.palette[0];
    ctx.lineWidth = Math.max(2, 5 * view.zoom);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-time * 0.12);
    ctx.fillStyle = body.palette[2];
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = body.palette[1];
    ctx.lineWidth = Math.max(1.5, 3 * view.zoom);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + time * 0.12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
      ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = '#8fe6a0';
    ctx.beginPath();
    ctx.arc(0, -r * 0.78, Math.max(2, 3.5 * view.zoom), 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Relay K-7: a small dish on a mast, blinking.
    ctx.strokeStyle = body.palette[0];
    ctx.lineWidth = Math.max(2, 4 * view.zoom);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.8);
    ctx.lineTo(0, -r * 0.2);
    ctx.stroke();
    ctx.fillStyle = body.palette[2];
    ctx.beginPath();
    ctx.arc(0, -r * 0.35, r * 0.55, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.fill();
    ctx.strokeStyle = body.palette[1];
    ctx.lineWidth = Math.max(1.5, 3 * view.zoom);
    ctx.beginPath();
    ctx.arc(0, -r * 0.35, r * 0.55, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.stroke();
    const blink = (Math.sin(time * 2.4) + 1) / 2;
    ctx.fillStyle = `rgba(255, 90, 90, ${0.35 + blink * 0.65})`;
    ctx.beginPath();
    ctx.arc(0, -r * 0.95, Math.max(2, 4 * view.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShip(ctx, view, ship, animTime) {
  const sx = (ship.x - view.x) * view.zoom + view.w / 2;
  const sy = (ship.y - view.y) * view.zoom + view.h / 2;
  const s = 15 * view.zoom;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.heading);

  // Engine flame, flickering while thrusting.
  if (ship.thrusting) {
    const flick = 1 + 0.25 * Math.sin(animTime * 42) + 0.12 * Math.sin(animTime * 61);
    const flame = ctx.createLinearGradient(-s * 0.9, 0, -s * 0.9 - s * 2.1 * flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 40, 0.75)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-s * 0.85, -s * 0.34);
    ctx.lineTo(-s * 0.9 - s * 2.1 * flick, 0);
    ctx.lineTo(-s * 0.85, s * 0.34);
    ctx.closePath();
    ctx.fill();
  }

  // The skiff's silhouette: a dart hull, swept wings, twin nacelles.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#7d94a8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(s * 1.5, 0);
  ctx.lineTo(-s * 0.7, -s * 0.62);
  ctx.lineTo(-s * 1.05, -s * 0.95);
  ctx.lineTo(-s * 0.85, -s * 0.28);
  ctx.lineTo(-s * 1.1, 0);
  ctx.lineTo(-s * 0.85, s * 0.28);
  ctx.lineTo(-s * 1.05, s * 0.95);
  ctx.lineTo(-s * 0.7, s * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit glow.
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.ellipse(s * 0.72, 0, s * 0.34, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Nacelle lights.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(-s * 0.95, -s * 0.72, s * 0.1, 0, Math.PI * 2);
  ctx.arc(-s * 0.95, s * 0.72, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Velocity drift line, so motion reads at a glance.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 40) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - (ship.vx / speed) * 26 * view.zoom, sy - (ship.vy / speed) * 26 * view.zoom);
    ctx.stroke();
  }
}

function drawScanPulse(ctx, view, pulse) {
  if (!pulse) return;
  const age = pulse.t;
  const maxAge = 1.6;
  if (age > maxAge) return;
  const frac = age / maxAge;
  const radius = pulse.range * (0.15 + 0.85 * frac) * view.zoom;
  const sx = (pulse.x - view.x) * view.zoom + view.w / 2;
  const sy = (pulse.y - view.y) * view.zoom + view.h / 2;
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.85 * (1 - frac)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.35 * (1 - frac)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();
}

function drawRoute(ctx, view, state) {
  const ship = state.ship;
  const sx = (ship.x - view.x) * view.zoom + view.w / 2;
  const sy = (ship.y - view.y) * view.zoom + view.h / 2;
  let tx = null;
  let ty = null;
  if (ship.targetId) {
    const body = BODIES.find((b) => b.id === ship.targetId);
    if (body) {
      const p = bodyPosition(body, state.time);
      tx = (p.x - view.x) * view.zoom + view.w / 2;
      ty = (p.y - view.y) * view.zoom + view.h / 2;
    }
  } else if (ship.waypoint) {
    tx = (ship.waypoint.x - view.x) * view.zoom + view.w / 2;
    ty = (ship.waypoint.y - view.y) * view.zoom + view.h / 2;
  }
  if (tx === null) return;
  ctx.strokeStyle = 'rgba(255, 210, 110, 0.65)';
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  // Target brackets.
  ctx.strokeStyle = 'rgba(255, 210, 110, 0.9)';
  ctx.lineWidth = 2;
  const b = 12;
  ctx.beginPath();
  ctx.moveTo(tx - b, ty - b);
  ctx.lineTo(tx - b + 7, ty - b);
  ctx.moveTo(tx - b, ty - b);
  ctx.lineTo(tx - b, ty - b + 7);
  ctx.moveTo(tx + b, ty - b);
  ctx.lineTo(tx + b - 7, ty - b);
  ctx.moveTo(tx + b, ty - b);
  ctx.lineTo(tx + b, ty - b + 7);
  ctx.moveTo(tx - b, ty + b);
  ctx.lineTo(tx - b + 7, ty + b);
  ctx.moveTo(tx - b, ty + b);
  ctx.lineTo(tx - b, ty + b - 7);
  ctx.moveTo(tx + b, ty + b);
  ctx.lineTo(tx + b - 7, ty + b);
  ctx.moveTo(tx + b, ty + b);
  ctx.lineTo(tx + b, ty + b - 7);
  ctx.stroke();
}

// The whole frame: backdrop, star, worlds, route, pulse, ship.
export function drawScene(ctx, state, view, stars, nebula) {
  drawStarfield(ctx, view, stars, nebula);
  drawStar(ctx, view, state.time);
  for (const body of BODIES) drawBody(ctx, view, body, state.time, state);
  drawRoute(ctx, view, state);
  if (state.scanPulse) {
    drawScanPulse(ctx, view, {
      x: state.ship.x,
      y: state.ship.y,
      range: state.scanPulse.range,
      t: state.scanPulse.t,
    });
  }
  drawShip(ctx, view, state.ship, view.animTime);
}
