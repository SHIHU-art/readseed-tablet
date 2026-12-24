import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { BUILTIN_BOOK_MANIFESTS, SAMPLE_ZIP_BOOK_MANIFEST } from '../data/builtinBooks';
import { lookupWord } from '../data/dictionary';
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
