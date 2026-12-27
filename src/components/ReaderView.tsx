import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Eye,
  EyeOff,
  Gauge,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Type,
  Volume2,
} from 'lucide-react';
import { AssetImage } from './AssetImage';
import { WordLookupCard } from './WordLookupCard';
import { cleanWordToken, lookupWord } from '../data/dictionary';
import { audioPlayer } from '../services/audioPlayer';
import { bgmPlayer, type BgmTrackInfo } from '../services/bgmPlayer';
import {
  LEVEL_META,
  VOICE_PACKS,
  type BookRecord,
  type BookSentence,
  type FontSizeOption,
  type LookupResult,
  type ReadingProgress,
  type UserPreferences,
  type VocabEntry,
  type VoicePackId,
} from '../types/models';

interface ReaderViewProps {
  book: BookRecord;
  initialProgress?: ReadingProgress;
  preferences: UserPreferences;
  savedWordsSet: Set<string>;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onSaveProgress: (progress: ReadingProgress) => void;
  onToggleVocab: (entry: VocabEntry) => void;
  onExit: () => void;
}

interface ArticleSentenceItem {
  sentence: BookSentence;
  globalIndex: number;
  sceneIndex: number;
  sceneImage: string;
  isSceneStart: boolean;
}

const FONT_CYCLE: FontSizeOption[] = ['sm', 'md', 'lg'];
const FONT_LABELS: Record<FontSizeOption, string> = { sm: '小字', md: '中字', lg: '大字' };
const SPEED_CYCLE = [0.75, 0.9, 1.0, 1.15];

function tokenizeSentence(text: string): Array<{ raw: string; isWord: boolean; wordOrder: number }> {
  const parts = text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g);
  let wordOrder = 0;
  return parts
    .filter((part) => part.length > 0)
    .map((raw) => {
      const isWord = /^[A-Za-z]/.test(raw);
      const item = { raw, isWord, wordOrder: isWord ? wordOrder : -1 };
      if (isWord) wordOrder += 1;
      return item;
    });
}

