// main.js — Sky Courier: Ring Run over Emerald Coast.
// A complete offline flight game: software-3D polygon renderer (terrain,
// sea, town, forest, runway, rings), chase + cockpit cameras, keyboard
// and mouse flight, an 8-ring courier route, fuel/hull, landing grade.
// No network, no assets — every pixel and sound is generated in code.

import { terrainHeight, groundColour, buildScenery, WORLD } from './world.js';
import { Plane, drawPlaneChase, drawCockpit } from './plane.js';
import { Mission, RINGS, RING_RADIUS } from './missions.js';
import { drawHud, drawTargetArrow, banner } from './hud.js';
import { Sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 800;
function resize() {
  // Fixed 1280x800 stage, CSS-stretched to the window: HUD layout and
  // screenshots are identical on every desktop.
  W = canvas.width = 1280;
  H = canvas.height = 800;
}
window.addEventListener('resize', resize); resize();

const scenery = buildScenery();
const plane = new Plane();
const mission = new Mission();
const sound = new Sound();
let state = 'title';            // title | playing | paused | over | win
let view = 'chase';             // chase | cockpit
let stalled = false, elapsed = 0, demoFreeze = false;
const keys = new Set();
let mouse = { x: 0, y: 0, active: false };

const shot = new URLSearchParams(location.search).get('shot');
function setupShot(name) {
  demoFreeze = true; state = 'playing';
  if (name === 'cover') {
    Object.assign(plane, { x: -560, y: 365, z: 820, heading: 0.74, pitch: 0.02, roll: -0.16, speed: 134, throttle: 0.74, fuel: 92, hull: 100 });
    mission.next = 0; mission.score = 0; mission.time = 18;
    mission.message = 'Fly through the glowing rings!'; mission.messageT = 99;
  } else if (name === 'town') {
    Object.assign(plane, { x: 1120, y: 400, z: -300, heading: 0.47, pitch: -0.03, roll: 0.22, speed: 142, throttle: 0.8, fuel: 78, hull: 96 });
    mission.next = 2; mission.score = 1850; mission.time = 74;
    mission.message = 'River Bend clear! +920  Next: Old Town'; mission.messageT = 99;
  } else if (name === 'cockpit') {
    view = 'cockpit';
    Object.assign(plane, { x: -420, y: 625, z: -2050, heading: 0.85, pitch: 0.05, roll: -0.12, speed: 151, throttle: 0.86, fuel: 61, hull: 100 });
    mission.next = 5; mission.score = 5240; mission.time = 168;
    mission.message = 'Snow Ridge clear! +880  Next: Summit Pass'; mission.messageT = 99;
  } else if (name === 'end') {
    Object.assign(plane, { x: 4, y: 78, z: 1980, heading: 0, pitch: -0.04, roll: 0, speed: 68, throttle: 0.2, fuel: 34, hull: 92 });
    mission.next = 8; mission.phase = 'done'; mission.score = 8640; mission.time = 246;
    state = 'win';
  }
}
if (shot) setupShot(shot);

// ---- input ----------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  sound.ensure();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'c' && (state === 'playing')) view = view === 'chase' ? 'cockpit' : 'chase';
  if (k === 'm') sound.toggleMute();
  if (k === 'p' || k === 'escape') {
    if (state === 'playing') state = 'paused';
    else if (state === 'paused') state = 'playing';
  }
  if ((k === 'enter' || k === ' ') && state !== 'playing' && state !== 'paused') startGame();
  if (k === 'r' && state !== 'title') startGame();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
  mouse.active = true;
});
canvas.addEventListener('click', () => {
  sound.ensure();
  if (state === 'title' || state === 'over' || state === 'win') startGame();
});
function startGame() {
  plane.reset(); mission.reset(); state = 'playing'; view = 'chase'; demoFreeze = false;
}
function readInput() {
  const i = { pitch: 0, roll: 0, throttleUp: false, throttleDown: false };
  if (keys.has('arrowup')) i.pitch -= 1;
  if (keys.has('arrowdown')) i.pitch += 1;
  if (keys.has('arrowleft') || keys.has('a')) i.roll -= 1;
  if (keys.has('arrowright') || keys.has('d')) i.roll += 1;
  if (keys.has('w') || keys.has('shift')) i.throttleUp = true;
  if (keys.has('s') || keys.has('control')) i.throttleDown = true;
  if (mouse.active && Math.abs(mouse.x) > 0.14) i.roll += mouse.x * 0.85;
  if (mouse.active && Math.abs(mouse.y) > 0.16) i.pitch += -mouse.y * 0.7;
  i.pitch = Math.max(-1, Math.min(1, i.pitch));
  i.roll = Math.max(-1, Math.min(1, i.roll));
  return i;
}

