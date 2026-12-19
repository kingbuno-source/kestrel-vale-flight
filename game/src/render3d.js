// Chase-camera 3D renderer on plain canvas: projected terrain mesh, coast,
// river, towns, runway, glowing rings, clouds and the player's aircraft.
import { terrainHeight, biomeAt, riverCentreX, TOWNS, townBuildings, treeSpots, cloudSpots, WORLD } from './world.js';
import { targetRing, SORTIES } from './flight.js';

const BUILDINGS = townBuildings();
const TREES = treeSpots();
const CLOUDS = cloudSpots();

export const SKIES = {
  dawn: { top: '#2e4a7d', mid: '#7fa6c9', low: '#f6c177', sun: '#ffd9a0', sunEl: 0.16, fog: 'rgba(246,193,119,', light: 0.82 },
  day: { top: '#2f6fb8', mid: '#79b4e0', low: '#d9edf7', sun: '#fff3c4', sunEl: 0.75, fog: 'rgba(210,232,245,', light: 1 },
  dusk: { top: '#2b2a55', mid: '#7a4a72', low: '#f08a4b', sun: '#ffb37a', sunEl: 0.1, fog: 'rgba(240,138,75,', light: 0.68 },
};
const BIOME = {
  sea: [38, 105, 150], river: [52, 128, 168], sand: [222, 198, 145], snow: [240, 244, 248],
  rock: [128, 116, 104], wheat: [214, 178, 84], plough: [122, 88, 58], forest: [52, 104, 58], grass: [96, 152, 74],
};

export function makeCamera(f, W, H) {
  const cp = Math.cos(f.pitch * 0.72), sp = Math.sin(f.pitch * 0.72);
  const fwd = { x: Math.sin(f.heading) * cp, y: sp, z: Math.cos(f.heading) * cp };
  let right = { x: fwd.z, y: 0, z: -fwd.x };
  const rl = Math.hypot(right.x, right.z) || 1; right = { x: right.x / rl, y: 0, z: right.z / rl };
  let up = { x: fwd.y * right.z - fwd.z * right.y, y: fwd.z * right.x - fwd.x * right.z, z: fwd.x * right.y - fwd.y * right.x };
  const cr = Math.cos(-f.roll * 0.55), sr = Math.sin(-f.roll * 0.55);
  const r2 = { x: right.x * cr + up.x * sr, y: right.y * cr + up.y * sr, z: right.z * cr + up.z * sr };
  const u2 = { x: up.x * cr - right.x * sr, y: up.y * cr - right.y * sr, z: up.z * cr - right.z * sr };
  const pos = { x: f.x - fwd.x * 34 + u2.x * 10, y: f.y - fwd.y * 34 + 10, z: f.z - fwd.z * 34 + u2.z * 10 };
  const focal = H * 1.05;
  return {
    pos, fwd, right: r2, up: u2, W, H,
    project(p) {
      const dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z;
      const cx = dx * r2.x + dy * r2.y + dz * r2.z;
      const cy = dx * u2.x + dy * u2.y + dz * u2.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 4) return null;
      return { x: W / 2 + cx / cz * focal, y: H * 0.46 - cy / cz * focal, z: cz, s: focal / cz };
    },
  };
}

function shade(rgb, k) { return 'rgb(' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',') + ')'; }
function poly(ctx, pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawSky(ctx, cam, f, W, H) {
  const sky = SKIES[SORTIES[f.sortieIdx].time];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, sky.top); g.addColorStop(0.52, sky.mid); g.addColorStop(0.78, sky.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun placed by sortie time, projected like a far world point.
  const sunAz = SORTIES[f.sortieIdx].time === 'dawn' ? 1.35 : SORTIES[f.sortieIdx].time === 'dusk' ? -1.5 : 0.7;
  const sun = cam.project({ x: cam.pos.x + Math.sin(sunAz) * 8000, y: cam.pos.y + sky.sunEl * 8000, z: cam.pos.z + Math.cos(sunAz) * 8000 });
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 230);
    glow.addColorStop(0, sky.sun); glow.addColorStop(0.18, sky.sun + 'cc'); glow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = glow; ctx.fillRect(sun.x - 230, sun.y - 230, 460, 460);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, 7); ctx.fillStyle = '#fff8e0'; ctx.fill();
  }
  return sky;
}

