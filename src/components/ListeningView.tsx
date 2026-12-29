import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Gauge,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer,
  Volume2,
} from 'lucide-react';
import { InteractiveSentence, type SelectedWordRange } from './InteractiveSentence';
import { WordLookupCard } from './WordLookupCard';
import {
  LISTENING_EPISODES,
  LISTENING_UNITS,
  getListeningEpisode,
  listeningAudioUrl,
  type ListeningAccent,
  type ListeningEpisode,
} from '../data/listeningEpisodes';
import { lookupPhrase } from '../data/phraseDictionary';
import { audioPlayer, type PhraseClipContext } from '../services/audioPlayer';
import {
  addListeningSeconds,
  buildDailyListeningPlan,
  getTodayListeningSeconds,
  lockTodayFocusEpisode,
  markEpisodeListened,
  resolveTodayFocusEpisodeId,
  saveListeningState,
  type ListeningPlayMode,
  type ListeningProgressState,
  type ListeningTargetMinutes,
} from '../services/listeningStorage';
import type { LookupResult, UserPreferences, VocabEntry } from '../types/models';

interface ListeningViewProps {
  listeningState: ListeningProgressState;
  onChangeListeningState: (next: ListeningProgressState) => void;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  savedWordsSet: Set<string>;
  onToggleVocab: (entry: VocabEntry) => void;
}

