import JSZip from 'jszip';
import {
  getAllAssetsForBook,
  normalizeAssetPath,
  saveBookWithAssets,
} from './db';
import { publicAssetUrl } from '../utils/publicUrl';
import {
  LEVEL_META,
  type BookManifest,
  type BookPage,
  type BookRecord,
  type ReadingLevel,
} from '../types/models';

export interface ZipImportResult {
  book: BookRecord;
  assetCount: number;
  audioCount: number;
}

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  json: 'application/json',
};

function guessMimeType(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

function clampLevel(raw: unknown): ReadingLevel {
  const num = Number(raw);
  if (num >= 1 && num <= 6) return Math.round(num) as ReadingLevel;
  return 1;
}

function validateManifest(raw: unknown): BookManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('book.json 格式无效：根节点必须是对象。');
  }
  const data = raw as Record<string, unknown>;
  const id = typeof data.id === 'string' && data.id.trim() ? data.id.trim() : `imported_${Date.now()}`;
  const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : '';
  if (!title) {
    throw new Error('book.json 缺少必填字段 title（英文书名）。');
  }
  if (!Array.isArray(data.pages) || data.pages.length === 0) {
    throw new Error('book.json 缺少有效的 pages 数组（至少需要 1 页）。');
  }

  const level = clampLevel(data.level);
  const pages: BookPage[] = data.pages.map((p, idx) => {
    const pageObj = (p || {}) as Record<string, unknown>;
    const rawSentences = Array.isArray(pageObj.sentences) ? pageObj.sentences : [];
    const sentences = rawSentences
      .map((s, sIdx) => {
        const sObj = (s || {}) as Record<string, unknown>;
        const en = typeof sObj.en === 'string' ? sObj.en.trim() : '';
        const zh = typeof sObj.zh === 'string' ? sObj.zh.trim() : '';
        if (!en) return null;
        return {
          id: typeof sObj.id === 'string' && sObj.id.trim() ? sObj.id.trim() : `p${idx + 1}_s${sIdx + 1}`,
          en,
          zh,
          audio: typeof sObj.audio === 'string' && sObj.audio.trim() ? normalizeAssetPath(sObj.audio) : undefined,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    if (sentences.length === 0) {
      throw new Error(`第 ${idx + 1} 页缺少有效的英文句子 (sentences)。`);
    }

    return {
      pageNumber: typeof pageObj.pageNumber === 'number' ? pageObj.pageNumber : idx + 1,
      image: typeof pageObj.image === 'string' ? normalizeAssetPath(pageObj.image) : '',
      sentences,
    };
  });

  return {
    id,
    title,
    titleZh: typeof data.titleZh === 'string' ? data.titleZh.trim() : '',
    level,
    gradeLabel:
      typeof data.gradeLabel === 'string' && data.gradeLabel.trim()
        ? data.gradeLabel.trim()
        : LEVEL_META[level].gradeLabel,
    category:
      typeof data.category === 'string' && data.category.trim() ? data.category.trim() : '自定义绘本',
    author:
      typeof data.author === 'string' && data.author.trim() ? data.author.trim() : '外部导入',
    description:
      typeof data.description === 'string' && data.description.trim()
        ? data.description.trim()
        : '通过标准 .zip 绘本包导入的本地分级绘本。',
    cover: typeof data.cover === 'string' ? normalizeAssetPath(data.cover) : pages[0].image,
    pages,
  };
}

export async function importBookZip(file: File | Blob): Promise<ZipImportResult> {
  const zip = await JSZip.loadAsync(file);
  const allFiles = Object.values(zip.files).filter(
    (entry) => !entry.dir && !entry.name.startsWith('__MACOSX/') && !entry.name.endsWith('.DS_Store')
  );

  // Find book.json either at root or inside one folder (e.g. story_001/book.json)
  const bookJsonEntry = allFiles.find((entry) => {
    const clean = entry.name.replace(/\\/g, '/');
    return clean === 'book.json' || clean.endsWith('/book.json');
  });

  if (!bookJsonEntry) {
    throw new Error('未在压缩包中找到 book.json，请确认压缩包符合 ReadSeed 绘本包规范。');
  }

  const normalizedJsonPath = bookJsonEntry.name.replace(/\\/g, '/');
  const rootPrefix = normalizedJsonPath.includes('/')
    ? normalizedJsonPath.slice(0, normalizedJsonPath.lastIndexOf('/') + 1)
    : '';

  const jsonText = await bookJsonEntry.async('string');
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonText);
  } catch {
    throw new Error('book.json 解析失败，请检查 JSON 语法是否正确。');
  }

  const manifest = validateManifest(parsedJson);
  const assets: Array<{ path: string; blob: Blob; mimeType: string }> = [];
  let audioCount = 0;

  for (const entry of allFiles) {
    const fullName = entry.name.replace(/\\/g, '/');
    if (fullName === normalizedJsonPath) continue;
    if (rootPrefix && !fullName.startsWith(rootPrefix)) continue;

    const relativePath = normalizeAssetPath(rootPrefix ? fullName.slice(rootPrefix.length) : fullName);
    if (!relativePath) continue;

    const mimeType = guessMimeType(relativePath);
    const arrayBuffer = await entry.async('arraybuffer');
    const blob = new Blob([arrayBuffer], { type: mimeType });
    assets.push({ path: relativePath, blob, mimeType });
    if (mimeType.startsWith('audio/')) {
      audioCount += 1;
    }
  }

  const bookRecord: BookRecord = {
    ...manifest,
    source: 'imported',
    importedAt: Date.now(),
    pageCount: manifest.pages.length,
  };

  await saveBookWithAssets(bookRecord, assets);

  return {
    book: bookRecord,
    assetCount: assets.length,
    audioCount,
  };
}

