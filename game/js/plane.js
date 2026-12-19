// plane.js — the little red courier plane: forgiving arcade flight model
// (throttle, pitch, banked turns, stall, fuel, hull) plus its chase-view
// and cockpit artwork, drawn as shaded polygons so it reads at a glance.

import { terrainHeight, WORLD } from './world.js';

export class Plane {
  constructor() { this.reset(); }
  reset() {
    // On final approach south of the strip, already flying — instant fun.
    this.x = 0; this.y = 320; this.z = 2650;
    this.heading = 0;              // facing -z (north), toward the first ring
    this.pitch = 0; this.roll = 0;
    this.speed = 118;              // knots-ish, shown on the HUD
    this.throttle = 0.62;
    this.fuel = 100; this.hull = 100;
    this.crashed = false; this.landed = false;
    this.prop = 0; this.shake = 0;
  }
  get altitude() { return Math.max(0, Math.round((this.y - terrainHeight(this.x, this.z)) * 3.28)); }
  get headingDeg() { return Math.round(((this.heading * 180 / Math.PI) % 360 + 360) % 360); }

  update(dt, input) {
    if (this.crashed || this.landed) return;
    this.prop += dt * (14 + this.throttle * 46);
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + dt * 0.55);
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - dt * 0.55);
    const authority = Math.min(1, this.speed / 90);
    this.pitch += input.pitch * dt * 0.85 * authority;
    this.pitch -= this.pitch * dt * 0.55;                       // self-level
    this.pitch = Math.max(-0.62, Math.min(0.55, this.pitch));
    this.roll += input.roll * dt * 2.4 * authority;
    this.roll -= this.roll * dt * 1.5;
    this.roll = Math.max(-1.15, Math.min(1.15, this.roll));
    this.heading += Math.sin(this.roll) * dt * 0.72 * authority; // banked turn

    const target = 38 + this.throttle * 165 - Math.sin(this.pitch) * 72;
    this.speed += (target - this.speed) * dt * 0.5;
    const stalled = this.speed < 58;
    if (stalled) this.pitch -= dt * 0.5;                        // nose drops
    this.fuel = Math.max(0, this.fuel - dt * (0.22 + this.throttle * 0.85));
    if (this.fuel === 0) this.throttle = Math.max(0, this.throttle - dt * 0.4);

    const v = this.speed * 0.92;                                // world units / s
    const vx = Math.sin(this.heading) * Math.cos(this.pitch) * v;
    const vz = -Math.cos(this.heading) * Math.cos(this.pitch) * v;
    const vy = Math.sin(this.pitch) * v - (stalled ? 26 : 0);
    this.x += vx * dt; this.z += vz * dt; this.y += vy * dt;
    this.y = Math.min(this.y, 1500);
    this.shake = Math.max(0, this.shake - dt * 2.2);

    // Ground contact: gentle on the strip = landing, anything else hurts.
    const ground = terrainHeight(this.x, this.z);
    if (this.y <= ground + 7) {
      const r = WORLD.runway;
      const onStrip = Math.abs(this.x - r.x) < r.width && Math.abs(this.z - r.z) < r.length / 2;
      const gentle = vy > -34 && this.speed < 135 && Math.abs(this.roll) < 0.35;
      if (onStrip && gentle) {
        this.landed = true; this.y = ground + 7;
        this.landingQuality = Math.max(0, 1 - Math.abs(this.x - r.x) / r.width)
          * Math.max(0, 1 - Math.abs(vy) / 34);
      } else if (ground < 2 && vy > -20 && this.speed < 95) {
        this.hull -= 12; this.y = ground + 26; this.pitch = 0.18; this.shake = 0.7; // skip off the bay
      } else {
        this.hull -= gentle ? 18 : 46; this.shake = 1;
        this.y = ground + 30; this.pitch = Math.abs(this.pitch) * 0.4 + 0.12; this.speed *= 0.72;
        if (this.hull <= 0) { this.hull = 0; this.crashed = true; }
      }
    }
    return stalled;
  }
}