// ---- 3D projection ----------------------------------------------------------
let cam = null;
function setCamera() {
  const back = view === 'chase' ? 150 : 0;
  const lift = view === 'chase' ? 52 : 10;
  const cp = plane.pitch - (view === 'chase' ? 0.10 : 0.02);
  const f = [Math.sin(plane.heading) * Math.cos(cp), Math.sin(cp), -Math.cos(plane.heading) * Math.cos(cp)];
  const r = [Math.cos(plane.heading), 0, Math.sin(plane.heading)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const shake = plane.shake * 7;
  cam = {
    x: plane.x - f[0] * back + (Math.random() - 0.5) * shake,
    y: plane.y - f[1] * back + lift + (Math.random() - 0.5) * shake,
    z: plane.z - f[2] * back,
    f, r, u, focal: H * 0.92, roll: plane.roll * 0.55,
  };
}
function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  let cx = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
  let cy = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
  const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
  const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
  const rx = cx * cr - cy * sr, ry = cx * sr + cy * cr;
  cx = rx; cy = ry;
  return { x: W / 2 + cx / cz * cam.focal, y: H / 2 - cy / cz * cam.focal, z: cz };
}
function polyPts(pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

// ---- scene rendering ---------------------------------------------------------
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2e7fc4'); g.addColorStop(0.42, '#7ec3ec');
  g.addColorStop(0.62, '#cdeef7'); g.addColorStop(1, '#eaf7ee');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun with glow, fixed bearing so it parallaxes as you turn
  const sunBearing = 2.35;
  let rel = sunBearing - plane.heading;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  if (Math.abs(rel) < 1.2) {
    const sx = W / 2 + Math.tan(rel) * cam.focal, sy = H * 0.16;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
    glow.addColorStop(0, 'rgba(255,246,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,226,150,0.55)');
    glow.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fillStyle = '#fff3c4'; ctx.fill();
  }
  // distant ridge silhouette
  ctx.beginPath(); ctx.moveTo(0, H * 0.60);
  for (let x = 0; x <= W; x += 40) {
    const a = plane.heading + (x / W - 0.5) * 1.7;
    const hgt = 46 + 60 * Math.abs(Math.sin(a * 3.1)) + 34 * Math.sin(a * 7.3);
    ctx.lineTo(x, H * 0.60 - hgt);
  }
  ctx.lineTo(W, H * 0.60); ctx.closePath();
  ctx.fillStyle = 'rgba(110,155,190,0.45)'; ctx.fill();
}

function drawTerrain() {
  const step = 170, range = 3300;
  const gx = Math.round(cam.x / step) * step, gz = Math.round(cam.z / step) * step;
  const quads = [];
  for (let x = gx - range; x < gx + range; x += step) {
    for (let z = gz - range; z < gz + range; z += step) {
      const corners = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]];
      const hs = corners.map(([cx, cz]) => terrainHeight(cx, cz));
      const pts = corners.map(([cx, cz], i) => project(cx, Math.max(hs[i], 0), cz));
      if (pts.some((p) => p.z < 30)) continue;
      const depth = (pts[0].z + pts[2].z) / 2;
      if (depth > 4200) continue;
      if (pts.every((p) => p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80)) continue;
      const avgH = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
      const slope = Math.max(...hs) - Math.min(...hs);
      const shade = 0.55 + Math.max(-0.5, Math.min(0.6, (hs[0] - hs[2]) / 90));
      let colour;
      if (avgH < -4) colour = depth < 900 ? '#1f7fae' : '#2b93c2';       // sea
      else if (avgH < 3) colour = '#37a6c9';                              // shallows
      else colour = groundColour(avgH, slope / step, shade);
      quads.push({ pts, depth, colour, avgH });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    polyPts(q.pts, q.colour);
    const fog = Math.min(0.72, Math.max(0, (q.depth - 1100) / 3600));
    if (fog > 0.02) polyPts(q.pts, `rgba(205,235,248,${fog})`);
  }
  // sea sparkle
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wx = cam.x + Math.sin(i * 37.7 + Math.floor(elapsed * 0.7)) * 1500 + 900;
    const wz = cam.z + Math.cos(i * 53.3) * 1500;
    if (terrainHeight(wx, wz) > 0) continue;
    const p = project(wx, 1, wz);
    if (p.z > 120 && p.z < 2400) { ctx.beginPath(); ctx.moveTo(p.x - 14, p.y); ctx.lineTo(p.x + 14, p.y); ctx.stroke(); }
  }
}

