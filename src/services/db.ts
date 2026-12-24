import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { BookRecord, ReadingProgress, VocabEntry } from '../types/models';

interface AssetRecord {
  key: string; // `${bookId}:${relativePath}`
  bookId: string;
  path: string;
  blob: Blob;
  mimeType: string;
}

interface ReadSeedDB extends DBSchema {
  books: {
    key: string;
    value: BookRecord;
    indexes: { 'by-level': number; 'by-importedAt': number };
  };
  assets: {
    key: string;
    value: AssetRecord;
    indexes: { 'by-bookId': string };
  };
  progress: {
    key: string;
    value: ReadingProgress;
  };
  vocabulary: {
    key: string;
    value: VocabEntry;
    indexes: { 'by-createdAt': number };
  };
}

const DB_NAME = 'readseed_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ReadSeedDB>> | null = null;
const objectUrlCache = new Map<string, string>();

export function getDB(): Promise<IDBPDatabase<ReadSeedDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ReadSeedDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('books')) {
          const bookStore = db.createObjectStore('books', { keyPath: 'id' });
          bookStore.createIndex('by-level', 'level');
          bookStore.createIndex('by-importedAt', 'importedAt');
        }
        if (!db.objectStoreNames.contains('assets')) {
          const assetStore = db.createObjectStore('assets', { keyPath: 'key' });
          assetStore.createIndex('by-bookId', 'bookId');
        }
        if (!db.objectStoreNames.contains('progress')) {
          db.createObjectStore('progress', { keyPath: 'bookId' });
        }
        if (!db.objectStoreNames.contains('vocabulary')) {
          const vocabStore = db.createObjectStore('vocabulary', { keyPath: 'word' });
          vocabStore.createIndex('by-createdAt', 'createdAt');
        }
      },
    });
  }
  return dbPromise;
}

export function normalizeAssetPath(path: string): string {
  return path.replace(/^\.?\//, '').replace(/\\/g, '/').trim();
}

export function makeAssetKey(bookId: string, relativePath: string): string {
  return `${bookId}:${normalizeAssetPath(relativePath)}`;
}

export async function getAllBooks(): Promise<BookRecord[]> {
  const db = await getDB();
  const books = await db.getAll('books');
  return books.sort((a, b) => {
    if (a.level !== b.level) return a.level - b.level;
    return a.importedAt - b.importedAt;
  });
}

export async function getBook(bookId: string): Promise<BookRecord | undefined> {
  const db = await getDB();
  return db.get('books', bookId);
}

export async function saveBookWithAssets(
  book: BookRecord,
  assets: Array<{ path: string; blob: Blob; mimeType?: string }>
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'assets'], 'readwrite');

  // Clear old assets for this bookId if re-importing
  const oldKeys = await tx.objectStore('assets').index('by-bookId').getAllKeys(book.id);
  for (const oldKey of oldKeys) {
    const cached = objectUrlCache.get(oldKey);
    if (cached) {
      URL.revokeObjectURL(cached);
      objectUrlCache.delete(oldKey);
    }
    await tx.objectStore('assets').delete(oldKey);
  }

  await tx.objectStore('books').put(book);
  for (const item of assets) {
    const cleanPath = normalizeAssetPath(item.path);
    const key = makeAssetKey(book.id, cleanPath);
    await tx.objectStore('assets').put({
      key,
      bookId: book.id,
      path: cleanPath,
      blob: item.blob,
      mimeType: item.mimeType || item.blob.type || 'application/octet-stream',
    });
  }

  await tx.done;
}

export async function deleteBook(bookId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'assets', 'progress'], 'readwrite');
  await tx.objectStore('books').delete(bookId);
  await tx.objectStore('progress').delete(bookId);

  const keys = await tx.objectStore('assets').index('by-bookId').getAllKeys(bookId);
  for (const key of keys) {
    const cached = objectUrlCache.get(key);
    if (cached) {
      URL.revokeObjectURL(cached);
      objectUrlCache.delete(key);
    }
    await tx.objectStore('assets').delete(key);
  }
  await tx.done;
}

export async function getAssetBlob(bookId: string, relativePath: string): Promise<Blob | null> {
  if (!relativePath) return null;
  const db = await getDB();
  const key = makeAssetKey(bookId, relativePath);
  const record = await db.get('assets', key);
  return record ? record.blob : null;
}

export async function getAllAssetsForBook(
  bookId: string
): Promise<Array<{ path: string; blob: Blob }>> {
  const db = await getDB();
  const records = await db.getAllFromIndex('assets', 'by-bookId', bookId);
  return records.map((r) => ({ path: r.path, blob: r.blob }));
}

export async function getAssetObjectUrl(
  bookId: string,
  relativePath: string
): Promise<string | null> {
  if (!relativePath) return null;
  const key = makeAssetKey(bookId, relativePath);
  const cached = objectUrlCache.get(key);
  if (cached) return cached;

  const blob = await getAssetBlob(bookId, relativePath);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(key, url);
  return url;
}

// Progress
export async function getAllProgress(): Promise<Record<string, ReadingProgress>> {
  const db = await getDB();
  const list = await db.getAll('progress');
  const map: Record<string, ReadingProgress> = {};
  for (const item of list) {
    map[item.bookId] = item;
  }
  return map;
}

export async function saveProgress(progress: ReadingProgress): Promise<void> {
  const db = await getDB();
  await db.put('progress', progress);
}

export async function clearAllProgress(): Promise<void> {
  const db = await getDB();
  await db.clear('progress');
}

// Vocabulary
export async function getAllVocabulary(): Promise<VocabEntry[]> {
  const db = await getDB();
  const list = await db.getAll('vocabulary');
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveVocabEntry(entry: VocabEntry): Promise<void> {
  const db = await getDB();
  await db.put('vocabulary', {
    ...entry,
    word: entry.word.toLowerCase().trim(),
  });
}

export async function deleteVocabEntry(word: string): Promise<void> {
  const db = await getDB();
  await db.delete('vocabulary', word.toLowerCase().trim());
}

export async function clearAllVocabulary(): Promise<void> {
  const db = await getDB();
  await db.clear('vocabulary');
}
