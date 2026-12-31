import { Capacitor, registerPlugin } from '@capacitor/core';
import { getAssetBlob } from './db';
import { lookupWord, wordAudioSlug } from '../data/dictionary';
import {
  listeningAudioUrl,
  type ListeningAccent,
  type ListeningEpisode,
} from '../data/listeningEpisodes';
import { hasExactCuratedPhrase, phraseAudioSlug } from '../data/phraseDictionary';
import { publicAssetUrl } from '../utils/publicUrl';
import type { BookSentence, VoicePackId } from '../types/models';

export interface PlaybackOptions {
  rate: number;
  voicePack: VoicePackId;
  voiceUri?: string;
}

export interface WordTiming {
  offsetMs: number;
  endMs: number;
}

export interface SentenceProgressInfo {
  sentenceId: string;
  sentenceIndex: number;
  progress: number; // 0..1
  currentTimeMs: number;
  durationMs: number;
  activeWordIndex: number; // -1 if none
}

export interface PhraseSpeechStatus {
  state: 'idle' | 'synthesizing' | 'playing' | 'unavailable';
  message?: string;
}

interface TimingsV4Payload {
  version: 4;
  stories: Record<string, Record<string, Record<string, Array<[number, number]>>>>;
  listen: Record<string, Record<string, Record<string, Array<[number, number]>>>>;
}

interface ReadSeedNativeTtsBridge {
  isAvailable: () => boolean;
  speak: (text: string, langTag: string, rate: number) => boolean;
  stop: () => void;
}

interface ReadSeedEdgeTtsPlugin {
  synthesize(options: { text: string; voice: string }): Promise<{ base64: string; cached?: boolean }>;
}

const ReadSeedEdgeTts = registerPlugin<ReadSeedEdgeTtsPlugin>('ReadSeedEdgeTts');

declare global {
  interface Window {
    ReadSeedNativeTts?: ReadSeedNativeTtsBridge;
  }
}

function base64ToMp3BlobUrl(base64: string): string | null {
  if (!base64 || typeof atob !== 'function') return null;
  try {
    const binary = atob(base64);
    const len = binary.length;
    if (len < 300) return null;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  } catch {
    return null;
  }
}

class ReadSeedAudioPlayer {
  private sharedAudio: HTMLAudioElement | null = null;
  private preloadAudio: HTMLAudioElement | null = null;
  private liveTtsBlobCache = new Map<string, string>();
  private liveTtsAvailable: boolean | null = null;
  private currentAudioUrl: string | null = null;
  private rafId: number | null = null;
  private playToken = 0;
  private paused = false;
  private sleepingInGap = false;
  private activeRate = 1.0;
  private activeCleanup: ((completed: boolean) => void) | null = null;

  private phraseStatus: PhraseSpeechStatus = { state: 'idle' };
  private phraseStatusListeners = new Set<(status: PhraseSpeechStatus) => void>();

  private timingsCache: TimingsV4Payload | null = null;
  private timingsLoadingPromise: Promise<void> | null = null;