function drawRunway() {
  const r = WORLD.runway, hw = r.width / 2, hl = r.length / 2, y = 15;
  const corners = [[r.x - hw, r.z - hl], [r.x + hw, r.z - hl], [r.x + hw, r.z + hl], [r.x - hw, r.z + hl]]
    .map(([x, z]) => project(x, y, z));
  if (corners.some((p) => p.z < 25)) return;
  polyPts(corners, '#3a4149');
  const inner = [[r.x - hw + 7, r.z - hl + 7], [r.x + hw - 7, r.z - hl + 7],
    [r.x + hw - 7, r.z + hl - 7], [r.x - hw + 7, r.z + hl - 7]].map(([x, z]) => project(x, y + 0.4, z));
  ctx.strokeStyle = '#f2f5f8'; ctx.lineWidth = 3;
  ctx.beginPath(); inner.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.stroke();
  // centreline dashes + threshold bars
  ctx.fillStyle = '#ffffff';
  for (let z = r.z - hl + 60; z < r.z + hl - 40; z += 110) {
    const a = project(r.x - 4, y + 0.5, z), b = project(r.x + 4, y + 0.5, z),
      c = project(r.x + 4, y + 0.5, z + 55), d = project(r.x - 4, y + 0.5, z + 55);
    if (a.z > 25) polyPts([a, b, c, d], '#ffffff');
  }
  for (const zz of [r.z - hl + 26, r.z + hl - 26]) {
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      const a = project(r.x + i * 11 - 3, y + 0.5, zz - 22), b = project(r.x + i * 11 + 3, y + 0.5, zz - 22),
        c = project(r.x + i * 11 + 3, y + 0.5, zz + 22), d = project(r.x + i * 11 - 3, y + 0.5, zz + 22);
      if (a.z > 25) polyPts([a, b, c, d], '#ffffff');
    }
  }
  // edge lights + windsock + hangar
  for (let z = r.z - hl; z <= r.z + hl; z += 130) {
    for (const sx of [-1, 1]) {
      const p = project(r.x + sx * (hw + 9), y + 4, z);
      if (p.z > 25) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 900 / p.z), 0, 7); ctx.fillStyle = '#ffe9a3'; ctx.fill(); }
    }
  }
  const hangar = project(r.x + 190, y, r.z + 120);
  if (hangar.z > 40 && hangar.z < 2600) {
    const s = cam.focal / hangar.z;
    ctx.fillStyle = '#7d8b99'; ctx.fillRect(hangar.x - 55 * s, hangar.y - 42 * s, 110 * s, 42 * s);
    ctx.beginPath(); ctx.arc(hangar.x, hangar.y - 42 * s, 55 * s, Math.PI, 0);
    ctx.fillStyle = '#a8433c'; ctx.fill();
    ctx.fillStyle = '#2c3540'; ctx.fillRect(hangar.x - 34 * s, hangar.y - 36 * s, 68 * s, 36 * s);
  }
}

