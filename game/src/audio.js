// All sound is synthesised with WebAudio — no audio files, no network.
// Kick thump, referee whistle, crowd cheer and UI click. Everything is
// guarded so a browser without audio (or a muted tab) never breaks the game.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Browsers only allow audio after a user gesture; call from any key/click.
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = m;
  }

  _tone(freqStart, freqEnd, seconds, type, gain) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + seconds);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Audio is decoration; never let it throw into the game loop.
    }
  }

  _noise(seconds, gain, filterFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start(t);
    } catch {
      // Audio is decoration; never let it throw into the game loop.
    }
  }

  // Short low thump when the ball is kicked; harder kicks sound deeper.
  kick(power = 0.5) {
    this._tone(160 - power * 60, 55, 0.09, 'sine', 0.25 + power * 0.35);
  }

  // Two-blast whistle for full time, one short blast for kick-off.
  whistle(kind = 'short') {
    if (kind === 'fulltime') {
      this._tone(2200, 2200, 0.28, 'square', 0.12);
      setTimeout(() => this._tone(2200, 2200, 0.5, 'square', 0.12), 320);
    } else {
      this._tone(2300, 2100, 0.16, 'square', 0.1);
    }
  }

  // The crowd swells: filtered noise rising and falling.
  cheer() {
    this._noise(1.6, 0.4, 900);
    setTimeout(() => this._noise(1.2, 0.25, 1200), 250);
  }

  click() {
    this._tone(700, 500, 0.05, 'triangle', 0.12);
  }
}
