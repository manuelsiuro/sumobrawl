export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.soundDefs = {};
  }

  setManifest(manifest) {
    this.soundDefs = manifest.sounds || {};
  }

  init() {
    const initAudio = () => {
      if (this.ctx) return;
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.3;
        this.masterGain.connect(this.ctx.destination);
      } catch (e) {}
    };
    document.addEventListener('click', initAudio, { once: true });
    document.addEventListener('touchstart', initAudio, { once: true });
  }

  _tone(freq, dur, type = 'sine', vol = 0.3, delay = 0) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
    g.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + dur);
    o.connect(g); g.connect(this.masterGain);
    o.start(this.ctx.currentTime + delay);
    o.stop(this.ctx.currentTime + delay + dur);
  }

  _noise(dur, vol = 0.2, delay = 0) {
    if (!this.ctx) return;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * vol;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf;
    g.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + dur);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 0.5;
    s.connect(f); f.connect(g); g.connect(this.masterGain);
    s.start(this.ctx.currentTime + delay);
  }

  play(name) {
    const def = this.soundDefs[name];
    if (!def || !this.ctx) return;
    if (def.tones) def.tones.forEach(t => this._tone(t.freq, t.dur, t.wave || 'sine', t.vol || 0.3, t.delay || 0));
    if (def.noise) def.noise.forEach(n => this._noise(n.dur, n.vol || 0.2, n.delay || 0));
  }
}
