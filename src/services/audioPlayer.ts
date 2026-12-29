import { getAssetBlob } from './db';
import { lookupWord, wordAudioSlug } from '../data/dictionary';
import {
  listeningAudioUrl,
  type ListeningAccent,
  type ListeningEpisode,
} from '../data/listeningEpisodes';
import { hasExactCuratedPhrase, phraseAudioSlug } from '../data/phraseDictionary';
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

export interface PhraseClipContext {
  audioUrl: string;
  category?: 'stories' | 'listen';
  voiceOrAccent?: string;
  itemId?: string; // bookId or episodeId
  lineId?: string; // sentenceId or lineId
  startWordOrder?: number;
  endWordOrder?: number;
  // Pre-resolved clip timestamps (e.g., stored in VocabEntry for VocabularyView flashcards)
  startMs?: number;
  endMs?: number;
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

declare global {
  interface Window {
    ReadSeedNativeTts?: ReadSeedNativeTtsBridge;
    webkitAudioContext?: typeof AudioContext;
    Capacitor?: {
      isNativePlatform?: () => boolean;
    };
  }
}

class ReadSeedAudioPlayer {
  private sharedAudio: HTMLAudioElement | null = null;
  private preloadAudio: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private activeClipSource: AudioBufferSourceNode | null = null;
  private activeClipGain: GainNode | null = null;
  private clipBufferCache = new Map<string, AudioBuffer>();
  private liveTtsBlobCache = new Map<string, string>();
  private liveTtsAvailable: boolean | null = null;
  private currentAudioUrl: string | null = null;
  private rafId: number | null = null;
  private playToken = 0;
  private paused = false;
  private sleepingInGap = false;
  private activeRate = 1.0;
  private activeCleanup: ((completed: boolean) => void) | null = null;

  private timingsCache: TimingsV4Payload | null = null;
  private timingsLoadingPromise: Promise<void> | null = null;

  constructor() {
    // Warm up timings.json in the background so slide-to-select clip bounds are available synchronously
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      void this.ensureTimingsLoaded();
    }
  }

  private isNativeApp(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(window.ReadSeedNativeTts || window.Capacitor?.isNativePlatform?.());
  }

