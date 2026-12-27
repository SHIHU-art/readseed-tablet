// Offline gentle procedural light-music player for ReadSeed reading sessions.
// Uses Web Audio API (0 KB APK footprint, 100% offline, warm electric-piano / music-box timbre)
// with 5 soothing melodies, automatic random shuffling, and smooth voice auto-ducking.

export interface BgmTrackInfo {
  id: string;
  name: string;
}

interface TrackSpec {
  id: string;
  name: string;
  tempoBpm: number;
  // MIDI note numbers (0 = rest) for a gentle 16-step melody loop
  melody: number[];
  // Warm pad chords (played every 4 steps)
  chords: number[][];
}

const TRACKS: TrackSpec[] = [
  {
    id: 'morning_meadow',
    name: '晨光草地',
    tempoBpm: 74,
    melody: [72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 76, 74, 72, 0, 67, 0],
    chords: [
      [48, 55, 60, 64], // Cmaj
      [45, 52, 57, 60], // Am
      [41, 48, 53, 57], // Fmaj
      [43, 50, 55, 59], // Gmaj
    ],
  },
  {
    id: 'starry_boat',
    name: '星光纸船',
    tempoBpm: 68,
    melody: [79, 76, 74, 0, 79, 83, 81, 0, 76, 74, 71, 0, 74, 76, 79, 0],
    chords: [
      [43, 50, 55, 59], // Gmaj
      [40, 47, 52, 55], // Em
      [48, 55, 60, 64], // Cmaj
      [50, 57, 62, 66], // Dmaj
    ],
  },
  {
    id: 'bamboo_breeze',
    name: '清风竹林',
    tempoBpm: 72,
    melody: [69, 72, 74, 0, 77, 74, 72, 0, 69, 67, 65, 0, 67, 69, 72, 0],
    chords: [
      [41, 48, 53, 57], // Fmaj
      [46, 53, 58, 62], // Bbmaj
      [50, 57, 62, 65], // Dm
      [48, 55, 60, 64], // Cmaj
    ],
  },
  {
    id: 'forest_walk',
    name: '森林漫步',
    tempoBpm: 78,
    melody: [74, 0, 78, 81, 79, 78, 74, 0, 76, 78, 79, 0, 78, 76, 74, 0],
    chords: [
      [50, 57, 62, 66], // Dmaj
      [47, 54, 59, 62], // Bm
      [43, 50, 55, 59], // Gmaj
      [45, 52, 57, 61], // Amaj
    ],
  },
  {
    id: 'moonlight_library',
    name: '月光书屋',
    tempoBpm: 64,
    melody: [76, 0, 72, 74, 76, 0, 79, 0, 77, 76, 74, 72, 74, 0, 72, 0],
    chords: [
      [48, 55, 60, 64], // Cmaj7
      [41, 48, 53, 57], // Fmaj7
      [45, 52, 57, 60], // Am7
      [43, 50, 55, 59], // G6
    ],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class GentleBgmPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private timerId: number | null = null;
  private playing = false;
  private ducked = false;
  private currentTrackIdx = -1;
  private stepIdx = 0;
  private loopCount = 0;
  private listeners = new Set<(track: BgmTrackInfo | null) => void>();

  private readonly BASE_GAIN = 0.22;
  private readonly DUCKED_GAIN = 0.085;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      // Warm cozy low-pass filter so every tone feels soft & acoustic
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, ctx.currentTime);
      filter.Q.setValueAtTime(0.6, ctx.currentTime);

      // Subtle warm room echo
      const delay = ctx.createDelay(0.6);
      delay.delayTime.setValueAtTime(0.28, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.22, ctx.currentTime);
      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(0.24, ctx.currentTime);

      filter.connect(master);
      filter.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(master);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.lowpass = filter;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Will resume on next pointer gesture
      });
    }
    return this.ctx;
  }

  public ensureUnlocked(): void {
    if (!this.playing) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  public subscribe(listener: (track: BgmTrackInfo | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.getCurrentTrack());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const info = this.getCurrentTrack();
    for (const fn of this.listeners) {
      fn(info);
    }
  }

  public getCurrentTrack(): BgmTrackInfo | null {
    if (!this.playing || this.currentTrackIdx < 0) return null;
    const t = TRACKS[this.currentTrackIdx];
    return t ? { id: t.id, name: t.name } : null;
  }

  private pickRandomIndex(excludeIdx: number): number {
    if (TRACKS.length <= 1) return 0;
    let next = Math.floor(Math.random() * TRACKS.length);
    if (next === excludeIdx) {
      next = (next + 1 + Math.floor(Math.random() * (TRACKS.length - 1))) % TRACKS.length;
    }
    return next;
  }

  private applyTargetVolume(rampSeconds = 0.45): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.playing ? (this.ducked ? this.DUCKED_GAIN : this.BASE_GAIN) : 0.0001;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, Math.max(0.08, rampSeconds / 3));
    } catch {
      this.masterGain.gain.value = target;
    }
  }

  private playWarmBellNote(freq: number, durationSec: number, gainPeak: number): void {
    if (!this.ctx || !this.lowpass || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Gentle triangle harmonic 1 octave above at low level for warm celesta/kalimba texture
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    overtoneGain.gain.setValueAtTime(0.14, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(gainPeak, now + 0.035);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc1.connect(noteGain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(noteGain);
    noteGain.connect(this.lowpass);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.04);
    osc2.stop(now + durationSec + 0.04);
  }

  private playWarmPadChord(midiNotes: number[], durationSec: number): void {
    if (!this.ctx || !this.lowpass || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const perNoteGain = 0.042;

    for (const m of midiNotes) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(perNoteGain, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(g);
      g.connect(this.lowpass);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    }
  }

  private scheduleNextStep(): void {
    if (!this.playing) return;
    const track = TRACKS[this.currentTrackIdx];
    if (!track) return;

    const stepMs = Math.round((60 / track.tempoBpm) * 500); // eighth-note pulse
    const chordIdx = Math.floor(this.stepIdx / 4) % track.chords.length;

    if (this.stepIdx % 4 === 0) {
      this.playWarmPadChord(track.chords[chordIdx], (stepMs * 4.4) / 1000);
    }

    const melodyNote = track.melody[this.stepIdx];
    if (melodyNote > 0) {
      this.playWarmBellNote(midiToFreq(melodyNote), (stepMs * 2.6) / 1000, 0.14);
    }

    this.stepIdx += 1;
    if (this.stepIdx >= track.melody.length) {
      this.stepIdx = 0;
      this.loopCount += 1;
      // Smoothly shuffle to a new random melody after 3 gentle loops (~35-45s)
      if (this.loopCount >= 3) {
        this.loopCount = 0;
        this.currentTrackIdx = this.pickRandomIndex(this.currentTrackIdx);
        this.emit();
      }
    }

    this.timerId = window.setTimeout(() => this.scheduleNextStep(), stepMs);
  }

  public startRandom(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.playing) {
      this.ensureUnlocked();
      this.applyTargetVolume();
      return;
    }

    this.playing = true;
    this.currentTrackIdx = this.pickRandomIndex(this.currentTrackIdx);
    this.stepIdx = 0;
    this.loopCount = 0;
    this.applyTargetVolume(0.6);
    this.emit();
    this.scheduleNextStep();
  }

  public nextRandomTrack(): BgmTrackInfo | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.playing = true;
    this.currentTrackIdx = this.pickRandomIndex(this.currentTrackIdx);
    this.stepIdx = 0;
    this.loopCount = 0;
    this.applyTargetVolume(0.35);
    this.emit();
    this.scheduleNextStep();
    return this.getCurrentTrack();
  }

  public setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    if (this.playing) {
      this.applyTargetVolume(0.3);
    }
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.applyTargetVolume(0.25);
    this.emit();
  }
}

export const bgmPlayer = new GentleBgmPlayer();
