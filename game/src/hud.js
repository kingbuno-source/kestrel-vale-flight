// Instrument HUD: compass tape, speed/altitude tapes, lit gauge panel,
// mission card, minimap, target arrow and warnings.
import { headingDeg, targetRing, distanceTo, SORTIES, DIFFICULTIES } from './flight.js';
import { LANDMARKS, riverCentreX, coastX, WORLD } from './world.js';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(8,20,32,0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,235,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#eaf6ff', align = 'left', weight = 'bold') {
  ctx.font = weight + ' ' + size + 'px system-ui'; ctx.textAlign = align; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
const pad3 = (n) => String(Math.round(n)).padStart(3, '0');

export function drawCompass(ctx, f, W) {
  const hdg = headingDeg(f), cx = W / 2, w = 460;
  panel(ctx, cx - w / 2, 12, w, 44, 8);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx - w / 2, 12, w, 44, 8); ctx.clip();
  const dirs = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (deg - hdg + (deg - hdg > 180 ? -360 : deg - hdg < -180 ? 360 : 0)) * 3.1;
    if (x < cx - w / 2 + 8 || x > cx + w / 2 - 8) continue;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffd166' : 'rgba(220,240,255,0.6)'; ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, major ? 30 : 38); ctx.stroke();
    if (dirs[deg]) text(ctx, dirs[deg], x, 28, 15, deg === 0 ? '#ff6b5e' : '#eaf6ff', 'center');
    else if (major) text(ctx, pad3(deg), x, 28, 12, '#bfe0f2', 'center');
  }
  ctx.restore();
  ctx.fillStyle = '#ffb020';
  ctx.beginPath(); ctx.moveTo(cx - 9, 58); ctx.lineTo(cx + 9, 58); ctx.lineTo(cx, 70); ctx.closePath(); ctx.fill();
  panel(ctx, cx - 52, 62, 104, 30, 7);
  text(ctx, 'HDG ' + pad3(hdg) + '°', cx, 84, 18, '#ffd166', 'center');
}

function tape(ctx, x, y, h, value, step, label, unit, color) {
  panel(ctx, x, y, 86, h, 9);
  text(ctx, label, x + 43, y + 22, 12, '#9fd0ea', 'center');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y + 28, 86, h - 58, 6); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let d = -6; d <= 6; d++) {
    const v = base + d * step;
    const yy = y + h / 2 - (v - value) / step * 26;
    if (yy < y + 34 || yy > y + h - 36) continue;
    ctx.strokeStyle = 'rgba(220,240,255,0.55)'; ctx.beginPath(); ctx.moveTo(x + 8, yy); ctx.lineTo(x + 24, yy); ctx.stroke();
    text(ctx, String(v), x + 30, yy + 5, 13, '#d9eefb');
  }
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x + 86, y + h / 2 - 13); ctx.lineTo(x + 100, y + h / 2); ctx.lineTo(x + 86, y + h / 2 + 13); ctx.closePath(); ctx.fill();
  panel(ctx, x + 4, y + h / 2 - 17, 78, 34, 6);
  text(ctx, Math.round(value) + '', x + 43, y + h / 2 + 7, 21, '#ffffff', 'center');
  text(ctx, unit, x + 43, y + h - 8, 11, '#9fd0ea', 'center');
}

function gauge(ctx, cx, cy, r, frac, label, value, color, redFrom = 0.85) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.fillStyle = '#0d1c2a'; ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,240,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i / 10 >= redFrom ? '#ff5544' : '#cfe8f7'; ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10)); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fillStyle = '#eaf6ff'; ctx.fill();
  text(ctx, label, cx, cy + r * 0.62, 10, '#9fd0ea', 'center');
  text(ctx, value, cx, cy + r * 0.92, 12, '#ffffff', 'center');
}

