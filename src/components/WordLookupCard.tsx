import { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Sparkles, Volume2, X } from 'lucide-react';
import { audioPlayer, type PhraseSpeechStatus } from '../services/audioPlayer';
import type { LookupResult, VocabEntry } from '../types/models';

interface WordLookupCardProps {
  result: LookupResult;
  sourceBookId: string;
  sourceBookTitle: string;
  sourceSentence: string;
  isSaved: boolean;
  autoSpeakOnMount?: boolean;
  onSpeak: (
    text: string,
    fallbackLemma?: string,
    wordFallbacks?: Array<{ raw: string; lemma?: string }>
  ) => void;
  onInspectSubQuery?: (subText: string) => void;
  onToggleSave: (entry: VocabEntry) => void;
  onClose: () => void;
}

export function WordLookupCard({
  result,
  sourceBookId,
  sourceBookTitle,
  sourceSentence,
  isSaved,
  autoSpeakOnMount = true,
  onSpeak,
  onInspectSubQuery,
  onToggleSave,
  onClose,
}: WordLookupCardProps) {
  const [customMeaning, setCustomMeaning] = useState('');
  const [speechStatus, setSpeechStatus] = useState<PhraseSpeechStatus>({ state: 'idle' });
  const mountedAtRef = useRef(Date.now());
  const backdropPointerDownRef = useRef(false);

  useEffect(() => {
    const unsub = audioPlayer.subscribePhraseStatus(setSpeechStatus);
    return () => {
      unsub();
      audioPlayer.clearPhraseStatus();
    };
  }, []);

  const isPhrase = Boolean(result.isPhrase);
  const canonicalWord = (result.entry?.word || result.normalized).toLowerCase();
  const displayWord = result.entry?.word || result.query;
  const fallbackLemma = result.matchedPhraseKey || result.matchedLemma || result.entry?.word;
  const wordFallbacks = result.wordBreakdown?.map((item) => ({
    raw: item.raw,
    lemma: item.matchedLemma || item.entry?.word,
  }));

  useEffect(() => {
    setCustomMeaning('');
    if (autoSpeakOnMount && result.query) {
      onSpeak(result.query, fallbackLemma, wordFallbacks);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.query]);

  const handleSave = () => {
    const entry: VocabEntry = {
      word: canonicalWord,
      displayWord,
      phonetic: result.entry?.phonetic || '',
      pos: result.entry?.pos || (isPhrase ? 'phr.' : 'word'),
      meaningZh:
        result.entry?.meaningZh || customMeaning.trim() || '（自定义生词，可在生词本补充释义）',
      exampleEn: result.entry?.exampleEn || sourceSentence,
      exampleZh: result.entry?.exampleZh || '',
      sourceBookId,
      sourceBookTitle,
      sourceSentence,
      mastered: false,
      reviewCount: 0,
      createdAt: Date.now(),
    };
    onToggleSave(entry);
  };

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        // Ignore ghost click events synthesized right after pointerup on touchscreens (e.g. Android tablets)
        if (!backdropPointerDownRef.current) return;
        if (Date.now() - mountedAtRef.current < 350) return;
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isPhrase ? '词组滑动翻译' : '点词查义'}
    >
      <div className={`dict-card ${isPhrase ? 'dict-card-phrase' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="dict-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 className={`dict-word ${isPhrase ? 'is-phrase' : ''}`}>{result.query}</h3>
              <button
                type="button"
                className="mini-action active"
                onClick={() => onSpeak(result.query, fallbackLemma, wordFallbacks)}
                aria-label={`朗读 ${result.query}`}
                title="点击跟读发音"
              >
                <Volume2 size={17} />
              </button>
            </div>
            <div className="dict-meta">
              {isPhrase && (
                <span className="dict-phrase-badge">
                  <Sparkles size={12} />
                  {result.phraseMatchType === 'compositional' ? '划词组合翻译' : '固定词组/连词'}
                </span>
              )}
              {result.entry?.phonetic && <span className="dict-phonetic">{result.entry.phonetic}</span>}
              {result.entry?.pos && <span className="dict-pos">{result.entry.pos}</span>}
              {result.matchedLemma && (
                <span className="dict-lemma">
                  {isPhrase ? '词组原型：' : '词典原型：'}
                  {result.matchedLemma}
                </span>
              )}
            </div>
          </div>
          <button type="button" className="mini-action" onClick={onClose} aria-label="关闭词典">
            <X size={18} />
          </button>
        </div>

        {isPhrase && speechStatus.message && (speechStatus.state === 'synthesizing' || speechStatus.state === 'unavailable') && (
          <div
            role="status"
            style={{
              margin: '6px 0 10px',
              padding: '8px 12px',
              borderRadius: 10,
              fontSize: 13,
              lineHeight: 1.45,
              background:
                speechStatus.state === 'unavailable'
                  ? 'rgba(217, 138, 18, 0.12)'
                  : 'rgba(47, 111, 78, 0.09)',
              color: speechStatus.state === 'unavailable' ? '#9a5b00' : 'var(--brand)',
              fontWeight: 600,
            }}
          >
            {speechStatus.message}
          </div>
        )}

        {result.entry ? (
          <>
            <div className="dict-meaning">{result.entry.meaningZh}</div>

            {/* Highlight embedded known idioms/conjunctions if user slightly over-selected */}
            {result.embeddedPhrases && result.embeddedPhrases.length > 0 && (
              <div className="dict-embedded-box">
                <div className="dict-section-label">包含常见词组 / 连词：</div>
                <div className="dict-embedded-list">
                  {result.embeddedPhrases.map((ep) => (
                    <button
                      key={ep.word}
                      type="button"
                      className="dict-embedded-chip"
                      onClick={() => onInspectSubQuery?.(ep.word)}
                      title={`点击查看词组 ${ep.word}`}
                    >
                      <strong>{ep.word}</strong>
                      <span>{ep.meaningZh}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Word-by-word breakdown for multi-word slide selections */}
            {isPhrase && result.wordBreakdown && result.wordBreakdown.length > 1 && (
              <div className="dict-breakdown-box">
                <div className="dict-section-label">逐词拆解（点击单个词可发音与精查）：</div>
                <div className="dict-breakdown-grid">
                  {result.wordBreakdown.map((item, idx) => (
                    <button
                      key={`${item.raw}_${idx}`}
                      type="button"
                      className="dict-word-chip"
                      onClick={() => onInspectSubQuery?.(item.raw)}
                      title={`点击查看单词 ${item.raw}`}
                    >
                      <span className="dict-word-chip-en">{item.raw}</span>
                      <span className="dict-word-chip-zh">
                        {item.entry
                          ? item.entry.meaningZh.split(/[；;]/)[0]
                          : '未收录'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="dict-example">
              <p>
                <strong>{result.entry.exampleEn ? '例句：' : '文中原句：'}</strong>
                {result.entry.exampleEn || sourceSentence}
              </p>
              {result.entry.exampleZh && <p>{result.entry.exampleZh}</p>}
            </div>
          </>
        ) : (
          <div style={{ margin: '14px 0 16px' }}>
            <p style={{ margin: '0 0 8px', color: 'var(--ink-secondary)', fontSize: 14 }}>
              离线词典暂未收录 <strong>{result.query}</strong>，你可以先听发音，或补充中文注释后收藏：
            </p>
            <input
              type="text"
              value={customMeaning}
              onChange={(e) => setCustomMeaning(e.target.value)}
              placeholder="输入中文释义（可选）"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 12,
                border: '1.5px solid var(--border-strong)',
                fontSize: 15,
              }}
            />
          </div>
        )}

        <div className="dict-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onSpeak(result.query, fallbackLemma, wordFallbacks)}
          >
            <Volume2 size={18} />
            再读一遍
          </button>
          <button
            type="button"
            className={`btn ${isSaved ? 'btn-gold' : 'btn-primary'}`}
            onClick={handleSave}
          >
            {isSaved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
            {isSaved ? '已收藏（点击移出）' : isPhrase ? '收藏该词组' : '加入生词本'}
          </button>
        </div>
      </div>
    </div>
  );
}