export function drawTerrain(ctx, cam, f, sky) {
  const step = 115, span = 30;
  const cx = Math.round(f.x / step) * step, cz = Math.round(f.z / step) * step;
  const cells = [];
  for (let i = -span; i < span; i++) for (let j = -span; j < span; j++) {
    const x = cx + i * step, z = cz + j * step;
    const corners = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]].map(([px, pz]) => {
      const h = terrainHeight(px, pz);
      return { p: cam.project({ x: px, y: Math.max(h, 0), z: pz }), h, x: px, z: pz };
    });
    if (corners.some((c) => !c.p)) continue;
    const depth = corners.reduce((s, c) => s + c.p.z, 0) / 4;
    if (depth > 5200) continue;
    cells.push({ corners, depth, x: x + step / 2, z: z + step / 2 });
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const cell of cells) {
    const h = cell.corners.reduce((s, c) => s + c.h, 0) / 4;
    const biome = biomeAt(cell.x, cell.z, h);
    const slope = Math.max(...cell.corners.map((c) => c.h)) - Math.min(...cell.corners.map((c) => c.h));
    let k = sky.light * (0.82 + Math.min(0.35, h / 1400)) * (1 - Math.min(0.3, slope / 260));
    if (biome === 'sea' || biome === 'river') k *= 0.95 + 0.1 * Math.sin(f.time * 1.6 + cell.x * 0.01 + cell.z * 0.008);
    poly(ctx, cell.corners.map((c) => c.p), shade(BIOME[biome], k));
    const fogA = Math.min(0.72, Math.max(0, (cell.depth - 1600) / 4200));
    if (fogA > 0.03) poly(ctx, cell.corners.map((c) => c.p), sky.fog + fogA.toFixed(2) + ')');
  }
}

export function drawHorizonFill(ctx, f, sky, W, H) {
  // Distant land/sea plane to the horizon so the mesh edge never shows sky below.
  const horizonY = H * 0.46 + Math.tan(f.pitch * 0.72) * H * 1.05;
  ctx.save();
  ctx.translate(W / 2, horizonY); ctx.rotate(-f.roll * 0.55);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, sky.fog + '0.95)');
  g.addColorStop(0.25, '#6d8f5e');
  g.addColorStop(1, '#49663f');
  ctx.fillStyle = g;
  ctx.fillRect(-W, 0, W * 2, H * 1.6);
  ctx.restore();
}

export function drawRunway(ctx, cam, f) {
  const a = WORLD.airfield;
  // Draw in segments so the strip still renders when its near end is
  // behind the chase camera (take-off roll, short final).
  for (let z0 = -a.length / 2; z0 < a.length / 2; z0 += 75) {
    const c = [[-a.width / 2, z0], [a.width / 2, z0], [a.width / 2, z0 + 75], [-a.width / 2, z0 + 75]]
      .map(([dx, dz]) => cam.project({ x: a.x + dx, y: 19, z: a.z + dz }));
    if (c.some((p) => !p)) continue;
    poly(ctx, c, '#3c4148');
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1, c[0].s * 0.6);
    ctx.beginPath(); ctx.moveTo(c[0].x, c[0].y); ctx.lineTo(c[3].x, c[3].y);
    ctx.moveTo(c[1].x, c[1].y); ctx.lineTo(c[2].x, c[2].y); ctx.stroke();
  }
  for (let i = -4; i <= 4; i++) {
    const p1 = cam.project({ x: a.x, y: 19.5, z: a.z + i * 95 - 26 });
    const p2 = cam.project({ x: a.x, y: 19.5, z: a.z + i * 95 + 26 });
    if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineWidth = Math.max(1, p1.s * 1.6); ctx.strokeStyle = '#f5f2df'; ctx.stroke(); }
  }
  // Threshold piano keys + PAPI lights + hangars + windsock.
  for (let i = -3; i <= 3; i++) {
    const p = cam.project({ x: a.x + i * 6, y: 19.5, z: a.z - a.length / 2 + 34 });
    if (p) { ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - p.s * 1.2, p.y - p.s * 3, p.s * 2.4, p.s * 6); }
  }
  for (let i = 0; i < 4; i++) {
    const p = cam.project({ x: a.x - 38, y: 21, z: a.z - 250 + i * 16 });
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, p.s), 0, 7); ctx.fillStyle = i < 2 ? '#ff5544' : '#ffffff'; ctx.fill(); }
  }
  for (let i = 0; i < 3; i++) drawBox(ctx, cam, a.x + 130 + i * 95, 18, a.z - 260 + i * 40, 70, 60, 30, '#8a6a4a', '#5d4630');
  drawBox(ctx, cam, a.x - 210, 18, a.z + 180, 24, 24, 54, '#d8dde2', '#37506b');
  const sock = cam.project({ x: a.x + 70, y: 44, z: a.z - 330 });
  if (sock) {
    ctx.strokeStyle = '#222'; ctx.beginPath(); ctx.moveTo(sock.x, sock.y + sock.s * 24); ctx.lineTo(sock.x, sock.y); ctx.stroke();
    ctx.fillStyle = '#ff7a2a'; ctx.beginPath();
    ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x + sock.s * 17, sock.y + sock.s * 3); ctx.lineTo(sock.x, sock.y + sock.s * 6); ctx.closePath(); ctx.fill();
  }
}

