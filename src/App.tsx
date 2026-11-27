import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileUp,
  Search,
  SlidersHorizontal,
  ListTree,
  Highlighter,
  Maximize2,
  Minimize2,
  Bookmark,
  Download,
  Clock,
  FileCode2,
  ChevronRight,
  Plus,
  X,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import {
  MarkdownDocument,
  ReaderPreferences,
  AnnotationItem,
  ViewMode,
  parseMarkdownDocument,
  computeDocumentStats,
  searchMarkdownBlocks,
  exportAnnotationsToMarkdown,
} from './utils/markdownParser';
import {
  SAMPLE_DOCUMENTS,
  INITIAL_ANNOTATIONS,
} from './data/sampleDocuments';
import { MarkdownContentRenderer } from './components/MarkdownContentRenderer';
import { TypographyDrawer } from './components/TypographyDrawer';
import { UploadMarkdownModal } from './components/UploadMarkdownModal';
import { LibraryBookshelfView } from './components/LibraryBookshelfView';
import { AnnotationsView } from './components/AnnotationsView';

const STORAGE_KEY_DOCS = 'folio_md_documents_v1';
const STORAGE_KEY_PREFS = 'folio_md_preferences_v1';
const STORAGE_KEY_ANNOTATIONS = 'folio_md_annotations_v1';

const DEFAULT_PREFERENCES: ReaderPreferences = {
  theme: 'paper',
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.8,
  measure: 'standard',
  dropCap: true,
  bionicReading: false,
  paragraphSpacing: 'relaxed',
};

