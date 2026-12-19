// missions.js — the courier route: eight glowing rings over the coast,
// then a gentle landing back on the home strip. Score rewards clean,
// centred ring passes and a soft touchdown; fuel and hull keep it honest.

export const RINGS = [
  { x: 0,     y: 300, z: 200,   label: 'Harbour Gate' },
  { x: 900,   y: 360, z: -500,  label: 'River Bend' },
  { x: 1600,  y: 330, z: -1250, label: 'Old Town' },
  { x: 2350,  y: 420, z: -1050, label: 'Lighthouse' },
  { x: 1500,  y: 560, z: -2300, label: 'Snow Ridge' },
  { x: 200,   y: 620, z: -2600, label: 'Summit Pass' },
  { x: -1300, y: 480, z: -1700, label: 'Pine Valley' },
  { x: -1100, y: 340, z: 300,   label: 'Homeward' },
];
export const RING_RADIUS = 95;

export class Mission {
  constructor() { this.reset(); }
  reset() {
    this.next = 0; this.score = 0; this.time = 0;
    this.phase = 'rings';           // rings -> landing -> done
    this.message = 'Fly through the glowing rings!';
    this.messageT = 6; this.lastSplit = 0;
  }
  get target() { return this.phase === 'rings' ? RINGS[this.next] : null; }
  // Returns 'ring' | 'landed' | null for sound / banner hooks.
  update(dt, plane, prev) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.phase === 'rings') {
      const r = RINGS[this.next];
      // Crossed the ring plane between frames? Measure distance to centre.
      const dPrev = Math.hypot(prev.x - r.x, prev.y - r.y, prev.z - r.z);
      const dNow = Math.hypot(plane.x - r.x, plane.y - r.y, plane.z - r.z);
      if (dNow < RING_RADIUS && dPrev >= dNow) {
        const centred = 1 - dNow / RING_RADIUS;
        const pts = 400 + Math.round(centred * 600);
        this.score += pts;
        this.next++;
        if (this.next >= RINGS.length) {
          this.phase = 'landing';
          this.message = 'Route complete — land gently on the home strip!';
        } else {
          this.message = `${r.label} clear! +${pts}  Next: ${RINGS[this.next].label}`;
        }
        this.messageT = 4;
        return 'ring';
      }
      if (dNow < RING_RADIUS * 2.6 && dPrev < RING_RADIUS && dNow > dPrev + 30 && !this._warned) {
        this._warned = true; this.message = 'So close — circle back through the ring centre'; this.messageT = 3;
      }
      if (dNow > RING_RADIUS * 3) this._warned = false;
    }
    return null;
  }
  landed(quality) { // quality 0..1, soft + centred = 1
    this.phase = 'done';
    const bonus = 500 + Math.round(quality * 1000) + Math.max(0, 600 - Math.round(this.time) * 2);
    this.score += bonus;
    this.message = `Touchdown! Landing bonus +${bonus}`;
    this.messageT = 99;
    return bonus;
  }
  grade() {
    if (this.score >= 8500) return 'S — Ace Courier';
    if (this.score >= 7000) return 'A — Sky Courier';
    if (this.score >= 5200) return 'B — Route Pilot';
    if (this.score >= 3200) return 'C — Mail Runner';
    return 'D — Student Pilot';
  }
}