export function drawBox(ctx, cam, x, baseY, z, w, d, h, wall, roof) {
  const top = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([dx, dz]) => cam.project({ x: x + dx, y: baseY + h, z: z + dz }));
  const bot = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([dx, dz]) => cam.project({ x: x + dx, y: baseY, z: z + dz }));
  if (top.some((p) => !p) || bot.some((p) => !p)) return;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [bot[i], bot[j], top[j], top[i]], i % 2 ? wall : shade([90, 90, 96], 0.8));
  }
  poly(ctx, top, roof);
  // Lit windows on the nearest face.
  ctx.fillStyle = 'rgba(255,214,120,0.9)';
  for (let r = 0; r < 3; r++) for (let cix = 0; cix < 3; cix++) {
    const wx = bot[0].x + (bot[1].x - bot[0].x) * (0.2 + cix * 0.3);
    const wy = bot[0].y + (top[0].y - bot[0].y) * (0.25 + r * 0.25);
    const s = Math.max(1, top[0].s * 1.4);
    ctx.fillRect(wx, wy, s, s * 1.3);
  }
}

export function drawObjects(ctx, cam, f, sky) {
  const items = [];
  for (const b of BUILDINGS) { const d = Math.hypot(b.x - f.x, b.z - f.z); if (d < 3400) items.push({ d, kind: 'b', b }); }
  for (const t of TREES) { const d = Math.hypot(t.x - f.x, t.z - f.z); if (d < 1900) items.push({ d, kind: 't', t }); }
  for (const c of CLOUDS) { const d = Math.hypot(c.x - f.x, c.z - f.z); if (d > 650 && d < 5200) items.push({ d: d + 900, kind: 'c', c }); }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    if (it.kind === 'b') {
      const base = terrainHeight(it.b.x, it.b.z);
      drawBox(ctx, cam, it.b.x, base, it.b.z, it.b.w, it.b.d, it.b.h,
        it.b.tone > 0.5 ? '#c9b299' : '#a8b2ba', it.b.tone > 0.6 ? '#7a4038' : '#4a5a68');
    } else if (it.kind === 't') {
      const p = cam.project({ x: it.t.x, y: it.t.h, z: it.t.z });
      if (!p) continue;
      const s = p.s * 13 * it.t.s;
      ctx.fillStyle = '#4a3826'; ctx.fillRect(p.x - s * 0.06, p.y - s * 0.4, s * 0.12, s * 0.4);
      ctx.fillStyle = shade(BIOME.forest, sky.light * (0.8 + it.t.s * 0.25));
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.5); ctx.lineTo(p.x - s * 0.42, p.y - s * 0.3); ctx.lineTo(p.x + s * 0.42, p.y - s * 0.3); ctx.closePath(); ctx.fill();
    } else {
      const p = cam.project({ x: it.c.x, y: it.c.y, z: it.c.z });
      if (!p) continue;
      const s = Math.min(240, p.s * it.c.s * 0.55);
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      for (const [ox, oy, r] of [[-0.5, 0.08, 0.42], [0, -0.12, 0.58], [0.52, 0.06, 0.44], [0.18, 0.16, 0.5]]) {
        ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, r * s, r * s * 0.34, 0, 0, 7); ctx.fill();
      }
    }
  }
  // Lighthouse beam at Port Sable.
  const lh = cam.project({ x: -2620, y: terrainHeight(-2620, 1420) + 95, z: 1420 });
  if (lh) {
    drawBox(ctx, cam, -2620, terrainHeight(-2620, 1420), 1420, 24, 24, 95, '#e8e2d4', '#b03a30');
    const blink = (f.time % 2.4) < 0.35;
    ctx.beginPath(); ctx.arc(lh.x, lh.y, Math.max(2, lh.s * 3), 0, 7);
    ctx.fillStyle = blink ? '#fff6b0' : 'rgba(255,246,176,0.35)'; ctx.fill();
  }
}