  constructor() {
    // Warm up timings.json in the background for smooth 60fps karaoke word highlighting
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      void this.ensureTimingsLoaded();
    }
    // Warm up browser SpeechSynthesis voice list (needed on iOS Safari & Chrome where getVoices() loads lazily)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    }
  }

  public subscribePhraseStatus(listener: (status: PhraseSpeechStatus) => void): () => void {
    this.phraseStatusListeners.add(listener);
    listener(this.phraseStatus);
    return () => {
      this.phraseStatusListeners.delete(listener);
    };
  }

  private emitPhraseStatus(next: PhraseSpeechStatus): void {
    this.phraseStatus = next;
    this.phraseStatusListeners.forEach((fn) => fn(next));
  }

  public clearPhraseStatus(): void {
    if (this.phraseStatus.state !== 'idle') {
      this.emitPhraseStatus({ state: 'idle' });
    }
  }

  private isNativeApp(): boolean {
    try {
      return Boolean(
        Capacitor.isNativePlatform() || (typeof window !== 'undefined' && window.ReadSeedNativeTts)
      );
    } catch {
      return Boolean(typeof window !== 'undefined' && window.ReadSeedNativeTts);
    }
  }

  public ensureTimingsLoaded(): Promise<void> {
    if (this.timingsCache) return Promise.resolve();
    if (this.timingsLoadingPromise) return this.timingsLoadingPromise;
    if (typeof fetch !== 'function') return Promise.resolve();

    const loadUrl = async (url: string): Promise<TimingsV4Payload | null> => {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return null;
      const data: unknown = await res.json();
      if (
        data &&
        typeof data === 'object' &&
        (data as TimingsV4Payload).version === 4 &&
        (data as TimingsV4Payload).stories &&
        (data as TimingsV4Payload).listen
      ) {
        return data as TimingsV4Payload;
      }
      return null;
    };

    this.timingsLoadingPromise = loadUrl(publicAssetUrl('/audio/timings.json?v=4'))
      .then((payload) => payload || loadUrl(publicAssetUrl('/audio/timings.json')))
      .then((payload) => {
        if (payload) {
          this.timingsCache = payload;
        }
      })
      .catch(() => {
        // Offline / dev fallback: gracefully operate without timings
      })
      .finally(() => {
        if (!this.timingsCache) {
          this.timingsLoadingPromise = null;
        }
      });

    return this.timingsLoadingPromise;
  }

  public getWordTimings(
    category: 'stories' | 'listen',
    voiceOrAccent: string,
    itemId: string,
    lineId: string
  ): WordTiming[] | undefined {
    const bucket = this.timingsCache?.[category]?.[voiceOrAccent]?.[itemId]?.[lineId];
    if (!Array.isArray(bucket) || bucket.length === 0) return undefined;
    return bucket.map(([offsetMs, endMs]) => ({ offsetMs, endMs }));
  }

  private preloadNextUrl(url: string | null): void {
    if (!url || typeof Audio === 'undefined') return;
    const resolvedUrl = publicAssetUrl(url);
    try {
      if (!this.preloadAudio) {
        this.preloadAudio = new Audio();
        this.preloadAudio.preload = 'auto';
        this.preloadAudio.muted = true;
      }
      if (this.preloadAudio.src !== resolvedUrl) {
        this.preloadAudio.src = resolvedUrl;
      }
    } catch {
      // ignore
    }
  }

  private ensureAudioElement(): HTMLAudioElement {
    if (!this.sharedAudio) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.volume = 1;
      audio.muted = false;
      this.sharedAudio = audio;
    }
    return this.sharedAudio;
  }

  private detachAudioListeners(audio: HTMLAudioElement): void {
    audio.onplay = null;
    audio.onended = null;
    audio.onerror = null;
    audio.onloadedmetadata = null;
    audio.onseeked = null;
  }

  private cancelRaf(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public stop(): void {
    this.playToken += 1;
    this.paused = false;
    this.sleepingInGap = false;
    this.cancelRaf();

    if (this.activeCleanup) {
      const fn = this.activeCleanup;
      this.activeCleanup = null;
      fn(false);
    }

    if (this.sharedAudio) {
      this.detachAudioListeners(this.sharedAudio);
      try {
        this.sharedAudio.pause();
        this.sharedAudio.volume = 1;
      } catch {
        // ignore
      }
    }

    if (this.currentAudioUrl) {
      URL.revokeObjectURL(this.currentAudioUrl);
      this.currentAudioUrl = null;
    }

    if (typeof window !== 'undefined' && window.ReadSeedNativeTts) {
      try {
        window.ReadSeedNativeTts.stop();
      } catch {
        // ignore
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public pause(): boolean {
    if (this.sharedAudio && !this.sharedAudio.paused) {
      this.sharedAudio.pause();
      this.paused = true;
      return true;
    }
    if (this.sleepingInGap) {
      this.paused = true;
      return true;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      this.paused = true;
      return true;
    }
    return false;
  }

  public resume(): boolean {
    if (!this.paused) return false;
    if (this.sleepingInGap) {
      this.paused = false;
      return true;
    }
    if (this.sharedAudio && this.sharedAudio.paused && this.sharedAudio.src) {
      this.paused = false;
      this.sharedAudio.volume = 1;
      this.sharedAudio.muted = false;
      void this.sharedAudio.play().catch((err) => {
        console.warn('[ReadSeedAudio] resume failed:', err);
      });
      return true;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      this.paused = false;
      window.speechSynthesis.resume();
      return true;
    }
    return false;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setLiveRate(rate: number): void {
    const clamped = Math.max(0.5, Math.min(1.5, rate));
    this.activeRate = clamped;
    if (this.sharedAudio) {
      this.sharedAudio.playbackRate = clamped;
    }
  }

  public getEnglishVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    const voices = window.speechSynthesis.getVoices();
    return voices
      .filter((v) => v.lang.toLowerCase().startsWith('en'))
      .sort((a, b) => {
        const score = (v: SpeechSynthesisVoice) => {
          let s = 0;
          if (/natural|neural|online|multilingual/i.test(v.name)) s += 12;
          if (/ava|emma|andrew|hollie|aria|jenny|sonia|samantha|libby/i.test(v.name)) s += 6;
          if (/david|mark|george|zira/i.test(v.name)) s -= 4;
          if (v.lang.toLowerCase() === 'en-us') s += 2;
          return s;
        };
        return score(b) - score(a);
      });
  }

  private pickGentleFallbackVoice(voicePack: VoicePackId, preferredUri?: string): SpeechSynthesisVoice | null {
    const enVoices = this.getEnglishVoices();
    if (enVoices.length === 0) return null;
    if (preferredUri) {
      const exact = enVoices.find((v) => v.voiceURI === preferredUri);
      if (exact) return exact;
    }
    const wantBritish = voicePack === 'maisie';
    const preferred = enVoices.find((v) => {
      const isGb = v.lang.toLowerCase().startsWith('en-gb');
      const isNatural = /ava|emma|andrew|hollie|aria|jenny|sonia|samantha|libby|natural|neural/i.test(
        v.name
      );
      return isNatural && (wantBritish ? isGb : !isGb);
    });
    return preferred || enVoices[0];
  }

  private computeActiveWordIndex(
    sentenceText: string,
    currentTimeMs: number,
    durationMs: number,
    timings?: WordTiming[]
  ): number {
    const words = sentenceText.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
    if (words.length === 0) return -1;

    if (timings && timings.length > 0) {
      let bestIdx = 0;
      for (let i = 0; i < timings.length; i += 1) {
        if (currentTimeMs >= timings[i].offsetMs - 35) {
          bestIdx = i;
        }
      }
      return Math.min(bestIdx, words.length - 1);
    }

    // Weighted character-length sync when per-word timestamps aren't present
    const progress = durationMs > 0 ? Math.max(0, Math.min(1, currentTimeMs / durationMs)) : 0;
    const weights = words.map((w) => Math.max(2, w.length + 1));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const target = progress * totalWeight;
    let acc = 0;
    for (let i = 0; i < weights.length; i += 1) {
      acc += weights[i];
      if (target <= acc) return i;
    }
    return words.length - 1;
  }

  private playUrlWithProgress(
    url: string,
    revokeAfter: boolean,
    rate: number,
    token: number,
    meta: {
      sentenceId: string;
      sentenceIndex: number;
      sentenceText: string;
      getTimings?: () => WordTiming[] | undefined;
      onProgress?: (info: SentenceProgressInfo) => void;
    }
  ): Promise<{ ok: boolean; errorName?: string }> {
    return new Promise((resolve) => {
      const audio = this.ensureAudioElement();
      this.detachAudioListeners(audio);

      if (this.currentAudioUrl) {
        URL.revokeObjectURL(this.currentAudioUrl);
        this.currentAudioUrl = null;
      }
      this.currentAudioUrl = revokeAfter ? url : null;

      let settled = false;
      const cleanup = (completed: boolean, errorName?: string) => {
        if (settled) return;
        settled = true;
        if (this.activeCleanup === cleanup) {
          this.activeCleanup = null;
        }
        this.cancelRaf();
        this.detachAudioListeners(audio);
        audio.volume = 1;

        if (completed && meta.onProgress && token === this.playToken) {
          const durationMs = Number.isFinite(audio.duration) ? audio.duration * 1000 : 1000;
          meta.onProgress({
            sentenceId: meta.sentenceId,
            sentenceIndex: meta.sentenceIndex,
            progress: 1,
            currentTimeMs: durationMs,
            durationMs,
            activeWordIndex: -1,
          });
        }
        if (revokeAfter && this.currentAudioUrl === url) {
          URL.revokeObjectURL(url);
          this.currentAudioUrl = null;
        }
        resolve({ ok: completed && token === this.playToken, errorName });
      };

      this.activeCleanup = cleanup;

      const tick = () => {
        if (settled || token !== this.playToken) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0 && meta.onProgress) {
          const currentTimeMs = audio.currentTime * 1000;
          const durationMs = audio.duration * 1000;
          const progress = Math.max(0, Math.min(1, audio.currentTime / audio.duration));
          meta.onProgress({
            sentenceId: meta.sentenceId,
            sentenceIndex: meta.sentenceIndex,
            progress,
            currentTimeMs,
            durationMs,
            activeWordIndex: this.computeActiveWordIndex(
              meta.sentenceText,
              currentTimeMs,
              durationMs,
              meta.getTimings?.()
            ),
          });
        }
        this.rafId = window.requestAnimationFrame(tick);
      };

      audio.onplay = () => {
        audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
        this.cancelRaf();
        this.rafId = window.requestAnimationFrame(tick);
      };
      audio.onloadedmetadata = () => {
        audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
      };
      audio.onended = () => cleanup(true);
      audio.onerror = () => {
        const code = audio.error?.code;
        console.warn(`[ReadSeedAudio] Audio element error (code ${code}) for ${url}`);
        cleanup(false, `MediaError_${code ?? 'unknown'}`);
      };

      audio.muted = false;
      audio.volume = 1;
      audio.src = revokeAfter ? url : publicAssetUrl(url);
      audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
      try {
        audio.currentTime = 0;
      } catch {
        // ignore if metadata not loaded yet
      }

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          const errName = err instanceof Error ? err.name : 'PlayError';
          console.warn(`[ReadSeedAudio] play() rejected (${errName}) for ${url}:`, err);
          cleanup(false, errName);
        });
      }
    });
  }

  private speakViaTtsWithProgress(
    text: string,
    opts: PlaybackOptions,
    token: number,
    meta?: {
      sentenceId: string;
      sentenceIndex: number;
      onProgress?: (info: SentenceProgressInfo) => void;
    }
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = Math.max(0.5, Math.min(1.5, opts.rate));
        utterance.pitch = 1.0;

        const voice = this.pickGentleFallbackVoice(opts.voicePack, opts.voiceUri);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = opts.voicePack === 'maisie' ? 'en-GB' : 'en-US';
        }

        const estDurationMs = Math.max(1200, (text.length * 72) / Math.max(0.6, opts.rate));
        const startedAt = performance.now();
        let settled = false;

        const tick = () => {
          if (settled || token !== this.playToken) return;
          if (!this.paused && meta?.onProgress) {
            const elapsed = performance.now() - startedAt;
            const progress = Math.min(0.96, elapsed / estDurationMs);
            meta.onProgress({
              sentenceId: meta.sentenceId,
              sentenceIndex: meta.sentenceIndex,
              progress,
              currentTimeMs: elapsed,
              durationMs: estDurationMs,
              activeWordIndex: this.computeActiveWordIndex(text, elapsed, estDurationMs),
            });
          }
          this.rafId = window.requestAnimationFrame(tick);
        };

        const done = (completed: boolean) => {
          if (settled) return;
          settled = true;
          this.cancelRaf();
          if (completed && meta?.onProgress && token === this.playToken) {
            meta.onProgress({
              sentenceId: meta.sentenceId,
              sentenceIndex: meta.sentenceIndex,
              progress: 1,
              currentTimeMs: estDurationMs,
              durationMs: estDurationMs,
              activeWordIndex: -1,
            });
          }
          resolve(completed && token === this.playToken);
        };

        utterance.onstart = () => {
          this.cancelRaf();
          this.rafId = window.requestAnimationFrame(tick);
        };
        utterance.onend = () => done(true);
        utterance.onerror = () => done(false);

        window.setTimeout(() => done(false), Math.max(4500, estDurationMs * 2.2));
        window.speechSynthesis.speak(utterance);
      } catch {
        resolve(false);
      }
    });
  }

  public async playArticleFrom(
    bookId: string,
    sentences: BookSentence[],
    startIndex: number,
    opts: PlaybackOptions,
    callbacks: {
      onSentenceStart: (sentenceId: string, index: number) => void;
      onProgress: (info: SentenceProgressInfo) => void;
      onFinished: (completedAll: boolean) => void;
      onPlaybackError?: (reason: string) => void;
    }
  ): Promise<void> {
    this.stop();
    const token = this.playToken;
    this.activeRate = Math.max(0.5, Math.min(1.5, opts.rate));
    void this.ensureTimingsLoaded();

    for (let i = Math.max(0, startIndex); i < sentences.length; i += 1) {
      if (token !== this.playToken) {
        return;
      }

      const sentence = sentences[i];
      const nextSentence = i + 1 < sentences.length ? sentences[i + 1] : null;
      if (nextSentence && !nextSentence.audio) {
        this.preloadNextUrl(`/audio/${opts.voicePack}/${bookId}/${nextSentence.id}.mp3`);
      }

      callbacks.onSentenceStart(sentence.id, i);
      callbacks.onProgress({
        sentenceId: sentence.id,
        sentenceIndex: i,
        progress: 0,
        currentTimeMs: 0,
        durationMs: 1000,
        activeWordIndex: 0,
      });

      // Play directly WITHOUT awaiting timings.json first so browser user-gesture audio unlock is preserved!
      let result: { ok: boolean; errorName?: string } = { ok: false };

      if (sentence.audio) {
        // Custom imported .zip book MP3 in IndexedDB
        const blob = await getAssetBlob(bookId, sentence.audio);
        if (token !== this.playToken) {
          return;
        }
        if (blob && blob.size > 0) {
          const objectUrl = URL.createObjectURL(blob);
          result = await this.playUrlWithProgress(objectUrl, true, this.activeRate, token, {
            sentenceId: sentence.id,
            sentenceIndex: i,
            sentenceText: sentence.en,
            onProgress: callbacks.onProgress,
          });
        }
      }

      if (!result.ok && token === this.playToken) {
        // Direct bundled neural multi-voice MP3 path (works offline in Vite dev, PWA, and Capacitor APK)
        const bundledUrl = `/audio/${opts.voicePack}/${bookId}/${sentence.id}.mp3`;
        result = await this.playUrlWithProgress(bundledUrl, false, this.activeRate, token, {
          sentenceId: sentence.id,
          sentenceIndex: i,
          sentenceText: sentence.en,
          getTimings: () => this.getWordTimings('stories', opts.voicePack, bookId, sentence.id),
          onProgress: callbacks.onProgress,
        });
      }

      if (token !== this.playToken) {
        return;
      }

      // If browser blocked autoplay (NotAllowedError), stop cleanly and notify UI rather than silently advancing
      if (!result.ok && result.errorName === 'NotAllowedError') {
        callbacks.onPlaybackError?.('浏览器拦截了自动播放，请点击下方“播放”按钮开启朗读声音');
        callbacks.onFinished(false);
        return;
      }

      // Fallback to browser SpeechSynthesis only if MP3 itself was unavailable
      if (!result.ok) {
        const ttsOk = await this.speakViaTtsWithProgress(
          sentence.en,
          { ...opts, rate: this.activeRate },
          token,
          {
            sentenceId: sentence.id,
            sentenceIndex: i,
            onProgress: callbacks.onProgress,
          }
        );
        if (token !== this.playToken) {
          return;
        }
        if (!ttsOk) {
          callbacks.onPlaybackError?.('音频加载受阻，请检查设备音量或刷新页面重试');
          callbacks.onFinished(false);
          return;
        }
      }

      // Smooth natural breath flow between sentences (pause-aware)
      if (i < sentences.length - 1) {
        const ok = await this.sleepRespectingPause(180, token);
        if (!ok) return;
      }
    }

    if (token === this.playToken) {
      callbacks.onFinished(true);
    }
  }

  public async playVoicePreview(voicePack: VoicePackId, rate: number): Promise<void> {
    this.stop();
    const token = this.playToken;
    const res = await this.playUrlWithProgress(
      `/audio/${voicePack}/preview.mp3`,
      false,
      rate,
      token,
      {
        sentenceId: 'preview',
        sentenceIndex: 0,
        sentenceText: 'Good morning! Let us read a wonderful English story together.',
      }
    );
    if (!res.ok && res.errorName !== 'NotAllowedError' && token === this.playToken) {
      await this.speakViaTtsWithProgress(
        'Good morning! Let us read a wonderful English story together.',
        { rate, voicePack },
        token
      );
    }
  }

  private async sleepRespectingPause(ms: number, token: number): Promise<boolean> {
    this.sleepingInGap = true;
    let remaining = ms;
    try {
      while (remaining > 0) {
        if (token !== this.playToken) return false;
        const step = Math.min(80, remaining);
        await new Promise((r) => window.setTimeout(r, step));
        if (token !== this.playToken) return false;
        if (!this.paused) {
          remaining -= step;
        }
      }
      return token === this.playToken;
    } finally {
      if (token === this.playToken) {
        this.sleepingInGap = false;
      }
    }
  }

  public async playListeningEpisode(
    episode: ListeningEpisode,
    startLineIndex: number,
    opts: {
      accent: ListeningAccent;
      rate: number;
      repeatPerLine: 1 | 2 | 3;
      pauseBetweenLinesMs: number;
      voiceUri?: string;
    },
    callbacks: {
      onLineStart: (lineId: string, lineIndex: number, repeatIndex: number, repeatTotal: number) => void;
      onProgress: (info: SentenceProgressInfo) => void;
      onFinished: (completedAll: boolean) => void;
      onPlaybackError?: (reason: string) => void;
      shouldStopAfterLine?: () => boolean;
      onStoppedByGoal?: () => void;
    }
  ): Promise<void> {
    this.stop();
    const token = this.playToken;
    this.activeRate = Math.max(0.5, Math.min(1.5, opts.rate));
    const repeatTotal = Math.max(1, Math.min(3, opts.repeatPerLine));
    void this.ensureTimingsLoaded();

    for (let i = Math.max(0, startLineIndex); i < episode.lines.length; i += 1) {
      if (token !== this.playToken) return;
      const line = episode.lines[i];
      const nextLine = i + 1 < episode.lines.length ? episode.lines[i + 1] : null;
      if (nextLine) {
        this.preloadNextUrl(listeningAudioUrl(opts.accent, episode.id, nextLine.id));
      }

      const fallbackVoicePack: VoicePackId =
        opts.accent === 'gb'
          ? 'maisie'
          : line.speaker === 'A'
            ? 'sonia'
            : 'jenny';

      for (let rep = 1; rep <= repeatTotal; rep += 1) {
        if (token !== this.playToken) return;

        callbacks.onLineStart(line.id, i, rep, repeatTotal);
        callbacks.onProgress({
          sentenceId: line.id,
          sentenceIndex: i,
          progress: 0,
          currentTimeMs: 0,
          durationMs: 1000,
          activeWordIndex: 0,
        });

        const url = listeningAudioUrl(opts.accent, episode.id, line.id);
        const result = await this.playUrlWithProgress(url, false, this.activeRate, token, {
          sentenceId: line.id,
          sentenceIndex: i,
          sentenceText: line.en,
          getTimings: () => this.getWordTimings('listen', opts.accent, episode.id, line.id),
          onProgress: callbacks.onProgress,
        });

        if (token !== this.playToken) return;

        if (!result.ok && result.errorName === 'NotAllowedError') {
          callbacks.onPlaybackError?.('浏览器拦截了自动播放，请点击下方“播放”按钮开启磨耳朵声音');
          callbacks.onFinished(false);
          return;
        }

        if (!result.ok) {
          const ttsOk = await this.speakViaTtsWithProgress(
            line.en,
            { rate: this.activeRate, voicePack: fallbackVoicePack, voiceUri: opts.voiceUri },
            token,
            {
              sentenceId: line.id,
              sentenceIndex: i,
              onProgress: callbacks.onProgress,
            }
          );
          if (token !== this.playToken) return;
          if (!ttsOk) {
            callbacks.onPlaybackError?.('音频加载受阻，请检查设备音量或稍后重试');
            callbacks.onFinished(false);
            return;
          }
        }

        // If daily target was reached during this line, finish this line cleanly and stop before the next line!
        const isLastStep = i === episode.lines.length - 1 && rep === repeatTotal;
        if (!isLastStep && callbacks.shouldStopAfterLine?.()) {
          callbacks.onStoppedByGoal?.();
          return;
        }

        // Pause between repeats of the same sentence or before moving to next sentence
        if (!isLastStep) {
          const gapMs = rep < repeatTotal ? Math.max(450, opts.pauseBetweenLinesMs) : opts.pauseBetweenLinesMs;
          const ok = await this.sleepRespectingPause(gapMs, token);
          if (!ok) return;
          if (callbacks.shouldStopAfterLine?.()) {
            callbacks.onStoppedByGoal?.();
            return;
          }
        }
      }
    }

    if (token === this.playToken) {
      callbacks.onFinished(true);
    }
  }

  private buildWordAudioCandidateKeys(raw: string, fallbackLemma?: string): string[] {
    const primary = wordAudioSlug(raw);
    const lemma = fallbackLemma ? wordAudioSlug(fallbackLemma) : '';
    const dictHit = lookupWord(raw);
    const dictLemma = dictHit.entry?.word ? wordAudioSlug(dictHit.entry.word) : '';
    return Array.from(new Set([primary, lemma, dictLemma].filter(Boolean)));
  }

  public speakWord(word: string, opts: PlaybackOptions, fallbackLemma?: string): void {
    this.stop();
    const token = this.playToken;
    const candidateKeys = this.buildWordAudioCandidateKeys(word, fallbackLemma);

    void (async () => {
      const rate = Math.max(0.8, Math.min(1.1, opts.rate));

      for (const key of candidateKeys) {
        const res = await this.playUrlWithProgress(
          `/audio/words/${key}.mp3`,
          false,
          rate,
          token,
          {
            sentenceId: `word_${key}`,
            sentenceIndex: 0,
            sentenceText: word,
          }
        );
        if (res.ok || token !== this.playToken) return;
      }

      if (token === this.playToken) {
        await this.speakViaTtsWithProgress(word, { ...opts, rate: Math.min(1.0, opts.rate) }, token);
      }
    })();
  }

  /**
   * Native Android TextToSpeech bridge (registered on window.ReadSeedNativeTts by MainActivity.java)
   * so offline uncached multi-word phrases still read smoothly as one continuous utterance if an
   * English system voice is installed on the tablet.
   */
  private speakViaNativeAndroidTts(text: string, opts: PlaybackOptions): boolean {
    if (typeof window === 'undefined' || !window.ReadSeedNativeTts) return false;
    try {
      if (!window.ReadSeedNativeTts.isAvailable()) return false;
      const langTag = opts.voicePack === 'maisie' ? 'en-GB' : 'en-US';
      const rate = Math.max(0.65, Math.min(1.25, opts.rate));
      return Boolean(window.ReadSeedNativeTts.speak(text, langTag, rate));
    } catch {
      return false;
    }
  }

  private cacheBlobUrl(cacheKey: string, blobUrl: string): void {
    if (this.liveTtsBlobCache.size >= 150) {
      const oldestKey = this.liveTtsBlobCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = this.liveTtsBlobCache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        this.liveTtsBlobCache.delete(oldestKey);
      }
    }
    this.liveTtsBlobCache.set(cacheKey, blobUrl);
  }

  /**
   * Freshly synthesize ANY arbitrary selected multi-word phrase as a standalone whole-phrase
   * neural utterance (never sliced from sentence audio, never word-by-word):
   * - On Android APK: uses native `ReadSeedEdgeTts` Capacitor plugin (direct Edge Neural TTS with
   *   exact same Ava/Ana/Emma/Hollie voice packs + permanent on-device disk cache).
   * - On Web / Vite dev: uses `/api/tts`.
   */
  private async playFreshLivePhraseTts(
    text: string,
    opts: PlaybackOptions,
    rate: number,
    token: number
  ): Promise<{ ok: boolean; errorName?: string }> {
    const cacheKey = `${opts.voicePack}::${text.toLowerCase()}`;
    let blobUrl = this.liveTtsBlobCache.get(cacheKey);

    if (!blobUrl) {
      if (this.isNativeApp()) {
        this.emitPhraseStatus({ state: 'synthesizing', message: '正在以真人音色整段合成朗读…' });
        try {
          const nativeRes = await ReadSeedEdgeTts.synthesize({
            text,
            voice: opts.voicePack,
          });
          if (token !== this.playToken) return { ok: false };
          const url = base64ToMp3BlobUrl(nativeRes?.base64 || '');
          if (!url) {
            return { ok: false, errorName: 'NativeEdgeTtsEmpty' };
          }
          blobUrl = url;
          this.cacheBlobUrl(cacheKey, blobUrl);
        } catch (err) {
          console.warn('[ReadSeedAudio] Native Edge TTS synthesis unavailable:', err);
          return { ok: false, errorName: 'NativeEdgeTtsFailed' };
        }
      } else {
        if (this.liveTtsAvailable === false || typeof fetch !== 'function') {
          return { ok: false, errorName: 'LiveTtsUnavailable' };
        }
        this.emitPhraseStatus({ state: 'synthesizing', message: '正在以真人音色整段合成朗读…' });
        try {
          const res = await fetch(
            `/api/tts?text=${encodeURIComponent(text)}&voice=${encodeURIComponent(opts.voicePack)}`
          );
          if (token !== this.playToken) return { ok: false };
          if (res.status === 404) {
            this.liveTtsAvailable = false;
            return { ok: false, errorName: 'LiveTtsNotMounted' };
          }
          if (!res.ok) {
            return { ok: false, errorName: `HTTP_${res.status}` };
          }
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('audio')) {
            this.liveTtsAvailable = false;
            return { ok: false, errorName: 'NonAudioResponse' };
          }
          const blob = await res.blob();
          if (token !== this.playToken || blob.size < 300) {
            return { ok: false, errorName: 'EmptyBlob' };
          }
          this.liveTtsAvailable = true;
          blobUrl = URL.createObjectURL(blob);
          this.cacheBlobUrl(cacheKey, blobUrl);
        } catch {
          return { ok: false, errorName: 'FetchError' };
        }
      }
    }

    this.emitPhraseStatus({ state: 'playing' });
    const playRes = await this.playUrlWithProgress(blobUrl, false, rate, token, {
      sentenceId: `live_phrase_${cacheKey}`,
      sentenceIndex: 0,
      sentenceText: text,
    });
    if (token === this.playToken && playRes.ok) {
      this.emitPhraseStatus({ state: 'idle' });
    }
    return playRes;
  }

  /**
   * Unified whole-phrase standalone pronunciation across Reader, Listening, Vocabulary & Flashcards.
   * Strictly NEVER slices from sentence MP3s and NEVER degrades multi-word selections into
   * word-by-word playback.
   */
  public speakPhrase(
    phrase: string,
    opts: PlaybackOptions,
    matchedPhraseKey?: string,
    wordFallbacks?: Array<{ raw: string; lemma?: string }>
  ): void {
    const cleanSpeechText = phrase.replace(/\.\.\./g, ' ').replace(/\s+/g, ' ').trim();
    const tokens = cleanSpeechText.replace(/’/g, "'").match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
    const isHyphenCompoundWithPhrase =
      tokens.length === 1 && tokens[0].includes('-') && Boolean(matchedPhraseKey && matchedPhraseKey.includes(' '));

    if (tokens.length <= 1 && !isHyphenCompoundWithPhrase) {
      this.clearPhraseStatus();
      this.speakWord(cleanSpeechText || phrase, opts, matchedPhraseKey || wordFallbacks?.[0]?.lemma);
      return;
    }

    this.stop();
    this.emitPhraseStatus({ state: 'idle' });
    const token = this.playToken;
    const rate = Math.max(0.8, Math.min(1.1, opts.rate));

    const exactPhraseSlug = hasExactCuratedPhrase(cleanSpeechText) ? phraseAudioSlug(cleanSpeechText) : '';
    const lemmaPhraseSlug =
      matchedPhraseKey && !matchedPhraseKey.includes('...') && hasExactCuratedPhrase(matchedPhraseKey)
        ? phraseAudioSlug(matchedPhraseKey)
        : '';

    void (async () => {
      // 1. Exact curated phrase standalone neural MP3 (646 pre-recorded phrases, 100% offline, instant)
      if (exactPhraseSlug) {
        this.emitPhraseStatus({ state: 'playing' });
        const res = await this.playUrlWithProgress(
          `/audio/phrases/${exactPhraseSlug}.mp3`,
          false,
          rate,
          token,
          {
            sentenceId: `phrase_${exactPhraseSlug}`,
            sentenceIndex: 0,
            sentenceText: cleanSpeechText,
          }
        );
        if (token !== this.playToken) return;
        if (res.ok) {
          this.emitPhraseStatus({ state: 'idle' });
          return;
        }
      }

      // 2. Fresh whole-phrase standalone neural TTS synthesis (Android native Edge Neural TTS +
      //    permanent tablet disk cache, or Vite /api/tts in dev). Same Ava/Ana/Emma/Hollie voices!
      if (token === this.playToken) {
        const liveRes = await this.playFreshLivePhraseTts(cleanSpeechText, opts, rate, token);
        if (liveRes.ok || token !== this.playToken) return;
      }

      // 3. Offline whole-phrase system TTS (Android native TextToSpeech or browser SpeechSynthesis)
      if (token === this.playToken && this.speakViaNativeAndroidTts(cleanSpeechText, opts)) {
        this.emitPhraseStatus({ state: 'idle' });
        return;
      }
      if (token === this.playToken && this.getEnglishVoices().length > 0) {
        this.emitPhraseStatus({ state: 'playing' });
        const ttsOk = await this.speakViaTtsWithProgress(
          cleanSpeechText,
          { ...opts, rate: Math.min(1.0, opts.rate) },
          token
        );
        if (token !== this.playToken) return;
        if (ttsOk) {
          this.emitPhraseStatus({ state: 'idle' });
          return;
        }
      }

      // 4. Offline lemmatized curated phrase standalone neural MP3 (e.g., "wakes up" -> "wake up")
      if (lemmaPhraseSlug && lemmaPhraseSlug !== exactPhraseSlug && token === this.playToken) {
        this.emitPhraseStatus({ state: 'playing' });
        const res = await this.playUrlWithProgress(
          `/audio/phrases/${lemmaPhraseSlug}.mp3`,
          false,
          rate,
          token,
          {
            sentenceId: `phrase_${lemmaPhraseSlug}`,
            sentenceIndex: 0,
            sentenceText: cleanSpeechText,
          }
        );
        if (token !== this.playToken) return;
        if (res.ok) {
          this.emitPhraseStatus({ state: 'idle' });
          return;
        }
      }

      // 5. Explicit clear notice when offline & uncached & no system English TTS — NEVER silently
      //    degrade into word-by-word playback or sentence slicing!
      if (token === this.playToken) {
        this.emitPhraseStatus({
          state: 'unavailable',
          message: '当前处于离线状态且该词组尚未缓存，连网后将自动以真人音色整段合成并永久保存',
        });
      }
    })();
  }
}

export const audioPlayer = new ReadSeedAudioPlayer();
