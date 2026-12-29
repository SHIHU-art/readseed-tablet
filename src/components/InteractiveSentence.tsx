import { useEffect, useMemo, useRef, useState } from 'react';
import { cleanWordToken, lookupWord } from '../data/dictionary';

export interface SentenceToken {
  raw: string;
  isWord: boolean;
  wordOrder: number;
}

export function tokenizeSentence(text: string): SentenceToken[] {
  const parts = text.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g);
  let wordOrder = 0;
  return parts
    .filter((part) => part.length > 0)
    .map((raw) => {
      const isWord = /^[A-Za-z]/.test(raw);
      const item = { raw, isWord, wordOrder: isWord ? wordOrder : -1 };
      if (isWord) wordOrder += 1;
      return item;
    });
}

export function extractSelectedRange(
  tokens: SentenceToken[],
  startWordOrder: number,
  endWordOrder: number
): { text: string; wordCount: number; startOrder: number; endOrder: number } {
  const low = Math.min(startWordOrder, endWordOrder);
  const high = Math.max(startWordOrder, endWordOrder);
  const words: string[] = [];

  for (const tok of tokens) {
    if (tok.isWord && tok.wordOrder >= low && tok.wordOrder <= high) {
      words.push(tok.raw);
    }
  }

  return {
    text: words.join(' '),
    wordCount: words.length,
    startOrder: low,
    endOrder: high,
  };
}

export interface SelectedWordRange {
  startOrder: number;
  endOrder: number;
}

interface InteractiveSentenceProps {
  sentenceId: string;
  text: string;
  savedWordsSet: Set<string>;
  isActive?: boolean;
  isPlaying?: boolean;
  activeWordIndex?: number;
  onSelectText: (selectedText: string, sentenceEn: string, range?: SelectedWordRange) => void;
}