// ---- artwork -------------------------------------------------------------
function poly(ctx, pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

// Chase view: big, centred, banked with the plane; prop blur + lit canopy.
export function drawPlaneChase(ctx, cx, cy, scale, roll, pitch, prop, t) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(roll * 0.82); ctx.scale(scale, scale);
  const bob = Math.sin(t * 2.1) * 2; ctx.translate(0, bob - pitch * 26);
  // tailplane + fin
  poly(ctx, [[-64, 26], [64, 26], [44, 40], [-44, 40]], '#b3312c');
  poly(ctx, [[-7, 30], [7, 30], [5, -34], [-5, -34]], '#d9433a');
  poly(ctx, [[-5, -34], [5, -34], [4, -18], [-4, -18]], '#ffd166');
  // main wings with cream tips and roundels
  poly(ctx, [[-218, 16], [-26, -6], [-24, 22], [-196, 44]], '#c93a34');
  poly(ctx, [[218, 16], [26, -6], [24, 22], [196, 44]], '#c93a34');
  poly(ctx, [[-218, 16], [-178, 11], [-168, 38], [-196, 44]], '#f4ead8');
  poly(ctx, [[218, 16], [178, 11], [168, 38], [196, 44]], '#f4ead8');
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * 138, 20, 17, 0, 7); ctx.fillStyle = '#f4ead8'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * 138, 20, 10, 0, 7); ctx.fillStyle = '#2a6f97'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * 138, 20, 4.5, 0, 7); ctx.fillStyle = '#ffd166'; ctx.fill();
  }
  // fuselage, stripe, canopy with glint
  poly(ctx, [[-27, 44], [-20, -38], [20, -38], [27, 44], [12, 58], [-12, 58]], '#e04a41');
  poly(ctx, [[-24, 30], [24, 30], [26, 42], [-26, 42]], '#ffd166');
  poly(ctx, [[-17, -6], [-12, -40], [12, -40], [17, -6], [10, 8], [-10, 8]], '#173f5f');
  poly(ctx, [[-12, -36], [-3, -38], [-6, -4], [-13, -2]], 'rgba(190,230,255,0.75)');
  // engine cowling + spinning prop disc
  ctx.beginPath(); ctx.ellipse(0, -52, 25, 17, 0, 0, 7); ctx.fillStyle = '#8f2723'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -58, 62, 62, 0, 0, 7);
  ctx.fillStyle = 'rgba(240,244,248,0.16)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = prop + i * 2.094;
    ctx.beginPath(); ctx.moveTo(0, -58);
    ctx.lineTo(Math.cos(a) * 60, -58 + Math.sin(a) * 60);
    ctx.strokeStyle = 'rgba(40,34,30,0.55)'; ctx.lineWidth = 7; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, -58, 8, 0, 7); ctx.fillStyle = '#ffd166'; ctx.fill();
  // landing gear
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = '#333'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx * 22, 46); ctx.lineTo(sx * 34, 74); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(sx * 36, 80, 9, 13, 0, 0, 7); ctx.fillStyle = '#22252a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx * 36, 80, 4, 6, 0, 0, 7); ctx.fillStyle = '#cfd6dd'; ctx.fill();
  }
  ctx.restore();
}

// Cockpit view: nose, glareshield and a lit instrument panel.
export function drawCockpit(ctx, W, H, plane, t) {
  const horizonY = H * 0.62;
  poly(ctx, [[W * 0.36, H], [W * 0.455, horizonY], [W * 0.545, horizonY], [W * 0.64, H]], '#c93a34');
  poly(ctx, [[W * 0.455, horizonY], [W * 0.545, horizonY], [W * 0.56, horizonY + 26], [W * 0.44, horizonY + 26]], '#ffd166');
  ctx.beginPath(); ctx.ellipse(W / 2, horizonY - 8, 46, 46, 0, 0, 7);
  ctx.fillStyle = 'rgba(240,244,248,0.14)'; ctx.fill();
  // panel
  const py = H * 0.78;
  poly(ctx, [[0, H], [0, py + 30], [W * 0.18, py], [W * 0.82, py], [W, py + 30], [W, H]], '#20262e');
  ctx.fillStyle = '#2c3540'; ctx.fillRect(0, py + 44, W, 3);
  const dial = (x, label, frac, colour) => {
    ctx.beginPath(); ctx.arc(x, py + 92, 40, 0, 7); ctx.fillStyle = '#10151b'; ctx.fill();
    ctx.strokeStyle = '#8fa3b5'; ctx.lineWidth = 3; ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 8;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 31, py + 92 + Math.sin(a) * 31);
      ctx.lineTo(x + Math.cos(a) * 37, py + 92 + Math.sin(a) * 37);
      ctx.strokeStyle = '#d7e3ee'; ctx.lineWidth = 2; ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(x, py + 92);
    ctx.lineTo(x + Math.cos(a) * 30, py + 92 + Math.sin(a) * 30);
    ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#cfe0ee'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(label, x, py + 148);
  };
  dial(W * 0.26, 'SPEED', plane.speed / 220, '#ffd166');
  dial(W * 0.38, 'ALTITUDE', plane.y / 1100, '#7ee0a3');
  dial(W * 0.62, 'FUEL', plane.fuel / 100, '#ff9f6e');
  dial(W * 0.74, 'HULL', plane.hull / 100, '#8fd0ff');
  // artificial horizon
  const hx = W * 0.5, hy = py + 92;
  ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, 34, 0, 7); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.roll);
  ctx.fillStyle = '#3d8bc2'; ctx.fillRect(-50, -50 + plane.pitch * 60, 100, 50);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-50, plane.pitch * 60, 100, 50);
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, 34, 0, 7); ctx.strokeStyle = '#8fa3b5'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(hx - 18, hy - 2, 36, 4);
}