function horizon(ctx, f, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-f.roll);
  const off = f.pitch * r * 1.5;
  ctx.fillStyle = '#3f83b8'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, off); ctx.lineTo(r * 1.6, off); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.4;
  for (const d of [-20, -10, 10, 20]) {
    const yy = off - d * r / 45, w = d % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(w, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = 'rgba(160,210,240,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.14); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  text(ctx, 'ATT', cx, cy + r + 13, 10, '#9fd0ea', 'center');
}

export function drawInstrumentPanel(ctx, f, W, H) {
  const y = H - 118;
  panel(ctx, W / 2 - 330, y, 660, 106, 14);
  horizon(ctx, f, W / 2 - 272, y + 48, 38);
  gauge(ctx, W / 2 - 182, y + 48, 38, f.speedKt / 180, 'AIRSPEED KT', Math.round(f.speedKt) + '', '#7ee2a8');
  gauge(ctx, W / 2 - 92, y + 48, 38, (f.y * 3.281) / 5000, 'ALT FT', Math.round(f.y * 3.281) + '', '#8fd0ff', 0.95);
  gauge(ctx, W / 2 + -2, y + 48, 38, 0.5 + f.vsi / 4000, 'VSI FT/M', (f.vsi >= 0 ? '+' : '') + Math.round(f.vsi), '#ffd166', 0.98);
  gauge(ctx, W / 2 + 88, y + 48, 38, f.throttle, 'RPM x100', Math.round(6 + f.throttle * 19) + '', '#ffb020');
  gauge(ctx, W / 2 + 178, y + 48, 38, f.fuel / 125, 'FUEL', Math.round(f.fuel) + '%', f.fuel < 22 ? '#ff5544' : '#7ee2a8', 0.99);
  // Gear / flap / stall lamps.
  const lamps = [
    ['GEAR', f.gearDown ? '#33dd77' : '#44586a'], ['FLAP ' + f.flaps, f.flaps ? '#ffd166' : '#44586a'],
    ['STALL', f.stall ? '#ff5544' : '#44586a'], ['DMG ' + Math.round(f.damage) + '%', f.damage > 40 ? '#ff5544' : '#44586a'],
  ];
  lamps.forEach(([label, color], i) => {
    const x = W / 2 - 318 + i * 6;
    ctx.beginPath(); ctx.arc(W / 2 + 306, y + 20 + i * 22, 6, 0, 7); ctx.fillStyle = color; ctx.fill();
    text(ctx, label, W / 2 + 296, y + 24 + i * 22, 10, '#cfe8f7', 'right');
    void x;
  });
}

export function drawMissionCard(ctx, f) {
  const sortie = SORTIES[f.sortieIdx], diff = DIFFICULTIES[f.diffIdx];
  panel(ctx, 14, 12, 318, 148, 12);
  text(ctx, sortie.name, 28, 38, 17, '#ffd166');
  text(ctx, diff.name + ' · wind ' + f.windFrom + '°/' + Math.round(f.windKt) + ' kt gust ' + (f.gust >= 0 ? '+' : '') + Math.round(f.gust * 6), 28, 60, 13, '#bfe0f2');
  const total = sortie.rings.length;
  for (let i = 0; i < total; i++) {
    const x = 34 + i * 34, y = 88;
    ctx.beginPath(); ctx.arc(x, y, 13, 0, 7);
    ctx.fillStyle = i < f.ringsHit ? '#2e9e62' : i === f.ring ? '#ffb020' : 'rgba(120,160,190,0.35)'; ctx.fill();
    ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, i < f.ringsHit ? '✓' : String(i + 1), x, y + 5, 13, '#ffffff', 'center');
  }
  const ring = targetRing(f);
  const goal = ring ? 'Ring ' + (f.ring + 1) + '/' + total + ' · ' + Math.round(distanceTo(f, ring)) + ' m · alt ' + Math.round(ring.y * 3.281) + ' ft'
    : 'Return: Kestrel Field RWY 36 · ' + Math.round(Math.hypot(f.x, f.z + 2600)) + ' m';
  text(ctx, goal, 28, 124, 14, '#ffffff');
  text(ctx, 'Combo x' + f.combo + ' · best x' + f.bestCombo + ' · damage ' + Math.round(f.damage) + '%', 28, 146, 12, '#9fd0ea');
}