export function InteractiveSentence({
  sentenceId,
  text,
  savedWordsSet,
  isActive = false,
  isPlaying = false,
  activeWordIndex = -1,
  onSelectText,
}: InteractiveSentenceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cleanupDragRef = useRef<(() => void) | null>(null);
  const onSelectTextRef = useRef(onSelectText);
  onSelectTextRef.current = onSelectText;

  const [highlightRange, setHighlightRange] = useState<[number, number] | null>(null);
  const [pillPos, setPillPos] = useState<{ left: number; top: number } | null>(null);

  const tokens = useMemo(() => tokenizeSentence(text), [text]);

  // Precompute saved status per word token so 60fps karaoke updates don't re-run dictionary lookups
  const savedFlags = useMemo(() => {
    return tokens.map((tok) => {
      if (!tok.isWord) return false;
      const cleaned = cleanWordToken(tok.raw).toLowerCase();
      if (savedWordsSet.has(cleaned)) return true;
      const hit = lookupWord(tok.raw);
      const canonical = (hit.entry?.word || cleaned).toLowerCase();
      return savedWordsSet.has(canonical);
    });
  }, [tokens, savedWordsSet]);

  useEffect(() => {
    return () => {
      cleanupDragRef.current?.();
      cleanupDragRef.current = null;
    };
  }, []);

  const computePillPosition = (low: number, high: number): { left: number; top: number } | null => {
    const container = containerRef.current;
    if (!container || low === high) return null;
    const spans = container.querySelectorAll<HTMLElement>('[data-word-order]');
    let minLeft = Number.POSITIVE_INFINITY;
    let maxRight = Number.NEGATIVE_INFINITY;
    let minTop = Number.POSITIVE_INFINITY;
    spans.forEach((span) => {
      const order = Number(span.dataset.wordOrder);
      if (order >= low && order <= high) {
        const r = span.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          if (r.left < minLeft) minLeft = r.left;
          if (r.right > maxRight) maxRight = r.right;
          if (r.top < minTop) minTop = r.top;
        }
      }
    });
    if (!Number.isFinite(minTop)) return null;
    const centerX = (minLeft + maxRight) / 2;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const clampedLeft = Math.max(110, Math.min(vw - 110, centerX));
    const clampedTop = Math.max(44, minTop - 10);
    return { left: clampedLeft, top: clampedTop };
  };

  const findWordOrderAtPoint = (clientX: number, clientY: number): number | null => {
    const container = containerRef.current;
    if (!container) return null;

    // 1. Direct hit test via elementFromPoint
    const el = document.elementFromPoint(clientX, clientY);
    const wordEl = el?.closest<HTMLElement>('[data-word-order]');
    if (wordEl && wordEl.dataset.sentenceId === sentenceId) {
      const order = Number(wordEl.dataset.wordOrder);
      if (Number.isFinite(order)) return order;
    }

    // 2. Fallback: nearest word token inside this sentence (bridges spaces & slight vertical drift)
    const rect = container.getBoundingClientRect();
    if (
      clientX < rect.left - 32 ||
      clientX > rect.right + 32 ||
      clientY < rect.top - 28 ||
      clientY > rect.bottom + 28
    ) {
      return null;
    }

    const spans = container.querySelectorAll<HTMLElement>('[data-word-order]');
    let bestOrder: number | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    spans.forEach((span) => {
      const r = span.getBoundingClientRect();
      const order = Number(span.dataset.wordOrder);
      if (!Number.isFinite(order)) return;

      const dy = clientY < r.top ? r.top - clientY : clientY > r.bottom ? clientY - r.bottom : 0;
      if (dy > 26) return;
      const dx = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
      const score = dy * 4 + dx;
      if (score < bestScore) {
        bestScore = score;
        bestOrder = order;
      }
    });

    return bestOrder;
  };

  const startPointerTracking = (
    pointerId: number,
    startX: number,
    startY: number,
    startOrder: number
  ) => {
    // Clean up any stale tracking session first
    cleanupDragRef.current?.();

    let endOrder = startOrder;
    let engaged = false;
    let cancelled = false;
    setHighlightRange([startOrder, startOrder]);
    setPillPos(null);

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId || cancelled) return;

      const dx = Math.abs(ev.clientX - startX);
      const dy = Math.abs(ev.clientY - startY);
      const hitOrder = findWordOrderAtPoint(ev.clientX, ev.clientY);

      if (!engaged) {
        // Yield to native vertical scroll if user clearly swipes up/down
        if (dy > 14 && dy > dx * 1.25) {
          cancelled = true;
          setHighlightRange(null);
          setPillPos(null);
          return;
        }
        if (dx > 8 || (hitOrder !== null && hitOrder !== startOrder)) {
          engaged = true;
        }
      }

      if (engaged && hitOrder !== null && hitOrder !== endOrder) {
        endOrder = hitOrder;
        const low = Math.min(startOrder, endOrder);
        const high = Math.max(startOrder, endOrder);
        setHighlightRange([low, high]);
        setPillPos(computePillPosition(low, high));
      }
    };

    // Once horizontal drag is locked in, prevent Android WebView from hijacking multi-line downward drift into vertical scroll
    const onTouchMove = (ev: TouchEvent) => {
      if (engaged && !cancelled && ev.cancelable) {
        ev.preventDefault();
      }
    };

    const detach = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('touchmove', onTouchMove);
      cleanupDragRef.current = null;
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      detach();
      setHighlightRange(null);
      setPillPos(null);
      if (cancelled) return;

      const selected = extractSelectedRange(tokens, startOrder, endOrder);
      if (selected.text) {
        // Swallow the trailing synthetic click event at the same coordinates (crucial on Android touchscreens
        // so opening the dictionary modal on pointerup never gets dismissed by the delayed click event)
        const upX = ev.clientX;
        const upY = ev.clientY;
        const swallowGhostClick = (clickEv: MouseEvent) => {
          const nearTap =
            Math.abs(clickEv.clientX - upX) < 28 && Math.abs(clickEv.clientY - upY) < 28;
          const targetEl = clickEv.target as HTMLElement | null;
          if (nearTap && !targetEl?.closest('.dict-card')) {
            clickEv.stopPropagation();
            clickEv.preventDefault();
          }
          window.removeEventListener('click', swallowGhostClick, true);
        };
        window.addEventListener('click', swallowGhostClick, true);
        window.setTimeout(() => {
          window.removeEventListener('click', swallowGhostClick, true);
        }, 420);

        onSelectTextRef.current(selected.text, text, {
          startOrder: selected.startOrder,
          endOrder: selected.endOrder,
        });
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      detach();
      setHighlightRange(null);
      setPillPos(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    cleanupDragRef.current = detach;
  };

  const previewPhrase = useMemo(() => {
    if (!highlightRange || highlightRange[0] === highlightRange[1]) return '';
    return extractSelectedRange(tokens, highlightRange[0], highlightRange[1]).text;
  }, [highlightRange, tokens]);

  let lastSeenWordOrder = -1;

  return (
    <div
      ref={containerRef}
      className={`sentence-en interactive-sentence ${highlightRange ? 'is-selecting' : ''}`}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-word-order]')) return; // handled by token itself
        const nearOrder = findWordOrderAtPoint(e.clientX, e.clientY);
        if (nearOrder !== null) {
          startPointerTracking(e.pointerId, e.clientX, e.clientY, nearOrder);
        }
      }}
    >
      {previewPhrase && pillPos && (
        <div
          className="slide-select-pill"
          style={{ left: pillPos.left, top: pillPos.top }}
          aria-live="polite"
        >
          松手翻译：<strong>{previewPhrase}</strong>
        </div>
      )}

      {tokens.map((tok, i) => {
        if (!tok.isWord) {
          const isBetweenSelected =
            highlightRange !== null &&
            lastSeenWordOrder >= highlightRange[0] &&
            lastSeenWordOrder < highlightRange[1];
          return (
            <span
              key={`${sentenceId}_p_${i}`}
              className={isBetweenSelected ? 'word-sep-selected' : undefined}
            >
              {tok.raw}
            </span>
          );
        }

        lastSeenWordOrder = tok.wordOrder;
        const isSaved = savedFlags[i];
        const isCurrentWord = isActive && isPlaying && tok.wordOrder === activeWordIndex;
        const isSpokenWord =
          isActive && isPlaying && activeWordIndex >= 0 && tok.wordOrder < activeWordIndex;
        const isDragSelected =
          highlightRange !== null &&
          tok.wordOrder >= highlightRange[0] &&
          tok.wordOrder <= highlightRange[1];

        return (
          <span
            key={`${sentenceId}_w_${i}`}
            role="button"
            tabIndex={0}
            data-sentence-id={sentenceId}
            data-word-order={tok.wordOrder}
            className={`word-token ${isSaved ? 'saved' : ''} ${
              isCurrentWord ? 'karaoke-current' : ''
            } ${isSpokenWord ? 'karaoke-spoken' : ''} ${isDragSelected ? 'drag-selected' : ''}`}
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              startPointerTracking(e.pointerId, e.clientX, e.clientY, tok.wordOrder);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectText(tok.raw, text, {
                  startOrder: tok.wordOrder,
                  endOrder: tok.wordOrder,
                });
              }
            }}
          >
            {tok.raw}
          </span>
        );
      })}
    </div>
  );
}
