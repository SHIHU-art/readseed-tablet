import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const VOICES = [
  { id: 'ana', voiceName: 'en-US-AnaNeural', label: '安娜童声（美式小女孩）' },
  { id: 'maisie', voiceName: 'en-GB-MaisieNeural', label: '梅西童声（英式小女孩）' },
  { id: 'jenny', voiceName: 'en-US-JennyNeural', label: '珍妮姐姐（美式温柔女声）' },
  { id: 'sonia', voiceName: 'en-GB-SoniaNeural', label: '索尼娅姐姐（英式故事女声）' },
];

const WORD_VOICE_NAME = 'en-US-JennyNeural';
const OUT_ROOT = path.resolve('public', 'audio');

async function loadAllStoriesAndLookup() {
  const tmpFile = path.resolve('scripts', '.stories-bundle.mjs');
  await build({
    stdin: {
      contents: `
        export { BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST } from './src/data/builtinBooks.ts';
        export { cleanWordToken, lookupWord } from './src/data/dictionary.ts';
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
      cleanWordToken: mod.cleanWordToken,
      lookupWord: mod.lookupWord,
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

async function synthesizeToBuffer(voiceName, text, attempt = 1) {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);
    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (buf.length < 500) {
      throw new Error(`Empty audio buffer (${buf.length} bytes)`);
    }
    return buf;
  } catch (err) {
    if (attempt < 4) {
      await new Promise((r) => setTimeout(r, 700 * attempt));
      return synthesizeToBuffer(voiceName, text, attempt + 1);
    }
    throw err;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore
    }
  }
}

async function runPool(items, concurrency, worker) {
  let cursor = 0;
  const runners = Array.from({ length: concurrency }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

async function main() {
  const { stories, cleanWordToken, lookupWord } = await loadAllStoriesAndLookup();
  const tasks = [];
  const timingsByVoice = {};
  for (const v of VOICES) timingsByVoice[v.id] = {};

  // Also emit ready-to-use AI picture-book prompt manifest matching docs/art-style-reference.jpg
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
  await fs.writeFile(
    path.resolve('scripts', 'artwork-manifest.json'),
    JSON.stringify(artManifest, null, 2),
    'utf-8'
  );

  for (const voice of VOICES) {
    tasks.push({
      voice,
      storyId: '_preview',
      sentenceId: 'preview',
      text: 'Good morning! Let us read a wonderful English story together.',
      outFile: path.join(OUT_ROOT, voice.id, 'preview.mp3'),
    });
    for (const story of stories) {
      timingsByVoice[voice.id][story.id] = {};
      for (const page of story.pages) {
        for (const s of page.sentences) {
          timingsByVoice[voice.id][story.id][s.id] = [];
          tasks.push({
            voice,
            storyId: story.id,
            sentenceId: s.id,
            text: s.en,
            outFile: path.join(OUT_ROOT, voice.id, story.id, `${s.id}.mp3`),
          });
        }
      }
    }
  }

  // Collect every unique English word + canonical dictionary lemma across all stories for offline tap-to-pronounce!
  const uniqueWords = new Set();
  for (const story of stories) {
    for (const page of story.pages) {
      for (const s of page.sentences) {
        const tokens = s.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
        for (const raw of tokens) {
          const cleaned = cleanWordToken(raw)
            .toLowerCase()
            .replace(/[^a-z-]/g, '');
          if (cleaned) uniqueWords.add(cleaned);
          const hit = lookupWord(raw);
          const lemma = (hit.entry?.word || '').toLowerCase().replace(/[^a-z-]/g, '');
          if (lemma) uniqueWords.add(lemma);
        }
      }
    }
  }

  for (const word of Array.from(uniqueWords).sort()) {
    tasks.push({
      voice: { id: 'words', voiceName: WORD_VOICE_NAME },
      storyId: '_words',
      sentenceId: word,
      text: word,
      minBytes: 450,
      outFile: path.join(OUT_ROOT, 'words', `${word}.mp3`),
    });
  }

  let skipped = 0;
  let generated = 0;
  const todo = [];
  for (const task of tasks) {
    if (await fileExistsNonEmpty(task.outFile, task.minBytes || 800)) {
      skipped += 1;
    } else {
      todo.push(task);
    }
  }

  console.log(
    `Stories: ${stories.length} | Unique words: ${uniqueWords.size} | Total tracks: ${tasks.length} | Already cached: ${skipped} | To generate: ${todo.length}`
  );

  await runPool(todo, 12, async (task) => {
    await fs.mkdir(path.dirname(task.outFile), { recursive: true });
    const buffer = await synthesizeToBuffer(task.voice.voiceName, task.text);
    await fs.writeFile(task.outFile, buffer);
    generated += 1;
    if (generated % 100 === 0 || generated === todo.length) {
      console.log(`Generated: ${generated}/${todo.length}`);
    }
  });

  await fs.writeFile(path.join(OUT_ROOT, 'timings.json'), JSON.stringify(timingsByVoice), 'utf-8');
  console.log('Done! All 4 voice packs and timings.json updated.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
