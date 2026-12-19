// Kestrel Vale world: deterministic terrain, coast, river, town and airfield.
// World units are metres. x grows east, z grows north, y is height.
export const WORLD = { size: 9000, seaLevel: 0, airfield: { x: 0, z: -2600, heading: 0, length: 900, width: 46 } };

function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function riverCentreX(z) { return -900 + Math.sin(z * 0.00055) * 650 + Math.sin(z * 0.0017) * 180; }
export function coastX(z) { return -2900 + Math.sin(z * 0.0004 + 1.7) * 420; }

export function terrainHeight(x, z) {
  const dAir = Math.hypot(x - WORLD.airfield.x, z - WORLD.airfield.z);
  let h = smoothNoise(x / 1500, z / 1500) * 210 + smoothNoise(x / 520, z / 520) * 85 + smoothNoise(x / 170, z / 170) * 22;
  const ridge = Math.max(0, (x - 1500) / 2600);
  h += ridge * ridge * 620 * (0.65 + smoothNoise(z / 900, 7.3) * 0.7);
  const north = Math.max(0, (z - 2400) / 2200);
  h += north * north * 380;
  const riverD = Math.abs(x - riverCentreX(z));
  h = h * Math.min(1, riverD / 260) + 4 * Math.max(0, 1 - riverD / 260);
  const coastD = x - coastX(z);
  if (coastD < 350) h = Math.min(h, -14 + Math.max(0, coastD) * 0.16);
  if (dAir < 950) {
    const t = Math.max(0, Math.min(1, (dAir - 420) / 530));
    h = 18 * (1 - t) + h * t;
  }
  return h;
}

export function biomeAt(x, z, h) {
  if (h < 2) return 'sea';
  if (Math.abs(x - riverCentreX(z)) < 95) return 'river';
  if (h < 14 && x - coastX(z) < 420) return 'sand';
  if (h > 520) return 'snow';
  if (h > 330) return 'rock';
  const field = hash2(Math.floor(x / 430), Math.floor(z / 430));
  if (h < 120 && field > 0.72) return 'wheat';
  if (h < 150 && field < 0.18) return 'plough';
  if (smoothNoise(x / 700 + 40, z / 700) > 0.62) return 'forest';
  return 'grass';
}

export const TOWNS = [
  { name: 'Millbrook', x: -1150, z: -650, r: 330, seed: 11 },
  { name: 'Port Sable', x: -2350, z: 1250, r: 380, seed: 23 },
  { name: 'High Fenwick', x: 1250, z: 1750, r: 300, seed: 37 },
];
export function townBuildings() {
  const out = [];
  for (const town of TOWNS) {
    for (let i = 0; i < 64; i++) {
      const a = hash2(town.seed, i) * Math.PI * 2;
      const r = Math.sqrt(hash2(i, town.seed)) * town.r;
      const x = town.x + Math.cos(a) * r, z = town.z + Math.sin(a) * r;
      out.push({ x, z, w: 26 + hash2(i, 3) * 34, d: 26 + hash2(i, 5) * 34, h: 22 + hash2(i, 7) * 58, tone: hash2(i, 9), town: town.name });
    }
  }
  return out;
}
export function treeSpots() {
  const out = [];
  for (let i = 0; i < 900; i++) {
    const x = -4200 + hash2(i, 101) * 8400, z = -4200 + hash2(i, 202) * 8400;
    const h = terrainHeight(x, z);
    if (h > 16 && h < 430 && biomeAt(x, z, h) !== 'river') out.push({ x, z, h, s: 0.7 + hash2(i, 303) * 0.9 });
  }
  return out;
}
export function cloudSpots() {
  const out = [];
  for (let i = 0; i < 70; i++) out.push({ x: -4500 + hash2(i, 404) * 9000, z: -4500 + hash2(i, 505) * 9000, y: 620 + hash2(i, 606) * 420, s: 180 + hash2(i, 707) * 320 });
  return out;
}
export const LANDMARKS = [
  { name: 'Kestrel Field RWY 36', x: 0, z: -2600 },
  { name: 'Millbrook', x: -1150, z: -650 },
  { name: 'Port Sable lighthouse', x: -2620, z: 1420 },
  { name: 'Fenwick ridge', x: 2100, z: 1900 },
  { name: 'Vale river bend', x: -420, z: 420 },
];
