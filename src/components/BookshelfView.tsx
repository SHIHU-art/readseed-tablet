import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Bookmark,
  Clock,
  Download,
  FolderUp,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AssetImage } from './AssetImage';
import {
  LEVEL_META,
  type BookRecord,
  type ReadingLevel,
  type ReadingProgress,
} from '../types/models';

interface BookshelfViewProps {
  books: BookRecord[];
  progressMap: Record<string, ReadingProgress>;
  vocabCount: number;
  onOpenBook: (book: BookRecord) => void;
  onDeleteBook: (book: BookRecord) => void;
  onExportBook: (book: BookRecord) => void;
  onTriggerImport: () => void;
  onDownloadSampleZip: () => void;
  onQuickTestSampleImport: () => void;
}

const LEVELS: Array<ReadingLevel | 'all'> = ['all', 1, 2, 3, 4];
const CATEGORIES = ['全部题材', '世界经典', '中国经典', '未来AI与宇宙', '热门冒险', '硬核科普'] as const;

export function BookshelfView({
  books,
  progressMap,
  vocabCount,
  onOpenBook,
  onDeleteBook,
  onExportBook,
  onTriggerImport,
  onDownloadSampleZip,
  onQuickTestSampleImport,
}: BookshelfViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<ReadingLevel | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('全部题材');
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    const progressList = Object.values(progressMap);
    const startedBooks = progressList.length;
    const completedBooks = progressList.filter((p) => p.completed).length;
    const totalSeconds = progressList.reduce((acc, p) => acc + (p.readingSeconds || 0), 0);
    const totalMinutes = Math.max(startedBooks > 0 ? 1 : 0, Math.round(totalSeconds / 60));
    return { startedBooks, completedBooks, totalMinutes };
  }, [progressMap]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((book) => {
      if (selectedLevel !== 'all' && book.level !== selectedLevel) return false;
      if (selectedCategory !== '全部题材' && book.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.titleZh.toLowerCase().includes(q) ||
        book.category.toLowerCase().includes(q)
      );
    });
  }, [books, selectedLevel, selectedCategory, query]);

  return (
    <div>
      {/* Growth Stats Strip */}
      <section className="stats-strip" aria-label="阅读成长统计">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#E6F4EC', color: '#2F6F4E' }}>
            <BookOpen size={22} />
          </div>
          <div>
            <div className="stat-value">
              {books.length} <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)' }}>本</span>
            </div>
            <div className="stat-label">本地书架绘本</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#FFF6DB', color: '#C68410' }}>
            <Award size={22} />
          </div>
          <div>
            <div className="stat-value">
              {stats.completedBooks} <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)' }}>本</span>
            </div>
            <div className="stat-label">已完成阅读</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#E6F0FA', color: '#2B6CB0' }}>
            <Bookmark size={22} />
          </div>
          <div>
            <div className="stat-value">
              {vocabCount} <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)' }}>词</span>
            </div>
            <div className="stat-label">生词本收藏</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#F6E9F5', color: '#8B3E86' }}>
            <Clock size={22} />
          </div>
          <div>
            <div className="stat-value">
              {stats.totalMinutes} <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)' }}>分钟</span>
            </div>
            <div className="stat-label">累计专注阅读</div>
          </div>
        </div>
      </section>

      {/* Level Filter + Search */}
      <div className="shelf-toolbar">
        <div className="level-pills" role="tablist" aria-label="分级筛选">
          {LEVELS.map((lvl) => {
            const count =
              lvl === 'all' ? books.length : books.filter((b) => b.level === lvl).length;
            return (
              <button
                key={lvl}
                type="button"
                role="tab"
                aria-selected={selectedLevel === lvl}
                className={`pill-btn ${selectedLevel === lvl ? 'active' : ''}`}
                onClick={() => setSelectedLevel(lvl)}
              >
                {lvl === 'all' ? `全部级别 (${count})` : `${LEVEL_META[lvl].shortLabel} (${count})`}
              </button>
            );
          })}
        </div>

        <label className="search-box">
          <Search size={17} color="#7e8f86" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索英文或中文书名..."
            aria-label="搜索绘本"
          />
        </label>
      </div>

      {/* Category Filter Strip */}
      <div className="category-strip" role="tablist" aria-label="题材筛选">
        {CATEGORIES.map((cat) => {
          const count =
            cat === '全部题材'
              ? books.filter((b) => selectedLevel === 'all' || b.level === selectedLevel).length
              : books.filter(
                  (b) => (selectedLevel === 'all' || b.level === selectedLevel) && b.category === cat
                ).length;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`cat-chip ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Book Grid */}
      {filteredBooks.length === 0 ? (
        <div className="empty-state">
          <p style={{ fontSize: 16, fontWeight: 700, margin: '0 0 8px' }}>当前筛选下还没有绘本</p>
          <p style={{ fontSize: 13.5, margin: '0 0 18px' }}>
            可以切换回“全部级别 / 全部题材”，或者通过右上角导入标准 .zip 分级绘本包。
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setSelectedLevel('all');
              setSelectedCategory('全部题材');
              setQuery('');
            }}
          >
            查看全部绘本
          </button>
        </div>
      ) : (
        <div className="book-grid">
          {filteredBooks.map((book) => {
            const meta = LEVEL_META[book.level];
            const progress = progressMap[book.id];
            const totalSentences = book.pages.reduce((sum, p) => sum + p.sentences.length, 0);
            const readSentenceNum =
              typeof progress?.currentSentenceIndex === 'number'
                ? Math.min(totalSentences, progress.currentSentenceIndex + 1)
                : progress?.currentPage
                  ? Math.min(totalSentences, progress.currentPage)
                  : 0;
            const percent = progress?.completed
              ? 100
              : readSentenceNum > 0
                ? Math.round((readSentenceNum / Math.max(1, totalSentences)) * 100)
                : 0;

            return (
              <article key={book.id} className="book-card">
                <div className="book-cover-wrap" onClick={() => onOpenBook(book)}>
                  <AssetImage
                    bookId={book.id}
                    assetPath={book.cover}
                    sceneVisual={book.pages[0]?.sceneVisual}
                    alt={book.title}
                  />
                  <span
                    className="level-tag"
                    style={{ background: meta.softBg, color: meta.color }}
                  >
                    {meta.shortLabel}
                  </span>
                  {book.pageCount >= 10 && !progress?.completed && (
                    <span className="cinema-tag">
                      <Sparkles size={12} /> {book.pageCount} 幕精装
                    </span>
                  )}
                  {progress?.completed && (
                    <span className="done-tag">
                      <Award size={13} /> 已读完
                    </span>
                  )}
                  {book.source === 'imported' && <span className="imported-tag">外部导入</span>}
                </div>

                <div className="book-body">
                  <h3 className="book-title-en">{book.title}</h3>
                  <p className="book-title-zh">
                    {book.titleZh} · {book.pageCount} 幕 / {totalSentences} 句
                  </p>
                  <p className="book-desc">{book.description}</p>

                  <div className="progress-row">
                    <div className="progress-meta">
                      <span>{book.gradeLabel}</span>
                      <span>
                        {progress?.completed
                          ? '100% 完成'
                          : readSentenceNum > 0
                            ? `已读到第 ${readSentenceNum}/${totalSentences} 句`
                            : '未开始'}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${percent}%` }} />
                    </div>
                  </div>

                  <div className="book-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => onOpenBook(book)}
                    >
                      <BookOpen size={16} />
                      {progress?.completed
                        ? '再读一遍'
                        : readSentenceNum > 0
                          ? '继续阅读'
                          : '开始阅读'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      title="导出为标准 .zip 绘本包"
                      aria-label={`导出 ${book.title} 为 zip`}
                      onClick={() => onExportBook(book)}
                    >
                      <Download size={16} />
                    </button>
                    {book.source === 'imported' && (
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-icon"
                        title="删除导入绘本"
                        aria-label={`删除 ${book.title}`}
                        onClick={() => onDeleteBook(book)}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Local-First .zip extension helper */}
      <section className="zip-helper-bar" aria-label="外部绘本扩展">
        <div className="zip-helper-text">
          <h3>支持无限扩展：本地 .zip 绘本包离线导入</h3>
          <p>
            无需联网或服务器，家长和老师可按 book.json + images/ + audio/ 规范打包新绘本并随时导入平板。
          </p>
        </div>
        <div className="zip-helper-actions">
          <button type="button" className="btn btn-secondary" onClick={onDownloadSampleZip}>
            <Download size={16} />
            下载示例 .zip 模板
          </button>
          <button type="button" className="btn btn-gold" onClick={onQuickTestSampleImport}>
            <Sparkles size={16} />
            一键导入示例包体验
          </button>
          <button type="button" className="btn btn-primary" onClick={onTriggerImport}>
            <FolderUp size={16} />
            选择本地 .zip 导入
          </button>
        </div>
      </section>
    </div>
  );
}
