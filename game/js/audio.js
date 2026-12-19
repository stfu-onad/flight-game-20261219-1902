// audio.js — all sound is synthesised with WebAudio (no files, offline):
// engine hum tied to throttle, a chime per ring, thud on a hard knock,
// and a little fanfare on touchdown. Starts on first key/click.

export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Engine: two detuned saws through a low-pass, pitch follows throttle.
      this.engine = this.ctx.createOscillator(); this.engine.type = 'sawtooth';
      this.engine2 = this.ctx.createOscillator(); this.engine2.type = 'square';
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engine.connect(lp); this.engine2.connect(lp);
      lp.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engine.start(); this.engine2.start();
      // Wind: filtered noise, louder with speed.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700;
      this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0;
      noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master);
      noise.start();
    } catch { this.ctx = null; }
  }
  update(throttle, speed, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 55 + throttle * 95;
    this.engine.frequency.setTargetAtTime(f, t, 0.08);
    this.engine2.frequency.setTargetAtTime(f * 1.5 + 3, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying && !this.muted ? 0.05 + throttle * 0.075 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying && !this.muted ? Math.min(0.12, speed / 1600) : 0, t, 0.15);
  }
  tone(freq, at, dur, type = 'sine', vol = 0.22) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  ring() { this.tone(880, 0, 0.35); this.tone(1318, 0.09, 0.45); this.tone(1760, 0.18, 0.5, 'sine', 0.14); }
  thud() { this.tone(70, 0, 0.4, 'triangle', 0.5); this.tone(48, 0.02, 0.5, 'sine', 0.5); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.14, 0.55, 'triangle', 0.26)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