export function drawRings(ctx, cam, f) {
  const rings = SORTIES[f.sortieIdx].rings;
  rings.forEach((r, idx) => {
    if (idx < f.ring) return;
    const centre = { x: r[0], y: r[1], z: r[2] };
    const prev = idx > 0 ? rings[idx - 1] : [0, 60, -2600];
    let dir = { x: r[0] - prev[0], y: 0, z: r[2] - prev[2] };
    const dl = Math.hypot(dir.x, dir.z) || 1; dir = { x: dir.x / dl, z: dir.z / dl };
    const side = { x: dir.z, z: -dir.x };
    const R = idx === f.ring ? 76 : 76;
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * Math.PI * 2;
      const p = cam.project({ x: centre.x + side.x * Math.cos(a) * R, y: centre.y + Math.sin(a) * R, z: centre.z + side.z * Math.cos(a) * R });
      if (!p) return;
      pts.push(p);
    }
    const active = idx === f.ring;
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = active ? 'rgba(255,176,32,0.28)' : 'rgba(120,220,255,0.18)';
    ctx.lineWidth = Math.max(3, pts[0].s * 7); ctx.stroke();
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = active ? '#ffb020' : 'rgba(140,225,255,0.75)';
    ctx.lineWidth = Math.max(1.6, pts[0].s * 2.6); ctx.stroke();
    // Chevrons + number beacon on the active ring.
    const top = pts[9];
    ctx.fillStyle = active ? '#ffb020' : 'rgba(140,225,255,0.8)';
    ctx.font = 'bold ' + Math.max(11, Math.min(30, top.s * 17)) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), top.x, top.y - 8);
    if (active) {
      const pulse = 1 + Math.sin(f.time * 4) * 0.08;
      ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, Math.max(2, pts[0].s * 3 * pulse), 0, 7); ctx.fillStyle = '#fff2cc'; ctx.fill();
    }
  });
}

