import type { BookManifest, BookPage, BookSentence } from '../types/models';
import { HD_SLOTS_BY_BOOK } from './hdArtManifest';

/**
 * Standard 12-scene permanent slot grouping by total sentence count:
 * - 12 sentences (L1): 1 sentence per slot [1],[2],...,[12]
 * - 16 sentences (L2/L4): each 4-sentence quarter splits into 1 + 1 + 2 sentences
 * - 20 sentences (L3): each 5-sentence quarter splits into 1 + 2 + 2 sentences
 */
export function getTwelveSlotSentenceRanges(totalSentences: number): Array<[number, number]> {
  if (totalSentences === 12) {
    return Array.from({ length: 12 }, (_, i) => [i, i] as [number, number]);
  }
  if (totalSentences === 16) {
    return [
      [0, 0], [1, 1], [2, 3],
      [4, 4], [5, 5], [6, 7],
      [8, 8], [9, 9], [10, 11],
      [12, 12], [13, 13], [14, 15],
    ];
  }
  if (totalSentences === 20) {
    return [
      [0, 0], [1, 2], [3, 4],
      [5, 5], [6, 7], [8, 9],
      [10, 10], [11, 12], [13, 14],
      [15, 15], [16, 17], [18, 19],
    ];
  }

  // Generic even distribution up to 12 slots
  const slotCount = Math.min(12, Math.max(1, totalSentences));
  const ranges: Array<[number, number]> = [];
  for (let i = 0; i < slotCount; i++) {
    const start = Math.floor((i * totalSentences) / slotCount);
    const end = Math.floor(((i + 1) * totalSentences) / slotCount) - 1;
    ranges.push([start, Math.max(start, end)]);
  }
  return ranges;
}

/**
 * Automatically maps a book's pages onto the permanent HD illustration slots (scene1.jpg..scene12.jpg)
 * present on disk in HD_SLOTS_BY_BOOK.
 * - If a book has <= 1 HD image (or only slots 1..4 matching its existing 4 pages), returns unchanged.
 * - If a book has HD images using the 12-scene permanent slot numbering (e.g., [1,2,5,8,11] or [1..12]),
 *   automatically creates 1 page per available HD slot and assigns every sentence cleanly to its matching scene!
 */
export function applyAvailableCinemaScenes(book: BookManifest): BookManifest {
  const slots = (HD_SLOTS_BY_BOOK[book.id] || []).filter((n) => n >= 1 && n <= 12);
  if (slots.length < 2) return book;

  const hasExtendedSlots = slots.some((n) => n > 4);
  if (!hasExtendedSlots) {
    // Standard 1..4 scene book — keep original authored 4 scenes intact
    return book;
  }

  const allSentences: BookSentence[] = [];
  const quarterVisuals = book.pages.map((p) => p.sceneVisual);
  for (const p of book.pages) {
    for (const s of p.sentences) {
      allSentences.push(s);
    }
  }

  const twelveRanges = getTwelveSlotSentenceRanges(allSentences.length);
  const validSlots = slots.filter((s) => s <= twelveRanges.length);
  if (validSlots.length === 0) return book;

  // Partition the 12 logical slots across the available HD slots cleanly
  // Every logical slot `k` (1..12) attaches to the nearest preceding available slot (or first slot if before it)
  const groupedSentenceIndices: Map<number, number[]> = new Map();
  for (const s of validSlots) groupedSentenceIndices.set(s, []);

  for (let slotNum = 1; slotNum <= twelveRanges.length; slotNum++) {
    let owner = validSlots[0];
    for (const s of validSlots) {
      if (s <= slotNum) owner = s;
      else break;
    }
    const [startIdx, endIdx] = twelveRanges[slotNum - 1];
    const bucket = groupedSentenceIndices.get(owner)!;
    for (let idx = startIdx; idx <= endIdx; idx++) {
      bucket.push(idx);
    }
  }

  const pages: BookPage[] = [];
  let pageNumber = 1;
  for (const slotNum of validSlots) {
    const idxs = groupedSentenceIndices.get(slotNum) || [];
    if (idxs.length === 0) continue;
    const sentences = idxs.map((i) => allSentences[i]);
    const quarterIdx = Math.min(quarterVisuals.length - 1, Math.floor((slotNum - 1) / 3));
    const baseVisual = quarterVisuals[quarterIdx] || quarterVisuals[0];
    const captionZh =
      sentences.length === 1
        ? sentences[0].zh
        : `${sentences[0].zh}`;

    pages.push({
      pageNumber,
      image: `/illustrations/${book.id}/scene${slotNum}.jpg`,
      sceneVisual: baseVisual
        ? { ...baseVisual, captionZh }
        : undefined,
      sentences,
    });
    pageNumber += 1;
  }

  if (pages.length === 0) return book;

  return {
    ...book,
    cover: `/illustrations/${book.id}/scene${validSlots[0]}.jpg`,
    pages,
  };
}