export async function buildBookZipBlob(
  manifest: BookManifest,
  assets: Array<{ path: string; blob: Blob }>
): Promise<Blob> {
  const zip = new JSZip();
  const folderName = manifest.id.replace(/[^a-zA-Z0-9_-]/g, '_') || 'story_package';
  const folder = zip.folder(folderName);
  if (!folder) {
    throw new Error('创建 ZIP 目录失败');
  }

  folder.file('book.json', JSON.stringify(manifest, null, 2));
  for (const asset of assets) {
    folder.file(normalizeAssetPath(asset.path), asset.blob);
  }

  return zip.generateAsync({ type: 'blob' });
}

export async function exportBookAsZip(book: BookRecord): Promise<void> {
  const dbAssets = await getAllAssetsForBook(book.id);
  const assets: Array<{ path: string; blob: Blob }> = [...dbAssets];

  // For built-in books whose illustrations live under /illustrations/... in public/, fetch & bundle them cleanly
  const toRelativePath = (p: string) =>
    p.startsWith('/') ? p.replace(/^\/illustrations\/[^/]+\//, 'images/').replace(/^\//, '') : p;

  const manifest: BookManifest = {
    id: book.id,
    title: book.title,
    titleZh: book.titleZh,
    level: book.level,
    gradeLabel: book.gradeLabel,
    category: book.category,
    author: book.author,
    description: book.description,
    cover: book.cover.startsWith('/') ? 'cover.jpg' : book.cover,
    pages: book.pages.map((p) => ({
      ...p,
      image: toRelativePath(p.image),
    })),
  };

  if (book.cover.startsWith('/')) {
    try {
      const coverRes = await fetch(publicAssetUrl(book.cover));
      if (coverRes.ok) {
        assets.push({ path: 'cover.jpg', blob: await coverRes.blob() });
      }
    } catch {
      // ignore
    }
  }

  const seenUrls = new Set<string>();
  for (const page of book.pages) {
    if (page.image.startsWith('/') && !seenUrls.has(page.image)) {
      seenUrls.add(page.image);
      try {
        const res = await fetch(publicAssetUrl(page.image));
        if (res.ok) {
          assets.push({ path: toRelativePath(page.image), blob: await res.blob() });
        }
      } catch {
        // ignore
      }
    }
  }

  const blob = await buildBookZipBlob(manifest, assets);
  triggerBlobDownload(blob, `${book.id}.zip`);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