const SPEED_CYCLE = [0.75, 0.9, 1.0, 1.15];
const TARGET_OPTIONS: Array<{ minutes: ListeningTargetMinutes; label: string }> = [
  { minutes: 10, label: '10分钟' },
  { minutes: 12, label: '12分钟' },
  { minutes: 15, label: '15分钟' },
  { minutes: 0, label: '自由听' },
];

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ListeningView({
  listeningState,
  onChangeListeningState,
  preferences,
  onUpdatePreferences,
  savedWordsSet,
  onToggleVocab,
}: ListeningViewProps) {
  const [unitFilter, setUnitFilter] = useState<number | 'all' | 'daily'>('all');
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>(
    listeningState.lastEpisodeId || LISTENING_EPISODES[0].id
  );
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [activeRepeat, setActiveRepeat] = useState<{ cur: number; total: number }>({
    cur: 1,
    total: listeningState.repeatPerLine,
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [lineProgress, setLineProgress] = useState(0);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [revealedLineIds, setRevealedLineIds] = useState<Record<string, boolean>>({});
  const [lookupState, setLookupState] = useState<{
    result: LookupResult;
    sentenceEn: string;
    sourceClip?: PhraseClipContext;
  } | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [showGoalModal, setShowGoalModal] = useState(false);

  const stateRef = useRef(listeningState);
  stateRef.current = listeningState;
  const speechRateRef = useRef(preferences.speechRate);
  speechRateRef.current = preferences.speechRate;
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const goalTriggeredForTargetRef = useRef<boolean>(
    listeningState.targetMinutes > 0 &&
      getTodayListeningSeconds(listeningState) >= listeningState.targetMinutes * 60
  );
  const pendingGoalStopRef = useRef<boolean>(false);

  // Build daily 5-episode playlist (locked to today's focus episode for the entire calendar day)
  const lockedTodayFocusId = resolveTodayFocusEpisodeId(listeningState);
  const dailyPlan = useMemo(
    () => buildDailyListeningPlan(listeningState.completedEpisodeIds, lockedTodayFocusId),
    [listeningState.completedEpisodeIds, lockedTodayFocusId]
  );
  const dailyPlanRef = useRef(dailyPlan);
  dailyPlanRef.current = dailyPlan;
  const dailyPlanSet = useMemo(() => new Set(dailyPlan.episodeIds), [dailyPlan.episodeIds]);
  const completedSet = useMemo(
    () => new Set(listeningState.completedEpisodeIds),
    [listeningState.completedEpisodeIds]
  );

  const currentEpisode: ListeningEpisode = useMemo(
    () => getListeningEpisode(selectedEpisodeId) || LISTENING_EPISODES[0],
    [selectedEpisodeId]
  );

  const currentUnit = useMemo(
    () => LISTENING_UNITS.find((u) => u.unit === currentEpisode.unit) || LISTENING_UNITS[0],
    [currentEpisode.unit]
  );

  const visibleEpisodes = useMemo(() => {
    if (unitFilter === 'daily') {
      return dailyPlan.episodeIds
        .map((id) => getListeningEpisode(id))
        .filter((e): e is ListeningEpisode => Boolean(e));
    }
    if (unitFilter === 'all') return LISTENING_EPISODES;
    return LISTENING_EPISODES.filter((ep) => ep.unit === unitFilter);
  }, [dailyPlan.episodeIds, unitFilter]);

  const updateState = useCallback(
    (updater: (prev: ListeningProgressState) => ListeningProgressState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      saveListeningState(next);
      onChangeListeningState(next);
    },
    [onChangeListeningState]
  );

  const scrollToLine = useCallback((idx: number) => {
    const el = lineRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  // Resolve next episode according to playMode
  const getNextEpisodeId = useCallback((curId: string, mode: ListeningPlayMode): string => {
    if (mode === 'single') return curId;
    if (mode === 'daily') {
      const list = dailyPlanRef.current.episodeIds;
      const pos = list.indexOf(curId);
      if (pos >= 0 && list.length > 0) {
        return list[(pos + 1) % list.length];
      }
      return list[0] || curId;
    }
    // sequence
    const idx = LISTENING_EPISODES.findIndex((e) => e.id === curId);
    if (idx < 0) return LISTENING_EPISODES[0].id;
    return LISTENING_EPISODES[(idx + 1) % LISTENING_EPISODES.length].id;
  }, []);

  const getPrevEpisodeId = useCallback((curId: string, mode: ListeningPlayMode): string => {
    if (mode === 'daily') {
      const list = dailyPlanRef.current.episodeIds;
      const pos = list.indexOf(curId);
      if (pos >= 0 && list.length > 0) {
        return list[(pos - 1 + list.length) % list.length];
      }
    }
    const idx = LISTENING_EPISODES.findIndex((e) => e.id === curId);
    if (idx <= 0) return LISTENING_EPISODES[0].id;
    return LISTENING_EPISODES[idx - 1].id;
  }, []);

  const startEpisodePlayback = useCallback(
    (
      episodeId: string,
      startLineIdx: number,
      overrides?: {
        accent?: ListeningAccent;
        rate?: number;
        repeatPerLine?: 1 | 2 | 3;
        pauseBetweenLinesMs?: number;
      }
    ) => {
      const ep = getListeningEpisode(episodeId);
      if (!ep) return;

      const st = stateRef.current;
      const accent = overrides?.accent ?? st.accent;
      const rate = overrides?.rate ?? speechRateRef.current;
      const repeatPerLine = overrides?.repeatPerLine ?? st.repeatPerLine;
      const pauseBetweenLinesMs = overrides?.pauseBetweenLinesMs ?? st.pauseBetweenLinesMs;
      const safeLine = Math.min(Math.max(0, startLineIdx), ep.lines.length - 1);

      pendingGoalStopRef.current = false;
      setSelectedEpisodeId(ep.id);
      setActiveLineIndex(safeLine);
      setActiveRepeat({ cur: 1, total: repeatPerLine });
      setLineProgress(0);
      setActiveWordIndex(0);
      setIsPlaying(true);
      setIsPaused(false);
      setAudioNotice(null);
      updateState((prev) => ({ ...prev, lastEpisodeId: ep.id }));
      scrollToLine(safeLine);

      void audioPlayer.playListeningEpisode(
        ep,
        safeLine,
        {
          accent,
          rate,
          repeatPerLine,
          pauseBetweenLinesMs,
          voiceUri: preferences.preferredVoiceUri,
        },
        {
          onLineStart: (_lineId, idx, repCur, repTotal) => {
            setActiveLineIndex(idx);
            setActiveRepeat({ cur: repCur, total: repTotal });
            setLineProgress(0);
            setActiveWordIndex(0);
            scrollToLine(idx);
          },
          onProgress: (info) => {
            setLineProgress(info.progress);
            setActiveWordIndex(info.activeWordIndex);
          },
          onPlaybackError: (reason) => {
            setAudioNotice(reason);
          },
          shouldStopAfterLine: () => pendingGoalStopRef.current,
          onStoppedByGoal: () => {
            pendingGoalStopRef.current = false;
            saveListeningState(stateRef.current);
            setIsPlaying(false);
            setIsPaused(false);
            setActiveWordIndex(-1);
            setShowGoalModal(true);
          },
          onFinished: (completedAll) => {
            if (!completedAll) {
              setIsPlaying(false);
              setIsPaused(false);
              setActiveWordIndex(-1);
              return;
            }
            // Record completed episode while keeping today's daily focus locked for this calendar day
            const todayFocus = dailyPlanRef.current.focusEpisodeId;
            updateState((prev) =>
              lockTodayFocusEpisode(markEpisodeListened(prev, ep.id), todayFocus)
            );

            // Check if daily target has just been reached and stop cleanly if so
            const curState = stateRef.current;
            const targetSec = curState.targetMinutes * 60;
            const todaySec = getTodayListeningSeconds(curState);
            if (
              pendingGoalStopRef.current ||
              (targetSec > 0 && todaySec >= targetSec && !goalTriggeredForTargetRef.current)
            ) {
              pendingGoalStopRef.current = false;
              goalTriggeredForTargetRef.current = true;
              saveListeningState(curState);
              setIsPlaying(false);
              setIsPaused(false);
              setLineProgress(1);
              setActiveWordIndex(-1);
              setShowGoalModal(true);
              return;
            }

            // Seamlessly auto-advance using latest live state/speed (never stale closure values)
            const nextId = getNextEpisodeId(ep.id, curState.playMode);
            startEpisodePlayback(nextId, 0, {
              accent: curState.accent,
              rate: speechRateRef.current,
              repeatPerLine: curState.repeatPerLine,
              pauseBetweenLinesMs: curState.pauseBetweenLinesMs,
            });
          },
        }
      );
    },
    [
      getNextEpisodeId,
      preferences.preferredVoiceUri,
      scrollToLine,
      updateState,
    ]
  );

  // Stop audio when leaving ListeningView
  useEffect(() => {
    return () => {
      audioPlayer.stop();
    };
  }, []);

  // Close lookup/celebration modals on Escape key
  useEffect(() => {
    if (!lookupState && !showGoalModal) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLookupState(null);
        setShowGoalModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lookupState, showGoalModal]);

  // Track real active listening seconds while playing (1s tick) and schedule graceful end-of-line goal celebration
  useEffect(() => {
    if (!isPlaying || isPaused) return undefined;
    const timer = window.setInterval(() => {
      const next = addListeningSeconds(stateRef.current, 1);
      stateRef.current = next;
      onChangeListeningState(next);

      const todaySec = getTodayListeningSeconds(next);
      if (todaySec % 5 === 0) {
        saveListeningState(next);
      }

      const targetSec = next.targetMinutes * 60;
      if (targetSec > 0 && todaySec >= targetSec && !goalTriggeredForTargetRef.current) {
        goalTriggeredForTargetRef.current = true;
        pendingGoalStopRef.current = true;
        saveListeningState(next);
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      saveListeningState(stateRef.current);
    };
  }, [isPaused, isPlaying, onChangeListeningState]);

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
    startEpisodePlayback(currentEpisode.id, activeLineIndex);
  }, [activeLineIndex, currentEpisode.id, isPaused, isPlaying, startEpisodePlayback]);

  const handleStartDailySession = () => {
    const startId = dailyPlan.focusEpisodeId || LISTENING_EPISODES[0].id;
    updateState((prev) =>
      lockTodayFocusEpisode({ ...prev, playMode: 'daily', lastEpisodeId: startId }, startId)
    );
    setUnitFilter('daily');
    startEpisodePlayback(startId, 0);
  };

  const handleSelectEpisode = (epId: string) => {
    setSelectedEpisodeId(epId);
    setActiveLineIndex(0);
    setLineProgress(0);
    setActiveWordIndex(-1);
    setRevealedLineIds({});
    updateState((prev) => ({ ...prev, lastEpisodeId: epId }));
    if (isPlaying) {
      startEpisodePlayback(epId, 0);
    }
  };

  const handlePrevLine = () => {
    const prevIdx = Math.max(0, activeLineIndex - 1);
    if (isPlaying) {
      startEpisodePlayback(currentEpisode.id, prevIdx);
    } else {
      setActiveLineIndex(prevIdx);
      setLineProgress(0);
      scrollToLine(prevIdx);
    }
  };

  const handleNextLine = () => {
    if (activeLineIndex < currentEpisode.lines.length - 1) {
      const nextIdx = activeLineIndex + 1;
      if (isPlaying) {
        startEpisodePlayback(currentEpisode.id, nextIdx);
      } else {
        setActiveLineIndex(nextIdx);
        setLineProgress(0);
        scrollToLine(nextIdx);
      }
    } else {
      const nextEpId = getNextEpisodeId(currentEpisode.id, listeningState.playMode);
      handleSelectEpisode(nextEpId);
    }
  };

  const handleAccentChange = (accent: ListeningAccent) => {
    updateState((prev) => ({ ...prev, accent }));
    if (isPlaying) {
      startEpisodePlayback(currentEpisode.id, activeLineIndex, { accent });
    }
  };

  const handleRepeatChange = (repeatPerLine: 1 | 2 | 3) => {
    updateState((prev) => ({ ...prev, repeatPerLine }));
    setActiveRepeat({ cur: 1, total: repeatPerLine });
    if (isPlaying) {
      startEpisodePlayback(currentEpisode.id, activeLineIndex, { repeatPerLine });
    }
  };

  const handleTargetMinutesChange = (minutes: ListeningTargetMinutes) => {
    const todaySec = getTodayListeningSeconds(stateRef.current);
    goalTriggeredForTargetRef.current = minutes > 0 && todaySec >= minutes * 60;
    pendingGoalStopRef.current = false;
    updateState((prev) => ({ ...prev, targetMinutes: minutes }));
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_CYCLE.findIndex((s) => Math.abs(s - preferences.speechRate) < 0.02);
    const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
    onUpdatePreferences({ speechRate: next });
    audioPlayer.setLiveRate(next);
  };

  const handleTogglePauseGap = () => {
    const nextPause = listeningState.pauseBetweenLinesMs >= 1200 ? 700 : 1500;
    updateState((prev) => ({ ...prev, pauseBetweenLinesMs: nextPause }));
    if (isPlaying) {
      startEpisodePlayback(currentEpisode.id, activeLineIndex, {
        pauseBetweenLinesMs: nextPause,
      });
    }
  };

  const handlePlayModeChange = (mode: ListeningPlayMode) => {
    updateState((prev) => ({ ...prev, playMode: mode }));
    if (isPlaying) {
      startEpisodePlayback(currentEpisode.id, activeLineIndex);
    }
  };

  const handleTextSelectionLookup = useCallback(
    (selectedText: string, sentenceEn: string, range?: SelectedWordRange, lineId?: string) => {
      if (isPlaying) {
        audioPlayer.stop();
        setIsPlaying(false);
        setIsPaused(false);
        setActiveWordIndex(-1);
      }
      const result = lookupPhrase(selectedText);
      if (!result.normalized) return;
      const wordFallbacks = result.wordBreakdown?.map((item) => ({
        raw: item.raw,
        lemma: item.matchedLemma || item.entry?.word,
      }));
      const accent = stateRef.current.accent;
      const sourceClip: PhraseClipContext | undefined =
        lineId && range && range.endOrder > range.startOrder
          ? {
              audioUrl: listeningAudioUrl(accent, currentEpisode.id, lineId),
              category: 'listen',
              voiceOrAccent: accent,
              itemId: currentEpisode.id,
              lineId,
              startWordOrder: range.startOrder,
              endWordOrder: range.endOrder,
            }
          : undefined;
      audioPlayer.speakPhrase(
        result.query,
        {
          rate: preferences.speechRate,
          voicePack: preferences.voicePack,
          voiceUri: preferences.preferredVoiceUri,
        },
        result.matchedPhraseKey || result.matchedLemma || result.entry?.word,
        wordFallbacks,
        sourceClip
      );
      setLookupState({ result, sentenceEn, sourceClip });
    },
    [
      currentEpisode.id,
      isPlaying,
      preferences.preferredVoiceUri,
      preferences.speechRate,
      preferences.voicePack,
    ]
  );

  const todaySeconds = getTodayListeningSeconds(listeningState);
  const targetSeconds = listeningState.targetMinutes * 60;
  const dailyPercent =
    targetSeconds > 0 ? Math.min(100, Math.round((todaySeconds / targetSeconds) * 100)) : 100;
  const remainingSeconds = targetSeconds > 0 ? Math.max(0, targetSeconds - todaySeconds) : 0;
  const goalReached = targetSeconds > 0 && todaySeconds >= targetSeconds;

  return (
    <div className="listening-shell">
      {/* Daily 10–15 Min Goal Banner */}
      <section className="listening-hero" aria-label="每日磨耳朵计划">
        <div className="listening-hero-left">
          <div className="listening-hero-icon">
            <Headphones size={26} />
          </div>
          <div>
            <div className="listening-hero-title-row">
              <h2>每日口语磨耳朵 · 100 天生活对话</h2>
              <span className="listening-pill-stat">
                已听 {listeningState.completedEpisodeIds.length} / {LISTENING_EPISODES.length} 集
              </span>
              {goalReached && (
                <span className="listening-pill-done">
                  <CheckCircle2 size={13} /> 今日目标已达标
                </span>
              )}
            </div>
            <p className="listening-hero-sub">
              纯正双人生活口语，无插图干扰，每天 10~15 分钟自动循环“今日新学 + 间隔复习”
            </p>
          </div>
        </div>

        <div className="listening-hero-right">
          <div className="daily-timer-box">
            <div className="daily-timer-top">
              <span>
                <Clock size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                今日已听 <strong>{formatMmSs(todaySeconds)}</strong>
                {targetSeconds > 0 ? ` / ${listeningState.targetMinutes}:00` : '（自由听）'}
              </span>
              <div className="daily-target-pills" role="group" aria-label="每日磨耳朵时长目标">
                {TARGET_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    className={`mini-pill ${listeningState.targetMinutes === opt.minutes ? 'active' : ''}`}
                    onClick={() => handleTargetMinutesChange(opt.minutes)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${targetSeconds > 0 ? dailyPercent : todaySeconds > 0 ? 100 : 0}%`,
                  background: goalReached ? '#d98a12' : 'var(--brand)',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary listening-cta-btn"
            onClick={isPlaying ? handleTogglePlayPause : handleStartDailySession}
          >
            {isPlaying && !isPaused ? (
              <>
                <Pause size={17} />
                暂停磨耳朵
              </>
            ) : (
              <>
                <Play size={17} fill="currentColor" />
                {todaySeconds > 0 ? '继续今日磨耳朵' : '一键开启今日磨耳朵'}
              </>
            )}
          </button>
        </div>
      </section>

      {/* Main Split Workspace: Left 100-Episode List + Right Bilingual Spoken Transcript */}
      <div className="listening-workspace">
        {/* Left Catalog Pane */}
        <aside className="listening-sidebar" aria-label="100集磨耳朵目录">
          <div className="listening-unit-filters">
            <button
              type="button"
              className={`unit-chip ${unitFilter === 'daily' ? 'active gold' : ''}`}
              onClick={() => setUnitFilter('daily')}
            >
              <Sparkles size={13} />
              今日套餐 ({dailyPlan.episodeIds.length})
            </button>
            <button
              type="button"
              className={`unit-chip ${unitFilter === 'all' ? 'active' : ''}`}
              onClick={() => setUnitFilter('all')}
            >
              全部 100 集
            </button>
            {LISTENING_UNITS.map((u) => (
              <button
                key={u.unit}
                type="button"
                className={`unit-chip ${unitFilter === u.unit ? 'active' : ''}`}
                onClick={() => setUnitFilter(u.unit)}
                title={`Unit ${u.unit}: ${u.title}（${u.titleZh}）`}
              >
                U{u.unit} {u.titleZh}
              </button>
            ))}
          </div>

          <div className="listening-episode-list">
            {visibleEpisodes.map((ep) => {
              const isSelected = ep.id === currentEpisode.id;
              const isDone = completedSet.has(ep.id);
              const count = listeningState.playCounts[ep.id] || 0;
              const inDaily = dailyPlanSet.has(ep.id);
              const isFocus = ep.id === dailyPlan.focusEpisodeId;

              return (
                <button
                  key={ep.id}
                  type="button"
                  className={`episode-item ${isSelected ? 'active' : ''} ${isDone ? 'done' : ''}`}
                  onClick={() => handleSelectEpisode(ep.id)}
                >
                  <div className="episode-day-badge">
                    {isSelected && isPlaying && !isPaused ? (
                      <span className="eq-bars small" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : (
                      `D${String(ep.day).padStart(2, '0')}`
                    )}
                  </div>
                  <div className="episode-item-body">
                    <div className="episode-item-en">{ep.title}</div>
                    <div className="episode-item-zh">
                      {ep.titleZh}
                      {isFocus && <span className="ep-tag focus">今日新学</span>}
                      {!isFocus && inDaily && <span className="ep-tag review">复习</span>}
                    </div>
                  </div>
                  <div className="episode-item-right">
                    {isDone && <CheckCircle2 size={16} color="#2f6f4e" />}
                    {count > 0 && <span className="ep-count">×{count}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Bilingual Transcript & Player Pane (No Illustrations!) */}
        <section className={`listening-stage font-${preferences.fontSize}`} aria-label="双语口语跟听区">
          <div className="listening-stage-header">
            <div style={{ minWidth: 0 }}>
              <div className="listening-ep-kicker">
                Day {currentEpisode.day} · Unit {currentUnit.unit} {currentUnit.titleZh}
              </div>
              <h3 className="listening-ep-title">
                {currentEpisode.title} <span>— {currentEpisode.titleZh}</span>
              </h3>
            </div>

            <div className="listening-stage-controls">
              {/* Accent Switch */}
              <div className="segmented-mini" role="group" aria-label="切换美音或英音">
                <button
                  type="button"
                  className={listeningState.accent === 'us' ? 'active' : ''}
                  onClick={() => handleAccentChange('us')}
                >
                  美音
                </button>
                <button
                  type="button"
                  className={listeningState.accent === 'gb' ? 'active' : ''}
                  onClick={() => handleAccentChange('gb')}
                >
                  英音
                </button>
              </div>

              {/* Repeat Per Line */}
              <div className="segmented-mini" role="group" aria-label="每句重复遍数">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={listeningState.repeatPerLine === n ? 'active' : ''}
                    onClick={() => handleRepeatChange(n)}
                    title={`每句连读 ${n} 遍`}
                  >
                    {n}遍
                  </button>
                ))}
              </div>

              {/* Follow-along Pause Toggle */}
              <button
                type="button"
                className={`control-chip ${listeningState.pauseBetweenLinesMs >= 1200 ? 'active' : ''}`}
                onClick={handleTogglePauseGap}
                title="切换句间跟读停顿时长"
              >
                <Timer size={15} />
                {listeningState.pauseBetweenLinesMs >= 1200 ? '跟读停顿' : '紧凑连播'}
              </button>

              {/* Speed */}
              <button type="button" className="control-chip" onClick={handleCycleSpeed} title="切换语速">
                <Gauge size={15} />
                {preferences.speechRate.toFixed(2).replace(/\.00$/, '').replace(/0$/, '')}x
              </button>

              {/* Translation Visibility (Bilingual vs Blind Listening) */}
              <button
                type="button"
                className={`control-chip ${listeningState.showZh ? 'active' : ''}`}
                onClick={() => updateState((prev) => ({ ...prev, showZh: !prev.showZh }))}
                title="切换显示中文或盲听模式"
              >
                {listeningState.showZh ? <Eye size={15} /> : <EyeOff size={15} />}
                {listeningState.showZh ? '中英对照' : '盲听模式'}
              </button>
            </div>
          </div>

          <div className="listening-hint-strip">
            <span>
              点击任意句子左侧按钮从该句开听 · 点单个词或<strong>左右滑动选择词组/连词</strong>即可翻译并收藏到生词本
            </span>
          </div>

          {/* 10 Bilingual Spoken Dialogue Lines */}
          <div className="listening-lines-scroll">
            {currentEpisode.lines.map((line, idx) => {
              const isActive = idx === activeLineIndex;
              const isActivePlaying = isActive && isPlaying && !isPaused;
              const isPast = idx < activeLineIndex;
              const isZhVisible = listeningState.showZh || Boolean(revealedLineIds[line.id]);
              const barWidth = isActive ? Math.round(lineProgress * 100) : isPast ? 100 : 0;

              return (
                <div
                  key={`${currentEpisode.id}_${line.id}`}
                  ref={(el) => {
                    lineRefs.current[idx] = el;
                  }}
                  className={`lyric-row listening-line-row ${isActive ? 'active' : ''} ${
                    isActivePlaying ? 'playing' : ''
                  } ${isPast ? 'passed' : ''}`}
                >
                  <div className="lyric-row-main">
                    <button
                      type="button"
                      className={`lyric-play-btn ${isActivePlaying ? 'playing' : ''}`}
                      onClick={() => {
                        if (isActive && isPlaying && !isPaused) {
                          handleTogglePlayPause();
                        } else {
                          startEpisodePlayback(currentEpisode.id, idx);
                        }
                      }}
                      aria-label={isActivePlaying ? '暂停' : `从第 ${idx + 1} 句开始听`}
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

                    <span
                      className={`speaker-badge ${line.speaker === 'A' ? 'speaker-a' : 'speaker-b'}`}
                      title={line.speaker === 'A' ? '孩子童声' : '家长/伙伴女声'}
                    >
                      {line.speaker === 'A' ? '童' : '伴'}
                    </span>

                    <div className="lyric-text-col">
                      <InteractiveSentence
                        sentenceId={`${currentEpisode.id}_${line.id}`}
                        text={line.en}
                        savedWordsSet={savedWordsSet}
                        isActive={isActive}
                        isPlaying={isPlaying}
                        activeWordIndex={activeWordIndex}
                        onSelectText={(sel, en, range) =>
                          handleTextSelectionLookup(sel, en, range, line.id)
                        }
                      />

                      {isZhVisible && <div className="lyric-zh">{line.zh}</div>}
                    </div>

                    {isActivePlaying && activeRepeat.total > 1 && (
                      <span className="repeat-counter-pill">
                        第 {activeRepeat.cur}/{activeRepeat.total} 遍
                      </span>
                    )}

                    {!listeningState.showZh && (
                      <button
                        type="button"
                        className={`mini-action ${isZhVisible ? 'active' : ''}`}
                        onClick={() =>
                          setRevealedLineIds((prev) => ({
                            ...prev,
                            [line.id]: !prev[line.id],
                          }))
                        }
                        title={isZhVisible ? '隐藏本句中文' : '查看本句中文'}
                        aria-label="切换本句中文翻译"
                      >
                        译
                      </button>
                    )}
                  </div>

                  <div
                    className={`lyric-progress-track ${isActive ? 'visible' : ''}`}
                    aria-hidden={!isActive}
                  >
                    <div className="lyric-progress-fill" style={{ width: `${barWidth}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Listening Dock */}
          <footer className="listening-dock">
            <div className="listening-mode-group" role="group" aria-label="播放模式">
              <button
                type="button"
                className={`voice-pill ${listeningState.playMode === 'daily' ? 'active' : ''}`}
                onClick={() => handlePlayModeChange('daily')}
                title="自动循环播放今日新学 + 间隔复习共 5 集"
              >
                <Sparkles size={13} /> 今日套餐
              </button>
              <button
                type="button"
                className={`voice-pill ${listeningState.playMode === 'sequence' ? 'active' : ''}`}
                onClick={() => handlePlayModeChange('sequence')}
                title="按 Day 01 → Day 100 顺序连播"
              >
                <ListMusic size={13} /> 顺序连播
              </button>
              <button
                type="button"
                className={`voice-pill ${listeningState.playMode === 'single' ? 'active' : ''}`}
                onClick={() => handlePlayModeChange('single')}
                title="单集循环精听"
              >
                <Repeat size={13} /> 单集循环
              </button>
            </div>

            <div className="listening-transport">
              <button
                type="button"
                className="transport-btn"
                onClick={() =>
                  handleSelectEpisode(
                    getPrevEpisodeId(currentEpisode.id, listeningState.playMode)
                  )
                }
                title="上一集"
                aria-label="上一集"
              >
                <SkipBack size={17} />
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 38, padding: '0 12px', fontSize: 13 }}
                onClick={handlePrevLine}
                disabled={activeLineIndex === 0}
              >
                上一句
              </button>

              <button
                type="button"
                className="play-main-btn"
                onClick={handleTogglePlayPause}
                aria-label={isPlaying && !isPaused ? '暂停磨耳朵' : '开始磨耳朵'}
              >
                {isPlaying && !isPaused ? (
                  <Pause size={21} />
                ) : (
                  <Play size={21} fill="currentColor" />
                )}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 38, padding: '0 12px', fontSize: 13 }}
                onClick={handleNextLine}
              >
                下一句
              </button>

              <button
                type="button"
                className="transport-btn"
                onClick={() =>
                  handleSelectEpisode(
                    getNextEpisodeId(currentEpisode.id, listeningState.playMode)
                  )
                }
                title="下一集"
                aria-label="下一集"
              >
                <SkipForward size={17} />
              </button>
            </div>

            <div className="listening-dock-status">
              <div className="dock-status-line">
                <Volume2 size={14} />
                Day {currentEpisode.day} · 第 {activeLineIndex + 1}/{currentEpisode.lines.length} 句
              </div>
              <div className="dock-status-sub">
                {targetSeconds > 0
                  ? goalReached
                    ? '今日目标已达标！'
                    : `距今日目标还剩 ${formatMmSs(remainingSeconds)}`
                  : `累计已听 ${Math.round(listeningState.totalListeningSeconds / 60)} 分钟`}
              </div>
            </div>
          </footer>
        </section>
      </div>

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

      {/* Tap-or-Slide Dictionary Popover */}
      {lookupState && (
        <WordLookupCard
          result={lookupState.result}
          sourceBookId={currentEpisode.id}
          sourceBookTitle={`磨耳朵 Day ${currentEpisode.day} · ${currentEpisode.titleZh}`}
          sourceSentence={lookupState.sentenceEn}
          sourceClipBounds={audioPlayer.resolveClipBounds(lookupState.sourceClip)}
          isSaved={savedWordsSet.has(
            (lookupState.result.entry?.word || lookupState.result.normalized).toLowerCase()
          )}
          autoSpeakOnMount={false}
          onSpeak={(w, lemma, wordFallbacks) =>
            audioPlayer.speakPhrase(
              w,
              {
                rate: preferences.speechRate,
                voicePack: preferences.voicePack,
                voiceUri: preferences.preferredVoiceUri,
              },
              lemma,
              wordFallbacks,
              lookupState.sourceClip
            )
          }
          onInspectSubQuery={(subText) =>
            handleTextSelectionLookup(subText, lookupState.sentenceEn)
          }
          onToggleSave={onToggleVocab}
          onClose={() => setLookupState(null)}
        />
      )}

      {/* Daily 10–15 Min Goal Completed Celebration Modal */}
      {showGoalModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowGoalModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="今日磨耳朵达标祝贺"
        >
          <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
            <div className="celebrate-badge">
              <Award size={42} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 24 }}>太棒了！今日磨耳朵打卡完成！</h2>
            <p style={{ margin: '0 0 18px', color: 'var(--ink-secondary)', fontSize: 15 }}>
              今天已经坚持听了 <strong>{Math.max(1, Math.round(todaySeconds / 60))} 分钟</strong>
              生活口语，累计完成了{' '}
              <strong>{listeningState.completedEpisodeIds.length} / 100</strong> 集。每天坚持一点点，耳朵越来越灵！
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowGoalModal(false);
                  startEpisodePlayback(currentEpisode.id, activeLineIndex);
                }}
              >
                <RotateCcw size={16} />
                继续再听会儿
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowGoalModal(false)}
              >
                开心收工
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
