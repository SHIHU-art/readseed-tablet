// Offline gentle world-classical light-music player for ReadSeed children's reading sessions.
// Plays 4 timeless, serene, soothing world classical masterpieces (Pachelbel Canon in D,
// Satie Gymnopédie No. 1 & No. 3, Bach Prelude in C) from /bgm/*.mp3 (100% offline in APK),
// with random shuffling and smooth voice auto-ducking.

import { publicAssetUrl } from '../utils/publicUrl';

export interface BgmTrackInfo {
  id: string;
  name: string;
  url: string;
}

const TRACKS: BgmTrackInfo[] = [
  {
    id: 'classical_canon',
    name: '帕赫贝尔 · 卡农',
    url: '/bgm/classical_canon.mp3',
  },
  {
    id: 'classical_gymnopedie1',
    name: '萨蒂 · 梦幻钢琴 I',
    url: '/bgm/classical_gymnopedie1.mp3',
  },
  {
    id: 'classical_bach_prelude',
    name: '巴赫 · C大调前奏曲',
    url: '/bgm/classical_bach_prelude.mp3',
  },
  {
    id: 'classical_gymnopedie3',
    name: '萨蒂 · 梦幻钢琴 III',
    url: '/bgm/classical_gymnopedie3.mp3',
  },
];

class ClassicalBgmPlayer {
  private audio: HTMLAudioElement | null = null;
  private playing = false;
  private ducked = false;
  private currentTrackIdx = -1;
  private fadeRafId: number | null = null;
  private listeners = new Set<(track: BgmTrackInfo | null) => void>();

  // Whisper-soft levels tailored for children's reading so classical piano cradles narration calmly
  private readonly BASE_VOLUME = 0.24;
  private readonly DUCKED_VOLUME = 0.075;

  private isReadOnlyVolumeDevice(): boolean {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/i.test(navigator.userAgent);
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = false;
      el.volume = 0;
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      el.onended = () => {
        if (this.playing) {
          this.shuffleNext();
        }
      };
      this.audio = el;
    }
    return this.audio;
  }

  private cancelFade(): void {
    if (this.fadeRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
  }

  private rampVolume(target: number, durationMs = 420): void {
    const audio = this.audio;
    if (!audio || typeof window === 'undefined') return;
    this.cancelFade();

    const startVol = audio.volume;
    const clampedTarget = Math.max(0, Math.min(1, target));
    if (Math.abs(clampedTarget - startVol) < 0.005 || durationMs <= 0) {
      audio.volume = clampedTarget;
      return;
    }

    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2);
      audio.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased));
      if (t < 1) {
        this.fadeRafId = window.requestAnimationFrame(step);
      } else {
        this.fadeRafId = null;
      }
    };
    this.fadeRafId = window.requestAnimationFrame(step);
  }

  private notify(): void {
    const info = this.getCurrentTrack();
    this.listeners.forEach((fn) => fn(info));
  }

  public subscribe(listener: (track: BgmTrackInfo | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.getCurrentTrack());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getCurrentTrack(): BgmTrackInfo | null {
    if (!this.playing || this.currentTrackIdx < 0) return null;
    return TRACKS[this.currentTrackIdx] || null;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  private pickRandomIndex(excludeIdx: number): number {
    if (TRACKS.length <= 1) return 0;
    let next = Math.floor(Math.random() * TRACKS.length);
    if (next === excludeIdx) {
      next = (next + 1 + Math.floor(Math.random() * (TRACKS.length - 1))) % TRACKS.length;
    }
    return next;
  }

  private loadAndPlayCurrent(): void {
    const audio = this.ensureAudio();
    const track = TRACKS[this.currentTrackIdx];
    if (!audio || !track) return;

    const targetVol = this.ducked ? this.DUCKED_VOLUME : this.BASE_VOLUME;
    audio.src = publicAssetUrl(track.url);
    audio.currentTime = 0;
    audio.volume = 0.01;

    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (this.playing) {
          this.rampVolume(targetVol, 600);
        }
      }).catch(() => {
        // Browser blocked autoplay before user gesture; ensureUnlocked() resumes smoothly on first tap
      });
    } else {
      this.rampVolume(targetVol, 600);
    }
  }

  public startRandom(): BgmTrackInfo | null {
    if (this.playing && this.currentTrackIdx >= 0) {
      this.ensureUnlocked();
      return this.getCurrentTrack();
    }

    this.currentTrackIdx = this.pickRandomIndex(this.currentTrackIdx);
    this.playing = true;
    this.loadAndPlayCurrent();
    this.notify();
    return this.getCurrentTrack();
  }

  public shuffleNext(): BgmTrackInfo | null {
    this.currentTrackIdx = this.pickRandomIndex(this.currentTrackIdx);
    this.playing = true;
    this.loadAndPlayCurrent();
    this.notify();
    return this.getCurrentTrack();
  }

  public nextRandomTrack(): BgmTrackInfo | null {
    return this.shuffleNext();
  }

  public ensureUnlocked(): void {
    if (!this.playing) return;
    const audio = this.ensureAudio();
    if (!audio) return;
    if (audio.paused && audio.src) {
      const targetVol = this.ducked ? this.DUCKED_VOLUME : this.BASE_VOLUME;
      audio.volume = Math.min(audio.volume || 0.01, targetVol);
      void audio
        .play()
        .then(() => {
          if (this.playing) {
            this.rampVolume(targetVol, 480);
          }
        })
        .catch(() => {
          // Still awaiting a direct user gesture
        });
    }
  }

  public setDucked(isDucked: boolean): void {
    this.ducked = isDucked;
    if (!this.playing || !this.audio) return;
    if (this.isReadOnlyVolumeDevice()) {
      // iOS Safari ignores HTMLAudioElement.volume; pause BGM during narration so voice is never drowned out
      if (isDucked) {
        try {
          this.audio.pause();
        } catch {
          // ignore
        }
      } else if (this.audio.paused && this.audio.src) {
        void this.audio.play().catch(() => {});
      }
      return;
    }
    this.rampVolume(isDucked ? this.DUCKED_VOLUME : this.BASE_VOLUME, 380);
  }

  public stop(): void {
    this.playing = false;
    this.cancelFade();
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
        this.audio.volume = 0;
      } catch {
        // ignore
      }
    }
    this.notify();
  }
}

export const bgmPlayer = new ClassicalBgmPlayer();
