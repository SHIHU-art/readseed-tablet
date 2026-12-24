import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  FolderUp,
  RotateCw,
  Settings,
} from 'lucide-react';
import { BookshelfView } from './components/BookshelfView';
import { ReaderView } from './components/ReaderView';
import { SettingsView } from './components/SettingsView';
import { VocabularyView } from './components/VocabularyView';
import { createSampleImportZipBlob, seedBuiltinBooksIfNeeded } from './data/builtinBooks';
import {
  clearAllProgress,
  clearAllVocabulary,
  deleteBook,
  deleteVocabEntry,
  getAllBooks,
  getAllProgress,
  getAllVocabulary,
  saveProgress,
  saveVocabEntry,
} from './services/db';
import { loadPreferences, savePreferences } from './services/preferences';
import { exportBookAsZip, importBookZip, triggerBlobDownload } from './services/zipPackage';
import type { BookRecord, ReadingProgress, UserPreferences, VocabEntry } from './types/models';

type ActiveTab = 'shelf' | 'vocab' | 'settings';

export function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('shelf');
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, ReadingProgress>>({});
  const [vocabulary, setVocabulary] = useState<VocabEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [readingBook, setReadingBook] = useState<BookRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  const refreshLibrary = useCallback(async () => {
    const [allBooks, allProgress, allVocab] = await Promise.all([
      getAllBooks(),
      getAllProgress(),
      getAllVocabulary(),
    ]);
    setBooks(allBooks);
    setProgressMap(allProgress);
    setVocabulary(allVocab);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await seedBuiltinBooksIfNeeded();
      if (!active) return;
      await refreshLibrary();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshLibrary]);

  const savedWordsSet = useMemo(
    () => new Set(vocabulary.map((v) => v.word.toLowerCase())),
    [vocabulary]
  );

  const handleUpdatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  const handleSaveProgress = useCallback((progress: ReadingProgress) => {
    setProgressMap((prev) => ({ ...prev, [progress.bookId]: progress }));
    void saveProgress(progress);
  }, []);

  const handleToggleVocab = useCallback(
    (entry: VocabEntry) => {
      const key = entry.word.toLowerCase();
      const exists = savedWordsSet.has(key);
      if (exists) {
        setVocabulary((prev) => prev.filter((item) => item.word !== key));
        void deleteVocabEntry(key);
        showToast(`已从生词本移出 “${entry.displayWord}”`);
      } else {
        setVocabulary((prev) => [entry, ...prev.filter((item) => item.word !== key)]);
        void saveVocabEntry(entry);
        showToast(`已收藏生词 “${entry.displayWord}”`);
      }
    },
    [savedWordsSet, showToast]
  );

  const handleUpdateVocabEntry = useCallback((entry: VocabEntry) => {
    setVocabulary((prev) => prev.map((v) => (v.word === entry.word ? entry : v)));
    void saveVocabEntry(entry);
  }, []);

  const handleDeleteVocabEntry = useCallback(
    (word: string) => {
      const key = word.toLowerCase();
      setVocabulary((prev) => prev.filter((v) => v.word !== key));
      void deleteVocabEntry(key);
      showToast('已移出该生词');
    },
    [showToast]
  );

  const handleImportFile = async (file: File | Blob) => {
    try {
      const res = await importBookZip(file);
      await refreshLibrary();
      showToast(
        `成功导入《${res.book.title}》（${res.book.pageCount} 页${
          res.audioCount > 0 ? `，含 ${res.audioCount} 条音频` : '，将使用离线英语朗读'
        }）`
      );
      setActiveTab('shelf');
    } catch (err) {
      const message = err instanceof Error ? err.message : '导入失败，请检查 .zip 文件格式';
      showToast(`导入失败：${message}`);
    }
  };

  const handleDownloadSampleZip = async () => {
    try {
      const blob = await createSampleImportZipBlob();
      triggerBlobDownload(blob, 'story_005_tea_garden.zip');
      showToast('已下载示例绘本包 story_005_tea_garden.zip');
    } catch {
      showToast('生成示例绘本包失败');
    }
  };

  const handleQuickTestSampleImport = async () => {
    const blob = await createSampleImportZipBlob();
    await handleImportFile(blob);
  };

  const handleDeleteBook = async (book: BookRecord) => {
    if (book.source === 'builtin') return;
    if (!window.confirm(`确定要从本地书架删除《${book.title}》吗？`)) return;
    await deleteBook(book.id);
    await refreshLibrary();
    showToast(`已删除《${book.title}》`);
  };

  const handleExportBook = async (book: BookRecord) => {
    try {
      await exportBookAsZip(book);
      showToast(`已导出 ${book.id}.zip`);
    } catch {
      showToast('导出绘本包失败');
    }
  };

  const handleResetProgress = async () => {
    if (!window.confirm('确定要清空所有绘本的阅读进度和时长统计吗？')) return;
    await clearAllProgress();
    setProgressMap({});
    showToast('阅读进度已重置');
  };

  const handleClearVocabulary = async () => {
    if (!window.confirm('确定要清空生词本中的所有单词吗？')) return;
    await clearAllVocabulary();
    setVocabulary([]);
    showToast('生词本已清空');
  };

  if (readingBook) {
    return (
      <>
        <ReaderView
          book={readingBook}
          initialProgress={progressMap[readingBook.id]}
          preferences={preferences}
          savedWordsSet={savedWordsSet}
          onUpdatePreferences={handleUpdatePreferences}
          onSaveProgress={handleSaveProgress}
          onToggleVocab={handleToggleVocab}
          onExit={() => {
            setReadingBook(null);
            void refreshLibrary();
          }}
        />
        {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      </>
    );
  }

  return (
    <div className="app-shell">
      <div className="portrait-banner">
        <RotateCw size={15} />
        建议将平板横屏使用，享受左图右文沉浸式绘本阅读体验
      </div>

      {/* Hidden .zip file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".zip,application/zip"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleImportFile(file);
          }
          e.target.value = '';
        }}
      />

      {/* Global Top Bar */}
      <header className="topbar">
        <div className="brand-lockup">
          <img src="/favicon.svg" alt="ReadSeed" className="brand-logo" />
          <div>
            <div className="brand-title">ReadSeed 读籽</div>
            <div className="brand-sub">小学英语分级绘本阅读 · Local-First</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="主导航">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'shelf' ? 'active' : ''}`}
            onClick={() => setActiveTab('shelf')}
          >
            <BookOpen size={17} />
            绘本书架
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'vocab' ? 'active' : ''}`}
            onClick={() => setActiveTab('vocab')}
          >
            <Bookmark size={17} />
            生词本
            {vocabulary.length > 0 && <span className="nav-badge">{vocabulary.length}</span>}
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={17} />
            设置
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <FolderUp size={17} />
            导入绘本 (.zip)
          </button>
        </div>
      </header>

      <main className="main-content">
        {loading ? (
          <div className="empty-state">正在加载本地书架与离线词典...</div>
        ) : activeTab === 'shelf' ? (
          <BookshelfView
            books={books}
            progressMap={progressMap}
            vocabCount={vocabulary.length}
            onOpenBook={(book) => setReadingBook(book)}
            onDeleteBook={(book) => void handleDeleteBook(book)}
            onExportBook={(book) => void handleExportBook(book)}
            onTriggerImport={() => fileInputRef.current?.click()}
            onDownloadSampleZip={() => void handleDownloadSampleZip()}
            onQuickTestSampleImport={() => void handleQuickTestSampleImport()}
          />
        ) : activeTab === 'vocab' ? (
          <VocabularyView
            entries={vocabulary}
            preferences={preferences}
            onUpdateEntry={handleUpdateVocabEntry}
            onDeleteEntry={handleDeleteVocabEntry}
            onGoToShelf={() => setActiveTab('shelf')}
          />
        ) : (
          <SettingsView
            preferences={preferences}
            booksCount={books.length}
            vocabCount={vocabulary.length}
            onUpdatePreferences={handleUpdatePreferences}
            onTriggerImport={() => fileInputRef.current?.click()}
            onDownloadSampleZip={() => void handleDownloadSampleZip()}
            onResetProgress={() => void handleResetProgress()}
            onClearVocabulary={() => void handleClearVocabulary()}
          />
        )}
      </main>

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
