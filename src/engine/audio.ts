const BPM = 132;
const SPQ = 60 / BPM / 4;
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const MELODY = [
  72, 0, 76, 0, 79, 0, 84, 0, 79, 0, 76, 0, 72, 0, 0, 0,
  72, 0, 76, 0, 79, 0, 84, 0, 86, 0, 84, 0, 79, 0, 0, 0,
  71, 0, 74, 0, 79, 0, 83, 0, 79, 0, 74, 0, 71, 0, 0, 0,
  71, 0, 74, 0, 79, 0, 83, 0, 86, 0, 83, 0, 79, 0, 74, 0,
  69, 0, 72, 0, 76, 0, 81, 0, 76, 0, 72, 0, 69, 0, 0, 0,
  69, 0, 72, 0, 76, 0, 81, 0, 84, 0, 81, 0, 76, 0, 0, 0,
  65, 0, 69, 0, 72, 0, 77, 0, 72, 0, 69, 0, 65, 0, 0, 0,
  65, 0, 69, 0, 72, 0, 77, 0, 81, 0, 84, 0, 86, 0, 84, 0,
];
const BASSROOT = [48, 48, 43, 43, 45, 45, 41, 41];

export class StudioAudio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  recGain: GainNode | null = null;
  dest: MediaStreamAudioDestinationNode | null = null;
  musicBus: GainNode | null = null;
  musicGate: GainNode | null = null;
  sfxBus: GainNode | null = null;
  noiseBuf: AudioBuffer | null = null;
  nextTime = 0;
  stepIdx = 0;
  customActive = false;
  customSrc: AudioBufferSourceNode | null = null;
  customBuf: AudioBuffer | null = null;
  timer: number | null = null;
  muted = false;
  musicVol = 0.7;
  playing = true;

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;

    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;

    const monitor = ctx.createGain();
    monitor.gain.value = 0.9;
    this.dest = ctx.createMediaStreamDestination();
    this.recGain = ctx.createGain();
    this.recGain.gain.value = 1;

    this.master.connect(monitor);
    monitor.connect(ctx.destination);
    this.master.connect(this.recGain);
    this.recGain.connect(this.dest);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVol * 0.9;
    this.musicGate = ctx.createGain();
    this.musicGate.gain.value = this.playing ? 1 : 0;
    this.musicBus.connect(this.musicGate);
    this.musicGate.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;
    this.sfxBus.connect(this.master);

    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedTick(), 90);
    if (this.customBuf) this.startCustomSource();
  }

  private tone(type: OscillatorType, freq: number, t: number, dur: number, vol: number, dest?: AudioNode | null, freqEnd?: number) {
    if (!this.ctx || !this.sfxBus) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private noiseHit(t: number, dur: number, vol: number, filterType: BiquadFilterType, freq: number, freqEnd: number, q: number, dest?: AudioNode | null) {
    if (!this.ctx || !this.noiseBuf || !this.sfxBus) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q || 1;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest || this.sfxBus);
    s.start(t);
    s.stop(t + dur + 0.03);
  }

  private schedTick() {
    if (!this.ctx) return;
    const ct = this.ctx.currentTime;
    if (!this.playing || this.customActive) {
      this.nextTime = ct + 0.08;
      return;
    }
    while (this.nextTime < ct + 0.24) {
      this.scheduleStep(this.stepIdx, this.nextTime);
      this.stepIdx = (this.stepIdx + 1) % 128;
      this.nextTime += SPQ;
    }
  }

  private scheduleStep(i: number, t: number) {
    if (!this.ctx || !this.musicBus) return;
    const bar = Math.floor(i / 16);
    const m = MELODY[i];
    if (m) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = 'square';
      o.frequency.value = midi(m);
      f.type = 'lowpass';
      f.frequency.value = 2600;
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(f);
      f.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.24);
    }
    if (i % 4 === 0) {
      const root = BASSROOT[bar] + (i % 8 === 4 ? 12 : 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = midi(root);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.26);
    }
    if (i % 4 === 0) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.16);
    }
    if (i % 8 === 4) this.noiseHit(t, 0.09, 0.14, 'bandpass', 1800, 0, 1.2, this.musicBus);
    if (i % 2 === 0) this.noiseHit(t, 0.03, i % 4 === 2 ? 0.065 : 0.04, 'highpass', 6500, 0, 1, this.musicBus);
  }

  sfxPop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sine', 560, t, 0.12, 0.36, null, 180);
    this.noiseHit(t, 0.03, 0.16, 'highpass', 2000, 0, 1);
  }
  sfxSwoosh() {
    if (!this.ctx) return;
    this.noiseHit(this.ctx.currentTime, 0.28, 0.18, 'bandpass', 500, 2600, 1.4);
  }
  sfxSparkle() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) this.tone('sine', 1800 + Math.random() * 1100, t + i * 0.055, 0.14, 0.08);
  }
  sfxClick() {
    if (!this.ctx) return;
    this.tone('square', 880, this.ctx.currentTime, 0.045, 0.08);
  }
  sfxJump() {
    if (!this.ctx) return;
    this.tone('sine', 280, this.ctx.currentTime, 0.18, 0.18, null, 620);
  }
  sfxLand() {
    if (!this.ctx) return;
    this.noiseHit(this.ctx.currentTime, 0.1, 0.2, 'lowpass', 400, 0, 1);
  }
  sfxFanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => {
      this.tone('square', midi(m), t + i * 0.1, 0.28, 0.12);
      this.tone('triangle', midi(m - 12), t + i * 0.1, 0.3, 0.14);
    });
    [84, 88, 91, 96].forEach((m) => {
      this.tone('square', midi(m), t + 0.45, 0.8, 0.08);
      this.tone('triangle', midi(m), t + 0.45, 0.85, 0.09);
    });
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03);
    }
  }

  setPlaying(p: boolean) {
    this.playing = p;
    if (this.ctx && this.musicGate) {
      this.musicGate.gain.setTargetAtTime(p ? 1 : 0, this.ctx.currentTime, 0.08);
    }
  }

  setVolume(vol: number) {
    this.musicVol = vol;
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(vol * 0.9, this.ctx.currentTime, 0.05);
    }
  }

  async loadCustomFile(file: File) {
    this.unlock();
    if (!this.ctx) throw new Error('Áudio indisponível neste navegador.');
    const buf = await file.arrayBuffer();
    const decoded = await this.ctx.decodeAudioData(buf);
    this.customBuf = decoded;
    this.startCustomSource();
  }

  startCustomSource() {
    if (!this.ctx || !this.customBuf || !this.musicBus) return;
    this.stopCustomSource();
    const s = this.ctx.createBufferSource();
    s.buffer = this.customBuf;
    s.loop = true;
    s.connect(this.musicBus);
    s.start();
    this.customSrc = s;
    this.customActive = true;
  }

  stopCustomSource() {
    if (this.customSrc) {
      try {
        this.customSrc.stop();
      } catch {
        // ignore
      }
      this.customSrc = null;
    }
    this.customActive = false;
  }

  clearCustomFile() {
    this.stopCustomSource();
    this.customBuf = null;
  }

  dispose() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.stopCustomSource();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
