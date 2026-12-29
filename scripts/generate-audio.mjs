import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const AUDIO_PIPELINE_VERSION = 'v5-multilingual-plus-ana';

// Keep internal voice pack IDs ('jenny' | 'ana' | 'sonia' | 'maisie') for 100% backwards compatibility:
// Default is flagship lifelike AvaMultilingual, with beloved child voice Ana restored alongside Emma & Hollie.
const VOICES = [
  { id: 'jenny', voiceName: 'en-US-AvaMultilingualNeural', label: '艾娃姐姐（美式真人感女声·推荐）', rate: '-5%' },
  { id: 'ana', voiceName: 'en-US-AnaNeural', label: '安娜童声（美式小女孩童声）', rate: '0%' },
  { id: 'sonia', voiceName: 'en-US-EmmaMultilingualNeural', label: '艾玛姐姐（美式活泼清甜女声）', rate: '-5%' },
  { id: 'maisie', voiceName: 'en-GB-HollieNeural', label: '霍莉姐姐（英式清新自然女声）', rate: '-5%' },
];

const WORD_VOICE_NAME = 'en-US-AvaMultilingualNeural';
const OUT_ROOT = path.resolve('public', 'audio');
const VERSION_FILE = path.join(OUT_ROOT, '.voice-version.json');
const TIMINGS_FILE = path.join(OUT_ROOT, 'timings.json');

const STORY_RATE = '-5%';
const LISTENING_RATE = '-5%';
const PHRASE_RATE = '-4%';
const WORD_RATE = '0%';

async function loadAllContentAndLookup() {
  const tmpFile = path.resolve('scripts', '.stories-bundle.mjs');
  await build({
    stdin: {
      contents: `
        export { BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST } from './src/data/builtinBooks.ts';
        export { LISTENING_EPISODES, LISTENING_VOICES } from './src/data/listeningEpisodes.ts';
        export { cleanWordToken, lookupWord, wordAudioSlug } from './src/data/dictionary.ts';
        export { ALL_CURATED_PHRASES, phraseAudioSlug } from './src/data/phraseDictionary.ts';
      `,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    outfile: tmpFile,
    format: 'esm',
    platform: 'node',
    external: ['idb', 'jszip'],
  });
  try {
    const mod = await import(`${pathToFileURL(tmpFile).href}?t=${Date.now()}`);
    return {
      stories: [...mod.BUILTIN_BOOK_MANIFESTS, mod.SAMPLE_ZIP_BOOK_MANIFEST],
      listeningEpisodes: mod.LISTENING_EPISODES,
      listeningVoices: mod.LISTENING_VOICES,
      cleanWordToken: mod.cleanWordToken,
      lookupWord: mod.lookupWord,
      wordAudioSlug: mod.wordAudioSlug,
      curatedPhrases: mod.ALL_CURATED_PHRASES,
      phraseAudioSlug: mod.phraseAudioSlug,
    };
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }
}

async function fileExistsNonEmpty(filePath, minBytes = 800) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size > minBytes;
  } catch {
    return false;
  }
}