export function drawAircraft(ctx, f, W, H) {
  const cx = W / 2, cy = H * 0.64 + Math.sin(f.time * 7) * (f.speedKt > 10 ? 1.6 : 0);
  const bank = f.roll * 0.82, pitchSquash = 0.8 - Math.abs(f.pitch) * 0.18;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(bank); ctx.scale(1, pitchSquash);
  // Contrails / wingtip vortices at speed.
  if (f.speedKt > 95) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 235, 6); ctx.quadraticCurveTo(s * 255, 55, s * 240, 130); ctx.stroke(); }
  }
  // Main wing with ailerons, flaps, roundels and nav lights.
  const wing = ctx.createLinearGradient(-250, 0, 250, 0);
  wing.addColorStop(0, '#31556e'); wing.addColorStop(0.5, '#5d8aa8'); wing.addColorStop(1, '#31556e');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-252, 22); ctx.lineTo(-58, -16); ctx.lineTo(58, -16); ctx.lineTo(252, 22);
  ctx.lineTo(238, 42); ctx.lineTo(60, 16); ctx.lineTo(-60, 16); ctx.lineTo(-238, 42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,40,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(-252, 20, 34, 7); ctx.fillRect(218, 20, 34, 7);
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(s * 165, 8, 17, 0, 7); ctx.fillStyle = '#f2f0e6'; ctx.fill();
    ctx.beginPath(); ctx.arc(s * 165, 8, 11, 0, 7); ctx.fillStyle = '#2e7d6b'; ctx.fill();
    ctx.beginPath(); ctx.arc(s * 165, 8, 5, 0, 7); ctx.fillStyle = '#e8b23a'; ctx.fill();
    ctx.beginPath(); ctx.arc(s * 250, 30, 6, 0, 7);
    ctx.fillStyle = s < 0 ? '#ff4444' : '#33dd77'; ctx.fill();
    ctx.strokeStyle = 'rgba(10,25,40,0.4)';
    ctx.beginPath(); ctx.moveTo(s * 80, -10); ctx.lineTo(s * 80, 15); ctx.moveTo(s * 150, -2); ctx.lineTo(s * 150, 22); ctx.stroke();
  }
  // Fuselage tapering to the tail, spine stripe and registration.
  const body = ctx.createLinearGradient(0, -95, 0, 95);
  body.addColorStop(0, '#7fa8c4'); body.addColorStop(0.55, '#4a7292'); body.addColorStop(1, '#2c4a63');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -98); ctx.quadraticCurveTo(34, -70, 36, -8); ctx.quadraticCurveTo(30, 58, 13, 92);
  ctx.lineTo(-13, 92); ctx.quadraticCurveTo(-30, 58, -36, -8); ctx.quadraticCurveTo(-34, -70, 0, -98);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8b23a'; ctx.fillRect(-4, -30, 8, 118);
  ctx.fillStyle = '#10222f'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(19, 52); ctx.rotate(Math.PI / 2); ctx.fillText('KV-247', 0, 0); ctx.restore();
  // Canopy with pilot silhouette and glint.
  const canopy = ctx.createLinearGradient(-24, -78, 24, -18);
  canopy.addColorStop(0, '#bfe6f5'); canopy.addColorStop(0.5, '#3d6d8c'); canopy.addColorStop(1, '#18344a');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(0, -42, 21, 30, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#10222f'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -40, 9, 0, 7); ctx.fillStyle = '#24313d'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(-7, -54, 5, 12, -0.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,47,0.8)'; ctx.beginPath(); ctx.moveTo(-21, -42); ctx.lineTo(21, -42); ctx.stroke();
  // Engine cowling cheeks + spinning prop blur ahead of the nose.
  ctx.fillStyle = '#33566f';
  ctx.beginPath(); ctx.ellipse(-27, -78, 11, 17, 0.3, 0, 7); ctx.ellipse(27, -78, 11, 17, -0.3, 0, 7); ctx.fill();
  if (f.throttle > 0.03 || f.speedKt > 5) {
    ctx.save(); ctx.translate(0, -100); ctx.scale(1, 0.3);
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7);
    ctx.fillStyle = 'rgba(220,232,240,' + (0.1 + f.throttle * 0.14).toFixed(2) + ')'; ctx.fill();
    ctx.strokeStyle = 'rgba(30,40,50,0.35)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();
  }
  // Tailplane, fin, rudder stripes and beacon.
  ctx.fillStyle = '#3d637f';
  ctx.beginPath(); ctx.moveTo(-92, 86); ctx.lineTo(0, 66); ctx.lineTo(92, 86); ctx.lineTo(84, 102); ctx.lineTo(-84, 102); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(9, 92); ctx.lineTo(-9, 92); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e7d6b'; ctx.fillRect(-9, 74, 18, 7);
  const beacon = (f.time % 1.2) < 0.18;
  ctx.beginPath(); ctx.arc(0, 96, 5, 0, 7); ctx.fillStyle = beacon ? '#ff5544' : '#7a2a22'; ctx.fill();
  // Gear legs when down.
  if (f.gearDown) {
    ctx.strokeStyle = '#1c2b38'; ctx.lineWidth = 5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 42, 18); ctx.lineTo(s * 56, 52); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(s * 58, 60, 10, 14, 0, 0, 7); ctx.fillStyle = '#141a20'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * 58, 60, 4, 6, 0, 0, 7); ctx.fillStyle = '#9fb4c2'; ctx.fill();
    }
  }
  ctx.restore();
}

export function drawBirds(ctx, cam, f) {
  for (let i = 0; i < 7; i++) {
    const bx = f.x + Math.sin(f.time * 0.14 + i * 1.7) * 700;
    const bz = f.z + 900 + i * 130;
    const p = cam.project({ x: bx, y: f.y + 60 + Math.sin(f.time + i) * 18, z: bz });
    if (!p) continue;
    const s = Math.max(2, p.s * 7), flap = Math.sin(f.time * 9 + i * 2) * s * 0.55;
    ctx.strokeStyle = 'rgba(25,35,45,0.8)'; ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath(); ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x, p.y + s * 0.25, p.x + s, p.y - flap); ctx.stroke();
  }
}