export function drawScoreCard(ctx, f, W) {
  panel(ctx, W - 332, 12, 318, 148, 12);
  text(ctx, 'SCORE ' + f.score.toLocaleString('en-US'), W - 28, 42, 24, '#ffffff', 'right');
  const mm = String(Math.floor(f.time / 60)).padStart(2, '0'), ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  text(ctx, 'TIME ' + mm + ':' + ss + ' · ' + Math.round(f.speedKt) + ' kt · ' + Math.round(f.y * 3.281) + ' ft', W - 28, 68, 14, '#bfe0f2', 'right');
  // Throttle + fuel bars.
  text(ctx, 'THR', W - 318, 94, 11, '#9fd0ea');
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(W - 282, 84, 190, 12);
  ctx.fillStyle = '#ffb020'; ctx.fillRect(W - 282, 84, 190 * f.throttle, 12);
  text(ctx, Math.round(f.throttle * 100) + '%', W - 28, 94, 12, '#ffd166', 'right');
  text(ctx, 'FUEL', W - 318, 118, 11, '#9fd0ea');
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(W - 282, 108, 190, 12);
  ctx.fillStyle = f.fuel < 22 ? '#ff5544' : '#33c977'; ctx.fillRect(W - 282, 108, 190 * Math.min(1, f.fuel / 125), 12);
  text(ctx, Math.round(f.fuel) + '%', W - 28, 118, 12, '#bfe0f2', 'right');
  text(ctx, 'WASD/arrows fly · SHIFT/CTRL throttle · G gear · F flaps', W - 28, 144, 11, '#8fb8d2', 'right', 'normal');
}

export function drawMinimap(ctx, f, W, H) {
  const x = W - 338, y = H - 318, w = 204, h = 188;
  panel(ctx, x, y, w, h, 12);
  text(ctx, 'VALE CHART · NORTH UP', x + 12, y + 20, 11, '#9fd0ea');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 6, y + 26, w - 12, h - 34, 8); ctx.clip();
  ctx.fillStyle = '#274b63'; ctx.fillRect(x, y, w, h);
  const mx = (wx) => x + w / 2 + wx / 9200 * w;
  const mz = (wz) => y + h / 2 + 8 - wz / 9200 * h;
  // Coast + river strokes.
  ctx.strokeStyle = '#3f83b8'; ctx.lineWidth = 16; ctx.beginPath();
  for (let z = -4500; z <= 4500; z += 300) { const px = mx(coastX(z) - 500), py = mz(z); z === -4500 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
  ctx.stroke();
  ctx.strokeStyle = '#57a8cf'; ctx.lineWidth = 4; ctx.beginPath();
  for (let z = -4500; z <= 4500; z += 250) { const px = mx(riverCentreX(z)), py = mz(z); z === -4500 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(96,152,74,0.55)';
  ctx.beginPath(); ctx.ellipse(mx(2100), mz(1500), 42, 66, 0.4, 0, 7); ctx.fill();
  // Rings + route.
  const rings = SORTIES[f.sortieIdx].rings;
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.beginPath();
  ctx.moveTo(mx(0), mz(-2600));
  rings.forEach((r) => ctx.lineTo(mx(r[0]), mz(r[2])));
  ctx.lineTo(mx(0), mz(-2600)); ctx.stroke(); ctx.setLineDash([]);
  rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(mx(r[0]), mz(r[2]), i === f.ring ? 7 : 5, 0, 7);
    ctx.fillStyle = i < f.ringsHit ? '#33c977' : i === f.ring ? '#ffb020' : '#8fd0ff'; ctx.fill();
    text(ctx, String(i + 1), mx(r[0]), mz(r[2]) + 3.5, 9, '#10222f', 'center');
  });
  // Runway + landmarks.
  ctx.fillStyle = '#f5f2df'; ctx.fillRect(mx(0) - 3, mz(-2600) - 11, 6, 22);
  text(ctx, 'RWY36', mx(0) + 8, mz(-2600) + 4, 9, '#ffffff');
  for (const lm of LANDMARKS.slice(1)) { ctx.beginPath(); ctx.arc(mx(lm.x), mz(lm.z), 2.6, 0, 7); ctx.fillStyle = '#ffd166'; ctx.fill(); }
  // Trail + aircraft arrow.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6; ctx.beginPath();
  f.trail.forEach((p, i) => i ? ctx.lineTo(mx(p.x), mz(p.z)) : ctx.moveTo(mx(p.x), mz(p.z)));
  ctx.stroke();
  ctx.save(); ctx.translate(mx(f.x), mz(f.z)); ctx.rotate(f.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
  ctx.restore();
}

