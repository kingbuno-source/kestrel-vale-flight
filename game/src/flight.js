// Flight model, sorties, rings, fuel, wind, damage and scoring for Kestrel Vale.
import { terrainHeight, WORLD } from './world.js';

export const DIFFICULTIES = [
  { id: 'cadet', name: 'CADET', wind: 0.35, fuel: 1.25, ringR: 92, scoreMul: 1, note: 'calm air · wide rings · extra fuel' },
  { id: 'pilot', name: 'PILOT', wind: 0.8, fuel: 1, ringR: 76, scoreMul: 1.5, note: 'vale breeze · standard rings' },
  { id: 'ace', name: 'ACE', wind: 1.45, fuel: 0.82, ringR: 62, scoreMul: 2.2, note: 'gusting ridge wind · tight rings · lean fuel' },
];

export const SORTIES = [
  {
    name: 'SORTIE 1 · DAWN RINGS', time: 'dawn', windFrom: 300, windKt: 7,
    brief: 'Take off RWY 36, thread 6 dawn rings over the river, then land back at Kestrel Field.',
    rings: [[0, 210, -1500], [-520, 260, -760], [-980, 320, -60], [-420, 380, 620], [360, 330, 1180], [760, 260, 420]],
  },
  {
    name: 'SORTIE 2 · COASTAL MAIL', time: 'day', windFrom: 250, windKt: 12,
    brief: 'Carry the mail west: 7 rings past Millbrook and Port Sable lighthouse, home before fuel runs dry.',
    rings: [[-420, 240, -1700], [-1150, 300, -650], [-1900, 340, 250], [-2580, 300, 1320], [-1750, 420, 1980], [-650, 380, 1450], [180, 300, 350]],
  },
  {
    name: 'SORTIE 3 · DUSK RIDGE', time: 'dusk', windFrom: 40, windKt: 16,
    brief: 'Last light over Fenwick ridge: 8 high rings in gusting air, then a careful dusk landing.',
    rings: [[520, 300, -1550], [1250, 520, -520], [2050, 760, 620], [1650, 880, 1750], [620, 700, 2350], [-420, 560, 1900], [-820, 420, 760], [120, 300, -350]],
  },
];