export default function App() {
  // 1. Documents state (persisted in localStorage)
  const [documents, setDocuments] = useState<MarkdownDocument[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DOCS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return SAMPLE_DOCUMENTS;
  });

  const [activeDocId, setActiveDocId] = useState<string>(
    () => documents[0]?.id || SAMPLE_DOCUMENTS[0].id
  );

  // 2. Reader preferences state
  const [preferences, setPreferences] = useState<ReaderPreferences>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PREFS);
      if (saved) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_PREFERENCES;
  });

  // 3. Annotations state
  const [annotations, setAnnotations] = useState<AnnotationItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ANNOTATIONS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_ANNOTATIONS;
  });

  // 4. UI navigation & panels state
  const [viewMode, setViewMode] = useState<ViewMode>('reader');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isTypographyOpen, setIsTypographyOpen] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedBlockIndex, setHighlightedBlockIndex] = useState<
    number | null
  >(null);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [scrollProgress, setScrollProgress] = useState<number>(0);

  // Text selection popover state for highlighting sentences in the article
  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [quickNoteDraft, setQuickNoteDraft] = useState<string>('');
  const [quickNoteColor, setQuickNoteColor] =
    useState<AnnotationItem['color']>('amber');
  const [isDraggingFileOverReader, setIsDraggingFileOverReader] =
    useState(false);

  const quickFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync dark mode class on <html> for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const rootEl = document.documentElement;
    if (preferences.theme === 'night') {
      rootEl.classList.add('dark');
    } else {
      rootEl.classList.remove('dark');
    }
  }, [preferences.theme]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DOCS, JSON.stringify(documents));
    } catch {
      // ignore
    }
  }, [documents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_ANNOTATIONS,
        JSON.stringify(annotations)
      );
    } catch {
      // ignore
    }
  }, [annotations]);

  const activeDoc = useMemo(
    () =>
      documents.find((d) => d.id === activeDocId) ||
      documents[0] ||
      SAMPLE_DOCUMENTS[0],
    [documents, activeDocId]
  );

  const parsedDoc = useMemo(
    () => parseMarkdownDocument(activeDoc.content),
    [activeDoc.content]
  );

  const docStats = useMemo(
    () => computeDocumentStats(activeDoc.content),
    [activeDoc.content]
  );

  const searchMatches = useMemo(
    () => searchMarkdownBlocks(parsedDoc.blocks, searchQuery),
    [parsedDoc.blocks, searchQuery]
  );

  const activeDocAnnotations = useMemo(
    () => annotations.filter((a) => a.docId === activeDoc.id),
    [annotations, activeDoc.id]
  );

  // Track window scroll to update reading progress bar and active TOC heading
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct =
        docHeight > 0
          ? Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100)))
          : 100;
      setScrollProgress(pct);

      // Find current visible heading
      if (parsedDoc.toc.length > 0) {
        let currentId = parsedDoc.toc[0].id;
        for (const item of parsedDoc.toc) {
          const el = document.getElementById(item.id);
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= 160) {
              currentId = item.id;
            }
          }
        }
        setActiveHeadingId(currentId);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [parsedDoc.toc]);

  // Listen for text selection inside reader article to offer quick highlight annotation
  const handleArticleMouseUp = () => {
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : '';
    if (text.length >= 6 && text.length <= 450) {
      setSelectedQuote(text);
    }
  };

  const handleSaveQuickSelectionAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuote.trim()) return;
    const currentTocTitle =
      parsedDoc.toc.find((t) => t.id === activeHeadingId)?.text || '正文摘录';

    const newItem: AnnotationItem = {
      id: `ann-${Date.now()}`,
      docId: activeDoc.id,
      quote: selectedQuote.trim(),
      note: quickNoteDraft.trim(),
      color: quickNoteColor,
      sectionHeading: currentTocTitle,
      createdAt: new Date().toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setAnnotations((prev) => [newItem, ...prev]);
    setSelectedQuote('');
    setQuickNoteDraft('');
  };

  // Directly import an uploaded .md File object
  const handleQuickFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawContent = String(ev.target?.result || '');
      if (!rawContent.trim()) return;
      const parsed = parseMarkdownDocument(rawContent);
      const cleanFileTitle = file.name.replace(/\.(md|markdown|txt|mdx)$/i, '');
      const title =
        parsed.meta.title ||
        (parsed.inferredTitle !== '未命名文稿'
          ? parsed.inferredTitle
          : cleanFileTitle);

      const newDoc: MarkdownDocument = {
        id: `doc-upload-${Date.now()}`,
        title,
        subtitle: parsed.meta.subtitle,
        author: parsed.meta.author || '本地手稿导入',
        category: parsed.meta.category || '本地导入',
        fileName: file.name,
        content: rawContent,
        updatedAt: new Date().toISOString().slice(0, 10),
        progress: 0,
        isBookmarked: false,
        isUploaded: true,
      };
      setDocuments((prev) => [newDoc, ...prev]);
      setActiveDocId(newDoc.id);
      setViewMode('reader');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleImportFromModal = (payload: {
    title: string;
    category: string;
    fileName: string;
    content: string;
  }) => {
    const parsed = parseMarkdownDocument(payload.content);
    const newDoc: MarkdownDocument = {
      id: `doc-modal-${Date.now()}`,
      title: payload.title,
      subtitle: parsed.meta.subtitle,
      author: parsed.meta.author || '本地导入手稿',
      category: payload.category,
      fileName: payload.fileName,
      content: payload.content,
      updatedAt: new Date().toISOString().slice(0, 10),
      progress: 0,
      isBookmarked: false,
      isUploaded: true,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    setActiveDocId(newDoc.id);
    setViewMode('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateActiveContent = (newMarkdown: string) => {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === activeDoc.id
          ? {
              ...doc,
              content: newMarkdown,
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : doc
      )
    );
  };

  const handleToggleBookmark = (docId: string) => {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === docId ? { ...doc, isBookmarked: !doc.isBookmarked } : doc
      )
    );
  };

  const handleDeleteDocument = (docId: string) => {
    setDocuments((prev) => {
      const remaining = prev.filter((d) => d.id !== docId);
      if (remaining.length > 0 && activeDocId === docId) {
        setActiveDocId(remaining[0].id);
      }
      return remaining.length > 0 ? remaining : SAMPLE_DOCUMENTS;
    });
  };

  const handleScrollToHeading = (headingId: string) => {
    setActiveHeadingId(headingId);
    const el = document.getElementById(headingId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleScrollToBlock = (blockIndex: number) => {
    setHighlightedBlockIndex(blockIndex);
    const el = document.querySelector(`[data-block-index="${blockIndex}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setTimeout(() => {
      setHighlightedBlockIndex((prev) => (prev === blockIndex ? null : prev));
    }, 3000);
  };

  const handleDownloadActiveMarkdown = () => {
    const blob = new Blob([activeDoc.content], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeDoc.fileName.endsWith('.md')
      ? activeDoc.fileName
      : `${activeDoc.fileName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Theme canvas classes
  const themeCanvasClasses: Record<ReaderPreferences['theme'], string> = {
    paper: 'bg-[#FBF9F5] text-[#1C1917]',
    gallery: 'bg-white text-stone-950',
    sepia: 'bg-[#F3EAD8] text-[#2C221E]',
    night: 'bg-[#121316] text-[#E6E2DC]',
  };

  const measureWidthClasses: Record<ReaderPreferences['measure'], string> = {
    narrow: 'max-w-[620px]',
    standard: 'max-w-[720px]',
    wide: 'max-w-[880px]',
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        themeCanvasClasses[preferences.theme]
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFileOverReader(true);
      }}
      onDragLeave={() => setIsDraggingFileOverReader(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFileOverReader(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleQuickFileUpload(file);
      }}
    >
      {/* Thin Top Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-stone-200/50 dark:bg-stone-800/60">
        <div
          className="h-full bg-amber-800 dark:bg-amber-500 transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Hidden quick file input for direct upload */}
      <input
        ref={quickFileInputRef}
        type="file"
        accept=".md,.markdown,.txt,.mdx,text/markdown,text/plain"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleQuickFileUpload(file);
          e.target.value = '';
        }}
        className="hidden"
        aria-label="快速上传本地 Markdown 文件"
      />

      {/* Global Top Bar Contract: 3 zones separated by gap-8 */}
      {!isZenMode && (
        <header className="sticky top-0 z-40 flex items-center justify-between gap-8 px-6 py-3.5 border-b border-stone-300/75 dark:border-stone-800/85 bg-[#FBF9F5]/90 dark:bg-[#121316]/90 backdrop-blur-md">
          {/* Zone 1: Single text element Brand wordmark */}
          <a
            href="#reader"
            onClick={(e) => {
              e.preventDefault();
              setViewMode('reader');
            }}
            className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            墨阅 Folio
          </a>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav
            aria-label="主导航"
            className="flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-400 overflow-x-auto"
          >
            <a
              href="#reader"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('reader');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'reader'
                  ? 'text-stone-950 dark:text-stone-100 underline decoration-amber-800 dark:decoration-amber-400 decoration-2 underline-offset-8 font-semibold'
                  : 'hover:text-stone-950 dark:hover:text-stone-100'
              }`}
            >
              沉浸阅读
            </a>
            <a
              href="#split"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('split');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'split'
                  ? 'text-stone-950 dark:text-stone-100 underline decoration-amber-800 dark:decoration-amber-400 decoration-2 underline-offset-8 font-semibold'
                  : 'hover:text-stone-950 dark:hover:text-stone-100'
              }`}
            >
              双栏编辑
            </a>
            <a
              href="#library"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('library');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'library'
                  ? 'text-stone-950 dark:text-stone-100 underline decoration-amber-800 dark:decoration-amber-400 decoration-2 underline-offset-8 font-semibold'
                  : 'hover:text-stone-950 dark:hover:text-stone-100'
              }`}
            >
              典藏书架
            </a>
            <a
              href="#annotations"
              onClick={(e) => {
                e.preventDefault();
                setViewMode('annotations');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'annotations'
                  ? 'text-stone-950 dark:text-stone-100 underline decoration-amber-800 dark:decoration-amber-400 decoration-2 underline-offset-8 font-semibold'
                  : 'hover:text-stone-950 dark:hover:text-stone-100'
              }`}
            >
              批注札记
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-amber-900 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>上传 MD 文件</span>
            </button>
          </div>
        </header>
      )}

      {/* Drag & Drop Global Overlay Feedback */}
      {isDraggingFileOverReader && (
        <div className="fixed inset-4 z-50 rounded-3xl border-2 border-dashed border-amber-700 bg-amber-950/75 text-amber-50 backdrop-blur-xs flex flex-col items-center justify-center p-8 pointer-events-none">
          <FileUp className="w-12 h-12 mb-3 text-amber-300" />
          <div className="font-display text-2xl font-bold">
            松开鼠标即可导入并阅读该 Markdown (.md) 文件
          </div>
          <p className="text-sm text-amber-200/80 mt-1">
            系统将自动提取章节目录树、计算字数并开启沉浸式排版
          </p>
        </div>
      )}

      {/* VIEW 1: LIBRARY BOOKSHELF */}
      {viewMode === 'library' && (
        <LibraryBookshelfView
          documents={documents}
          activeDocId={activeDoc.id}
          onSelectDocument={(docId) => {
            setActiveDocId(docId);
            setViewMode('reader');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onToggleBookmark={handleToggleBookmark}
          onDeleteDocument={handleDeleteDocument}
          onOpenUploadModal={() => setIsUploadModalOpen(true)}
          onQuickFileUpload={handleQuickFileUpload}
        />
      )}

      {/* VIEW 2: ANNOTATIONS & NOTES */}
      {viewMode === 'annotations' && (
        <AnnotationsView
          documents={documents}
          activeDoc={activeDoc}
          annotations={annotations}
          onAddAnnotation={(newNote) => {
            const item: AnnotationItem = {
              ...newNote,
              id: `ann-${Date.now()}`,
              createdAt: new Date().toLocaleString('zh-CN', {
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
            setAnnotations((prev) => [item, ...prev]);
          }}
          onDeleteAnnotation={(id) =>
            setAnnotations((prev) => prev.filter((a) => a.id !== id))
          }
          onJumpToDocument={(docId) => {
            setActiveDocId(docId);
            setViewMode('reader');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* VIEW 3 & 4: READER OR SPLIT EDITOR WORKSPACE */}
      {(viewMode === 'reader' || viewMode === 'split') && (
        <div>
          {/* Workspace Secondary Utility Bar */}
          <div className="border-b border-stone-200/80 dark:border-stone-800/80 px-6 py-2.5 bg-stone-200/35 dark:bg-stone-900/50">
            <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
              {/* Left: Document Switcher & Quick Local File Upload */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label
                  htmlFor="active-doc-select"
                  className="text-stone-500 dark:text-stone-400 font-medium whitespace-nowrap shrink-0"
                >
                  当前手稿：
                </label>
                <select
                  id="active-doc-select"
                  value={activeDoc.id}
                  onChange={(e) => {
                    setActiveDocId(e.target.value);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="切换当前阅读的 Markdown 文稿"
                  className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white/90 dark:bg-stone-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-700 cursor-pointer max-w-[260px] truncate"
                >
                  {documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title} ({doc.fileName})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => quickFileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white/75 dark:bg-stone-900 hover:bg-white dark:hover:bg-stone-800 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileUp className="w-3.5 h-3.5 text-amber-800 dark:text-amber-400" />
                  <span>直接选择本地 .md 文件</span>
                </button>
              </div>

              {/* Right: Search Input, Typography Settings Button, Bookmark, Export, Zen Toggle */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* In-Document Full-Text Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="全文搜索关键词..."
                    aria-label="全文搜索关键词"
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white/90 dark:bg-stone-900 text-xs w-44 sm:w-56 focus:outline-none focus:ring-2 focus:ring-amber-700"
                  />
                </div>

                {/* Typography Controls Popover Trigger */}
                <button
                  type="button"
                  onClick={() => setIsTypographyOpen((prev) => !prev)}
                  aria-expanded={isTypographyOpen}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isTypographyOpen
                      ? 'border-amber-800 bg-amber-900 text-white dark:bg-amber-600 dark:border-amber-500'
                      : 'border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-stone-900 hover:bg-white dark:hover:bg-stone-800'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>排版与护眼</span>
                </button>

                {/* Bookmark Toggle */}
                <button
                  type="button"
                  onClick={() => handleToggleBookmark(activeDoc.id)}
                  aria-label={
                    activeDoc.isBookmarked ? '取消收藏本文稿' : '收藏本文稿'
                  }
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeDoc.isBookmarked
                      ? 'border-amber-700/60 bg-amber-500/10 text-amber-900 dark:text-amber-300'
                      : 'border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-stone-900 hover:bg-white'
                  }`}
                >
                  <Bookmark
                    className="w-3.5 h-3.5"
                    fill={activeDoc.isBookmarked ? 'currentColor' : 'none'}
                  />
                  <span>{activeDoc.isBookmarked ? '已收藏' : '收藏'}</span>
                </button>

                {/* Download .md */}
                <button
                  type="button"
                  onClick={handleDownloadActiveMarkdown}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-stone-900 hover:bg-white dark:hover:bg-stone-800 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>下载 .md</span>
                </button>

                {/* Zen Mode Toggle */}
                <button
                  type="button"
                  onClick={() => setIsZenMode((prev) => !prev)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isZenMode
                      ? 'border-amber-800 bg-amber-900 text-white'
                      : 'border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-stone-900 hover:bg-white'
                  }`}
                >
                  {isZenMode ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>退出专注</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>专注模式</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Floating Typography Drawer when open */}
          {isTypographyOpen && (
            <div className="max-w-[1400px] mx-auto px-6 pt-4">
              <div className="max-w-lg ml-auto">
                <TypographyDrawer
                  preferences={preferences}
                  onUpdate={(partial) =>
                    setPreferences((prev) => ({ ...prev, ...partial }))
                  }
                  onReset={() => setPreferences(DEFAULT_PREFERENCES)}
                />
              </div>
            </div>
          )}

          {/* Search Results Ribbon when searchQuery is non-empty */}
          {searchQuery.trim() !== '' && (
            <div className="max-w-[1400px] mx-auto px-6 pt-4">
              <div className="p-4 rounded-2xl border border-amber-700/40 bg-amber-500/10 dark:bg-amber-950/30 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    全文检索「{searchQuery}」：共找到 {searchMatches.length} 处匹配段落
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    清除搜索
                  </button>
                </div>
                {searchMatches.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 max-h-44 overflow-y-auto">
                    {searchMatches.map((m, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleScrollToBlock(m.blockIndex)}
                        className="p-2.5 rounded-xl border border-stone-300/70 dark:border-stone-800 bg-white/80 dark:bg-stone-900/80 hover:border-amber-700 text-left text-xs transition-colors cursor-pointer"
                      >
                        <div className="font-semibold text-amber-900 dark:text-amber-400 truncate">
                          {m.headingText}
                        </div>
                        <div className="text-stone-600 dark:text-stone-400 line-clamp-2 mt-0.5">
                          {m.snippet}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MAIN WORKSPACE LAYOUT */}
          {viewMode === 'split' ? (
            /* Split Live Markdown Editor + Real-time Preview */
            <main className="max-w-[1440px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              {/* Left Column: Live Markdown Source Editor */}
              <section className="rounded-2xl border border-stone-300 dark:border-stone-800 bg-white/85 dark:bg-stone-900/90 overflow-hidden sticky top-20">
                <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-stone-100/80 dark:bg-stone-950/60 text-xs">
                  <div className="flex items-center gap-2 font-semibold">
                    <FileCode2 className="w-4 h-4 text-amber-800 dark:text-amber-400" />
                    <span>Markdown 实时源码编辑器 ({activeDoc.fileName})</span>
                  </div>
                  <span className="font-mono-code tabular-nums text-stone-500">
                    {docStats.totalWordEquivalents.toLocaleString()} 字词 · 约{' '}
                    {docStats.readingMinutes} 分钟读完
                  </span>
                </div>
                <textarea
                  value={activeDoc.content}
                  onChange={(e) => handleUpdateActiveContent(e.target.value)}
                  aria-label="Markdown 源码编辑器"
                  rows={26}
                  className="w-full p-5 bg-transparent font-mono-code text-sm leading-relaxed focus:outline-none resize-y"
                />
              </section>

              {/* Right Column: Real-Time Editorial Preview */}
              <section className="p-8 sm:p-10 rounded-2xl border border-stone-300/80 dark:border-stone-800 bg-white/60 dark:bg-stone-900/40">
                <div className="text-xs uppercase tracking-widest text-stone-400 mb-4">
                  LIVE EDITORIAL PREVIEW · 实时出版级排版预览
                </div>
                <MarkdownContentRenderer
                  blocks={parsedDoc.blocks}
                  preferences={preferences}
                  searchQuery={searchQuery}
                  highlightedBlockIndex={highlightedBlockIndex}
                  annotations={activeDocAnnotations}
                />
              </section>
            </main>
          ) : (
            /* 3-Column Editorial Reading Architecture */
            <div className="max-w-[1440px] mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT SIDEBAR: Table of Contents & Document Telemetry (3 cols) */}
              {!isZenMode && (
                <aside
                  aria-label="章节大纲与文档信息"
                  className="lg:col-span-3 lg:sticky lg:top-20 space-y-6 order-2 lg:order-1"
                >
                  {/* TOC Card */}
                  <div className="p-5 rounded-2xl border border-stone-300/75 dark:border-stone-800/90 bg-white/55 dark:bg-stone-900/50 space-y-3">
                    <div className="flex items-center justify-between pb-2.5 border-b border-stone-200/80 dark:border-stone-800">
                      <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-stone-500 dark:text-stone-400">
                        <ListTree className="w-3.5 h-3.5 text-amber-800 dark:text-amber-400" />
                        <span>目录大纲 ({parsedDoc.toc.length})</span>
                      </div>
                      <span className="text-xs font-mono-code tabular-nums text-stone-500">
                        {scrollProgress}%
                      </span>
                    </div>

                    {parsedDoc.toc.length === 0 ? (
                      <p className="text-xs text-stone-500 py-2">
                        当前文稿未包含 # 标题层级
                      </p>
                    ) : (
                      <nav
                        aria-label="文章章节目录"
                        className="space-y-1 max-h-[52vh] overflow-y-auto pr-1"
                      >
                        {parsedDoc.toc.map((item) => {
                          const isActive = activeHeadingId === item.id;
                          const indentClass =
                            item.level === 1
                              ? 'pl-2 font-semibold'
                              : item.level === 2
                              ? 'pl-4'
                              : item.level === 3
                              ? 'pl-7 text-[11px]'
                              : 'pl-9 text-[11px]';

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleScrollToHeading(item.id)}
                              className={`w-full text-left py-1.5 pr-2 rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${indentClass} ${
                                isActive
                                  ? 'bg-amber-900/10 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 font-semibold'
                                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100 hover:bg-stone-200/40 dark:hover:bg-stone-800/50'
                              }`}
                            >
                              <ChevronRight
                                className={`w-3 h-3 shrink-0 transition-transform ${
                                  isActive
                                    ? 'text-amber-800 dark:text-amber-400 translate-x-0.5'
                                    : 'opacity-30'
                                }`}
                              />
                              <span className="truncate">{item.text}</span>
                            </button>
                          );
                        })}
                      </nav>
                    )}
                  </div>

                  {/* Document Statistics Card */}
                  <div className="p-5 rounded-2xl border border-stone-300/75 dark:border-stone-800/90 bg-white/55 dark:bg-stone-900/50 space-y-3">
                    <div className="text-xs font-semibold tracking-wider uppercase text-stone-500 dark:text-stone-400 pb-2 border-b border-stone-200/80 dark:border-stone-800">
                      手稿档案规格 · Metrics
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                      <div>
                        <dt className="text-stone-500 dark:text-stone-400">
                          总字词量
                        </dt>
                        <dd className="font-semibold text-base mt-0.5">
                          {docStats.totalWordEquivalents.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500 dark:text-stone-400">
                          预计阅读
                        </dt>
                        <dd className="font-semibold text-base mt-0.5">
                          {docStats.readingMinutes} 分钟
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500 dark:text-stone-400">
                          中文字符
                        </dt>
                        <dd className="font-medium mt-0.5">
                          {docStats.cjkChars.toLocaleString()} 字
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone-500 dark:text-stone-400">
                          段落 / 代码块
                        </dt>
                        <dd className="font-medium mt-0.5">
                          {docStats.paragraphCount} 段 / {docStats.codeBlockCount} 处
                        </dd>
                      </div>
                    </dl>
                  </div>
                </aside>
              )}

              {/* CENTER CANVAS: Editorial Monograph Reading Column */}
              <main
                onMouseUp={handleArticleMouseUp}
                className={`${
                  isZenMode ? 'lg:col-span-12' : 'lg:col-span-6'
                } order-1 lg:order-2`}
              >
                <article
                  className={`mx-auto ${
                    measureWidthClasses[preferences.measure]
                  }`}
                >
                  {/* Editorial Masthead Metadata Header (Unboxed clean metadata) */}
                  <header className="mb-10 pb-8 border-b border-stone-300/90 dark:border-stone-800">
                    <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-3">
                      <span className="font-semibold text-amber-900 dark:text-amber-400">
                        {activeDoc.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-code lowercase">
                        {activeDoc.fileName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />约{' '}
                        {docStats.readingMinutes} 分钟阅读
                      </span>
                    </div>

                    <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-[34px] tracking-tight leading-[1.28] text-balance">
                      {activeDoc.title}
                    </h1>

                    {activeDoc.subtitle && (
                      <p className="font-serif-prose text-base sm:text-lg text-stone-600 dark:text-stone-400 mt-3 leading-relaxed">
                        {activeDoc.subtitle}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4 mt-5 pt-4 border-t border-stone-200/70 dark:border-stone-800/70 text-xs text-stone-500 dark:text-stone-400">
                      <div className="flex items-center gap-2">
                        <span>
                          著者 / 来源：
                          <strong className="font-medium text-stone-800 dark:text-stone-200">
                            {parsedDoc.meta.author ||
                              activeDoc.author ||
                              '佚名手稿'}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          修订于 {activeDoc.updatedAt}
                        </span>
                      </div>

                      <span className="text-[11px] text-amber-900/80 dark:text-amber-400/80 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        划选正文任意句子即可添加高亮批注
                      </span>
                    </div>
                  </header>

                  {/* Quick Text Selection Highlight Drawer when user selects text */}
                  {selectedQuote && (
                    <form
                      onSubmit={handleSaveQuickSelectionAnnotation}
                      className="mb-8 p-4 rounded-2xl border-2 border-amber-700/70 bg-amber-50/95 dark:bg-stone-900 shadow-lg space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-amber-950 dark:text-amber-300">
                        <div className="flex items-center gap-1.5">
                          <Highlighter className="w-4 h-4" />
                          <span>已划选原文段落 · 添加高亮读书札记</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedQuote('')}
                          aria-label="取消划词批注"
                          className="p-1 rounded hover:bg-amber-200/50 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <blockquote className="text-xs font-serif-prose italic text-stone-700 dark:text-stone-300 line-clamp-3 bg-white/70 dark:bg-stone-950/60 p-2.5 rounded-lg border border-amber-800/20">
                        “{selectedQuote}”
                      </blockquote>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={quickNoteDraft}
                          onChange={(e) => setQuickNoteDraft(e.target.value)}
                          placeholder="输入你对这段话的批注思考（可选）..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 text-xs focus:outline-none focus:ring-2 focus:ring-amber-700"
                        />
                        <div className="flex items-center gap-1.5">
                          {(
                            ['amber', 'emerald', 'terracotta', 'lapis'] as const
                          ).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setQuickNoteColor(c)}
                              aria-label={`选择 ${c} 高亮色`}
                              className={`w-5 h-5 rounded-full cursor-pointer ${
                                c === 'amber'
                                  ? 'bg-amber-500'
                                  : c === 'emerald'
                                  ? 'bg-emerald-600'
                                  : c === 'terracotta'
                                  ? 'bg-rose-600'
                                  : 'bg-sky-600'
                              } ${
                                quickNoteColor === c
                                  ? 'ring-2 ring-offset-2 ring-stone-900 dark:ring-white'
                                  : 'opacity-60'
                              }`}
                            />
                          ))}
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded-lg bg-amber-900 hover:bg-amber-800 text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                          >
                            保存批注
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Rendered Markdown Body */}
                  <MarkdownContentRenderer
                    blocks={parsedDoc.blocks}
                    preferences={preferences}
                    searchQuery={searchQuery}
                    highlightedBlockIndex={highlightedBlockIndex}
                    annotations={activeDocAnnotations}
                    omitLeadingH1={true}
                  />

                  {/* End-of-Article Colophon & Next Manuscript Action */}
                  <footer className="mt-16 pt-8 border-t border-stone-300/80 dark:border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400">
                    <div>
                      <span>全篇完 · 共 {docStats.totalWordEquivalents} 字词</span>
                      <span className="mx-2" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        已记录 {activeDocAnnotations.length} 条随文批注
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setViewMode('library')}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 font-medium text-stone-800 dark:text-stone-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>返回典藏书架</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(true)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-900 hover:bg-amber-800 dark:bg-amber-600 text-white font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>上传新 MD 文件</span>
                      </button>
                    </div>
                  </footer>
                </article>
              </main>

              {/* RIGHT SIDEBAR: Marginalia & Study Notes Rail (3 cols) */}
              {!isZenMode && (
                <aside
                  aria-label="随文批注与摘录边栏"
                  className="lg:col-span-3 lg:sticky lg:top-20 space-y-6 order-3"
                >
                  <div className="p-5 rounded-2xl border border-stone-300/75 dark:border-stone-800/90 bg-white/55 dark:bg-stone-900/50 space-y-4">
                    <div className="flex items-center justify-between pb-2.5 border-b border-stone-200/80 dark:border-stone-800">
                      <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-stone-500 dark:text-stone-400">
                        <Highlighter className="w-3.5 h-3.5 text-amber-800 dark:text-amber-400" />
                        <span>随文批注 ({activeDocAnnotations.length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setViewMode('annotations')}
                        className="text-xs text-amber-900 dark:text-amber-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>管理全部</span>
                      </button>
                    </div>

                    {activeDocAnnotations.length === 0 ? (
                      <div className="py-6 text-center space-y-2">
                        <p className="text-xs text-stone-500 leading-relaxed">
                          用鼠标在正文中 **划选任意句子**，即可在此处生成随文批注卡片。
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQuote(
                              '排版之于文字，恰如建筑之于光线；好的版式从不喧宾夺主。'
                            )
                          }
                          className="text-xs text-amber-900 dark:text-amber-400 underline cursor-pointer"
                        >
                          试一试快速添加示例批注
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[58vh] overflow-y-auto pr-1">
                        {activeDocAnnotations.map((note) => (
                          <div
                            key={note.id}
                            className="p-3.5 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white/80 dark:bg-stone-950/60 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between text-[11px] text-stone-400">
                              <span className="truncate font-medium text-amber-900 dark:text-amber-400">
                                {note.sectionHeading || '正文摘录'}
                              </span>
                              <span className="tabular-nums shrink-0">
                                {note.createdAt}
                              </span>
                            </div>
                            <blockquote className="font-serif-prose italic text-stone-700 dark:text-stone-300 line-clamp-3">
                              “{note.quote}”
                            </blockquote>
                            {note.note && (
                              <p className="text-stone-600 dark:text-stone-400 pt-1.5 border-t border-stone-200/60 dark:border-stone-800/60">
                                {note.note}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {activeDocAnnotations.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const mdOut = exportAnnotationsToMarkdown(
                            activeDoc,
                            annotations
                          );
                          const blob = new Blob([mdOut], {
                            type: 'text/markdown;charset=utf-8',
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${activeDoc.title}-批注笔记.md`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="w-full py-2 px-3 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>导出本文批注 (.md)</span>
                      </button>
                    )}
                  </div>
                </aside>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upload & Paste Markdown Modal */}
      <UploadMarkdownModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onImportDocument={handleImportFromModal}
      />
    </div>
  );
}
