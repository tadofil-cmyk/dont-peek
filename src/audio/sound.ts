import type { UserSettings } from '../ui/settings';
import { DEFAULT_SETTINGS } from '../ui/settings';

const EERIE_NOTES = [110, 116.54, 130.81, 164.81, 174.61, 207.65];
const PULSE_MOTIF = [110, 110, 130.81, 116.54]; // A2 -> A2 -> C3 -> Bb2 (dark Phrygian pulse)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientStarted = false;
  private thunderTimer: number | null = null;
  private eerieTimer: number | null = null;
  private pulseTimer: number | null = null;
  private creakTimer: number | null = null;
  private pulseStep = 0;
  private heartbeatTimer: number | null = null;
  private settings: UserSettings = { ...DEFAULT_SETTINGS };

  private ambientTargetGain(s: UserSettings): number {
    return s.musicEnabled ? s.ambientVolume * 0.48 : 0;
  }

  private isMusicAudible(): boolean {
    return !this.settings.muted && this.settings.musicEnabled && this.settings.ambientVolume > 0.01;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.ambientTargetGain(this.settings);
      this.ambientGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.ambientStarted) this.startAmbient();
  }

  public applySettings(s: UserSettings): void {
    this.settings = { ...s };
    if (this.ctx && this.masterGain && this.ambientGain && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(s.muted ? 0 : 1, now, 0.06);
      this.ambientGain.gain.setTargetAtTime(this.ambientTargetGain(s), now, 0.12);
      this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.08);
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number, pink = true): AudioBuffer {
    const size = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < size; i++) {
      const white = Math.random() * 2 - 1;
      if (!pink) {
        data[i] = white;
      } else {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private startAmbient(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientGain || this.ambientStarted) return;
    this.ambientStarted = true;

    // 1. Dážď (filtrovaný ružový šum) + jemný nočný vietor
    const noiseBuffer = this.createNoiseBuffer(ctx, 5, true);

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.46;
    rainGain.connect(this.ambientGain);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 340;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2300;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(rainGain);
    src.start();

    // Jemný prievan / vietor okolo okien
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 280;
    windBp.Q.value = 2.4;

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.085;
    windLfoGain.gain.value = 125;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windBp.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0.28;

    windSrc.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(this.ambientGain);
    windSrc.start();

    // 2. Temný napínavý ambientný drone (A1 + E2 + C2 + jemný detune & pomalé dýchanie filtra)
    const droneBus = ctx.createGain();
    droneBus.gain.value = 0.36;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 220;
    droneFilter.Q.value = 1.6;

    // Pomalé dýchanie filtra (LFO)
    const filterLfo = ctx.createOscillator();
    const filterLfoGain = ctx.createGain();
    filterLfo.type = 'sine';
    filterLfo.frequency.value = 0.065;
    filterLfoGain.gain.value = 95;
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(droneFilter.frequency);
    filterLfo.start();

    droneFilter.connect(droneBus);
    droneBus.connect(this.ambientGain);

    const droneVoices: { type: OscillatorType; freq: number; gain: number }[] = [
      { type: 'sine', freq: 55, gain: 0.42 }, // A1 sub foundation
      { type: 'triangle', freq: 55.38, gain: 0.2 }, // slow dark beating
      { type: 'triangle', freq: 82.41, gain: 0.16 }, // E2 fifth
      { type: 'sine', freq: 65.41, gain: 0.18 }, // C2 minor third
      { type: 'sine', freq: 116.54, gain: 0.06 }, // Bb2 phrygian tension
    ];

    droneVoices.forEach((v, idx) => {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = v.type;
      osc.frequency.value = v.freq;
      vg.gain.value = v.gain;

      // Jemná modulácia hlasitosti vyšších napätých hlasov
      if (idx >= 3) {
        const ampLfo = ctx.createOscillator();
        const ampDepth = ctx.createGain();
        ampLfo.type = 'sine';
        ampLfo.frequency.value = idx === 3 ? 0.042 : 0.031;
        ampDepth.gain.value = v.gain * 0.55;
        ampLfo.connect(ampDepth);
        ampDepth.connect(vg.gain);
        ampLfo.start();
      }

      osc.connect(vg);
      vg.connect(droneFilter);
      osc.start();
    });

    // 3. Jemný temný pulz (pomalá hororová linka v A frýgickej stupnici)
    this.pulseTimer = window.setInterval(() => {
      this.playEeriePulse();
    }, 2400);

    // 4. Občasné vzdialené tajomné tóny v temnej stupnici
    const scheduleEerie = () => {
      const wait = 8500 + Math.random() * 10500;
      this.eerieTimer = window.setTimeout(() => {
        this.playEerieNote();
        scheduleEerie();
      }, wait);
    };
    scheduleEerie();

    // 5. Občasné zavŕzganie starého dreva v dome
    const scheduleCreak = () => {
      const wait = 12500 + Math.random() * 14000;
      this.creakTimer = window.setTimeout(() => {
        this.playDistantCreak();
        scheduleCreak();
      }, wait);
    };
    scheduleCreak();

    // 6. Občasný vzdialený hrom
    const scheduleThunder = () => {
      const wait = 16000 + Math.random() * 18000;
      this.thunderTimer = window.setTimeout(() => {
        this.playThunder();
        scheduleThunder();
      }, wait);
    };
    scheduleThunder();
  }

  private playEeriePulse(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientGain || !this.isMusicAudible()) return;
    const now = ctx.currentTime;
    const freq = PULSE_MOTIF[this.pulseStep % PULSE_MOTIF.length];
    this.pulseStep += 1;

    const sub = ctx.createOscillator();
    const over = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, now);
    over.type = 'triangle';
    over.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.24;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 1.8);

    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 1.95);

    sub.connect(lp);
    over.connect(overGain);
    overGain.connect(lp);
    lp.connect(g);
    g.connect(this.ambientGain);

    sub.start(now);
    over.start(now);
    sub.stop(now + 2.05);
    over.stop(now + 2.05);
  }

  private playDistantCreak(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientGain || !this.isMusicAudible()) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    const base = 170 + Math.random() * 90;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.78, now + 0.45);
    osc.frequency.linearRampToValueAtTime(base * 0.92, now + 0.78);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(360, now + 0.8);
    bp.Q.value = 5.5;

    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.038, now + 0.12);
    g.gain.linearRampToValueAtTime(0.022, now + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.ambientGain);

    osc.start(now);
    osc.stop(now + 0.9);
  }

  private playEerieNote(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientGain || !this.isMusicAudible()) {
      return;
    }
    const now = ctx.currentTime;
    const freq = EERIE_NOTES[Math.floor(Math.random() * EERIE_NOTES.length)];

    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = freq;
    harmonic.type = 'triangle';
    harmonic.frequency.value = freq * 2.004;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 4.2);

    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 4.4);

    const hGain = ctx.createGain();
    hGain.gain.value = 0.22;

    osc.connect(lp);
    harmonic.connect(hGain);
    hGain.connect(lp);
    lp.connect(g);
    g.connect(this.ambientGain);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 4.5);
    harmonic.stop(now + 4.5);
  }

  private playThunder(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientGain || !this.isMusicAudible()) {
      return;
    }
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 2.8, true);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(150, now);
    lp.frequency.exponentialRampToValueAtTime(48, now + 2.6);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.38, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.65);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambientGain);
    src.start(now);
    src.stop(now + 2.8);
  }

  public setHeartbeat(active: boolean): void {
    if (!active) {
      if (this.heartbeatTimer !== null) {
        window.clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      return;
    }
    if (this.heartbeatTimer !== null) return;
    const beat = () => {
      const ctx = this.ctx;
      if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
      const now = ctx.currentTime;
      const thump = (offset: number, freq: number, peak: number) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.16);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(peak, now + offset + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      };
      thump(0, 74, 0.26);
      thump(0.22, 62, 0.18);
    };
    beat();
    this.heartbeatTimer = window.setInterval(beat, 1150);
  }

  /** Jemné kliknutie na tlačidlo alebo UI prvok. */
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.038);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.048);
  }

  /** Plynulé vytiahnutie rolety nahor (šuchot látky + mechanické kliknutia + napätie). */
  public playBlindPullUp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Šuchot látky stúpajúcej nahor
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.85, true);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.72);
    bp.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.12);
    g.gain.setValueAtTime(0.26, now + 0.56);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.82);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.85);

    // Jemné zúbky navíjacieho mechanizmu rolety
    for (let i = 0; i < 6; i++) {
      const t = now + 0.08 + i * 0.105;
      const tick = ctx.createOscillator();
      const tg = ctx.createGain();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(760 + i * 35, t);
      tick.frequency.exponentialRampToValueAtTime(280, t + 0.025);
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.linearRampToValueAtTime(0.075, t + 0.004);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      tick.connect(tg);
      tg.connect(this.sfxGain);
      tick.start(t);
      tick.stop(t + 0.035);
    }

    // Subtílny nádych napätia
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(68, now);
    sub.frequency.linearRampToValueAtTime(96, now + 0.78);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.55);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.9);
  }

  /** Spustenie rolety späť nadol + jemné dosadnutie drevenej lišty. */
  public playBlindPullDown(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.62, true);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.frequency.exponentialRampToValueAtTime(380, now + 0.54);
    bp.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.6);

    // Dosadnutie lišty na parapet
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, now + 0.48);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.62);
    tg.gain.setValueAtTime(0.001, now + 0.48);
    tg.gain.linearRampToValueAtTime(0.2, now + 0.5);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.64);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now + 0.48);
    thud.stop(now + 0.66);
  }

  /** Tiché odhalenie Príšery pri Sneak Peeku. */
  public playSneakMonster(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (this.settings.disableJumpscare) {
      [98, 116.5, 146.8].forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now);
        osc.stop(now + 1.2);
      });
      return;
    }

    // Disonantný kovový škríp + sub úder
    const freqs = [55, 233, 247, 587];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx === 0 ? 0.62 : 0.94), now + 0.95);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(idx === 0 ? 180 : 1800, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.42 : 0.11, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 1.1);
    });
  }

  public playCard(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.12, false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  public playLock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const click = (offset: number, freq: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + offset + 0.07);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.32, now + offset + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    };
    click(0, 920);
    click(0.085, 640);
  }

  public playKick(blocked = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(blocked ? 150 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.25);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = blocked ? 420 : 280;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playCraft(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [330, 440, 554].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.linearRampToValueAtTime(0.22, now + i * 0.06 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.25);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.27);
    });
  }

  public playAxe(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.55);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playWhisper(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.38, true);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(1800, now + 0.35);
    bp.Q.value = 3.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.38);
  }

  public playPeekTension(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.linearRampToValueAtTime(92, now + 1.45);
    osc2.frequency.setValueAtTime(130, now);
    osc2.frequency.linearRampToValueAtTime(142, now + 1.45);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 1.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.6);
    osc2.stop(now + 1.6);
  }

  public playMonsterReveal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (this.settings.disableJumpscare) {
      [110, 130.8, 155.6].forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now);
        osc.stop(now + 1.05);
      });
      return;
    }

    const freqs = [58, 311, 329, 622, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx === 0 ? 0.55 : 0.92), now + 0.75);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.55 : 0.16, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.9);
    });
  }

  public playEmptyRelief(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [220, 277.2, 329.6].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.07 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.9);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.95);
    });
  }

  public dispose(): void {
    if (this.thunderTimer !== null) window.clearTimeout(this.thunderTimer);
    if (this.eerieTimer !== null) window.clearTimeout(this.eerieTimer);
    if (this.creakTimer !== null) window.clearTimeout(this.creakTimer);
    if (this.pulseTimer !== null) window.clearInterval(this.pulseTimer);
    this.setHeartbeat(false);
  }
}

export const sound = new SoundEngine();
