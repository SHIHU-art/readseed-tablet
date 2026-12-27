import { getAssetBlob } from './db';
import type { BookSentence, VoicePackId } from '../types/models';

export interface PlaybackOptions {
  rate: number;
  voicePack: VoicePackId;
  voiceUri?: string;
}

export interface WordTiming {
  word: string;
  offsetMs: number;
  durationMs: number;
}

export interface SentenceProgressInfo {
  sentenceId: string;
  sentenceIndex: number;
  progress: number; // 0..1
  currentTimeMs: number;
  durationMs: number;
  activeWordIndex: number; // -1 if none
}

class ReadSeedAudioPlayer {
  private sharedAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private rafId: number | null = null;
  private playToken = 0;
  private paused = false;
  private activeCleanup: ((completed: boolean) => void) | null = null;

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
      } catch {
        // ignore
      }
    }

    if (this.currentAudioUrl) {
      URL.revokeObjectURL(this.currentAudioUrl);
      this.currentAudioUrl = null;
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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      this.paused = true;
      return true;
    }
    return false;
  }

  public resume(): boolean {
    if (!this.paused) return false;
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
    if (this.sharedAudio) {
      this.sharedAudio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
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
          if (/natural|neural|online/i.test(v.name)) s += 10;
          if (/ana|maisie|jenny|aria|sonia|samantha|libby|emma|ava|zira/i.test(v.name)) s += 5;
          if (/david|mark|george|ryan|guy/i.test(v.name)) s -= 4;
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
    const wantBritish = voicePack === 'maisie' || voicePack === 'sonia';
    const preferred = enVoices.find((v) => {
      const isGb = v.lang.toLowerCase().startsWith('en-gb');
      const isFemaleOrChild = /ana|maisie|jenny|aria|sonia|samantha|libby|susan|hazel|zira|ava|emma|female/i.test(
        v.name
      );
      return isFemaleOrChild && (wantBritish ? isGb : !isGb);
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
        if (currentTimeMs >= timings[i].offsetMs - 40) {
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
      timings?: WordTiming[];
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
              meta.timings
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
        utterance.pitch = opts.voicePack === 'ana' || opts.voicePack === 'maisie' ? 1.18 : 1.04;

        const voice = this.pickGentleFallbackVoice(opts.voicePack, opts.voiceUri);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = opts.voicePack === 'maisie' || opts.voicePack === 'sonia' ? 'en-GB' : 'en-US';
        }

        const estDurationMs = Math.max(1400, (text.length * 72) / Math.max(0.6, opts.rate));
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

    for (let i = Math.max(0, startIndex); i < sentences.length; i += 1) {
      if (token !== this.playToken) {
        return;
      }

      const sentence = sentences[i];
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
          result = await this.playUrlWithProgress(objectUrl, true, opts.rate, token, {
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
        result = await this.playUrlWithProgress(bundledUrl, false, opts.rate, token, {
          sentenceId: sentence.id,
          sentenceIndex: i,
          sentenceText: sentence.en,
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
        const ttsOk = await this.speakViaTtsWithProgress(sentence.en, opts, token, {
          sentenceId: sentence.id,
          sentenceIndex: i,
          onProgress: callbacks.onProgress,
        });
        if (token !== this.playToken) {
          return;
        }
        if (!ttsOk) {
          callbacks.onPlaybackError?.('音频加载受阻，请检查设备音量或刷新页面重试');
          callbacks.onFinished(false);
          return;
        }
      }

      // Brief natural breath pause between sentences
      if (i < sentences.length - 1) {
        await new Promise((r) => window.setTimeout(r, 300));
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

  public speakWord(word: string, opts: PlaybackOptions, fallbackLemma?: string): void {
    this.stop();
    const token = this.playToken;
    const cleanKey = word
      .trim()
      .toLowerCase()
      .replace(/^[^a-z]+|[^a-z]+$/g, '')
      .replace(/['’]s$/, '')
      .replace(/[^a-z-]/g, '');
    const lemmaKey = (fallbackLemma || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z-]/g, '');

    void (async () => {
      const rate = Math.max(0.75, Math.min(1.05, opts.rate));

      if (cleanKey) {
        const res = await this.playUrlWithProgress(
          `/audio/words/${cleanKey}.mp3`,
          false,
          rate,
          token,
          {
            sentenceId: `word_${cleanKey}`,
            sentenceIndex: 0,
            sentenceText: word,
          }
        );
        if (res.ok || token !== this.playToken) return;
      }

      if (lemmaKey && lemmaKey !== cleanKey) {
        const res2 = await this.playUrlWithProgress(
          `/audio/words/${lemmaKey}.mp3`,
          false,
          rate,
          token,
          {
            sentenceId: `word_${lemmaKey}`,
            sentenceIndex: 0,
            sentenceText: fallbackLemma || word,
          }
        );
        if (res2.ok || token !== this.playToken) return;
      }

      if (token === this.playToken) {
        await this.speakViaTtsWithProgress(word, { ...opts, rate: Math.min(0.95, opts.rate) }, token);
      }
    })();
  }
}

export const audioPlayer = new ReadSeedAudioPlayer();
