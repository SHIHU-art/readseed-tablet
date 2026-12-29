import { LISTENING_EPISODES, type ListeningAccent } from '../data/listeningEpisodes';

export type ListeningPlayMode = 'daily' | 'sequence' | 'single';
export type ListeningTargetMinutes = 10 | 12 | 15 | 0; // 0 = unlimited free listen

export interface ListeningProgressState {
  completedEpisodeIds: string[];
  playCounts: Record<string, number>;
  lastEpisodeId: string;
  dailyPlanDate?: string;
  dailyFocusEpisodeId?: string;
  dailySecondsByDate: Record<string, number>;
  totalListeningSeconds: number;
  accent: ListeningAccent;
  repeatPerLine: 1 | 2 | 3;
  targetMinutes: ListeningTargetMinutes;
  showZh: boolean;
  pauseBetweenLinesMs: number;
  playMode: ListeningPlayMode;
}

export interface DailyListeningPlan {
  focusEpisodeId: string;
  episodeIds: string[];
  reviewIds: string[];
}

const STORAGE_KEY = 'readseed_listening_v1';
const VALID_EPISODE_IDS = new Set(LISTENING_EPISODES.map((e) => e.id));

export const DEFAULT_LISTENING_STATE: ListeningProgressState = {
  completedEpisodeIds: [],
  playCounts: {},
  lastEpisodeId: LISTENING_EPISODES[0]?.id || 'listen_001',
  dailySecondsByDate: {},
  totalListeningSeconds: 0,
  accent: 'us',
  repeatPerLine: 2,
  targetMinutes: 12,
  showZh: true,
  pauseBetweenLinesMs: 700,
  playMode: 'daily',
};

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pruneOldDailyEntries(map: Record<string, number>): Record<string, number> {
  const keys = Object.keys(map).sort();
  if (keys.length <= 120) return map;
  const keep = keys.slice(keys.length - 120);
  const next: Record<string, number> = {};
  for (const k of keep) {
    next[k] = map[k];
  }
  return next;
}

export function loadListeningState(): ListeningProgressState {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_LISTENING_STATE };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LISTENING_STATE };
    const parsed = JSON.parse(raw) as Partial<ListeningProgressState>;

    const completedEpisodeIds = Array.isArray(parsed.completedEpisodeIds)
      ? Array.from(new Set(parsed.completedEpisodeIds.filter((id) => VALID_EPISODE_IDS.has(id))))
      : [];

    const playCounts: Record<string, number> = {};
    if (parsed.playCounts && typeof parsed.playCounts === 'object') {
      for (const [k, v] of Object.entries(parsed.playCounts)) {
        if (VALID_EPISODE_IDS.has(k) && typeof v === 'number' && v > 0) {
          playCounts[k] = Math.floor(v);
        }
      }
    }

    const dailySecondsByDate: Record<string, number> = {};
    if (parsed.dailySecondsByDate && typeof parsed.dailySecondsByDate === 'object') {
      for (const [k, v] of Object.entries(parsed.dailySecondsByDate)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && v >= 0) {
          dailySecondsByDate[k] = Math.floor(v);
        }
      }
    }

    const repeat =
      parsed.repeatPerLine === 1 || parsed.repeatPerLine === 2 || parsed.repeatPerLine === 3
        ? parsed.repeatPerLine
        : DEFAULT_LISTENING_STATE.repeatPerLine;

    const targetMinutes: ListeningTargetMinutes =
      parsed.targetMinutes === 10 ||
      parsed.targetMinutes === 12 ||
      parsed.targetMinutes === 15 ||
      parsed.targetMinutes === 0
        ? parsed.targetMinutes
        : DEFAULT_LISTENING_STATE.targetMinutes;

    const playMode: ListeningPlayMode =
      parsed.playMode === 'daily' || parsed.playMode === 'sequence' || parsed.playMode === 'single'
        ? parsed.playMode
        : DEFAULT_LISTENING_STATE.playMode;

    const lastEpisodeId =
      typeof parsed.lastEpisodeId === 'string' && VALID_EPISODE_IDS.has(parsed.lastEpisodeId)
        ? parsed.lastEpisodeId
        : DEFAULT_LISTENING_STATE.lastEpisodeId;

    const dailyPlanDate =
      typeof parsed.dailyPlanDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dailyPlanDate)
        ? parsed.dailyPlanDate
        : undefined;

    const dailyFocusEpisodeId =
      typeof parsed.dailyFocusEpisodeId === 'string' &&
      VALID_EPISODE_IDS.has(parsed.dailyFocusEpisodeId)
        ? parsed.dailyFocusEpisodeId
        : undefined;

    return {
      completedEpisodeIds,
      playCounts,
      lastEpisodeId,
      dailyPlanDate,
      dailyFocusEpisodeId,
      dailySecondsByDate: pruneOldDailyEntries(dailySecondsByDate),
      totalListeningSeconds:
        typeof parsed.totalListeningSeconds === 'number' && parsed.totalListeningSeconds >= 0
          ? Math.floor(parsed.totalListeningSeconds)
          : 0,
      accent: parsed.accent === 'gb' ? 'gb' : 'us',
      repeatPerLine: repeat,
      targetMinutes,
      showZh: typeof parsed.showZh === 'boolean' ? parsed.showZh : DEFAULT_LISTENING_STATE.showZh,
      pauseBetweenLinesMs:
        typeof parsed.pauseBetweenLinesMs === 'number' &&
        parsed.pauseBetweenLinesMs >= 200 &&
        parsed.pauseBetweenLinesMs <= 3000
          ? parsed.pauseBetweenLinesMs
          : DEFAULT_LISTENING_STATE.pauseBetweenLinesMs,
      playMode,
    };
  } catch {
    return { ...DEFAULT_LISTENING_STATE };
  }
}

