export type ReadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type VoicePackId = 'ana' | 'maisie' | 'jenny' | 'sonia';

export interface VoicePackMeta {
  id: VoicePackId;
  name: string;
  shortName: string;
  tag: string;
  accent: string;
  description: string;
  gender: 'child' | 'female' | 'male';
}

export const VOICE_PACKS: VoicePackMeta[] = [
  {
    id: 'jenny',
    name: '艾娃姐姐',
    shortName: '艾娃姐姐',
    tag: '真人感推荐',
    accent: '美式英语',
    description: '新一代高拟真美式女声，温暖顺滑、富有情感，最像真人讲绘本',
    gender: 'female',
  },
  {
    id: 'ana',
    name: '安娜童声',
    shortName: '安娜童声',
    tag: '童声',
    accent: '美式英语',
    description: '清脆活泼的美式小女孩童声，充满童趣，小朋友最有亲切感',
    gender: 'child',
  },
  {
    id: 'sonia',
    name: '艾玛姐姐',
    shortName: '艾玛姐姐',
    tag: '活泼女声',
    accent: '美式英语',
    description: '明快清甜的新一代美式女声，吐字清晰自然、轻快有活力',
    gender: 'female',
  },
  {
    id: 'maisie',
    name: '霍莉姐姐',
    shortName: '霍莉姐姐',
    tag: '清新女声',
    accent: '英式英语',
    description: '纯正柔和的英式自然女声，地道英音启蒙与精读首选',
    gender: 'female',
  },
];

export interface BookSentence {
  id: string;
  en: string;
  zh: string;
  audio?: string;
}

export type SceneBackdrop =
  | 'morning_meadow'
  | 'bamboo_forest'
  | 'outer_space'
  | 'ocean_deep'
  | 'sunny_park'
  | 'rainy_window'
  | 'starry_night'
  | 'desert_dunes'
  | 'snowy_yard'
  | 'mountain_valley'
  | 'cozy_room'
  | 'sunset_hills'
  | 'school_campus'
  | 'ancient_street'
  | 'volcano_island'
  | 'forest_lake';

export interface SceneVisualSpec {
  backdrop: SceneBackdrop;
  subjects: string[]; // Specific visual actors/props matching story text
  captionZh: string;
  accentColor?: string;
}

export interface BookPage {
  pageNumber: number;
  image: string;
  sceneVisual?: SceneVisualSpec;
  sentences: BookSentence[];
}

export interface BookManifest {
  id: string;
  title: string;
  titleZh: string;
  level: ReadingLevel;
  gradeLabel: string;
  category: string;
  author: string;
  description: string;
  cover: string;
  pages: BookPage[];
}

export interface BookRecord extends BookManifest {
  source: 'builtin' | 'imported';
  importedAt: number;
  pageCount: number;
  builtinVersion?: number;
}

export interface ReadingProgress {
  bookId: string;
  currentPage: number; // 1-indexed sentence or scene index
  currentSentenceIndex?: number; // 0-indexed sentence in full article
  completed: boolean;
  readingSeconds: number;
  lastReadAt: number;
}

export interface VocabEntry {
  word: string; // lowercase canonical key
  displayWord: string;
  phonetic: string;
  pos: string;
  meaningZh: string;
  exampleEn: string;
  exampleZh: string;
  sourceBookId?: string;
  sourceBookTitle?: string;
  sourceSentence?: string;
  sourceAudioUrl?: string;
  sourceClipStartMs?: number;
  sourceClipEndMs?: number;
  mastered: boolean;
  reviewCount: number;
  createdAt: number;
}

export interface DictEntry {
  word: string;
  phonetic: string;
  pos: string;
  meaningZh: string;
  exampleEn: string;
  exampleZh: string;
}

export interface WordBreakdownItem {
  raw: string;
  cleaned: string;
  entry: DictEntry | null;
  matchedLemma?: string;
}

export interface LookupResult {
  query: string;
  normalized: string;
  matchedLemma?: string;
  entry: DictEntry | null;
  isPhrase?: boolean;
  matchedPhraseKey?: string;
  phraseMatchType?: 'exact' | 'lemmatized' | 'compositional';
  wordBreakdown?: WordBreakdownItem[];
  embeddedPhrases?: DictEntry[];
}

export type FontSizeOption = 'sm' | 'md' | 'lg';

export interface UserPreferences {
  showTranslationDefault: boolean;
  fontSize: FontSizeOption;
  speechRate: number;
  autoPlayOnTurn: boolean;
  bgmEnabled: boolean;
  voicePack: VoicePackId;
  preferredVoiceUri: string;
}

export interface LevelMeta {
  level: ReadingLevel;
  shortLabel: string;
  gradeLabel: string;
  color: string;
  softBg: string;
}

export const LEVEL_META: Record<ReadingLevel, LevelMeta> = {
  1: { level: 1, shortLabel: 'L1 启蒙', gradeLabel: '一年级 · 启蒙', color: '#2F855A', softBg: '#E6F4EC' },
  2: { level: 2, shortLabel: 'L2 入门', gradeLabel: '二年级 · 入门', color: '#2B6CB0', softBg: '#E6F0FA' },
  3: { level: 3, shortLabel: 'L3 进阶', gradeLabel: '三四年级 · 进阶', color: '#B7791F', softBg: '#FDF3E1' },
  4: { level: 4, shortLabel: 'L4 独立', gradeLabel: '五六年级 · 独立', color: '#9B4D96', softBg: '#F6E9F5' },
  5: { level: 5, shortLabel: 'L5 拓展', gradeLabel: '五六年级 · 拓展', color: '#C05621', softBg: '#FDECE3' },
  6: { level: 6, shortLabel: 'L6 流利', gradeLabel: '小学毕业 · 流利', color: '#319795', softBg: '#E4F5F5' },
};
