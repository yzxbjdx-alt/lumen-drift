// system.js — one job: the Veridian Reach itself. Every world, station and
// discovery in the game lives here as plain data. Nothing in this file
// draws, moves or listens; it only describes the place.

export const SYSTEM = {
  name: 'The Veridian Reach',
  star: { name: 'Veridia', radius: 190 },
  // Mission clock: one sol is 60 seconds of play. Survey before Sol 12.
  solSeconds: 60,
  solLimit: 12,
  // Scan answers out to this range; a signal only resolves closer in.
  scanRange: 780,
  signalRange: 420,
  dockRange: 96,
};

// A finding is one thing worth logging: an id, a short title, the log text
// the player reads, the survey data it is worth, and whether it is a relic.
function finding(id, title, text, data, relic = false) {
  return { id, title, text, data, relic };
}

export const BODIES = [
  {
    id: 'haven', kind: 'station', name: 'Haven Station',
    orbit: 620, angle: 0.6, period: 260, radius: 46,
    palette: ['#c8d2dc', '#7d94a8', '#e8f0f6'],
    blurb: 'Fuel depot and home berth. Dock to refuel.',
    findings: [
      finding('haven-1', 'Berth manifest', 'Haven logs 41 survey skiffs. Yours is the only one still flying the Reach.', 10),
    ],
  },
  {
    id: 'ember', kind: 'planet', name: 'Ember',
    orbit: 980, angle: 2.4, period: 300, radius: 62,
    palette: ['#ff5a26', '#a32708', '#ffc46b'],
    blurb: 'A molten world, still cooling from its making.',
    findings: [
      finding('ember-1', 'Basalt glass fields', 'Black glass plains, cracked in hexagons a kilometre wide. Something cooled fast here.', 20),
      finding('ember-2', 'Magma vent choir', 'Vents pulse in a slow rhythm, almost regular. Not quite a signal. Almost.', 30),
    ],
  },
  {
    id: 'thale', kind: 'planet', name: 'Thale',
    orbit: 1480, angle: 4.4, period: 340, radius: 84,
    palette: ['#2f7fc9', '#123f6e', '#9fd8ff'],
    blurb: 'An ocean world under a thin white sky.',
    findings: [
      finding('thale-1', 'Tide-locked seas', 'One ocean, no continents. Storms the size of moons walk its surface.', 20),
      finding('thale-2', 'The drowned arch', 'Sonar catches a stone arch 400 metres down, too straight to be geology.', 40, true),
    ],
  },
  {
    id: 'vireo', kind: 'planet', name: 'Vireo',
    orbit: 1980, angle: 1.2, period: 400, radius: 78,
    palette: ['#4da64d', '#1e5c2e', '#c9f2a0'],
    blurb: 'Green from orbit. Greener up close.',
    findings: [
      finding('vireo-1', 'Canopy sea', 'A single forest covers the whole daylight side. No clearings. No roads.', 20),
      finding('vireo-2', 'Spore lanterns', 'At dusk the canopy lights up in waves, like a slow thought crossing the forest.', 30),
    ],
  },
  {
    id: 'sable', kind: 'planet', name: 'Sable',
    orbit: 2480, angle: 5.6, period: 460, radius: 70,
    palette: ['#d8a45c', '#8a5a22', '#f2ddb0'],
    blurb: 'Desert dunes that sing when the wind moves.',
    findings: [
      finding('sable-1', 'Singing dunes', 'The dunes hum at 41 hertz when the wind crosses them. The crew used to nap to it.', 20),
      finding('sable-2', 'Buried ring wall', 'A circular wall, 3 km across, under the sand. The gate faces the star.', 40, true),
    ],
  },
  {
    id: 'karga', kind: 'planet', name: 'Karga',
    orbit: 3020, angle: 3.3, period: 520, radius: 66,
    palette: ['#bfe3f2', '#5d8ba6', '#ffffff'],
    blurb: 'Ice to the horizon, and something warm below it.',
    findings: [
      finding('karga-1', 'Warm ice', 'The ice is warm from below. Meltwater rivers run under a frozen roof.', 30),
      finding('karga-2', 'The sleeper vault', 'A vault of dark metal under the ice, humming, sealed, patient. Do not knock twice.', 50, true),
    ],
  },
  {
    id: 'relay', kind: 'station', name: 'Relay K-7',
    orbit: 3380, angle: 0.2, period: 580, radius: 34,
    palette: ['#d8c27a', '#8a7433', '#f6ecd0'],
    blurb: 'A listening post at the edge. It has been listening a long time.',
    findings: [
      finding('relay-1', 'The long listen', 'K-7 recorded a repeating burst for eleven years, then stopped. The last burst says: come and see.', 40),
    ],
  },
  {
    id: 'nyx', kind: 'planet', name: 'Nyx',
    orbit: 3760, angle: 4.9, period: 640, radius: 58,
    palette: ['#6a5acd', '#241a4d', '#c9b8ff'],
    blurb: 'The far world. Dark, cold, and worth the fuel.',
    findings: [
      finding('nyx-1', 'Night side aurora', 'Auroras crawl across the dark side in violet ribbons, spelling nothing.', 30),
      finding('nyx-2', 'The mirror plain', 'A plain of perfect black glass that shows the stars as they were a thousand years ago.', 50, true),
    ],
  },
];

// Where a body is at mission time t (seconds): slow, steady orbits.
export function bodyPosition(body, t) {
  const angle = body.angle + (t / body.period) * Math.PI * 2;
  return { x: Math.cos(angle) * body.orbit, y: Math.sin(angle) * body.orbit };
}

export function bodyById(id) {
  return BODIES.find((b) => b.id === id);
}

export function totalFindings() {
  return BODIES.reduce((n, b) => n + b.findings.length, 0);
}

export function totalRelics() {
  return BODIES.reduce((n, b) => n + b.findings.filter((f) => f.relic).length, 0);
}

// The next uncollected finding on a body, or null when it is surveyed out.
export function nextFinding(body, collected) {
  return body.findings.find((f) => !collected.has(f.id)) ?? null;
}
