import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Layers,
  List,
  RotateCw,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import { audioPlayer, type PhraseSpeechStatus } from '../services/audioPlayer';
import type { UserPreferences, VocabEntry } from '../types/models';

interface VocabularyViewProps {
  entries: VocabEntry[];
  preferences: UserPreferences;
  onUpdateEntry: (entry: VocabEntry) => void;
  onDeleteEntry: (word: string) => void;
  onGoToShelf: () => void;
}

type FilterMode = 'all' | 'learning' | 'mastered';

export function VocabularyView({
  entries,
  preferences,
  onUpdateEntry,
  onDeleteEntry,
  onGoToShelf,
}: VocabularyViewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'flashcard'>('list');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<PhraseSpeechStatus>({ state: 'idle' });

  useEffect(() => {
    const unsub = audioPlayer.subscribePhraseStatus(setSpeechStatus);
    return () => {
      unsub();
      audioPlayer.clearPhraseStatus();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      if (filter === 'learning' && item.mastered) return false;
      if (filter === 'mastered' && !item.mastered) return false;
      if (!q) return true;
      return (
        item.word.includes(q) ||
        item.displayWord.toLowerCase().includes(q) ||
        item.meaningZh.includes(q)
      );
    });
  }, [entries, filter, query]);

  const speak = (item: VocabEntry) => {
    audioPlayer.speakPhrase(
      item.displayWord,
      {
        rate: preferences.speechRate,
        voicePack: preferences.voicePack,
        voiceUri: preferences.preferredVoiceUri,
      },
      item.word
    );
  };

  const learningCount = entries.filter((e) => !e.mastered).length;
  const masteredCount = entries.filter((e) => e.mastered).length;

  const activeCard = filtered.length > 0 ? filtered[cardIndex % filtered.length] : null;

  const handleFlashcardResult = (mastered: boolean) => {
    if (!activeCard) return;
    onUpdateEntry({
      ...activeCard,
      mastered,
      reviewCount: (activeCard.reviewCount || 0) + 1,
    });
    setFlipped(false);
    setCardIndex((i) => (i + 1) % Math.max(1, filtered.length));
  };

  return (
    <div>
      <div className="vocab-header-row">
        <div className="level-pills">
          <button
            type="button"
            className={`pill-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => { setFilter('all'); setCardIndex(0); setFlipped(false); }}
          >
            全部生词 ({entries.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${filter === 'learning' ? 'active' : ''}`}
            onClick={() => { setFilter('learning'); setCardIndex(0); setFlipped(false); }}
          >
            学习中 ({learningCount})
          </button>
          <button
            type="button"
            className={`pill-btn ${filter === 'mastered' ? 'active' : ''}`}
            onClick={() => { setFilter('mastered'); setCardIndex(0); setFlipped(false); }}
          >
            已掌握 ({masteredCount})
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <label className="search-box">
            <Search size={16} color="#7e8f86" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索单词或中文释义..."
              aria-label="搜索生词"
            />
          </label>

          <button
            type="button"
            className={`btn ${viewMode === 'list' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('list')}
          >
            <List size={16} />
            词表
          </button>
          <button
            type="button"
            className={`btn ${viewMode === 'flashcard' ? 'btn-gold' : 'btn-secondary'}`}
            onClick={() => {
              setViewMode('flashcard');
              setCardIndex(0);
              setFlipped(false);
            }}
            disabled={filtered.length === 0}
          >
            <Layers size={16} />
            翻转闪卡复习
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="empty-state">
          <h3 style={{ margin: '0 0 8px', color: 'var(--ink-primary)' }}>生词本还是空的</h3>
          <p style={{ margin: '0 0 18px', fontSize: 14 }}>
            在绘本阅读或磨耳朵中，点单个单词或左右滑动选择词组/连词，即可听发音、看中文释义并一键收藏到这里！
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoToShelf}>
            去绘本书架开始阅读
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: 0, fontWeight: 700 }}>当前筛选条件下没有匹配的生词。</p>
        </div>
      ) : viewMode === 'list' ? (
        <div className="vocab-grid">
          {filtered.map((item) => (
            <article key={item.word} className={`vocab-card ${item.mastered ? 'mastered' : ''}`}>
              <div className="vocab-card-top">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 21 }}>{item.displayWord}</strong>
                    {item.phonetic && <span className="dict-phonetic">{item.phonetic}</span>}
                    {item.pos && <span className="dict-pos">{item.pos}</span>}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6, color: 'var(--ink-primary)' }}>
                    {item.meaningZh}
                  </div>
                </div>
                <button
                  type="button"
                  className="mini-action"
                  onClick={() => speak(item)}
                  aria-label={`朗读 ${item.displayWord}`}
                  title="点击发音"
                >
                  <Volume2 size={17} />
                </button>
              </div>

              {item.sourceSentence && (
                <div className="vocab-source">
                  <div>“{item.sourceSentence}”</div>
                  {item.sourceBookTitle && (
                    <div style={{ marginTop: 3, fontWeight: 700 }}>—— 出自《{item.sourceBookTitle}》</div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <button
                  type="button"
                  className={`control-chip ${item.mastered ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateEntry({
                      ...item,
                      mastered: !item.mastered,
                      reviewCount: (item.reviewCount || 0) + 1,
                    })
                  }
                >
                  {item.mastered ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                  {item.mastered ? '已掌握' : '标记已掌握'}
                </button>

                <button
                  type="button"
                  className="mini-action"
                  onClick={() => onDeleteEntry(item.word)}
                  title="移出生词本"
                  aria-label={`删除 ${item.displayWord}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* Flashcard Review Mode */
        activeCard && (
          <div className="flashcard-stage">
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-secondary)' }}>
              闪卡进度：{(cardIndex % filtered.length) + 1} / {filtered.length} · 点击卡片翻转查看释义
            </div>

            <div
              className="flashcard"
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
            >
              {!flipped ? (
                <>
                  <h2 className="flashcard-word">{activeCard.displayWord}</h2>
                  {activeCard.phonetic && (
                    <span className="dict-phonetic" style={{ fontSize: 16 }}>
                      {activeCard.phonetic}
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ marginTop: 22 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      speak(activeCard);
                    }}
                  >
                    <Volume2 size={18} />
                    听发音
                  </button>
                  <p style={{ marginTop: 22, fontSize: 13.5, color: 'var(--ink-muted)' }}>
                    <RotateCw size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                    轻点卡片背面查看中文意思和原句
                  </p>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--brand)', marginBottom: 6 }}>
                    {activeCard.displayWord} {activeCard.phonetic} {activeCard.pos}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, marginBottom: 16 }}>
                    {activeCard.meaningZh}
                  </div>
                  {activeCard.sourceSentence && (
                    <div className="vocab-source" style={{ maxWidth: 520, fontSize: 15 }}>
                      “{activeCard.sourceSentence}”
                    </div>
                  )}
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: 14 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleFlashcardResult(false)}
              >
                再练一次
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleFlashcardResult(true)}
              >
                <CheckCircle2 size={17} />
                我认识了！下一张
              </button>
            </div>
          </div>
        )
      )}

      {speechStatus.message && (speechStatus.state === 'synthesizing' || speechStatus.state === 'unavailable') && (
        <div
          className="toast"
          role="status"
          style={{ bottom: 28, cursor: 'pointer' }}
          onClick={() => audioPlayer.clearPhraseStatus()}
        >
          <Volume2 size={16} />
          <span>{speechStatus.message}</span>
        </div>
      )}
    </div>
  );
}
