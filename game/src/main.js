// Kestrel Vale — main loop, screens (title / pause / results), shot staging.
import { newFlight, stepFlight, gradeFlight, SORTIES, DIFFICULTIES } from './flight.js';
import { makeCamera, drawSky, drawHorizonFill, drawTerrain, drawRunway, drawObjects, drawRings, drawAircraft, drawBirds } from './render3d.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { startAudio, updateAudio, chime, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;
const input = makeInput(canvas);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  screen: 'title', sortie: 0, diff: 1, flight: null, muted: false,
  campaignScore: 0, unlocked: 1, lastGrade: null,
};

function startSortie(sortie, diff) {
  state.sortie = sortie; state.diff = diff;
  state.flight = newFlight(sortie, diff);
  state.screen = 'fly';
  startAudio();
}

// Deterministic staging for the entry screenshots (?shot=1..4): real game
// state mid-sortie, rendered by the same code path as play.
function stageShot(n) {
  const setups = [
    { sortie: 0, diff: 1, x: -180, y: 285, z: -1120, heading: -0.72, pitch: 0.06, roll: -0.34, speedKt: 118, throttle: 0.78, ring: 1, ringsHit: 1, score: 1840, fuel: 86, time: 96, combo: 1 },
    { sortie: 0, diff: 1, x: 0, y: 26, z: -2820, heading: 0, pitch: 0, roll: 0, speedKt: 64, throttle: 0.92, ring: 0, ringsHit: 0, score: 0, fuel: 99, time: 14, combo: 0 },
    { sortie: 2, diff: 2, x: 1850, y: 810, z: 1190, heading: -0.36, pitch: 0.04, roll: -0.35, speedKt: 142, throttle: 0.88, ring: 3, ringsHit: 3, score: 5920, fuel: 61, time: 284, combo: 3 },
    { sortie: 1, diff: 1, x: -160, y: 265, z: -3950, heading: 0.1, pitch: -0.17, roll: 0.1, speedKt: 74, throttle: 0.34, ring: 7, ringsHit: 7, score: 7410, fuel: 38, time: 412, combo: 0 },
  ];
  const s = setups[n - 1] || setups[0];
  const f = newFlight(s.sortie, s.diff);
  Object.assign(f, s, { phase: s.ring >= SORTIES[s.sortie].rings.length ? 'land' : 'fly', airborne: n !== 2, gearDown: n === 4 || n === 2, flaps: n === 4 ? 2 : 0, bestCombo: s.combo, vsi: Math.round(Math.sin(s.pitch) * s.speedKt * 101) });
  f.message = ['Ring 2 over the river bend — bank left, hold 118 kt', 'Rolling RWY 36 — rotate at 55 kt, climb to ring 1', 'Dusk ridge gusts! Ring 4 high over Fenwick', 'Final approach RWY 36 — gear down, flaps 2, 74 kt'][n - 1];
  f.messageT = 99;
  f.log = [
    'Kestrel Tower: ' + f.message,
    'Wind ' + f.windFrom + '° at ' + Math.round(f.windKt) + ' kt, gusting',
    'Rings ' + f.ringsHit + '/' + SORTIES[s.sortie].rings.length + ' · fuel ' + Math.round(f.fuel) + '%',
    'KV-247, report downwind / final',
  ];
  for (let i = 0; i < 60; i++) f.trail.push({ x: f.x - Math.sin(f.heading) * i * 26, y: f.y, z: f.z - Math.cos(f.heading) * i * 26 });
  state.flight = f; state.sortie = s.sortie; state.diff = s.diff; state.screen = 'fly';
}

function drawWorld(f) {
  const cam = makeCamera(f, W, H);
  const sky = drawSky(ctx, cam, f, W, H);
  drawHorizonFill(ctx, f, sky, W, H);
  drawTerrain(ctx, cam, f, sky);
  drawRunway(ctx, cam, f);
  drawObjects(ctx, cam, f, sky);
  drawRings(ctx, cam, f);
  drawBirds(ctx, cam, f);
  drawAircraft(ctx, f, W, H);
  drawHud(ctx, f, W, H);
}

