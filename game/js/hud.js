// hud.js — flight instruments over the 3D view: compass tape, speed and
// altitude tapes, throttle, fuel/hull bars, mission card, radar minimap
// with the ring route, and an off-screen arrow to the next ring.

import { RINGS } from './missions.js';
import { WORLD } from './world.js';

const INK = '#eaf4ff', DIM = 'rgba(190,215,240,0.85)';
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,22,36,0.72)';
  ctx.strokeStyle = 'rgba(150,200,240,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}
function text(ctx, s, x, y, size, colour = INK, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = colour; ctx.fillText(s, x, y);
}

export function drawHud(ctx, W, H, plane, mission, view, stalled) {
  // Compass tape (top centre)
  const cw = 380, cx = W / 2 - cw / 2;
  panel(ctx, cx, 14, cw, 46);
  ctx.save(); ctx.beginPath(); ctx.rect(cx + 6, 14, cw - 12, 46); ctx.clip();
  const hdg = plane.headingDeg;
  for (let deg = 0; deg < 360; deg += 15) {
    let d = deg - hdg;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    if (Math.abs(d) > 62) continue;
    const x = W / 2 + d * 3.1;
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[deg];
    if (label) text(ctx, label, x, 42, 17, label.length === 1 ? '#ffd166' : INK, 'center');
    else { ctx.fillStyle = DIM; ctx.fillRect(x - 1, 34, 2, 12); }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(W / 2 - 8, 14); ctx.lineTo(W / 2 + 8, 14); ctx.lineTo(W / 2, 26); ctx.fill();
  text(ctx, `${String(hdg).padStart(3, '0')}°`, W / 2, 76, 15, DIM, 'center');

  // Speed tape (left) and altitude tape (right)
  tape(ctx, 18, H * 0.30, 'SPEED', Math.round(plane.speed), 'kt', plane.speed / 220, '#ffd166');
  tape(ctx, W - 118, H * 0.30, 'ALTITUDE', plane.altitude, 'ft', plane.y / 1100, '#7ee0a3');

  // Mission card (top left)
  panel(ctx, 18, 14, 300, 96);
  text(ctx, 'SKY COURIER — RING RUN', 34, 42, 16, '#ffd166');
  const tgt = mission.target;
  const obj = mission.phase === 'rings'
    ? `Ring ${mission.next + 1}/8 · ${tgt.label}`
    : mission.phase === 'landing' ? 'Land on the home strip' : 'Route complete!';
  text(ctx, obj, 34, 68, 17);
  const mm = String(Math.floor(mission.time / 60)), ss = String(Math.floor(mission.time % 60)).padStart(2, '0');
  text(ctx, `Score ${mission.score}   Time ${mm}:${ss}`, 34, 94, 15, DIM);

  // Throttle + fuel + hull (bottom left)
  panel(ctx, 18, H - 132, 250, 114);
  bar(ctx, 34, H - 104, 218, 'THROTTLE', plane.throttle, '#ffd166');
  bar(ctx, 34, H - 72, 218, 'FUEL', plane.fuel / 100, plane.fuel < 25 ? '#ff6b5e' : '#ff9f6e');
  bar(ctx, 34, H - 40, 218, 'HULL', plane.hull / 100, plane.hull < 35 ? '#ff6b5e' : '#8fd0ff');

  drawRadar(ctx, W - 196, H - 196, 178, plane, mission);

  if (stalled) banner(ctx, W, H * 0.24, 'STALL — nose down, add throttle (W)', '#ff6b5e');
  else if (plane.fuel < 18 && plane.fuel > 0) banner(ctx, W, H * 0.24, 'LOW FUEL', '#ffb35e');
  if (mission.messageT > 0 && mission.phase !== 'done')
    banner(ctx, W, H * 0.17, mission.message, '#aef2c0');
  text(ctx, view === 'chase' ? 'CHASE CAM · C cockpit' : 'COCKPIT · C chase cam', W - 18, 36, 14, DIM, 'right');
}

function tape(ctx, x, y, label, value, unit, frac, colour) {
  panel(ctx, x, y, 100, 168);
  text(ctx, label, x + 50, y + 28, 13, DIM, 'center');
  text(ctx, String(value), x + 50, y + 72, 34, colour, 'center');
  text(ctx, unit, x + 50, y + 94, 14, DIM, 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x + 18, y + 112, 64, 10);
  ctx.fillStyle = colour; ctx.fillRect(x + 18, y + 112, 64 * Math.max(0, Math.min(1, frac)), 10);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = DIM; ctx.fillRect(x + 18 + i * 16, y + 132, 2, 9); }
}
function bar(ctx, x, y, w, label, frac, colour) {
  text(ctx, label, x, y - 6, 12, DIM);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, w * Math.max(0, Math.min(1, frac)), 11, 5); ctx.fill();
}
export function banner(ctx, W, y, s, colour) {
  ctx.font = 'bold 26px system-ui, sans-serif';
  const w = ctx.measureText(s).width + 44;
  panel(ctx, W / 2 - w / 2, y - 34, w, 50);
  text(ctx, s, W / 2, y, 26, colour, 'center');
}

