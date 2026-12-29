import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST } from '../data/builtinBooks';
import { lookupWord, wordAudioSlug } from '../data/dictionary';
import {
  LISTENING_EPISODES,
  LISTENING_UNITS,
  listeningAudioUrl,
} from '../data/listeningEpisodes';
import {
  ALL_CURATED_PHRASES,
  getPhraseDictionaryCount,
  hasExactCuratedPhrase,
  lookupPhrase,
  phraseAudioSlug,
} from '../data/phraseDictionary';
import { audioPlayer } from '../services/audioPlayer';
import { DEFAULT_PREFERENCES } from '../services/preferences';
import { extractSelectedRange, tokenizeSentence } from '../components/InteractiveSentence';
import {
  DEFAULT_LISTENING_STATE,
  addListeningSeconds,
  buildDailyListeningPlan,
  getTodayListeningSeconds,
  lockTodayFocusEpisode,
  markEpisodeListened,
  resolveTodayFocusEpisodeId,
} from '../services/listeningStorage';
import { buildBookZipBlob } from '../services/zipPackage';
import { VOICE_PACKS } from '../types/models';

describe('Graded Library Volume & Offline Dictionary', () => {
  it('provides curated 4-scene stories across L1, L2, L3, and L4', () => {
    const countByLevel = (lvl: number) => BUILTIN_BOOK_MANIFESTS.filter((b) => b.level === lvl).length;
    expect(countByLevel(1)).toBeGreaterThanOrEqual(15);
    expect(countByLevel(2)).toBeGreaterThanOrEqual(15);
    expect(countByLevel(3)).toBeGreaterThanOrEqual(15);
    expect(countByLevel(4)).toBeGreaterThanOrEqual(1);
    expect(BUILTIN_BOOK_MANIFESTS.length).toBe(50);

    for (const book of BUILTIN_BOOK_MANIFESTS) {
      expect(book.pages.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('covers 100% of English words across all 50 built-in stories and sample zip story', () => {
    const allManifests = [...BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST];
    const missingWords: string[] = [];

    for (const book of allManifests) {
      for (const page of book.pages) {
        for (const sentence of page.sentences) {
          const tokens = sentence.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
          for (const tok of tokens) {
            const res = lookupWord(tok);
            if (!res.entry) {
              missingWords.push(`${book.id}:${tok}`);
            }
          }
        }
      }
    }

    expect(missingWords).toEqual([]);
  });

  it('lemmatizes inflections, comparatives, possessives, and irregular verbs', () => {
    expect(lookupWord('leaves').entry?.word).toBe('leaf');
    expect(lookupWord('children').entry?.word).toBe('child');
    expect(lookupWord("Mia's").entry?.word).toBe('mia');
    expect(lookupWord('appeared').entry?.word).toBe('appear');
    expect(lookupWord('flies').entry?.word).toBe('fly');
    expect(lookupWord('blew').entry?.word).toBe('blow');
    expect(lookupWord('faster').entry?.word).toBe('fast');
    expect(lookupWord('shelves').entry?.word).toBe('shelf');
  });
});

describe('Story-Matched Scene Visuals & Multi-Voice Neural MP3 Packs', () => {
  it('provides either HD watercolor art on disk or a story-matched sceneVisual spec for every scene', () => {
    const publicDir = path.resolve('public');
    for (const book of BUILTIN_BOOK_MANIFESTS) {
      for (const page of book.pages) {
        const imgPath = path.join(publicDir, page.image.replace(/^\//, ''));
        const hasDiskImg = fs.existsSync(imgPath);
        const hasSceneSpec = Boolean(page.sceneVisual && page.sceneVisual.subjects.length > 0);
        expect(hasDiskImg || hasSceneSpec).toBe(true);
      }
    }
  });

  it('has bundled neural MP3 audio for all 4 child/female voices across all 51 stories', () => {
    const audioDir = path.resolve('public', 'audio');
    const allManifests = [...BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST];

    for (const vp of VOICE_PACKS) {
      expect(fs.existsSync(path.join(audioDir, vp.id, 'preview.mp3'))).toBe(true);
      for (const book of allManifests) {
        for (const page of book.pages) {
          for (const s of page.sentences) {
            const mp3Path = path.join(audioDir, vp.id, book.id, `${s.id}.mp3`);
            expect(fs.existsSync(mp3Path)).toBe(true);
            expect(fs.statSync(mp3Path).size).toBeGreaterThan(800);
          }
        }
      }
    }
  });

  it('builds a PRD-compliant .zip book archive with book.json and assets', async () => {
    const manifest = SAMPLE_ZIP_BOOK_MANIFEST;
    const scene1Buf = fs.readFileSync(
      path.resolve('public', 'illustrations', 'story_005_tea_garden', 'scene1.jpg')
    );
    const scene2Buf = fs.readFileSync(
      path.resolve('public', 'illustrations', 'story_005_tea_garden', 'scene2.jpg')
    );
    const assets = [
      { path: 'cover.jpg', blob: new Blob([scene1Buf], { type: 'image/jpeg' }) },
      { path: 'images/scene1.jpg', blob: new Blob([scene1Buf], { type: 'image/jpeg' }) },
      { path: 'images/scene2.jpg', blob: new Blob([scene2Buf], { type: 'image/jpeg' }) },
    ];

    const zipBlob = await buildBookZipBlob(manifest, assets);
    const loaded = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    const fileNames = Object.keys(loaded.files);

    expect(fileNames).toContain(`${manifest.id}/book.json`);
    expect(fileNames).toContain(`${manifest.id}/cover.jpg`);
    expect(fileNames).toContain(`${manifest.id}/images/scene1.jpg`);
  });
});

describe('Daily Ear-Training (磨耳朵) 100 Episodes & Planner', () => {
  it('provides 100 bilingual spoken episodes across 10 units with 10 lines each', () => {
    expect(LISTENING_UNITS.length).toBe(10);
    expect(LISTENING_EPISODES.length).toBe(100);

    const seenIds = new Set<string>();
    LISTENING_EPISODES.forEach((ep, idx) => {
      expect(ep.day).toBe(idx + 1);
      expect(ep.unit).toBe(Math.floor(idx / 10) + 1);
      expect(seenIds.has(ep.id)).toBe(false);
      seenIds.add(ep.id);
      expect(ep.title.trim().length).toBeGreaterThan(0);
      expect(ep.titleZh.trim().length).toBeGreaterThan(0);
      expect(ep.lines.length).toBe(10);

      for (const line of ep.lines) {
        expect(['A', 'B']).toContain(line.speaker);
        expect(line.en.trim().length).toBeGreaterThan(0);
        expect(line.zh.trim().length).toBeGreaterThan(0);
        expect(listeningAudioUrl('us', ep.id, line.id)).toBe(`/audio/listen/us/${ep.id}/${line.id}.mp3`);
        expect(listeningAudioUrl('gb', ep.id, line.id)).toBe(`/audio/listen/gb/${ep.id}/${line.id}.mp3`);
      }
    });
  });

  it('covers 100% of English words across all 100 listening episodes in the offline dictionary', () => {
    const missingWords: string[] = [];
    for (const ep of LISTENING_EPISODES) {
      for (const line of ep.lines) {
        const tokens = line.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
        for (const tok of tokens) {
          const res = lookupWord(tok);
          if (!res.entry) {
            missingWords.push(`${ep.id}:${tok}`);
          }
        }
      }
    }
    expect(missingWords).toEqual([]);
  });

  it('builds 5-episode daily plans with spaced review for early, middle, and completed states', () => {
    // Day 1: no episodes completed yet -> starts at listen_001 + 4 starter neighbors
    const day1 = buildDailyListeningPlan([]);
    expect(day1.focusEpisodeId).toBe('listen_001');
    expect(day1.episodeIds).toEqual([
      'listen_001',
      'listen_002',
      'listen_003',
      'listen_004',
      'listen_005',
    ]);

    // Day 15: first 14 episodes completed -> focus listen_015 + spaced reviews (-1, -2, -5, -10)
    const first14 = LISTENING_EPISODES.slice(0, 14).map((e) => e.id);
    const day15 = buildDailyListeningPlan(first14);
    expect(day15.focusEpisodeId).toBe('listen_015');
    expect(day15.episodeIds).toEqual([
      'listen_015',
      'listen_014',
      'listen_013',
      'listen_010',
      'listen_005',
    ]);

    // All 100 completed -> still returns 5 unique valid episodes
    const all100 = LISTENING_EPISODES.map((e) => e.id);
    const wrapped = buildDailyListeningPlan(all100);
    expect(wrapped.episodeIds.length).toBe(5);
    expect(new Set(wrapped.episodeIds).size).toBe(5);

    // Calendar-day lock keeps today's focus stable even after completing today's focus episode,
    // and advances automatically on the next calendar day
    const today = new Date(2026, 5, 10);
    const tomorrow = new Date(2026, 5, 11);
    let st = { ...DEFAULT_LISTENING_STATE, completedEpisodeIds: first14 };
    st = lockTodayFocusEpisode(st, 'listen_015', today);
    st = markEpisodeListened(st, 'listen_015');
    expect(resolveTodayFocusEpisodeId(st, today)).toBe('listen_015');
    expect(buildDailyListeningPlan(st.completedEpisodeIds, resolveTodayFocusEpisodeId(st, today)).focusEpisodeId).toBe(
      'listen_015'
    );
    expect(resolveTodayFocusEpisodeId(st, tomorrow)).toBeUndefined();
    expect(
      buildDailyListeningPlan(st.completedEpisodeIds, resolveTodayFocusEpisodeId(st, tomorrow)).focusEpisodeId
    ).toBe('listen_016');
  });

  it('tracks daily listening seconds and completed episode counts cleanly', () => {
    const fixedDate = new Date(2026, 5, 1, 9, 30, 0);
    let st = { ...DEFAULT_LISTENING_STATE };
    st = addListeningSeconds(st, 0, fixedDate);
    st = addListeningSeconds(st, -5, fixedDate);
    expect(getTodayListeningSeconds(st, fixedDate)).toBe(0);

    st = addListeningSeconds(st, 120, fixedDate);
    st = addListeningSeconds(st, 45, fixedDate);
    expect(getTodayListeningSeconds(st, fixedDate)).toBe(165);
    expect(st.totalListeningSeconds).toBe(165);

    st = markEpisodeListened(st, 'listen_001');
    st = markEpisodeListened(st, 'listen_001');
    st = markEpisodeListened(st, 'invalid_id');
    expect(st.completedEpisodeIds).toEqual(['listen_001']);
    expect(st.playCounts.listen_001).toBe(2);
    expect(st.playCounts.invalid_id).toBeUndefined();
  });
});

describe('Slide-to-Select Phrase & Conjunction Translation', () => {
  it('prioritizes common contractions while keeping possessives lemmatized and collision-free audio slugs', () => {
    expect(lookupWord("let's").entry?.word).toBe("let's");
    expect(lookupWord("it's").entry?.word).toBe("it's");
    expect(lookupWord("what's").entry?.word).toBe("what's");
    expect(lookupWord("don’t").entry?.word).toBe("don't");
    expect(lookupWord("I'm").entry?.word).toBe("i'm");
    expect(lookupWord("Mia's").entry?.word).toBe('mia');
    expect(lookupWord("shed's").entry?.word).toBe('shed');
    expect(lookupWord("driver's").entry?.word).toBe('driver');

    // Contraction audio slugs must never collide with unrelated words
    expect(wordAudioSlug("we're")).toBe('we_re');
    expect(wordAudioSlug('were')).toBe('were');
    expect(wordAudioSlug("we'll")).toBe('we_ll');
    expect(wordAudioSlug('well')).toBe('well');
    expect(wordAudioSlug("she'd")).toBe('she_d');
    expect(wordAudioSlug('shed')).toBe('shed');
    expect(wordAudioSlug("don't")).toBe('don_t');
  });

  it('matches curated conjunctions, phrasal verbs, and compound words directly and via lemmatization', () => {
    expect(getPhraseDictionaryCount()).toBeGreaterThanOrEqual(300);

    // Exact matches
    const insteadOf = lookupPhrase('instead of');
    expect(insteadOf.isPhrase).toBe(true);
    expect(insteadOf.phraseMatchType).toBe('exact');
    expect(insteadOf.entry?.meaningZh).toContain('代替');

    const asWellAs = lookupPhrase('as well as');
    expect(asWellAs.phraseMatchType).toBe('exact');
    expect(asWellAs.entry?.pos).toBe('conj.');

    const iceCream = lookupPhrase('ice cream');
    expect(iceCream.entry?.meaningZh).toContain('冰淇淋');

    // Lemmatized matches (inflected verbs, possessives, plural nouns, be-verbs)
    const wakesUp = lookupPhrase('wakes up');
    expect(wakesUp.phraseMatchType).toBe('lemmatized');
    expect(wakesUp.entry?.word).toBe('wake up');

    const turnedInto = lookupPhrase('turned into');
    expect(turnedInto.phraseMatchType).toBe('lemmatized');
    expect(turnedInto.entry?.word).toBe('turn into');

    const brushedTeeth = lookupPhrase('brushed my teeth');
    expect(brushedTeeth.phraseMatchType).toBe('lemmatized');
    expect(brushedTeeth.entry?.word).toBe('brush teeth');

    const didBest = lookupPhrase('did his best');
    expect(didBest.phraseMatchType).toBe('lemmatized');
    expect(didBest.entry?.word).toBe("do one's best");

    const isFullOf = lookupPhrase('is full of');
    expect(isFullOf.phraseMatchType).toBe('lemmatized');
    expect(isFullOf.entry?.word).toBe('be full of');

    const baskets = lookupPhrase('bamboo baskets');
    expect(baskets.phraseMatchType).toBe('lemmatized');
    expect(baskets.entry?.word).toBe('bamboo basket');
  });

  it('provides compositional gloss + embedded phrase detection for arbitrary multi-word selections', () => {
    const overSelected = lookupPhrase('and wakes up');
    expect(overSelected.isPhrase).toBe(true);
    expect(overSelected.phraseMatchType).toBe('compositional');
    expect(overSelected.wordBreakdown?.length).toBe(3);
    expect(overSelected.embeddedPhrases?.some((p) => p.word === 'wake up')).toBe(true);

    const arbitrary = lookupPhrase('tall bamboo tree');
    expect(arbitrary.isPhrase).toBe(true);
    expect(arbitrary.entry?.meaningZh).toContain('高的');
    expect(arbitrary.entry?.meaningZh).toContain('竹子');
    expect(arbitrary.entry?.meaningZh).toContain('树');
    expect(arbitrary.wordBreakdown?.length).toBe(3);
  });

  it('handles edge cases and generates valid audio slugs for all curated phrases', () => {
    expect(lookupPhrase('').normalized).toBe('');
    expect(lookupPhrase('   ').normalized).toBe('');
    expect(lookupPhrase('...!?').normalized).toBe('');
    expect(lookupPhrase('bamboo').isPhrase).toBeUndefined();
    expect(lookupPhrase('bamboo').entry?.word).toBe('bamboo');
    expect(lookupPhrase("what’s wrong").entry?.word).toBe("what's wrong");

    for (const phrase of ALL_CURATED_PHRASES) {
      const slug = phraseAudioSlug(phrase);
      expect(slug).toMatch(/^[a-z0-9_-]+$/);
      // Every curated phrase must resolve back to itself as a non-compositional phrase
      const res = lookupPhrase(phrase);
      expect(res.isPhrase).toBe(true);
      expect(res.entry).not.toBeNull();
      expect(res.phraseMatchType).not.toBe('compositional');
    }

    // Trailing-apostrophe holiday phrase must match both with and without apostrophe
    expect(lookupPhrase("Teachers' Day").entry?.meaningZh).toBe('教师节');
    expect(lookupPhrase('teachers day').entry?.meaningZh).toBe('教师节');

    // Hyphenated compound words resolve via curated phrase dict or full compound breakdown
    expect(lookupPhrase('hide-and-seek').entry?.meaningZh).toContain('捉迷藏');
    expect(lookupPhrase('thank-you').entry?.meaningZh).toContain('谢谢');
    const selfDriving = lookupPhrase('self-driving');
    expect(selfDriving.isPhrase).toBe(true);
    expect(selfDriving.wordBreakdown?.length).toBe(2);
    expect(selfDriving.entry?.meaningZh).toContain('·');
    expect(lookupPhrase('bye-bye').entry?.word).toBe('bye-bye');

    // Split correlative conjunctions detected in embeddedPhrases and clickable directly
    const corr = lookupPhrase('not only fast but also strong');
    expect(corr.embeddedPhrases?.some((p) => p.word === 'not only ... but also')).toBe(true);
    const eitherOr = lookupPhrase('either apples or oranges');
    expect(eitherOr.embeddedPhrases?.some((p) => p.word === 'either ... or')).toBe(true);
    expect(lookupPhrase('not only ... but also').entry?.meaningZh).toContain('不仅');
  });

  it('extracts forward, backward, single-word, and boundary ranges from tokenized sentences', () => {
    const tokens = tokenizeSentence("Let's wake up and look at the stars!");
    expect(extractSelectedRange(tokens, 1, 2).text).toBe('wake up');
    expect(extractSelectedRange(tokens, 2, 1).text).toBe('wake up');
    expect(extractSelectedRange(tokens, 0, 0).text).toBe("Let's");
    expect(extractSelectedRange(tokens, 4, 5).text).toBe('look at');
    expect(extractSelectedRange(tokens, 99, 100).text).toBe('');
  });

  it('defaults to native 1.0x lifelike narrator and enforces standalone whole-phrase synthesis (never slicing or word-by-word)', async () => {
    expect(DEFAULT_PREFERENCES.speechRate).toBe(1.0);
    expect(DEFAULT_PREFERENCES.voicePack).toBe('jenny');
    expect(hasExactCuratedPhrase('good morning')).toBe(true);
    expect(hasExactCuratedPhrase('a little panda')).toBe(false);

    // Hard guardrail: audioPlayer must never contain sentence-clip slicing or word-by-word fallback in speakPhrase
    const playerSrc = fs.readFileSync(path.resolve('src', 'services', 'audioPlayer.ts'), 'utf-8');
    expect(playerSrc).not.toContain('playAudioClip');
    expect(playerSrc).not.toContain('resolveClipBounds');
    expect(playerSrc).not.toContain('phrase_w_');

    // When completely offline with no TTS engine, multi-word uncurated phrase must report explicit 'unavailable' status
    const statuses: string[] = [];
    const unsub = audioPlayer.subscribePhraseStatus((s) => statuses.push(s.state));
    audioPlayer.speakPhrase('a little brown panda', { rate: 1.0, voicePack: 'jenny' });
    await new Promise((r) => setTimeout(r, 80));
    unsub();
    expect(statuses).toContain('unavailable');
    audioPlayer.clearPhraseStatus();
  });

  it('bundles complete timings.json for all stories (4 voices) and listening episodes (US/GB) for karaoke highlighting', () => {
    const timingsPath = path.resolve('public', 'audio', 'timings.json');
    expect(fs.existsSync(timingsPath)).toBe(true);
    const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf-8'));
    expect(timings.version).toBe(4);

    const allManifests = [...BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST];
    for (const vp of VOICE_PACKS) {
      for (const book of allManifests) {
        for (const page of book.pages) {
          for (const s of page.sentences) {
            const arr = timings.stories?.[vp.id]?.[book.id]?.[s.id];
            expect(Array.isArray(arr) && arr.length > 0).toBe(true);
          }
        }
      }
    }

    for (const accent of ['us', 'gb'] as const) {
      for (const ep of LISTENING_EPISODES) {
        for (const line of ep.lines) {
          const arr = timings.listen?.[accent]?.[ep.id]?.[line.id];
          expect(Array.isArray(arr) && arr.length > 0).toBe(true);
        }
      }
    }
  });
});