  private ensureWebAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtxCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtxCtor) return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      try {
        this.audioCtx = new AudioCtxCtor();
      } catch {
        return null;
      }
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private stopActiveClipNode(): void {
    if (this.activeClipSource) {
      try {
        this.activeClipSource.onended = null;
        this.activeClipSource.stop();
        this.activeClipSource.disconnect();
      } catch {
        // ignore if already stopped
      }
      this.activeClipSource = null;
    }
    if (this.activeClipGain) {
      try {
        this.activeClipGain.disconnect();
      } catch {
        // ignore
      }
      this.activeClipGain = null;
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

    this.timingsLoadingPromise = loadUrl('/audio/timings.json?v=4')
      .then((payload) => payload || loadUrl('/audio/timings.json'))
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

  /**
   * Synchronously resolve exact [startMs, endMs] clip boundaries inside the original sentence MP3
   * for any contiguous slide selection [startWordOrder .. endWordOrder].
   */
  public resolveClipBounds(
    ctx?: PhraseClipContext
  ): { audioUrl: string; startMs: number; endMs: number } | null {
    if (!ctx || !ctx.audioUrl) return null;

    if (
      typeof ctx.startMs === 'number' &&
      typeof ctx.endMs === 'number' &&
      Number.isFinite(ctx.startMs) &&
      Number.isFinite(ctx.endMs) &&
      ctx.endMs > ctx.startMs + 40
    ) {
      return {
        audioUrl: ctx.audioUrl,
        startMs: Math.max(0, ctx.startMs),
        endMs: ctx.endMs,
      };
    }

    if (
      ctx.category &&
      ctx.voiceOrAccent &&
      ctx.itemId &&
      ctx.lineId &&
      typeof ctx.startWordOrder === 'number' &&
      typeof ctx.endWordOrder === 'number'
    ) {
      const timings = this.getWordTimings(ctx.category, ctx.voiceOrAccent, ctx.itemId, ctx.lineId);
      if (!timings || timings.length === 0) return null;
      const low = Math.max(0, Math.min(ctx.startWordOrder, ctx.endWordOrder, timings.length - 1));
      const high = Math.max(low, Math.min(Math.max(ctx.startWordOrder, ctx.endWordOrder), timings.length - 1));
      const first = timings[low];
      const last = timings[high];
      if (!first || !last || last.endMs <= first.offsetMs) return null;
      const prev = low > 0 ? timings[low - 1] : null;
      const next = high < timings.length - 1 ? timings[high + 1] : null;
      const startMs = prev
        ? Math.max(0, first.offsetMs - 20, Math.min(first.offsetMs, prev.endMs))
        : Math.max(0, first.offsetMs - 20);
      const endMs = next
        ? Math.min(last.endMs + 55, Math.max(last.endMs + 12, next.offsetMs - 4))
        : last.endMs + 95;
      return {
        audioUrl: ctx.audioUrl,
        startMs,
        endMs: Math.max(startMs + 80, endMs),
      };
    }

    return null;
  }

  private preloadNextUrl(url: string | null): void {
    if (!url || typeof Audio === 'undefined') return;
    try {
      if (!this.preloadAudio) {
        this.preloadAudio = new Audio();
        this.preloadAudio.preload = 'auto';
        this.preloadAudio.muted = true;
      }
      if (this.preloadAudio.src !== url) {
        this.preloadAudio.src = url;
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

    this.stopActiveClipNode();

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
      audio.src = url;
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
   * Sample-accurate smooth playback of a multi-word slice from the original bundled neural MP3
   * using Web Audio API (with soft fade-in/fade-out envelope and LRU buffer cache).
   * Works 100% offline on Android tablets and preserves the exact same lifelike narrator voice.
   */
  private async playAudioClip(
    bounds: { audioUrl: string; startMs: number; endMs: number },
    rate: number,
    token: number
  ): Promise<{ ok: boolean; errorName?: string }> {
    const clampedRate = Math.max(0.65, Math.min(1.25, rate));
    const ctx = this.ensureWebAudioContext();

    if (ctx && typeof fetch === 'function') {
      try {
        if (ctx.state === 'suspended') {
          await Promise.race([
            ctx.resume().catch(() => {}),
            new Promise<void>((r) => window.setTimeout(r, 400)),
          ]);
        }
        if (token !== this.playToken) return { ok: false };

        let buffer = this.clipBufferCache.get(bounds.audioUrl);
        if (!buffer) {
          const res = await fetch(bounds.audioUrl);
          if (token !== this.playToken) return { ok: false };
          if (!res.ok) return { ok: false, errorName: `HTTP_${res.status}` };
          const arrBuf = await res.arrayBuffer();
          if (token !== this.playToken) return { ok: false };
          buffer = await ctx.decodeAudioData(arrBuf.slice(0));
          if (token !== this.playToken) return { ok: false };

          if (this.clipBufferCache.size >= 24) {
            const oldestKey = this.clipBufferCache.keys().next().value;
            if (oldestKey) this.clipBufferCache.delete(oldestKey);
          }
          this.clipBufferCache.set(bounds.audioUrl, buffer);
        }

        const startSec = Math.max(0, Math.min(bounds.startMs / 1000, Math.max(0, buffer.duration - 0.06)));
        const endSec = Math.max(startSec + 0.08, Math.min(bounds.endMs / 1000, buffer.duration));
        const sliceDur = Math.max(0.08, endSec - startSec);
        const wallDur = sliceDur / clampedRate;

        return await new Promise<{ ok: boolean; errorName?: string }>((resolve) => {
          if (token !== this.playToken) {
            resolve({ ok: false });
            return;
          }

          this.stopActiveClipNode();
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          source.playbackRate.value = clampedRate;
          source.connect(gain);
          gain.connect(ctx.destination);

          const now = ctx.currentTime;
          const fadeIn = Math.min(0.012, wallDur * 0.15);
          const fadeOut = Math.min(0.026, wallDur * 0.22);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(1.0, now + fadeIn);
          gain.gain.setValueAtTime(1.0, now + Math.max(fadeIn, wallDur - fadeOut));
          gain.gain.linearRampToValueAtTime(0.0001, now + wallDur);

          this.activeClipSource = source;
          this.activeClipGain = gain;

          let settled = false;
          const finish = (completed: boolean) => {
            if (settled) return;
            settled = true;
            if (this.activeCleanup === finish) {
              this.activeCleanup = null;
            }
            if (this.activeClipSource === source) {
              this.stopActiveClipNode();
            }
            resolve({ ok: completed && token === this.playToken });
          };

          this.activeCleanup = finish;
          source.onended = () => finish(true);
          source.start(now, startSec, sliceDur);
        });
      } catch (err) {
        console.warn('[ReadSeedAudio] WebAudio clip decode/play failed, falling back:', err);
      }
    }

    // Fallback: HTMLAudioElement timed clip playback if Web Audio API is unavailable
    if (token !== this.playToken) return { ok: false };
    return new Promise((resolve) => {
      const audio = this.ensureAudioElement();
      this.detachAudioListeners(audio);

      const startSec = Math.max(0, bounds.startMs / 1000);
      const endSec = Math.max(startSec + 0.08, bounds.endMs / 1000);
      let settled = false;

      const finish = (completed: boolean, errorName?: string) => {
        if (settled) return;
        settled = true;
        if (this.activeCleanup === finish) {
          this.activeCleanup = null;
        }
        this.cancelRaf();
        this.detachAudioListeners(audio);
        try {
          audio.pause();
          audio.volume = 1;
        } catch {
          // ignore
        }
        resolve({ ok: completed && token === this.playToken, errorName });
      };

      this.activeCleanup = finish;

      const watchEnd = () => {
        if (settled || token !== this.playToken) return;
        if (audio.currentTime >= endSec) {
          finish(true);
          return;
        }
        this.rafId = window.requestAnimationFrame(watchEnd);
      };

      const startAtBounds = () => {
        if (settled || token !== this.playToken) return;
        audio.playbackRate = clampedRate;
        try {
          audio.currentTime = Math.min(startSec, Math.max(0, (audio.duration || endSec) - 0.05));
        } catch {
          // ignore
        }
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch((err: unknown) => {
            finish(false, err instanceof Error ? err.name : 'PlayError');
          });
        }
      };

      audio.onloadedmetadata = startAtBounds;
      audio.onplay = () => {
        audio.playbackRate = clampedRate;
        this.cancelRaf();
        this.rafId = window.requestAnimationFrame(watchEnd);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false, 'ClipMediaError');

      audio.muted = false;
      audio.volume = 1;
      audio.src = bounds.audioUrl;
      audio.load();
    });
  }

  /**
   * Native Android TextToSpeech bridge (registered on window.ReadSeedNativeTts by MainActivity.java)
   * so arbitrary multi-word phrases without sourceClip still read smoothly as one utterance on Android tablets.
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

  /**
   * Freshly synthesize any arbitrary selected multi-word phrase via the local /api/tts neural endpoint
   * (cached in memory as a blob URL so replaying "再读一遍" is instantaneous).
   * Returns { ok: false } cleanly in pure-offline / static APK environments without spamming errors.
   */
  private async playFreshLivePhraseTts(
    text: string,
    opts: PlaybackOptions,
    rate: number,
    token: number
  ): Promise<{ ok: boolean; errorName?: string }> {
    if (this.isNativeApp() || this.liveTtsAvailable === false || typeof fetch !== 'function') {
      return { ok: false, errorName: 'LiveTtsUnavailable' };
    }

    const cacheKey = `${opts.voicePack}::${text.toLowerCase()}`;
    let blobUrl = this.liveTtsBlobCache.get(cacheKey);

    if (!blobUrl) {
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
        if (this.liveTtsBlobCache.size >= 120) {
          const oldestKey = this.liveTtsBlobCache.keys().next().value;
          if (oldestKey) {
            const oldUrl = this.liveTtsBlobCache.get(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            this.liveTtsBlobCache.delete(oldestKey);
          }
        }
        this.liveTtsBlobCache.set(cacheKey, blobUrl);
      } catch {
        return { ok: false, errorName: 'FetchError' };
      }
    }

    return this.playUrlWithProgress(blobUrl, false, rate, token, {
      sentenceId: `live_phrase_${cacheKey}`,
      sentenceIndex: 0,
      sentenceText: text,
    });
  }

  public speakPhrase(
    phrase: string,
    opts: PlaybackOptions,
    matchedPhraseKey?: string,
    wordFallbacks?: Array<{ raw: string; lemma?: string }>,
    sourceClip?: PhraseClipContext
  ): void {
    const cleanSpeechText = phrase.replace(/\.\.\./g, ' ').replace(/\s+/g, ' ').trim();
    const tokens = cleanSpeechText.replace(/’/g, "'").match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) || [];
    const isHyphenCompoundWithPhrase =
      tokens.length === 1 && tokens[0].includes('-') && Boolean(matchedPhraseKey && matchedPhraseKey.includes(' '));

    if (tokens.length <= 1 && !isHyphenCompoundWithPhrase) {
      this.speakWord(cleanSpeechText || phrase, opts, matchedPhraseKey || wordFallbacks?.[0]?.lemma);
      return;
    }

    this.stop();
    // Unlock Web Audio synchronously inside the user pointer/click gesture so Android WebView plays immediately
    if (sourceClip) {
      this.ensureWebAudioContext();
    }
    const token = this.playToken;
    const rate = Math.max(0.8, Math.min(1.1, opts.rate));

    const exactPhraseSlug = hasExactCuratedPhrase(cleanSpeechText) ? phraseAudioSlug(cleanSpeechText) : '';
    const lemmaPhraseSlug =
      matchedPhraseKey && !matchedPhraseKey.includes('...') && hasExactCuratedPhrase(matchedPhraseKey)
        ? phraseAudioSlug(matchedPhraseKey)
        : '';

    void (async () => {
      // 1. Exact curated phrase standalone neural MP3 (freshly recorded standalone utterance, 100% offline)
      if (exactPhraseSlug) {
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
        if (res.ok || token !== this.playToken) return;
      }

      // 2. Fresh whole-phrase neural TTS synthesis via dev/server /api/tts (skipped in static Android APK)
      if (token === this.playToken) {
        const liveRes = await this.playFreshLivePhraseTts(cleanSpeechText, opts, rate, token);
        if (liveRes.ok || token !== this.playToken) return;
      }

      // 3. Sample-accurate Web Audio smooth clip from the bundled neural sentence MP3 (100% offline on Android tablet,
      //    preserves the exact same lifelike narrator voice and connected natural speech — never word-by-word!)
      if (sourceClip && token === this.playToken) {
        await this.ensureTimingsLoaded();
        if (token !== this.playToken) return;
        const bounds = this.resolveClipBounds(sourceClip);
        if (bounds) {
          const clipRes = await this.playAudioClip(bounds, rate, token);
          if (clipRes.ok || token !== this.playToken) return;
        }
      }

      // 4. Native Android TextToSpeech bridge or browser SpeechSynthesis (one smooth continuous utterance)
      if (token === this.playToken && this.speakViaNativeAndroidTts(cleanSpeechText, opts)) {
        return;
      }
      if (token === this.playToken && this.getEnglishVoices().length > 0) {
        const ttsOk = await this.speakViaTtsWithProgress(
          cleanSpeechText,
          { ...opts, rate: Math.min(1.0, opts.rate) },
          token
        );
        if (ttsOk || token !== this.playToken) return;
      }

      // 5. Lemmatized curated phrase standalone MP3 (offline fallback when no clip & no system TTS)
      if (lemmaPhraseSlug && lemmaPhraseSlug !== exactPhraseSlug && token === this.playToken) {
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
        if (res.ok || token !== this.playToken) return;
      }

      // 6. Absolute last-resort offline fallback (only if all 5 whole-phrase tiers above fail)
      const effectiveTokens = isHyphenCompoundWithPhrase ? tokens[0].split('-').filter(Boolean) : tokens;
      const items: Array<{ raw: string; lemma?: string }> =
        wordFallbacks && wordFallbacks.length === effectiveTokens.length
          ? wordFallbacks
          : effectiveTokens.map((raw) => ({ raw }));

      for (let i = 0; i < items.length; i += 1) {
        if (token !== this.playToken) return;
        const item = items[i];
        const keys = this.buildWordAudioCandidateKeys(item.raw, item.lemma);
        for (const k of keys) {
          const res = await this.playUrlWithProgress(
            `/audio/words/${k}.mp3`,
            false,
            rate,
            token,
            {
              sentenceId: `phrase_w_${k}`,
              sentenceIndex: i,
              sentenceText: item.raw,
            }
          );
          if (token !== this.playToken) return;
          if (res.ok) break;
        }
        if (i < items.length - 1) {
          const ok = await this.sleepRespectingPause(25, token);
          if (!ok) return;
        }
      }
    })();
  }
}

export const audioPlayer = new ReadSeedAudioPlayer();