function drawObjects() {
  const items = [];
  const add = (x, y, z, kind, obj) => {
    const p = project(x, y, z);
    if (p.z > 45 && p.z < 3600 && p.x > -260 && p.x < W + 260 && p.y > -320 && p.y < H + 260)
      items.push({ p, kind, obj, depth: p.z });
  };
  for (const t of scenery.trees) add(t.x, t.h, t.z, 'tree', t);
  for (const h of scenery.houses) add(h.x, h.h, h.z, 'house', h);
  for (const b of scenery.boats) add(b.x, 0, b.z, 'boat', b);
  for (const c of scenery.clouds) add(c.x, c.y, c.z, 'cloud', c);
  add(scenery.lighthouse.x, scenery.lighthouse.h, scenery.lighthouse.z, 'lighthouse', scenery.lighthouse);
  items.sort((a, b) => b.depth - a.depth);
  for (const { p, kind, obj } of items) {
    const s = cam.focal / p.z;
    if (kind === 'tree') {
      const hgt = 62 * obj.s * s, wid = 26 * obj.s * s;
      if (hgt < 3) continue;
      ctx.fillStyle = '#5d4630'; ctx.fillRect(p.x - 2 * s, p.y - 12 * s, 4 * s, 12 * s);
      const green = obj.tone > 0.5 ? '#2e7d46' : '#3c9455';
      for (let i = 0; i < 3; i++) {
        const yy = p.y - 8 * s - i * hgt * 0.30, ww = wid * (1 - i * 0.26);
        ctx.beginPath(); ctx.moveTo(p.x - ww, yy); ctx.lineTo(p.x + ww, yy);
        ctx.lineTo(p.x, yy - hgt * 0.48); ctx.closePath();
        ctx.fillStyle = i === 2 ? '#4cab66' : green; ctx.fill();
      }
    } else if (kind === 'house') {
      const w = obj.w * s, hgt = obj.tall * s;
      if (w < 3) continue;
      ctx.fillStyle = `hsl(${obj.hue},42%,${62 + obj.roof * 14}%)`;
      ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(p.x, p.y - hgt, w / 2, hgt);
      ctx.beginPath(); ctx.moveTo(p.x - w * 0.62, p.y - hgt); ctx.lineTo(p.x + w * 0.62, p.y - hgt);
      ctx.lineTo(p.x, p.y - hgt - w * 0.42); ctx.closePath();
      ctx.fillStyle = obj.roof > 0.5 ? '#a8433c' : '#6b4a8f'; ctx.fill();
      if (w > 22) {
        ctx.fillStyle = '#ffe9a3';
        for (let r2 = 0; r2 < Math.floor(hgt / (16 * s)); r2++)
          for (let c2 = -1; c2 <= 1; c2++)
            if ((r2 + c2 + (obj.hue | 0)) % 2) ctx.fillRect(p.x + c2 * w * 0.28 - 3 * s, p.y - hgt + 8 * s + r2 * 16 * s, 6 * s, 8 * s);
      }
    } else if (kind === 'boat') {
      const w = 46 * s; if (w < 4) continue;
      ctx.beginPath(); ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y);
      ctx.lineTo(p.x + w * 0.32, p.y + w * 0.22); ctx.lineTo(p.x - w * 0.32, p.y + w * 0.22);
      ctx.closePath(); ctx.fillStyle = '#8f4a34'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - w * 1.15); ctx.lineTo(p.x + w * 0.55, p.y);
      ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
    } else if (kind === 'cloud') {
      const w = obj.s * s; if (w < 18) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      for (const [ox, oy, rr] of [[-0.42, 0.08, 0.34], [0, -0.1, 0.46], [0.44, 0.06, 0.36], [0.1, 0.14, 0.4]]) {
        ctx.beginPath(); ctx.ellipse(p.x + ox * w, p.y + oy * w, rr * w, rr * w * 0.52, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(190,215,235,0.5)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.17, w * 0.52, w * 0.15, 0, 0, 7); ctx.fill();
    } else if (kind === 'lighthouse') {
      const hgt = 150 * s, w = 30 * s; if (hgt < 8) continue;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e04a41' : '#f6f2e8';
        const ww = w * (1 - i * 0.09);
        ctx.fillRect(p.x - ww / 2, p.y - hgt * (i + 1) / 5, ww, hgt / 5);
      }
      ctx.fillStyle = '#20262e'; ctx.fillRect(p.x - w * 0.42, p.y - hgt - 14 * s, w * 0.84, 14 * s);
      const beamA = elapsed * 0.7;
      const bx = p.x + Math.cos(beamA) * 240 * s, by = p.y - hgt - 7 * s + Math.sin(beamA) * 26 * s;
      const grad = ctx.createLinearGradient(p.x, by, bx, by);
      grad.addColorStop(0, 'rgba(255,240,170,0.55)'); grad.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - hgt - 7 * s);
      ctx.lineTo(bx, by - 20 * s); ctx.lineTo(bx, by + 20 * s); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y - hgt - 7 * s, 7 * s, 0, 7); ctx.fillStyle = '#fff3c4'; ctx.fill();
    }
  }
}