export function saveListeningState(state: ListeningProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    const clean: ListeningProgressState = {
      ...state,
      dailySecondsByDate: pruneOldDailyEntries(state.dailySecondsByDate),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetListeningState(): ListeningProgressState {
  const fresh: ListeningProgressState = {
    ...DEFAULT_LISTENING_STATE,
    completedEpisodeIds: [],
    playCounts: {},
    dailySecondsByDate: {},
  };
  saveListeningState(fresh);
  return fresh;
}

export function getTodayListeningSeconds(
  state: ListeningProgressState,
  now: Date = new Date()
): number {
  const key = getTodayDateKey(now);
  return state.dailySecondsByDate[key] || 0;
}

export function addListeningSeconds(
  state: ListeningProgressState,
  deltaSeconds: number,
  now: Date = new Date()
): ListeningProgressState {
  if (deltaSeconds <= 0) return state;
  const key = getTodayDateKey(now);
  const currentToday = state.dailySecondsByDate[key] || 0;
  return {
    ...state,
    totalListeningSeconds: state.totalListeningSeconds + deltaSeconds,
    dailySecondsByDate: {
      ...state.dailySecondsByDate,
      [key]: currentToday + deltaSeconds,
    },
  };
}

export function markEpisodeListened(
  state: ListeningProgressState,
  episodeId: string
): ListeningProgressState {
  if (!VALID_EPISODE_IDS.has(episodeId)) return state;
  const completedSet = new Set(state.completedEpisodeIds);
  completedSet.add(episodeId);
  return {
    ...state,
    completedEpisodeIds: Array.from(completedSet),
    playCounts: {
      ...state.playCounts,
      [episodeId]: (state.playCounts[episodeId] || 0) + 1,
    },
    lastEpisodeId: episodeId,
  };
}

export function resolveTodayFocusEpisodeId(
  state: ListeningProgressState,
  now: Date = new Date()
): string | undefined {
  const today = getTodayDateKey(now);
  if (
    state.dailyPlanDate === today &&
    state.dailyFocusEpisodeId &&
    VALID_EPISODE_IDS.has(state.dailyFocusEpisodeId)
  ) {
    return state.dailyFocusEpisodeId;
  }
  return undefined;
}

export function lockTodayFocusEpisode(
  state: ListeningProgressState,
  focusEpisodeId: string,
  now: Date = new Date()
): ListeningProgressState {
  if (!VALID_EPISODE_IDS.has(focusEpisodeId)) return state;
  const today = getTodayDateKey(now);
  if (state.dailyPlanDate === today && state.dailyFocusEpisodeId === focusEpisodeId) {
    return state;
  }
  return {
    ...state,
    dailyPlanDate: today,
    dailyFocusEpisodeId: focusEpisodeId,
  };
}

/**
 * Builds a daily 10–15 minute ear-training playlist of 5 episodes:
 * 1 today's focus episode + up to 4 spaced-repetition review (or starter neighbor) episodes.
 */
export function buildDailyListeningPlan(
  completedEpisodeIds: string[],
  explicitFocusId?: string
): DailyListeningPlan {
  const total = LISTENING_EPISODES.length;
  if (total === 0) {
    return { focusEpisodeId: '', episodeIds: [], reviewIds: [] };
  }

  const completedSet = new Set(completedEpisodeIds);
  let focusIndex = -1;

  if (explicitFocusId) {
    focusIndex = LISTENING_EPISODES.findIndex((ep) => ep.id === explicitFocusId);
  }
  if (focusIndex === -1) {
    focusIndex = LISTENING_EPISODES.findIndex((ep) => !completedSet.has(ep.id));
  }
  if (focusIndex === -1) {
    // All 100 episodes completed: rotate cleanly based on day-of-year so daily plan stays fresh
    const dayOfYear = Math.floor(Date.now() / 86_400_000);
    focusIndex = dayOfYear % total;
  }

  const targetCount = Math.min(5, total);
  const selectedIndices: number[] = [focusIndex];
  const seen = new Set<number>([focusIndex]);

  // Spaced-repetition backward offsets: yesterday, 2 days ago, 5 days ago, 10 days ago
  const spacedOffsets = [-1, -2, -5, -10, -3, -7];
  for (const offset of spacedOffsets) {
    if (selectedIndices.length >= targetCount) break;
    const idx = focusIndex + offset;
    if (idx >= 0 && idx < total && !seen.has(idx)) {
      seen.add(idx);
      selectedIndices.push(idx);
    }
  }

  // On early days (e.g. Day 1–4), fill forward with adjacent starter episodes so the daily 10–15 min playlist has rich variety
  let forward = 1;
  while (selectedIndices.length < targetCount && forward < total) {
    const idx = (focusIndex + forward) % total;
    if (!seen.has(idx)) {
      seen.add(idx);
      selectedIndices.push(idx);
    }
    forward += 1;
  }

  const episodeIds = selectedIndices.map((i) => LISTENING_EPISODES[i].id);
  return {
    focusEpisodeId: episodeIds[0],
    episodeIds,
    reviewIds: episodeIds.slice(1),
  };
}