function normalizeTok(raw) {
  return String(raw || '')
    .replace(/’/g, "'")
    .toLowerCase()
    .replace(/[^a-z0-9'-]/g, '');
}

/**
 * Align Edge TTS WordBoundary events to the exact word tokens produced by
 * InteractiveSentence's regex /[A-Za-z]+(?:['’-][A-Za-z]+)*\/g.
 * Returns an array of [startMs, endMs] pairs with length === expectedWords.length.
 */
function alignWordBoundaries(sentenceText, rawBoundaries) {
  const expectedWords = sentenceText.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
  if (expectedWords.length === 0) return [];
  if (!rawBoundaries || rawBoundaries.length === 0) return [];

  // Filter out pure punctuation boundaries
  const validBounds = rawBoundaries
    .map((b) => ({
      startMs: Math.max(0, Math.round(b.offsetMs)),
      endMs: Math.max(0, Math.round(b.offsetMs + b.durationMs)),
      norm: normalizeTok(b.text),
    }))
    .filter((b) => b.norm.length > 0);

  if (validBounds.length === 0) return [];

  // Fast path: exact 1-to-1 count match (most sentences with Multilingual V2)
  if (validBounds.length === expectedWords.length) {
    return validBounds.map((b) => [b.startMs, Math.max(b.startMs + 40, b.endMs)]);
  }

  // General alignment: walk boundaries sequentially, merging split contractions/hyphens
  const result = new Array(expectedWords.length).fill(null);
  let bIdx = 0;

  for (let wIdx = 0; wIdx < expectedWords.length && bIdx < validBounds.length; wIdx += 1) {
    const target = normalizeTok(expectedWords[wIdx]);
    const targetBare = target.replace(/['-]/g, '');

    // Look ahead up to 3 boundaries to find exact or merged match
    let matched = false;
    for (let look = 0; look <= 2 && bIdx + look < validBounds.length; look += 1) {
      const startB = validBounds[bIdx + look];
      if (startB.norm === target || startB.norm.replace(/['-]/g, '') === targetBare) {
        result[wIdx] = [startB.startMs, Math.max(startB.startMs + 40, startB.endMs)];
        bIdx = bIdx + look + 1;
        matched = true;
        break;
      }
      // Try merging 2-4 consecutive sub-boundaries (e.g. "hide" + "and" + "seek" or "don" + "t")
      let combined = startB.norm.replace(/['-]/g, '');
      let endMs = startB.endMs;
      for (let extra = 1; extra <= 3 && bIdx + look + extra < validBounds.length; extra += 1) {
        const nextB = validBounds[bIdx + look + extra];
        combined += nextB.norm.replace(/['-]/g, '');
        endMs = Math.max(endMs, nextB.endMs);
        if (combined === targetBare) {
          result[wIdx] = [startB.startMs, Math.max(startB.startMs + 40, endMs)];
          bIdx = bIdx + look + extra + 1;
          matched = true;
          break;
        }
      }
      if (matched) break;
    }

    if (!matched && bIdx < validBounds.length) {
      const fallback = validBounds[bIdx];
      result[wIdx] = [fallback.startMs, Math.max(fallback.startMs + 40, fallback.endMs)];
      bIdx += 1;
    }
  }

  // Fill any unaligned slots by smooth interpolation from neighbors
  const lastBoundEnd = validBounds[validBounds.length - 1].endMs;
  for (let i = 0; i < result.length; i += 1) {
    if (result[i]) continue;
    const prevEnd = i > 0 && result[i - 1] ? result[i - 1][1] : 0;
    let nextStart = lastBoundEnd;
    for (let j = i + 1; j < result.length; j += 1) {
      if (result[j]) {
        nextStart = result[j][0];
        break;
      }
    }
    const end = Math.max(prevEnd + 80, nextStart);
    result[i] = [prevEnd, end];
  }

  return result;
}

class ReusableVoiceWorker {
  constructor(voiceName, wantTimings) {
    this.voiceName = voiceName;
    this.wantTimings = wantTimings;
    this.tts = null;
    this.uses = 0;
  }

  async ensureConnected() {
    // Rotate connection periodically so Edge WS never goes stale
    if (this.tts && this.uses < 45) return;
    this.close();
    const tts = new MsEdgeTTS();
    await tts.setMetadata(
      this.voiceName,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
      { wordBoundaryEnabled: this.wantTimings }
    );
    this.tts = tts;
    this.uses = 0;
  }

  close() {
    if (this.tts) {
      try {
        this.tts.close();
      } catch {
        // ignore
      }
      this.tts = null;
    }
  }

  async synthesize(text, rate, attempt = 1) {
    try {
      await this.ensureConnected();
      const prosody = rate && rate !== '0%' ? { rate } : undefined;
      const { audioStream, metadataStream } = this.tts.toStream(text, prosody);
      const chunks = [];
      const rawBoundaries = [];

      if (metadataStream && this.wantTimings) {
        metadataStream.on('data', (chunk) => {
          try {
            const parsed = JSON.parse(chunk.toString());
            for (const item of parsed.Metadata || []) {
              if (item.Type === 'WordBoundary' && item.Data) {
                rawBoundaries.push({
                  offsetMs: item.Data.Offset / 10000,
                  durationMs: item.Data.Duration / 10000,
                  text: item.Data.text?.Text || '',
                });
              }
            }
          } catch {
            // ignore malformed metadata chunk
          }
        });
      }

      for await (const chunk of audioStream) {
        chunks.push(chunk);
      }

      const buf = Buffer.concat(chunks);
      if (buf.length < 320) {
        throw new Error(`Empty audio buffer (${buf.length} bytes) for "${text}"`);
      }

      this.uses += 1;
      return {
        buffer: buf,
        timings: this.wantTimings ? alignWordBoundaries(text, rawBoundaries) : null,
      };
    } catch (err) {
      this.close();
      if (attempt < 5) {
        await new Promise((r) => setTimeout(r, 600 * attempt));
        return this.synthesize(text, rate, attempt + 1);
      }
      throw err;
    }
  }
}

async function runVoiceGroupedPool(tasks, concurrencyPerPool, onResult) {
  // Group tasks by (voiceName + wantTimings) so each worker reuses warm WebSockets cleanly
  const buckets = new Map();
  for (const task of tasks) {
    const key = `${task.voice.voiceName}::${task.wantTimings ? '1' : '0'}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(task);
  }

  // Create flat worker queues across all buckets
  const queue = [];
  for (const list of buckets.values()) {
    queue.push(...list);
  }

  let cursor = 0;
  const runners = Array.from({ length: concurrencyPerPool }, async () => {
    const workers = new Map();
    try {
      while (cursor < queue.length) {
        const idx = cursor++;
        const task = queue[idx];
        const wKey = `${task.voice.voiceName}::${task.wantTimings ? '1' : '0'}`;
        let worker = workers.get(wKey);
        if (!worker) {
          worker = new ReusableVoiceWorker(task.voice.voiceName, Boolean(task.wantTimings));
          workers.set(wKey, worker);
        }
        await onResult(task, worker);
      }
    } finally {
      for (const w of workers.values()) w.close();
    }
  });

  await Promise.all(runners);
}

function addWordTokenToMap(map, raw, cleanWordToken, lookupWord, wordAudioSlug) {
  const cleaned = cleanWordToken(raw).replace(/’/g, "'").toLowerCase();
  const slug = wordAudioSlug(raw);
  if (slug && !map.has(slug)) {
    map.set(slug, cleaned);
  }
  const hit = lookupWord(raw);
  const lemma = (hit.entry?.word || '').replace(/’/g, "'").toLowerCase();
  const lemmaSlug = lemma ? wordAudioSlug(lemma) : '';
  if (lemmaSlug && !map.has(lemmaSlug)) {
    map.set(lemmaSlug, lemma);
  }
}

async function readExistingVersionAndTimings() {
  let version = null;
  try {
    const raw = await fs.readFile(VERSION_FILE, 'utf-8');
    version = JSON.parse(raw)?.version || null;
  } catch {
    version = null;
  }

  // Support selective --only-voice=ana to quickly regenerate a single voice pack without redoing all 9,394 tracks
  const onlyVoiceArg = process.argv.find((a) => a.startsWith('--only-voice='));
  const onlyVoiceId = onlyVoiceArg ? onlyVoiceArg.split('=')[1] : null;

  let existingTimings = { version: 4, stories: {}, listen: {} };
  try {
    const rawT = await fs.readFile(TIMINGS_FILE, 'utf-8');
    const parsed = JSON.parse(rawT);
    if (parsed && parsed.version === 4 && parsed.stories && parsed.listen) {
      existingTimings = parsed;
    }
  } catch {
    // start fresh timings
  }
  return { version, existingTimings, onlyVoiceId };
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  const forceAll = process.argv.includes('--force');

  const {
    stories,
    listeningEpisodes,
    listeningVoices,
    cleanWordToken,
    lookupWord,
    wordAudioSlug,
    curatedPhrases,
    phraseAudioSlug,
  } = await loadAllContentAndLookup();

  const { version: existingVersion, existingTimings, onlyVoiceId } = await readExistingVersionAndTimings();
  const needsUpgrade = !onlyVoiceId && (forceAll || existingVersion !== AUDIO_PIPELINE_VERSION);

  const timings = {
    version: 4,
    stories: existingTimings.stories || {},
    listen: existingTimings.listen || {},
  };

  for (const v of VOICES) {
    if (!timings.stories[v.id]) timings.stories[v.id] = {};
  }
  for (const accent of ['us', 'gb']) {
    if (!timings.listen[accent]) timings.listen[accent] = {};
  }

  const tasks = [];

  // Emit AI picture-book prompt manifest matching docs/art-style-reference.jpg
  const artManifest = [];
  for (const story of stories) {
    for (const page of story.pages) {
      if (page.sceneVisual) {
        artManifest.push({
          bookId: story.id,
          title: story.title,
          level: story.level,
          targetPath: `public${page.image}`,
          captionZh: page.sceneVisual.captionZh,
          styleReference: 'docs/art-style-reference.jpg',
          prompt: `Modern whimsical editorial children's picture book illustration (4:3 landscape, flat-yet-textured gouache and dry-brush chalk/crayon grain, delicate dark-brown ink outlines, adorable big expressive eyes, rosy blushed cheeks, warm mustard-yellow/coral-red/sage-teal/olive-green/airy cream-white palette, strictly NO text or letters): ${page.sceneVisual.captionZh}. Story context: ${page.sentences.map((s) => s.en).join(' ')}`,
        });
      }
    }
  }
  if (!isDryRun) {
    await fs.writeFile(
      path.resolve('scripts', 'artwork-manifest.json'),
      JSON.stringify(artManifest, null, 2),
      'utf-8'
    );
  }

  // 1. Story sentences across 4 flagship lifelike neural voices (+ WordBoundary timings)
  for (const voice of VOICES) {
    tasks.push({
      kind: 'preview',
      voice,
      storyId: '_preview',
      sentenceId: 'preview',
      text: 'Good morning! Let us read a wonderful English story together.',
      rate: voice.rate || STORY_RATE,
      wantTimings: false,
      outFile: path.join(OUT_ROOT, voice.id, 'preview.mp3'),
    });
    for (const story of stories) {
      if (!timings.stories[voice.id][story.id]) timings.stories[voice.id][story.id] = {};
      for (const page of story.pages) {
        for (const s of page.sentences) {
          tasks.push({
            kind: 'story',
            voice,
            storyId: story.id,
            sentenceId: s.id,
            text: s.en,
            rate: voice.rate || STORY_RATE,
            wantTimings: true,
            outFile: path.join(OUT_ROOT, voice.id, story.id, `${s.id}.mp3`),
          });
        }
      }
    }
  }

  // 2. Daily Ear-Training (磨耳朵) 100 episodes × 10 lines × 2 accents (+ WordBoundary timings)
  for (const accent of ['us', 'gb']) {
    for (const ep of listeningEpisodes) {
      if (!timings.listen[accent][ep.id]) timings.listen[accent][ep.id] = {};
      for (const line of ep.lines) {
        const voiceName = listeningVoices[accent][line.speaker];
        tasks.push({
          kind: 'listen',
          accent,
          voice: { id: `listen_${accent}`, voiceName },
          storyId: ep.id,
          sentenceId: line.id,
          text: line.en,
          rate: LISTENING_RATE,
          wantTimings: true,
          minBytes: 360,
          outFile: path.join(OUT_ROOT, 'listen', accent, ep.id, `${line.id}.mp3`),
        });
      }
    }
  }

  // 3. Unique English words (stories + listening episodes) for offline tap-to-pronounce
  const uniqueWordsMap = new Map();
  for (const story of stories) {
    for (const page of story.pages) {
      for (const s of page.sentences) {
        const tokens = s.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
        for (const raw of tokens) {
          addWordTokenToMap(uniqueWordsMap, raw, cleanWordToken, lookupWord, wordAudioSlug);
        }
      }
    }
  }
  for (const ep of listeningEpisodes) {
    for (const line of ep.lines) {
      const tokens = line.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
      for (const raw of tokens) {
        addWordTokenToMap(uniqueWordsMap, raw, cleanWordToken, lookupWord, wordAudioSlug);
      }
    }
  }

  for (const slug of Array.from(uniqueWordsMap.keys()).sort()) {
    tasks.push({
      kind: 'word',
      voice: { id: 'words', voiceName: WORD_VOICE_NAME },
      storyId: '_words',
      sentenceId: slug,
      text: uniqueWordsMap.get(slug),
      rate: WORD_RATE,
      wantTimings: false,
      minBytes: 360,
      outFile: path.join(OUT_ROOT, 'words', `${slug}.mp3`),
    });
  }

  // 4. Curated multi-word phrases & conjunctions for offline smooth slide-to-translate pronunciation
  const seenPhraseSlugs = new Set();
  for (const phrase of curatedPhrases) {
    const slug = phraseAudioSlug(phrase);
    if (!slug || seenPhraseSlugs.has(slug)) continue;
    seenPhraseSlugs.add(slug);
    tasks.push({
      kind: 'phrase',
      voice: { id: 'phrases', voiceName: WORD_VOICE_NAME },
      storyId: '_phrases',
      sentenceId: slug,
      text: phrase,
      rate: PHRASE_RATE,
      wantTimings: false,
      minBytes: 400,
      outFile: path.join(OUT_ROOT, 'phrases', `${slug}.mp3`),
    });
  }

  const hasTiming = (task) => {
    if (!task.wantTimings) return true;
    if (task.kind === 'story') {
      const arr = timings.stories[task.voice.id]?.[task.storyId]?.[task.sentenceId];
      return Array.isArray(arr) && arr.length > 0;
    }
    if (task.kind === 'listen') {
      const arr = timings.listen[task.accent]?.[task.storyId]?.[task.sentenceId];
      return Array.isArray(arr) && arr.length > 0;
    }
    return true;
  };

  let skipped = 0;
  let generated = 0;
  const todo = [];
  for (const task of tasks) {
    if (onlyVoiceId) {
      if (task.voice.id === onlyVoiceId) {
        todo.push(task);
      } else {
        skipped += 1;
      }
      continue;
    }
    const canReuse =
      !needsUpgrade &&
      (await fileExistsNonEmpty(task.outFile, task.minBytes || 650)) &&
      hasTiming(task);
    if (canReuse) {
      skipped += 1;
    } else {
      todo.push(task);
    }
  }

  console.log(
    `Pipeline: ${AUDIO_PIPELINE_VERSION} (prev: ${existingVersion || 'legacy'}) | Stories: ${stories.length} | Listening eps: ${listeningEpisodes.length} | Unique words: ${uniqueWordsMap.size} | Phrases: ${seenPhraseSlugs.size} | Total tracks: ${tasks.length} | Cached: ${skipped} | To generate: ${todo.length}`
  );

  if (isDryRun) {
    console.log('Dry run complete (skipped TTS synthesis).');
    return;
  }

  // Write version marker up front only AFTER synthesis finishes so interrupted runs resume cleanly;
  // flush timings.json periodically every 500 items so even partial runs save progress!
  const flushTimings = async () => {
    await fs.mkdir(OUT_ROOT, { recursive: true });
    await fs.writeFile(TIMINGS_FILE, JSON.stringify(timings), 'utf-8');
  };

  await runVoiceGroupedPool(todo, 16, async (task, worker) => {
    await fs.mkdir(path.dirname(task.outFile), { recursive: true });
    const { buffer, timings: wordBounds } = await worker.synthesize(task.text, task.rate);
    await fs.writeFile(task.outFile, buffer);

    if (wordBounds && wordBounds.length > 0) {
      if (task.kind === 'story') {
        timings.stories[task.voice.id][task.storyId][task.sentenceId] = wordBounds;
      } else if (task.kind === 'listen') {
        timings.listen[task.accent][task.storyId][task.sentenceId] = wordBounds;
      }
    }

    generated += 1;
    if (generated % 200 === 0 || generated === todo.length) {
      console.log(`Generated: ${generated}/${todo.length}`);
    }
    if (generated % 500 === 0) {
      await flushTimings();
    }
  });

  await flushTimings();
  await fs.writeFile(
    VERSION_FILE,
    JSON.stringify({ version: AUDIO_PIPELINE_VERSION, updatedAt: new Date().toISOString() }, null, 2),
    'utf-8'
  );
  console.log(
    'Done! All upgraded lifelike story voices, listening packs, word packs, phrase packs, and WordBoundary timings.json updated.'
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