// Radar: island outline, route rings (done dim, next pulsing), runway,
// and the plane as a heading wedge.
function drawRadar(ctx, x, y, size, plane, mission) {
  panel(ctx, x, y, size, size);
  const cx = x + size / 2, cy = y + size / 2, k = size / 2 / 3600;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, size, size, 12); ctx.clip();
  ctx.fillStyle = 'rgba(38,110,160,0.55)'; ctx.fillRect(x, y, size, size);
  ctx.beginPath(); ctx.ellipse(cx, cy, 3300 * k, 3500 * k, 0, 0, 7);
  ctx.fillStyle = 'rgba(84,160,96,0.9)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy - 1900 * k, 2400 * k, 900 * k, 0, 0, 7);
  ctx.fillStyle = 'rgba(235,242,248,0.85)'; ctx.fill();
  text(ctx, 'N', cx, y + 20, 14, INK, 'center');
  // runway
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(cx + WORLD.runway.x * k - 3, cy + WORLD.runway.z * k - 16, 6, 32);
  RINGS.forEach((r, i) => {
    const rx = cx + r.x * k, ry = cy + r.z * k;
    ctx.beginPath(); ctx.arc(rx, ry, i === mission.next && mission.phase === 'rings' ? 8 : 5, 0, 7);
    ctx.strokeStyle = i < mission.next ? 'rgba(160,230,180,0.6)' : '#ffd166';
    ctx.lineWidth = i === mission.next ? 3.5 : 2; ctx.stroke();
  });
  const px = cx + plane.x * k, py = cy + plane.z * k;
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fillStyle = '#ff5548'; ctx.fill(); ctx.restore();
  ctx.restore();
  text(ctx, 'EMERALD COAST', cx, y + size - 10, 11, DIM, 'center');
}

// Arrow at screen edge pointing toward the next ring + distance.
export function drawTargetArrow(ctx, W, H, sx, sy, dist) {
  const onScreen = sx > 60 && sx < W - 60 && sy > 60 && sy < H - 60;
  if (onScreen) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 7); ctx.stroke();
    text(ctx, `${Math.round(dist)}m`, sx, sy - 36, 16, '#ffd166', 'center');
    return;
  }
  const cx = W / 2, cy = H / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const ex = cx + Math.cos(a) * (W * 0.36), ey = cy + Math.sin(a) * (H * 0.34);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -16); ctx.lineTo(-6, 0); ctx.lineTo(-14, 16);
  ctx.closePath(); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.restore();
  text(ctx, `${Math.round(dist)}m`, ex, ey + 38, 16, '#ffd166', 'center');
}