function drawRings() {
  const order = RINGS.map((r, i) => ({ r, i, p: project(r.x, r.y, r.z) }))
    .filter((o) => o.p.z > 40).sort((a, b) => b.p.z - a.p.z);
  for (const { r, i, p } of order) {
    const isNext = mission.phase === 'rings' && i === mission.next;
    const done = i < mission.next || mission.phase !== 'rings';
    const radius = RING_RADIUS * cam.focal / p.z;
    if (radius < 4 || (radius > 330 && !isNext)) continue;
    // beacon column to the ground for the active ring
    if (isNext) {
      const g = project(r.x, terrainHeight(r.x, r.z), r.z);
      if (g.z > 40) {
        const grad = ctx.createLinearGradient(0, p.y, 0, g.y);
        grad.addColorStop(0, 'rgba(255,209,102,0.34)'); grad.addColorStop(1, 'rgba(255,209,102,0)');
        ctx.fillStyle = grad; ctx.fillRect(p.x - radius * 0.16, p.y, radius * 0.32, g.y - p.y);
      }
    }
    const pulse = isNext ? 1 + Math.sin(elapsed * 4) * 0.045 : 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, radius * pulse, 0, 7);
    ctx.strokeStyle = done ? 'rgba(120,230,160,0.4)' : isNext ? '#ffd166' : 'rgba(110,220,235,0.75)';
    ctx.lineWidth = Math.max(2.5, radius * 0.10); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, radius * pulse * 0.88, 0, 7);
    ctx.strokeStyle = isNext ? 'rgba(255,243,196,0.95)' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = Math.max(1.5, radius * 0.035); ctx.stroke();
    // rotating chevrons on the active ring
    if (isNext) {
      ctx.fillStyle = '#fff3c4';
      for (let k = 0; k < 8; k++) {
        const a = elapsed * 1.4 + k * Math.PI / 4;
        const x = p.x + Math.cos(a) * radius * pulse, y = p.y + Math.sin(a) * radius * pulse;
        ctx.beginPath(); ctx.arc(x, y, Math.max(3, radius * 0.07), 0, 7); ctx.fill();
      }
      ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3c4';
      ctx.fillText(r.label.toUpperCase(), p.x, p.y - radius - 16);
    }
  }
}

