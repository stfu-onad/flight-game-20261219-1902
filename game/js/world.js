// world.js — Emerald Coast: island terrain, sea, town, forest, runway.
// Deterministic height field so every visit (and every screenshot) shows
// the same recognisable coast: green hills west, a harbour town, a river
// valley, snowy ridge north and the courier airstrip on the south flat.

export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: 1400, heading: 0, length: 900, width: 90 },
  town: { x: 1500, z: -600 },
};

// Smooth value-noise from layered sines (no assets, fully offline).
function ridge(x, z) {
  return Math.sin(x * 0.0011 + Math.cos(z * 0.0009) * 2.1) * 0.5
       + Math.sin(z * 0.0016 + Math.sin(x * 0.0007) * 1.7) * 0.35
       + Math.sin((x + z) * 0.0031) * 0.15;
}

export function terrainHeight(x, z) {
  const d = Math.hypot(x, z + 200);
  const island = Math.max(0, 1 - d / 5200);          // island falloff to sea
  let h = -26 + island * island * 235 * (0.55 + ridge(x, z) * 0.65);
  // Northern snowy ridge.
  h += Math.max(0, (-z - 1600) / 1600) * 260 * (0.6 + 0.4 * Math.sin(x * 0.002));
  // River valley carving south-east.
  const river = Math.abs(x - 900 - Math.sin(z * 0.0012) * 420);
  if (river < 260) h = Math.min(h, 4 + river * 0.05);
  // Flatten the airstrip apron and the town terrace.
  const r = WORLD.runway;
  const along = Math.abs(z - r.z), across = Math.abs(x - r.x);
  if (along < 720 && across < 320) {
    const t = Math.max(along / 720, across / 320);
    h = h * t * t + 14 * (1 - t * t);
  }
  const td = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  if (td < 700) { const t = td / 700; h = h * t + 22 * (1 - t); }
  return h;
}

// Colour ramp by altitude + slope, lit by a fixed afternoon sun.
export function groundColour(h, slope, shade) {
  let c;
  if (h < 3) c = [238, 214, 160];            // sand
  else if (h < 105) c = [108, 184, 94];     // meadow
  else if (h < 205) c = [64, 148, 80];      // forest green
  else if (h < 310) c = [128, 122, 100];    // rock
  else c = [238, 244, 250];                 // snow
  if (slope > 2.3 && h >= 160) c = [112, 104, 94];
  const f = 0.72 + shade * 0.45;
  return `rgb(${Math.min(255, c[0] * f) | 0},${Math.min(255, c[1] * f) | 0},${Math.min(255, c[2] * f) | 0})`;
}

// Seeded scatter: pines on the hills, houses + lighthouse in the town,
// sailboats on the bay, clouds overhead. Same seed = same coast.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildScenery() {
  const rand = rng(20261219);
  const trees = [], houses = [], boats = [], clouds = [];
  for (let i = 0; i < 900; i++) {
    const x = (rand() - 0.5) * 8200, z = (rand() - 0.5) * 8200;
    const h = terrainHeight(x, z);
    if (h > 18 && h < 190 && Math.abs(x) > 260) trees.push({ x, z, h, s: 0.8 + rand() * 0.9, tone: rand() });
  }
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, d = 60 + rand() * 520;
    const x = WORLD.town.x + Math.cos(a) * d, z = WORLD.town.z + Math.sin(a) * d * 0.8;
    houses.push({ x, z, h: terrainHeight(x, z), w: 34 + rand() * 40, tall: 26 + rand() * 85,
      hue: [232, 214, 196, 176, 150][(rand() * 5) | 0], roof: rand() });
  }
  for (let i = 0; i < 14; i++) {
    const x = 2400 + rand() * 2200, z = -1800 + rand() * 3600;
    if (terrainHeight(x, z) < 0) boats.push({ x, z, a: rand() * Math.PI * 2 });
  }
  for (let i = 0; i < 46; i++) {
    clouds.push({ x: (rand() - 0.5) * 11000, y: 620 + rand() * 420, z: (rand() - 0.5) * 11000, s: 160 + rand() * 340 });
  }
  return { trees, houses, boats, clouds,
    lighthouse: { x: 2380, z: -1050, h: Math.max(10, terrainHeight(2380, -1050)) } };
}