function panel(x, y, w, h, r = 16) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(8,20,32,0.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(s, x, y, size, color = '#eaf6ff', align = 'center', weight = 'bold') {
  ctx.font = weight + ' ' + size + 'px system-ui'; ctx.textAlign = align; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function drawTitle() {
  // Live valley backdrop: a staged dawn flight behind the menu.
  if (!state.flight) stageShot(1);
  drawWorld(state.flight);
  ctx.fillStyle = 'rgba(6,16,28,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 430, 66, 860, 560);
  text('✈  KESTREL VALE', W / 2, 140, 58, '#ffd166');
  text('Ring-course flying over river, coast and ridge — take off, thread the hoops, land home.', W / 2, 178, 17, '#d9eefb', 'center', 'normal');
  SORTIES.forEach((s, i) => {
    const y = 214 + i * 74, locked = i >= state.unlocked && !shot;
    ctx.beginPath(); ctx.roundRect(W / 2 - 380, y, 760, 62, 12);
    ctx.fillStyle = i === state.sortie ? 'rgba(255,176,32,0.24)' : 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = i === state.sortie ? '#ffb020' : 'rgba(160,210,240,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    text((locked ? '🔒 ' : '') + s.name + '  ·  ' + s.rings.length + ' rings · wind ' + s.windKt + ' kt', W / 2 - 356, y + 27, 19, locked ? '#7d97ab' : '#ffffff', 'left');
    text(s.brief, W / 2 - 356, y + 50, 13.5, '#bfe0f2', 'left', 'normal');
    text(String(i + 1), W / 2 + 340, y + 42, 26, '#ffd166');
  });
  DIFFICULTIES.forEach((d, i) => {
    const x = W / 2 - 380 + i * 258, y = 442;
    ctx.beginPath(); ctx.roundRect(x, y, 244, 56, 12);
    ctx.fillStyle = i === state.diff ? 'rgba(51,201,119,0.25)' : 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = i === state.diff ? '#33c977' : 'rgba(160,210,240,0.4)'; ctx.stroke();
    text(d.name + '  [' + 'QWE'[i] + ']', x + 122, y + 25, 18, '#ffffff');
    text(d.note, x + 122, y + 46, 11.5, '#bfe0f2', 'center', 'normal');
  });
  text('ENTER / click — take off      1-3 sortie · Q/W/E difficulty', W / 2, 548, 19, '#ffd166');
  text('Fly: WASD / arrows / mouse · Throttle: SHIFT / CTRL · Gear G · Flaps F · Brake B · Pause P · Mute M', W / 2, 580, 14.5, '#d9eefb', 'center', 'normal');
  text('Watch fuel, wind and the stall horn. Centre hits and combos score more; a smooth landing pays best.', W / 2, 606, 14, '#9fd0ea', 'center', 'normal');
}

function drawResults() {
  drawWorld(state.flight);
  ctx.fillStyle = 'rgba(6,16,28,0.5)'; ctx.fillRect(0, 0, W, H);
  const f = state.flight, g = gradeFlight(f);
  panel(W / 2 - 340, 110, 680, 470);
  text(f.phase === 'crashed' ? 'SORTIE LOST' : 'SORTIE COMPLETE', W / 2, 176, 42, f.phase === 'crashed' ? '#ff8a7a' : '#ffd166');
  text(SORTIES[f.sortieIdx].name + ' · ' + DIFFICULTIES[f.diffIdx].name, W / 2, 212, 17, '#bfe0f2');
  ctx.beginPath(); ctx.arc(W / 2, 292, 52, 0, 7);
  ctx.fillStyle = 'rgba(255,209,102,0.18)'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  text(g.grade, W / 2, 312, 56, '#ffd166');
  text('★'.repeat(g.stars) + '☆'.repeat(3 - g.stars) + '  ' + g.label, W / 2, 378, 20, '#ffffff');
  const rows = [
    ['Rings threaded', f.ringsHit + ' / ' + SORTIES[f.sortieIdx].rings.length],
    ['Best combo', 'x' + f.bestCombo],
    ['Flight time', Math.floor(f.time / 60) + ':' + String(Math.floor(f.time % 60)).padStart(2, '0')],
    ['Fuel remaining', Math.round(f.fuel) + '%'],
    ['Damage', Math.round(f.damage) + '%'],
    ['Sortie score', f.score.toLocaleString('en-US')],
    ['Campaign score', state.campaignScore.toLocaleString('en-US')],
  ];
  rows.slice(0, 4).forEach(([k, v], i) => {
    text(k, W / 2 - 250, 420 + i * 30, 16, '#bfe0f2', 'left', 'normal');
    text(v, W / 2 - 30, 420 + i * 30, 16, '#ffffff', 'right');
  });
  rows.slice(4).forEach(([k, v], i) => {
    text(k, W / 2 + 40, 420 + i * 30, 16, '#bfe0f2', 'left', 'normal');
    text(v, W / 2 + 260, 420 + i * 30, 16, '#ffffff', 'right');
  });
  text(f.sortieIdx < 2 && f.landed ? 'ENTER — next sortie · R — fly again · ESC — title' : 'ENTER / R — fly again · ESC — title', W / 2, 556, 17, '#ffd166');
}

function handleKeys(keys) {
  for (const k of keys) {
    if (k === 'm') state.muted = toggleMute();
    if (state.screen === 'title') {
      if (['1', '2', '3'].includes(k) && Number(k) <= state.unlocked) state.sortie = Number(k) - 1;
      if (k === 'q') state.diff = 0;
      if (k === 'w') state.diff = 1;
      if (k === 'e') state.diff = 2;
      if (k === 'enter' || k === 'click' || k === ' ') startSortie(state.sortie, state.diff);
    } else if (state.screen === 'fly') {
      const f = state.flight;
      if (k === 'g') { f.gearDown = !f.gearDown; f.message = f.gearDown ? 'Gear down — three greens' : 'Gear up'; f.messageT = 3; }
      if (k === 'f') { f.flaps = (f.flaps + 1) % 3; f.message = 'Flaps ' + f.flaps; f.messageT = 3; }
      if (k === 'p' || k === 'escape') state.screen = 'pause';
      if (k === 'r') startSortie(state.sortie, state.diff);
    } else if (state.screen === 'pause') {
      if (k === 'p' || k === 'escape' || k === 'enter') state.screen = 'fly';
      if (k === 'r') startSortie(state.sortie, state.diff);
    } else if (state.screen === 'results') {
      const f = state.flight;
      if (k === 'escape') { state.screen = 'title'; state.flight = null; }
      else if (k === 'r') startSortie(state.sortie, state.diff);
      else if (k === 'enter' || k === 'click') {
        if (f.landed && f.sortieIdx < 2) startSortie(f.sortieIdx + 1, state.diff);
        else startSortie(state.sortie, state.diff);
      }
    }
  }
}

let last = performance.now(), lastRings = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys(input.drain());
  if (state.screen === 'title') drawTitle();
  else if (state.screen === 'results') drawResults();
  else {
    const f = state.flight;
    if (state.screen === 'fly' && !shot) {
      stepFlight(f, input.poll(), dt);
      if (f.ringsHit > lastRings) { chime(true); lastRings = f.ringsHit; }
      updateAudio(f);
      if (f.phase === 'done' || f.phase === 'crashed') {
        if (f.phase === 'done') {
          state.campaignScore += f.score;
          state.unlocked = Math.max(state.unlocked, Math.min(3, f.sortieIdx + 2));
          chime(true);
        } else chime(false);
        state.screen = 'results';
      }
    }
    drawWorld(f);
    if (state.screen === 'pause') {
      ctx.fillStyle = 'rgba(6,16,28,0.55)'; ctx.fillRect(0, 0, W, H);
      panel(W / 2 - 260, H / 2 - 130, 520, 260);
      text('PAUSED', W / 2, H / 2 - 50, 40, '#ffd166');
      text('P / ESC — resume · R — restart sortie', W / 2, H / 2 + 4, 17, '#ffffff');
      text('WASD/arrows/mouse fly · SHIFT/CTRL throttle', W / 2, H / 2 + 40, 15, '#bfe0f2', 'center', 'normal');
      text('G gear · F flaps · B brake · M mute', W / 2, H / 2 + 68, 15, '#bfe0f2', 'center', 'normal');
    }
  }
  requestAnimationFrame(frame);
}

if (shot) stageShot(Number(shot));
window.__kestrel = { state, startSortie, stageShot };
requestAnimationFrame(frame);