function drawShadow() {
  const g = terrainHeight(plane.x, plane.z);
  const p = project(plane.x, Math.max(g, 0) + 1, plane.z);
  if (p.z < 30) return;
  const s = Math.min(1.7, cam.focal / p.z);
  const fade = Math.max(0.08, 0.42 - (plane.y - g) / 1600);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(plane.heading - cam.roll);
  ctx.fillStyle = `rgba(10,30,20,${fade})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 95 * s, 20 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 18 * s, 58 * s, 0, 0, 7); ctx.fill();
  ctx.restore();
}

// ---- overlays ------------------------------------------------------------------
function panelBox(w, h) {
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.fillStyle = 'rgba(8,20,34,0.78)';
  ctx.strokeStyle = 'rgba(150,200,240,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.stroke();
  return { x, y };
}
function centre(s, y, size, colour = '#eaf4ff', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillStyle = colour; ctx.fillText(s, W / 2, y);
}
function drawTitle() {
  const { y } = panelBox(680, 470);
  centre('SKY COURIER', y + 78, 58, '#ffd166');
  centre('Ring Run over Emerald Coast', y + 118, 26, '#aef2c0');
  centre('Thread 8 glowing rings over the harbour, river, old town', y + 168, 19, '#eaf4ff', 'normal');
  centre('and snowy ridge — then land gently on the home strip.', y + 196, 19, '#eaf4ff', 'normal');
  const lines = [
    'W / S  throttle        ↑ ↓  pitch        A D / ← →  bank & turn',
    'Mouse  steer           C  chase / cockpit camera',
    'P  pause               M  mute               R  restart',
  ];
  lines.forEach((l, i) => centre(l, y + 252 + i * 34, 19, '#bcd8f2', 'normal'));
  centre('Watch fuel and hull — centred rings and a soft landing score most.', y + 372, 17, '#8fb6d8', 'normal');
  centre('Click or press Enter to take off', y + 428, 24, '#ffd166');
}
function drawEnd(winGame) {
  const { y } = panelBox(620, 420);
  centre(winGame ? 'ROUTE COMPLETE!' : 'COURIER DOWN', y + 80, 46, winGame ? '#aef2c0' : '#ff8a7a');
  centre(winGame ? 'The mail made it across Emerald Coast.' : 'The little red plane needs repairs.', y + 122, 20, '#eaf4ff', 'normal');
  centre(`Rings cleared   ${Math.min(mission.next, 8)} / 8`, y + 182, 22);
  const mm = Math.floor(mission.time / 60), ss = String(Math.floor(mission.time % 60)).padStart(2, '0');
  centre(`Flight time   ${mm}:${ss}`, y + 222, 22);
  centre(`Final score   ${mission.score}`, y + 268, 30, '#ffd166');
  if (winGame) centre(mission.grade(), y + 312, 24, '#aef2c0');
  centre('Click or press Enter to fly again', y + 372, 21, '#bcd8f2');
}

// ---- main loop -------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  elapsed += dt;

  if (state === 'playing' && !demoFreeze) {
    const prev = { x: plane.x, y: plane.y, z: plane.z };
    const hullBefore = plane.hull;
    stalled = !!plane.update(dt, readInput());
    if (plane.hull < hullBefore) sound.thud();
    const event = mission.update(dt, plane, prev);
    if (event === 'ring') sound.ring();
    if (plane.landed && mission.phase !== 'done') {
      mission.landed(plane.landingQuality || 0.5);
      state = 'win'; sound.fanfare();
    }
    if (plane.crashed) { state = 'over'; sound.thud(); }
    sound.update(plane.throttle, plane.speed, true);
  } else if (state === 'title' && !demoFreeze) {
    // Attract mode: gentle autopilot circle over the bay behind the title.
    plane.heading += dt * 0.11; plane.roll = 0.34; plane.pitch = 0.02;
    plane.prop += dt * 34;
    plane.x += Math.sin(plane.heading) * 105 * dt;
    plane.z += -Math.cos(plane.heading) * 105 * dt;
    plane.y += (380 - plane.y) * dt * 0.4;
    sound.update(0, 0, false);
  } else {
    plane.prop += dt * (10 + plane.throttle * 40);
    sound.update(plane.throttle, plane.speed, state === 'playing');
  }

  setCamera();
  drawSky();
  drawTerrain();
  drawRunway();
  drawObjects();
  drawRings();
  drawShadow();

  if (view === 'chase') {
    drawPlaneChase(ctx, W / 2, H * 0.60, Math.min(1.05, H / 780), plane.roll, plane.pitch, plane.prop, elapsed);
  } else {
    drawCockpit(ctx, W, H, plane, elapsed);
    // centre reticle
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(W / 2, H * 0.46, 22, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2 - 34, H * 0.46); ctx.lineTo(W / 2 - 12, H * 0.46);
    ctx.moveTo(W / 2 + 12, H * 0.46); ctx.lineTo(W / 2 + 34, H * 0.46); ctx.stroke();
  }

  if (state !== 'title') {
    drawHud(ctx, W, H, plane, mission, view, stalled);
    const tgt = mission.target;
    if (tgt && state === 'playing') {
      const p = project(tgt.x, tgt.y, tgt.z);
      const dist = Math.hypot(plane.x - tgt.x, plane.y - tgt.y, plane.z - tgt.z);
      if (p.z > 0) drawTargetArrow(ctx, W, H, p.x, p.y, dist);
      else drawTargetArrow(ctx, W, H, W / 2 - (p.x - W / 2), H + 100, dist);
    } else if (mission.phase === 'landing' && state === 'playing') {
      const p = project(WORLD.runway.x, 60, WORLD.runway.z);
      const dist = Math.hypot(plane.x - WORLD.runway.x, plane.z - WORLD.runway.z);
      if (p.z > 0) drawTargetArrow(ctx, W, H, p.x, p.y, dist);
    }
  }
  if (state === 'title') drawTitle();
  if (state === 'paused') { panelBox(420, 190); centre('PAUSED', H / 2 - 18, 42, '#ffd166'); centre('Press P to resume · R to restart', H / 2 + 34, 19, '#bcd8f2', 'normal'); }
  if (state === 'win') drawEnd(true);
  if (state === 'over') drawEnd(false);
}
requestAnimationFrame(frame);