export function newFlight(sortieIdx, diffIdx) {
  const sortie = SORTIES[sortieIdx], diff = DIFFICULTIES[diffIdx];
  return {
    phase: 'roll', sortieIdx, diffIdx, time: 0, score: 0,
    x: WORLD.airfield.x, y: 24, z: WORLD.airfield.z - 330,
    heading: 0, pitch: 0, roll: 0, speedKt: 0, throttle: 0, vsi: 0,
    fuel: 100 * diff.fuel, damage: 0, ring: 0, ringsHit: 0, ringsMissed: 0,
    message: 'Hold SHIFT for full throttle — pull ↓/W to rotate at 55 kt', messageT: 6,
    windFrom: sortie.windFrom, windKt: sortie.windKt * diff.wind, gust: 0,
    stall: false, gearDown: true, flaps: 0, airborne: false, landed: false,
    bestCombo: 0, combo: 0, log: ['Kestrel Tower: wind ' + sortie.windFrom + '° at ' + Math.round(sortie.windKt * diff.wind) + ' kt, cleared for take-off RWY 36.'],
    trail: [],
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function headingDeg(f) { return ((f.heading * 180 / Math.PI) % 360 + 360) % 360; }
export function targetRing(f) {
  const r = SORTIES[f.sortieIdx].rings[f.ring];
  return r ? { x: r[0], y: r[1], z: r[2] } : null;
}
export function distanceTo(f, p) { return Math.hypot(p.x - f.x, p.y - f.y, p.z - f.z); }

function say(f, text) { f.message = text; f.messageT = 4.5; f.log.unshift(text); f.log = f.log.slice(0, 5); }

// input: {pitch:-1..1, roll:-1..1, throttleDelta, brake}
export function stepFlight(f, input, dt) {
  if (f.phase === 'done' || f.phase === 'crashed') return f;
  f.time += dt; f.messageT = Math.max(0, f.messageT - dt);
  const diff = DIFFICULTIES[f.diffIdx];
  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (f.fuel <= 0) { f.throttle = 0; }
  f.fuel = Math.max(0, f.fuel - dt * (0.16 + f.throttle * 0.85) / diff.fuel);

  const ground = terrainHeight(f.x, f.z);
  const onGround = f.y <= ground + 7;
  // Wind + gusts push the airframe and buffet the wings.
  f.gust = Math.sin(f.time * 0.9) * 0.5 + Math.sin(f.time * 2.7 + 1.3) * 0.5;
  const windRad = (f.windFrom + 180) * Math.PI / 180;
  const windMs = f.windKt * 0.514 * (1 + f.gust * 0.25 * diff.wind);

  if (onGround && !f.airborne) {
    const accel = f.throttle * 26 - f.speedKt * 0.055 - (input.brake ? 22 : 0);
    f.speedKt = clamp(f.speedKt + accel * dt, 0, 150);
    f.roll *= 0.8; f.pitch = input.pitch > 0.4 && f.speedKt > 52 ? 0.16 : 0;
    if (f.speedKt > 55 && input.pitch > 0.35) {
      f.airborne = true; f.phase = 'fly'; f.y = ground + 12;
      say(f, 'Airborne! Climb to ring 1 — follow the amber arrow.');
      f.score += 100;
    }
  } else {
    f.airborne = true;
    const targetRoll = input.roll * 1.05;
    f.roll += (targetRoll - f.roll) * Math.min(1, dt * 3.2) + f.gust * dt * 0.05 * diff.wind;
    f.pitch = clamp(f.pitch + input.pitch * dt * 0.75, -0.62, 0.58);
    if (Math.abs(input.pitch) < 0.05) f.pitch *= (1 - dt * 0.25);
    // Coordinated turn from bank; throttle, pitch and drag set the speed.
    const turnRate = Math.tan(clamp(f.roll, -1.1, 1.1)) * 9.81 / Math.max(28, f.speedKt * 0.514);
    f.heading += turnRate * dt * clamp(f.speedKt / 80, 0.35, 1.25);
    const thrust = f.throttle * 34;
    const drag = (f.speedKt - 58) * 0.24 + Math.abs(f.roll) * 7 + (f.gearDown ? 3.5 : 0) + f.flaps * 5;
    f.speedKt = clamp(f.speedKt + (thrust - drag - Math.sin(f.pitch) * 34) * dt, 0, 185);
    f.stall = f.speedKt < 48 && f.y > ground + 30;
    if (f.stall) { f.pitch -= dt * 0.55; if (f.messageT <= 0) say(f, 'STALL — nose down, add power!'); }
  }

  const ms = f.speedKt * 0.514;
  const vx = Math.sin(f.heading) * Math.cos(f.pitch) * ms + Math.sin(windRad) * windMs * (f.airborne ? 1 : 0.15);
  const vz = Math.cos(f.heading) * Math.cos(f.pitch) * ms + Math.cos(windRad) * windMs * (f.airborne ? 1 : 0.15);
  f.vsi = Math.sin(f.pitch) * ms * 196.85; // ft/min
  f.x = clamp(f.x + vx * dt, -4600, 4600);
  f.z = clamp(f.z + vz * dt, -4600, 4600);
  if (f.airborne) f.y += Math.sin(f.pitch) * ms * dt - (f.stall ? 9 * dt : 0);
  f.y = Math.min(f.y, 1500);

  // Ring capture: pass within the hoop, bonus for threading the centre.
  const ring = targetRing(f);
  if (ring && f.phase === 'fly') {
    const d = distanceTo(f, ring);
    if (d < diff.ringR) {
      const centre = 1 - d / diff.ringR;
      f.combo++; f.bestCombo = Math.max(f.bestCombo, f.combo);
      const pts = Math.round((300 + centre * 500 + f.combo * 60) * diff.scoreMul);
      f.score += pts; f.ringsHit++; f.ring++;
      say(f, centre > 0.72 ? 'Dead centre! +' + pts : 'Ring threaded +' + pts);
      if (!targetRing(f)) { f.phase = 'land'; say(f, 'All rings done — return and land RWY 36 (gear G, flaps F).'); }
    } else if (d > 2600 && f.messageT <= 0) say(f, 'Ring is ' + Math.round(d) + ' m away — follow the arrow.');
  }

  // Ground contact: landing judgement or a crash.
  const g2 = terrainHeight(f.x, f.z);
  const onRunway = Math.abs(f.x - WORLD.airfield.x) < 34 && Math.abs(f.z - WORLD.airfield.z) < 470;
  if (f.airborne && f.y <= g2 + 7) {
    const sinkOk = f.vsi > -650, speedOk = f.speedKt < 92, levelOk = Math.abs(f.roll) < 0.34;
    if (onRunway && sinkOk && speedOk && levelOk && f.gearDown) {
      f.y = g2 + 6; f.pitch = 0; f.roll = 0;
      if (f.phase === 'land' || f.ring >= SORTIES[f.sortieIdx].rings.length) {
        const smooth = Math.round(clamp(900 + f.vsi, 150, 900) * diff.scoreMul);
        f.score += smooth + Math.round(f.fuel * 8);
        f.phase = 'done'; f.landed = true;
        say(f, 'Touchdown! Landing bonus +' + smooth);
      } else if (f.speedKt < 30) { f.airborne = false; f.phase = 'roll'; say(f, 'Back on the runway — take off again for the rings.'); }
    } else if (onRunway && !f.gearDown) {
      f.damage += 45; f.phase = 'crashed'; say(f, 'Belly landing — gear was up!');
    } else if (g2 < 3) { f.phase = 'crashed'; say(f, 'Ditched in the vale water.'); }
    else if (!sinkOk || !levelOk || f.speedKt > 120) {
      f.damage = 100; f.phase = 'crashed'; say(f, 'Hard impact with the terrain.');
    } else {
      f.damage += 30; f.y = g2 + 16; f.pitch = Math.max(f.pitch, 0.12); f.combo = 0;
      say(f, 'Rough bounce! Damage ' + Math.round(f.damage) + '% — climb away.');
      if (f.damage >= 100) f.phase = 'crashed';
    }
  }
  if (f.fuel <= 0 && f.airborne && f.messageT <= 0) say(f, 'Fuel empty — glide to the field!');
  f.trail.push({ x: f.x, y: f.y, z: f.z });
  if (f.trail.length > 90) f.trail.shift();
  return f;
}

export function gradeFlight(f) {
  const total = SORTIES[f.sortieIdx].rings.length;
  if (f.phase === 'crashed') return { grade: '—', label: 'Sortie lost', stars: 0 };
  const ratio = f.ringsHit / total;
  if (f.landed && ratio === 1 && f.damage < 10) return { grade: 'S', label: 'Vale Ace', stars: 3 };
  if (f.landed && ratio > 0.8) return { grade: 'A', label: 'Smooth operator', stars: 3 };
  if (f.landed) return { grade: 'B', label: 'Home safe', stars: 2 };
  return { grade: 'C', label: 'Still flying', stars: 1 };
}