export function drawTargetArrow(ctx, f, W, H) {
  const ring = targetRing(f);
  const target = ring || { x: WORLD.airfield.x, y: 60, z: WORLD.airfield.z };
  const bearing = Math.atan2(target.x - f.x, target.z - f.z);
  let rel = bearing - f.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = W / 2, cy = H * 0.4;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rel);
  ctx.fillStyle = '#ffb020';
  ctx.beginPath(); ctx.moveTo(0, -118); ctx.lineTo(15, -88); ctx.lineTo(5, -88); ctx.lineTo(5, -66); ctx.lineTo(-5, -66); ctx.lineTo(-5, -88); ctx.lineTo(-15, -88); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,47,0.7)'; ctx.stroke(); ctx.restore();
  text(ctx, Math.round(distanceTo(f, target)) + ' m', cx, cy - 128, 14, '#ffd166', 'center');
  // Flight-path marker.
  ctx.strokeStyle = 'rgba(126,226,168,0.95)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy + f.pitch * 90, 13, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy + f.pitch * 90); ctx.lineTo(cx - 14, cy + f.pitch * 90);
  ctx.moveTo(cx + 14, cy + f.pitch * 90); ctx.lineTo(cx + 30, cy + f.pitch * 90); ctx.stroke();
}

export function drawHud(ctx, f, W, H) {
  drawCompass(ctx, f, W);
  drawMissionCard(ctx, f);
  drawScoreCard(ctx, f, W);
  tape(ctx, 16, H / 2 - 150, 300, f.speedKt, 10, 'AIRSPEED', 'KNOTS', '#33c977');
  tape(ctx, W - 102, H / 2 - 150, 300, f.y * 3.281, 200, 'ALTITUDE', 'FEET', '#ffb020');
  drawMinimap(ctx, f, W, H);
  drawInstrumentPanel(ctx, f, W, H);
  drawTargetArrow(ctx, f, W, H);
  if (f.messageT > 0 && f.message) {
    panel(ctx, W / 2 - 330, 104, 660, 40, 10);
    text(ctx, f.message, W / 2, 131, 17, '#ffe9b0', 'center');
  }
  if (f.stall) {
    ctx.fillStyle = (Math.floor(f.time * 4) % 2) ? '#ff5544' : '#7a1d14';
    ctx.beginPath(); ctx.roundRect(W / 2 - 110, 152, 220, 40, 9); ctx.fill();
    text(ctx, '⚠ STALL', W / 2, 180, 22, '#ffffff', 'center');
  }
  // Tower log, bottom-left.
  panel(ctx, 14, H - 118, 318, 106, 12);
  text(ctx, 'TOWER / FLIGHT LOG', 28, H - 92, 11, '#9fd0ea');
  f.log.slice(0, 4).forEach((line, i) => {
    const s = line.length > 46 ? line.slice(0, 45) + '…' : line;
    text(ctx, s, 28, H - 70 + i * 17, 11.5, i === 0 ? '#eaf6ff' : '#a9c8dc', 'left', 'normal');
  });
}