export function ReaderView({
  book,
  initialProgress,
  preferences,
  savedWordsSet,
  onUpdatePreferences,
  onSaveProgress,
  onToggleVocab,
  onExit,
}: ReaderViewProps) {
  const articleItems = useMemo<ArticleSentenceItem[]>(() => {
    const items: ArticleSentenceItem[] = [];
    let globalIndex = 0;
    book.pages.forEach((page, sceneIndex) => {
      page.sentences.forEach((sentence, sIdx) => {
        items.push({
          sentence,
          globalIndex,
          sceneIndex,
          sceneImage: page.image,
          isSceneStart: sIdx === 0,
        });
        globalIndex += 1;
      });
    });
    return items;
  }, [book.pages]);

  const allSentences = useMemo(() => articleItems.map((it) => it.sentence), [articleItems]);

  const initialSentenceIdx = useMemo(() => {
    if (!initialProgress || initialProgress.completed) return 0;
    if (typeof initialProgress.currentSentenceIndex === 'number') {
      return Math.min(Math.max(0, initialProgress.currentSentenceIndex), Math.max(0, articleItems.length - 1));
    }
    return 0;
  }, [initialProgress, articleItems.length]);

  const [activeIndex, setActiveIndex] = useState(initialSentenceIdx);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sentenceProgress, setSentenceProgress] = useState(0); // 0..1
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [showAllZh, setShowAllZh] = useState(preferences.showTranslationDefault);
  const [revealedSentenceIds, setRevealedSentenceIds] = useState<Record<string, boolean>>({});
  const [lookupState, setLookupState] = useState<{
    result: LookupResult;
    sentenceEn: string;
  } | null>(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [wordsAddedInSession, setWordsAddedInSession] = useState(0);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackInfo | null>(null);

  const accumulatedSecondsRef = useRef(initialProgress?.readingSeconds || 0);
  const completedRef = useRef(Boolean(initialProgress?.completed));
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  const sentenceRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const sceneThumbRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const levelMeta = LEVEL_META[book.level];
  const currentItem = articleItems[activeIndex] || articleItems[0];
  const activeSceneIndex = currentItem?.sceneIndex ?? 0;
  const activePage = book.pages[activeSceneIndex] || book.pages[0];
  const activeSceneImage = activePage?.image || book.cover;
  const activeSceneVisual = activePage?.sceneVisual;
  const isCinemaFilmstrip = book.pages.length > 4;
  const isSentenceSyncedCinema = useMemo(
    () => book.pages.length >= 10 && book.pages.every((p) => p.sentences.length === 1),
    [book.pages]
  );

  // Auto-center active thumbnail in 10+ scene horizontal filmstrip
  useEffect(() => {
    if (!isCinemaFilmstrip) return;
    const thumbEl = sceneThumbRefs.current[activeSceneIndex];
    if (thumbEl) {
      thumbEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeSceneIndex, isCinemaFilmstrip]);

  const persistProgress = useCallback(
    (sentenceIdx: number, markCompleted?: boolean) => {
      if (markCompleted) {
        completedRef.current = true;
      }
      const item = articleItems[sentenceIdx];
      onSaveProgress({
        bookId: book.id,
        currentPage: (item?.sceneIndex ?? 0) + 1,
        currentSentenceIndex: sentenceIdx,
        completed: completedRef.current,
        readingSeconds: accumulatedSecondsRef.current,
        lastReadAt: Date.now(),
      });
    },
    [articleItems, book.id, onSaveProgress]
  );

  // Smoothly scroll the active lyric sentence into center view
  const scrollToSentence = useCallback((idx: number) => {
    const el = sentenceRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const startPlaybackFrom = useCallback(
    (startIdx: number, overrideVoice?: VoicePackId, overrideRate?: number) => {
      const safeIdx = Math.min(Math.max(0, startIdx), Math.max(0, allSentences.length - 1));
      setActiveIndex(safeIdx);
      setIsPlaying(true);
      setIsPaused(false);
      setSentenceProgress(0);
      setActiveWordIndex(0);
      setAudioNotice(null);
      persistProgress(safeIdx);
      scrollToSentence(safeIdx);

      const voicePack = overrideVoice || preferences.voicePack;
      const rate = overrideRate || preferences.speechRate;

      void audioPlayer.playArticleFrom(
        book.id,
        allSentences,
        safeIdx,
        {
          rate,
          voicePack,
          voiceUri: preferences.preferredVoiceUri,
        },
        {
          onSentenceStart: (_sentenceId, idx) => {
            setActiveIndex(idx);
            setSentenceProgress(0);
            setActiveWordIndex(0);
            persistProgress(idx);
            scrollToSentence(idx);
          },
          onProgress: (info) => {
            setSentenceProgress(info.progress);
            setActiveWordIndex(info.activeWordIndex);
          },
          onPlaybackError: (reason) => {
            setAudioNotice(reason);
          },
          onFinished: (completedAll) => {
            setIsPlaying(false);
            setIsPaused(false);
            setActiveWordIndex(-1);
            if (completedAll) {
              setSentenceProgress(1);
              persistProgress(Math.max(0, allSentences.length - 1), true);
              setShowCompleteModal(true);
            }
          },
        }
      );
    },
    [
      allSentences,
      book.id,
      persistProgress,
      preferences.preferredVoiceUri,
      preferences.speechRate,
      preferences.voicePack,
      scrollToSentence,
    ]
  );

  const handleTogglePlayPause = useCallback(() => {
    if (isPlaying && !isPaused) {
      if (audioPlayer.pause()) {
        setIsPaused(true);
      } else {
        audioPlayer.stop();
        setIsPlaying(false);
        setIsPaused(false);
      }
      return;
    }
    if (isPlaying && isPaused) {
      if (audioPlayer.resume()) {
        setIsPaused(false);
        return;
      }
    }
    // Start or restart from activeIndex (or from 0 if already finished at 100%)
    const startIdx =
      activeIndex >= allSentences.length - 1 && sentenceProgress >= 0.99 ? 0 : activeIndex;
    startPlaybackFrom(startIdx);
  }, [activeIndex, allSentences.length, isPaused, isPlaying, sentenceProgress, startPlaybackFrom]);

  const handlePrevSentence = useCallback(() => {
    const prevIdx = Math.max(0, activeIndex - 1);
    if (isPlaying) {
      startPlaybackFrom(prevIdx);
    } else {
      setActiveIndex(prevIdx);
      setSentenceProgress(0);
      setActiveWordIndex(-1);
      persistProgress(prevIdx);
      scrollToSentence(prevIdx);
    }
  }, [activeIndex, isPlaying, persistProgress, scrollToSentence, startPlaybackFrom]);

  const handleNextSentence = useCallback(() => {
    if (activeIndex >= allSentences.length - 1) {
      audioPlayer.stop();
      setIsPlaying(false);
      setIsPaused(false);
      persistProgress(allSentences.length - 1, true);
      setShowCompleteModal(true);
      return;
    }
    const nextIdx = activeIndex + 1;
    if (isPlaying) {
      startPlaybackFrom(nextIdx);
    } else {
      setActiveIndex(nextIdx);
      setSentenceProgress(0);
      setActiveWordIndex(-1);
      persistProgress(nextIdx);
      scrollToSentence(nextIdx);
    }
  }, [activeIndex, allSentences.length, isPlaying, persistProgress, scrollToSentence, startPlaybackFrom]);

  // Auto-play on open if preference enabled
  useEffect(() => {
    if (preferences.autoPlayOnTurn) {
      const t = window.setTimeout(() => startPlaybackFrom(initialSentenceIdx), 260);
      return () => window.clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gentle random background light music lifecycle + automatic voice ducking
  useEffect(() => {
    const unsubscribe = bgmPlayer.subscribe(setBgmTrack);
    return () => {
      unsubscribe();
      bgmPlayer.stop();
    };
  }, []);

  useEffect(() => {
    if (preferences.bgmEnabled) {
      bgmPlayer.startRandom();
    } else {
      bgmPlayer.stop();
    }
  }, [preferences.bgmEnabled]);

  useEffect(() => {
    bgmPlayer.setDucked((isPlaying && !isPaused) || Boolean(lookupState));
  }, [isPlaying, isPaused, lookupState]);

  // Reading duration timer + cleanup on unmount
  useEffect(() => {
    const timer = window.setInterval(() => {
      accumulatedSecondsRef.current += 5;
    }, 5000);
    return () => {
      window.clearInterval(timer);
      audioPlayer.stop();
      persistProgress(activeIndexRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lookupState || showCompleteModal) {
        if (e.key === 'Escape') {
          setLookupState(null);
          setShowCompleteModal(false);
        }
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevSentence();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextSentence();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextSentence, handlePrevSentence, handleTogglePlayPause, lookupState, showCompleteModal]);

  const handleVoiceSwitch = (voiceId: VoicePackId) => {
    onUpdatePreferences({ voicePack: voiceId });
    if (isPlaying) {
      startPlaybackFrom(activeIndex, voiceId, preferences.speechRate);
    } else {
      void audioPlayer.playVoicePreview(voiceId, preferences.speechRate);
    }
  };

  const handleCycleFont = () => {
    const idx = FONT_CYCLE.indexOf(preferences.fontSize);
    onUpdatePreferences({ fontSize: FONT_CYCLE[(idx + 1) % FONT_CYCLE.length] });
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_CYCLE.findIndex((s) => Math.abs(s - preferences.speechRate) < 0.02);
    const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
    onUpdatePreferences({ speechRate: next });
    audioPlayer.setLiveRate(next);
  };

  const handleWordClick = (rawWord: string, sentenceEn: string) => {
    if (isPlaying && !isPaused) {
      audioPlayer.stop();
      setIsPlaying(false);
      setIsPaused(false);
      setActiveWordIndex(-1);
    }
    const result = lookupWord(rawWord);
    if (!result.normalized) return;
    // Speak immediately inside the click gesture so Android WebView / mobile browsers always play audio
    audioPlayer.speakWord(
      result.query,
      {
        rate: preferences.speechRate,
        voicePack: preferences.voicePack,
        voiceUri: preferences.preferredVoiceUri,
      },
      result.matchedLemma || result.entry?.word
    );
    setLookupState({ result, sentenceEn });
  };

  const handleToggleBgm = () => {
    const next = !preferences.bgmEnabled;
    onUpdatePreferences({ bgmEnabled: next });
    if (next) {
      bgmPlayer.startRandom();
    } else {
      bgmPlayer.stop();
    }
  };

  const handleShuffleBgm = () => {
    if (!preferences.bgmEnabled) {
      onUpdatePreferences({ bgmEnabled: true });
    }
    bgmPlayer.nextRandomTrack();
  };

  const handleWordSaveToggle = (entry: VocabEntry) => {
    const alreadySaved = savedWordsSet.has(entry.word.toLowerCase());
    onToggleVocab(entry);
    if (!alreadySaved) {
      setWordsAddedInSession((c) => c + 1);
    }
  };

  const handleJumpToScene = (sceneIdx: number) => {
    const firstItem = articleItems.find((it) => it.sceneIndex === sceneIdx);
    if (!firstItem) return;
    if (isPlaying) {
      startPlaybackFrom(firstItem.globalIndex);
    } else {
      setActiveIndex(firstItem.globalIndex);
      setSentenceProgress(0);
      setActiveWordIndex(-1);
      persistProgress(firstItem.globalIndex);
      scrollToSentence(firstItem.globalIndex);
    }
  };

  const overallPercent = Math.round(
    ((activeIndex + (isPlaying ? sentenceProgress : 0)) / Math.max(1, allSentences.length)) * 100
  );

  return (
    <div
      className={`reader-shell font-${preferences.fontSize}`}
      onPointerDown={() => bgmPlayer.ensureUnlocked()}
    >
      {/* Slim Top Reader Bar */}
      <header className="reader-topbar">
        <div className="reader-title-group">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              audioPlayer.stop();
              bgmPlayer.stop();
              persistProgress(activeIndex);
              onExit();
            }}
          >
            <ArrowLeft size={17} />
            返回书架
          </button>
          <span
            style={{
              background: levelMeta.softBg,
              color: levelMeta.color,
              padding: '4px 11px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {levelMeta.shortLabel}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="reader-book-title">{book.title}</div>
            <div className="reader-book-sub">
              {book.titleZh} · 完整文章共 {allSentences.length} 句
            </div>
          </div>
        </div>

        <div className="reader-controls">
          <button
            type="button"
            className={`control-chip ${preferences.bgmEnabled ? 'active' : ''}`}
            onClick={handleToggleBgm}
            title={
              preferences.bgmEnabled
                ? `轻音乐播放中：${bgmTrack?.name || '随机轻音乐'}（点击关闭）`
                : '开启阅读随机轻音乐'
            }
          >
            <Music size={15} />
            {preferences.bgmEnabled ? bgmTrack?.name || '轻音乐' : '轻音乐关'}
          </button>

          {preferences.bgmEnabled && (
            <button
              type="button"
              className="control-chip"
              onClick={handleShuffleBgm}
              title="随机换一首轻音乐"
              aria-label="随机换一首轻音乐"
              style={{ padding: '0 10px' }}
            >
              <Shuffle size={15} />
            </button>
          )}

          <button
            type="button"
            className={`control-chip ${showAllZh ? 'active' : ''}`}
            onClick={() => setShowAllZh((v) => !v)}
            title="切换显示全部中文翻译"
          >
            {showAllZh ? <Eye size={16} /> : <EyeOff size={16} />}
            {showAllZh ? '隐藏中文' : '显示中文'}
          </button>

          <button type="button" className="control-chip" onClick={handleCycleFont} title="切换字号">
            <Type size={16} />
            {FONT_LABELS[preferences.fontSize]}
          </button>

          <button type="button" className="control-chip" onClick={handleCycleSpeed} title="切换语速">
            <Gauge size={16} />
            {preferences.speechRate.toFixed(2).replace(/\.00$/, '').replace(/0$/, '')}x
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              audioPlayer.stop();
              setIsPlaying(false);
              setIsPaused(false);
              persistProgress(allSentences.length - 1, true);
              setShowCompleteModal(true);
            }}
          >
            <Award size={16} />
            标记读完
          </button>
        </div>
      </header>

      {/* Main Landscape Split Stage: Left Watercolor Art Gallery + Right Complete Lyrics Article */}
      <main className="reader-stage article-stage">
        {/* Left Pane: Synced Illustration Stage + Storyboard Filmstrip */}
        <section className="illustration-pane gallery-pane" aria-label="绘本插画画廊">
          <div className={`illustration-frame watercolor-frame ${isPlaying && !isPaused ? 'is-playing' : ''}`}>
            <AssetImage
              key={`${book.id}_${activeSceneIndex}_${activeSceneImage}`}
              bookId={book.id}
              assetPath={activeSceneImage}
              sceneVisual={activeSceneVisual}
              alt={`${book.title} 场景 ${activeSceneIndex + 1}`}
            />
            <span className="scene-float-badge">
              {isSentenceSyncedCinema ? '一句一画 · ' : ''}场景 {activeSceneIndex + 1} / {book.pages.length}
            </span>
          </div>

          {activeSceneVisual?.captionZh && (
            <div className="scene-caption-bar">{activeSceneVisual.captionZh}</div>
          )}

          {book.pages.length > 1 && (
            <div
              className={`scene-thumbs ${isCinemaFilmstrip ? 'filmstrip' : ''}`}
              aria-label="切换故事场景"
            >
              {book.pages.map((page, sIdx) => (
                <button
                  key={page.pageNumber}
                  ref={(el) => {
                    sceneThumbRefs.current[sIdx] = el;
                  }}
                  type="button"
                  className={`scene-thumb-btn ${sIdx === activeSceneIndex ? 'active' : ''}`}
                  onClick={() => handleJumpToScene(sIdx)}
                  title={`跳到第 ${sIdx + 1} 幕插画`}
                >
                  <AssetImage
                    bookId={book.id}
                    assetPath={page.image}
                    sceneVisual={page.sceneVisual}
                    alt={`场景 ${sIdx + 1}`}
                  />
                  <span className="scene-thumb-label">第 {sIdx + 1} 幕</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Right Pane: Full Complete Story Article with Lyrics-Style Progress Bars */}
        <section className="text-pane article-pane" aria-label="完整故事文章">
          <div className="article-header-strip">
            <div>
              <h1 className="article-heading-en">{book.title}</h1>
              <div className="article-heading-zh">
                {book.titleZh} · 点击句子左侧播放按钮即可从该句连读，点击任意英文词查义
              </div>
            </div>
          </div>

          <div className="lyrics-scroll">
            {articleItems.map((item) => {
              const isActive = item.globalIndex === activeIndex;
              const isActivePlaying = isActive && isPlaying && !isPaused;
              const isPast = item.globalIndex < activeIndex;
              const isZhVisible = showAllZh || Boolean(revealedSentenceIds[item.sentence.id]);
              const tokens = tokenizeSentence(item.sentence.en);
              const barWidth = isActive
                ? Math.round(sentenceProgress * 100)
                : isPast
                  ? 100
                  : 0;

              return (
                <div key={item.sentence.id}>
                  {item.isSceneStart && book.pages.length > 1 && !isSentenceSyncedCinema && (
                    <div className="scene-divider">
                      <span>第 {item.sceneIndex + 1} 幕 · Scene {item.sceneIndex + 1}</span>
                    </div>
                  )}

                  <div
                    ref={(el) => {
                      sentenceRefs.current[item.globalIndex] = el;
                    }}
                    className={`lyric-row ${isActive ? 'active' : ''} ${
                      isActivePlaying ? 'playing' : ''
                    } ${isPast ? 'passed' : ''}`}
                  >
                    <div className="lyric-row-main">
                      {/* Left Play / Equalizer Trigger */}
                      <button
                        type="button"
                        className={`lyric-play-btn ${isActivePlaying ? 'playing' : ''}`}
                        onClick={() => {
                          if (isActive && isPlaying && !isPaused) {
                            handleTogglePlayPause();
                          } else {
                            startPlaybackFrom(item.globalIndex);
                          }
                        }}
                        aria-label={isActivePlaying ? '暂停朗读' : `从第 ${item.globalIndex + 1} 句开始朗读`}
                        title={isActivePlaying ? '暂停' : '从本句开始连读'}
                      >
                        {isActivePlaying ? (
                          <span className="eq-bars" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                          </span>
                        ) : (
                          <Play size={14} fill="currentColor" />
                        )}
                      </button>

                      {/* Clickable English Sentence with Karaoke Word Sweep */}
                      <div className="lyric-text-col">
                        {isSentenceSyncedCinema && (
                          <span className="cinema-scene-pill">第 {item.sceneIndex + 1} 幕</span>
                        )}
                        <div className="sentence-en">
                          {tokens.map((tok, i) => {
                            if (!tok.isWord) {
                              return <span key={`${item.sentence.id}_p_${i}`}>{tok.raw}</span>;
                            }
                            const cleaned = cleanWordToken(tok.raw).toLowerCase();
                            const lookupHit = lookupWord(tok.raw);
                            const canonical = (lookupHit.entry?.word || cleaned).toLowerCase();
                            const isSaved =
                              savedWordsSet.has(canonical) || savedWordsSet.has(cleaned);
                            const isCurrentWord =
                              isActive && isPlaying && tok.wordOrder === activeWordIndex;
                            const isSpokenWord =
                              isActive &&
                              isPlaying &&
                              activeWordIndex >= 0 &&
                              tok.wordOrder < activeWordIndex;

                            return (
                              <span
                                key={`${item.sentence.id}_w_${i}`}
                                role="button"
                                tabIndex={0}
                                className={`word-token ${isSaved ? 'saved' : ''} ${
                                  isCurrentWord ? 'karaoke-current' : ''
                                } ${isSpokenWord ? 'karaoke-spoken' : ''}`}
                                onClick={() => handleWordClick(tok.raw, item.sentence.en)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleWordClick(tok.raw, item.sentence.en);
                                  }
                                }}
                              >
                                {tok.raw}
                              </span>
                            );
                          })}
                        </div>

                        {isZhVisible && item.sentence.zh && (
                          <div className="lyric-zh">{item.sentence.zh}</div>
                        )}
                      </div>

                      {/* Per-Sentence Translation Peek */}
                      {item.sentence.zh && (
                        <button
                          type="button"
                          className={`mini-action ${isZhVisible ? 'active' : ''}`}
                          onClick={() =>
                            setRevealedSentenceIds((prev) => ({
                              ...prev,
                              [item.sentence.id]: !prev[item.sentence.id],
                            }))
                          }
                          title={isZhVisible ? '隐藏本句中文' : '查看本句中文'}
                          aria-label="切换本句中文翻译"
                        >
                          译
                        </button>
                      )}
                    </div>

                    {/* Per-Sentence Lyrics Progress Bar */}
                    <div
                      className={`lyric-progress-track ${isActive ? 'visible' : ''}`}
                      aria-hidden={!isActive}
                    >
                      <div
                        className="lyric-progress-fill"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Audio Notice Banner if playback was blocked/failed */}
      {audioNotice && (
        <div
          className="toast"
          role="status"
          style={{ bottom: 88, cursor: 'pointer' }}
          onClick={() => setAudioNotice(null)}
        >
          <Volume2 size={16} />
          <span>{audioNotice}</span>
        </div>
      )}

      {/* Bottom Lyrics Player Dock with 4-Voice Switcher */}
      <footer className="player-dock">
        {/* Voice Pack Switcher */}
        <div className="voice-switcher" role="group" aria-label="切换朗读音色">
          <span className="voice-switcher-label">
            <Sparkles size={14} /> 音色
          </span>
          {VOICE_PACKS.map((vp) => (
            <button
              key={vp.id}
              type="button"
              className={`voice-pill ${preferences.voicePack === vp.id ? 'active' : ''}`}
              onClick={() => handleVoiceSwitch(vp.id)}
              title={`${vp.name}（${vp.accent} · ${vp.tag}）`}
            >
              {vp.shortName}
            </button>
          ))}
        </div>

        {/* Transport & Live Progress */}
        <div className="player-transport">
          <button
            type="button"
            className="transport-btn"
            onClick={handlePrevSentence}
            disabled={activeIndex === 0}
            aria-label="上一句"
            title="上一句"
          >
            <SkipBack size={18} />
          </button>

          <button
            type="button"
            className="play-main-btn"
            onClick={handleTogglePlayPause}
            aria-label={isPlaying && !isPaused ? '暂停朗读' : '开始全文连读'}
            title={isPlaying && !isPaused ? '暂停朗读' : '开始全文连读'}
          >
            {isPlaying && !isPaused ? <Pause size={21} /> : <Play size={21} fill="currentColor" />}
          </button>

          <button
            type="button"
            className="transport-btn"
            onClick={handleNextSentence}
            aria-label="下一句"
            title="下一句"
          >
            <SkipForward size={18} />
          </button>

          <div className="dock-progress-wrap">
            <div className="dock-progress-meta">
              <span>
                <Volume2 size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                第 {activeIndex + 1} / {allSentences.length} 句
              </span>
              <span>{Math.min(100, overallPercent)}%</span>
            </div>
            <div className="dock-progress-track">
              <div
                className="dock-progress-fill"
                style={{ width: `${Math.min(100, overallPercent)}%` }}
              />
            </div>
          </div>
        </div>
      </footer>

      {/* Tap-to-Lookup Dictionary Popover */}
      {lookupState && (
        <WordLookupCard
          result={lookupState.result}
          sourceBookId={book.id}
          sourceBookTitle={book.title}
          sourceSentence={lookupState.sentenceEn}
          isSaved={savedWordsSet.has(
            (lookupState.result.entry?.word || lookupState.result.normalized).toLowerCase()
          )}
          autoSpeakOnMount={false}
          onSpeak={(w, lemma) =>
            audioPlayer.speakWord(
              w,
              {
                rate: preferences.speechRate,
                voicePack: preferences.voicePack,
                voiceUri: preferences.preferredVoiceUri,
              },
              lemma
            )
          }
          onToggleSave={handleWordSaveToggle}
          onClose={() => setLookupState(null)}
        />
      )}

      {/* Book Finished Celebration Modal */}
      {showCompleteModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCompleteModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="阅读完成祝贺"
        >
          <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
            <div className="celebrate-badge">
              <Award size={42} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 24 }}>太棒了！读完整篇英语故事！</h2>
            <p style={{ margin: '0 0 18px', color: 'var(--ink-secondary)', fontSize: 15 }}>
              你完成了 <strong>{book.title}</strong>（{book.titleZh}），共 {allSentences.length} 句
              {wordsAddedInSession > 0 ? `，本次收藏了 ${wordsAddedInSession} 个新单词！` : '！'}
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowCompleteModal(false);
                  startPlaybackFrom(0);
                }}
              >
                <RotateCcw size={16} />
                再听一遍
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowCompleteModal(false);
                  onExit();
                }}
              >
                返回书架选下一本
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
