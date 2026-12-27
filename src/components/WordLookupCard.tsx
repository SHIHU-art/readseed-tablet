import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Volume2, X } from 'lucide-react';
import type { LookupResult, VocabEntry } from '../types/models';

interface WordLookupCardProps {
  result: LookupResult;
  sourceBookId: string;
  sourceBookTitle: string;
  sourceSentence: string;
  isSaved: boolean;
  autoSpeakOnMount?: boolean;
  onSpeak: (word: string, fallbackLemma?: string) => void;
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
  onToggleSave,
  onClose,
}: WordLookupCardProps) {
  const [customMeaning, setCustomMeaning] = useState('');

  const canonicalWord = (result.entry?.word || result.normalized).toLowerCase();
  const displayWord = result.entry?.word || result.query;
  const fallbackLemma = result.matchedLemma || result.entry?.word;

  useEffect(() => {
    setCustomMeaning('');
    if (autoSpeakOnMount && result.query) {
      onSpeak(result.query, fallbackLemma);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.query]);

  const handleSave = () => {
    const entry: VocabEntry = {
      word: canonicalWord,
      displayWord,
      phonetic: result.entry?.phonetic || '',
      pos: result.entry?.pos || 'word',
      meaningZh: result.entry?.meaningZh || customMeaning.trim() || '（自定义生词，可在生词本补充释义）',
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
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="点词查义">
      <div className="dict-card" onClick={(e) => e.stopPropagation()}>
        <div className="dict-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h3 className="dict-word">{result.query}</h3>
              <button
                type="button"
                className="mini-action active"
                onClick={() => onSpeak(result.query, fallbackLemma)}
                aria-label={`朗读单词 ${result.query}`}
                title="点击跟读发音"
              >
                <Volume2 size={17} />
              </button>
            </div>
            <div className="dict-meta">
              {result.entry?.phonetic && <span className="dict-phonetic">{result.entry.phonetic}</span>}
              {result.entry?.pos && <span className="dict-pos">{result.entry.pos}</span>}
              {result.matchedLemma && <span className="dict-lemma">词典原型：{result.matchedLemma}</span>}
            </div>
          </div>
          <button type="button" className="mini-action" onClick={onClose} aria-label="关闭词典">
            <X size={18} />
          </button>
        </div>

        {result.entry ? (
          <>
            <div className="dict-meaning">{result.entry.meaningZh}</div>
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
              离线基础词典暂未收录 <strong>{result.query}</strong>，你可以先听发音，或补充中文注释后收藏：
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
            onClick={() => onSpeak(result.query, fallbackLemma)}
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
            {isSaved ? '已收藏（点击移出）' : '加入生词本'}
          </button>
        </div>
      </div>
    </div>
  );
}
