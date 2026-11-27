import React, { useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Trash2,
  FileUp,
  Search,
  Clock,
  FileText,
  Download,
} from 'lucide-react';
import {
  MarkdownDocument,
  computeDocumentStats,
} from '../utils/markdownParser';

interface LibraryBookshelfViewProps {
  documents: MarkdownDocument[];
  activeDocId: string;
  onSelectDocument: (docId: string) => void;
  onToggleBookmark: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
  onOpenUploadModal: () => void;
  onQuickFileUpload: (file: File) => void;
}

export const LibraryBookshelfView: React.FC<LibraryBookshelfViewProps> = ({
  documents,
  activeDocId,
  onSelectDocument,
  onToggleBookmark,
  onDeleteDocument,
  onOpenUploadModal,
  onQuickFileUpload,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('全部');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [searchTitle, setSearchTitle] = useState('');
  const [isDraggingOverShelf, setIsDraggingOverShelf] = useState(false);

  const categories = [
    '全部',
    ...Array.from(new Set(documents.map((d) => d.category))),
  ];

  const filteredDocs = documents.filter((doc) => {
    if (filterCategory !== '全部' && doc.category !== filterCategory) {
      return false;
    }
    if (onlyBookmarked && !doc.isBookmarked) {
      return false;
    }
    if (searchTitle.trim()) {
      const q = searchTitle.trim().toLowerCase();
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleDownloadRawMd = (doc: MarkdownDocument, e: React.MouseEvent) => {
    e.stopPropagation();
    const blob = new Blob([doc.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName.endsWith('.md') ? doc.fileName : `${doc.fileName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOverShelf(true);
      }}
      onDragLeave={() => setIsDraggingOverShelf(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOverShelf(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onQuickFileUpload(file);
      }}
      className="max-w-6xl mx-auto px-6 py-10"
    >
      {/* Editorial Header & Dropzone Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-stone-300/80 dark:border-stone-800">
        <div>
          <div className="text-xs uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-2">
            PERSONAL MARKDOWN ARCHIVE · 典藏文库与本地手稿
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-balance">
            典藏书架与本地 Markdown 档案室
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-2 max-w-2xl">
            所有上传的 <code className="font-mono-code">.md</code> 文稿与阅读进度均安全保存在本地浏览器中。支持随时拖拽新文件至此页面直接导入阅读。
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenUploadModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-900 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <FileUp className="w-4 h-4" />
            <span>上传本地 .md 文件</span>
          </button>
        </div>
      </div>

      {isDraggingOverShelf && (
        <div className="my-6 p-8 rounded-2xl border-2 border-dashed border-amber-700 bg-amber-100/40 dark:bg-amber-950/40 text-center">
          <p className="font-display text-lg font-semibold text-amber-950 dark:text-amber-200">
            松开鼠标即可导入该 Markdown 文件并立即打开阅读
          </p>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="my-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-900">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterCategory === cat
                  ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyBookmarked((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              onlyBookmarked
                ? 'bg-amber-900 text-white dark:bg-amber-600'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>仅看星标收藏</span>
          </button>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTitle}
            onChange={(e) => setSearchTitle(e.target.value)}
            placeholder="检索书名、文件名或正文..."
            aria-label="检索书架文稿"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-800 bg-white/80 dark:bg-stone-900 text-xs focus:outline-none focus:ring-2 focus:ring-amber-700"
          />
        </div>
      </div>

      {/* Document Grid */}
      {filteredDocs.length === 0 ? (
        <div className="my-12 p-12 rounded-2xl border border-stone-300/70 dark:border-stone-800 text-center space-y-3">
          <FileText className="w-10 h-10 mx-auto text-stone-400" />
          <div className="font-display text-lg font-semibold">
            当前筛选条件下暂无匹配的 Markdown 文稿
          </div>
          <p className="text-xs text-stone-500">
            你可以重置筛选条件，或点击右上角上传本地 <code className="font-mono-code">.md</code> 文件。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredDocs.map((doc) => {
            const stats = computeDocumentStats(doc.content);
            const isCurrent = doc.id === activeDocId;

            return (
              <article
                key={doc.id}
                onClick={() => onSelectDocument(doc.id)}
                className={`group p-6 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  isCurrent
                    ? 'border-amber-800/70 dark:border-amber-500/70 bg-white dark:bg-stone-900 shadow-md'
                    : 'border-stone-300/80 dark:border-stone-800 bg-white/75 dark:bg-stone-900/60 hover:bg-white dark:hover:bg-stone-900 hover:border-stone-400 dark:hover:border-stone-700'
                }`}
              >
                <div>
                  {/* Unboxed metadata row */}
                  <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400 mb-2.5">
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-medium text-amber-900 dark:text-amber-400">
                        {doc.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-code truncate">{doc.fileName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{doc.updatedAt}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(doc.id);
                        }}
                        aria-label={doc.isBookmarked ? `取消收藏 ${doc.title}` : `收藏 ${doc.title}`}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          doc.isBookmarked
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                        }`}
                      >
                        <Bookmark
                          className="w-4 h-4"
                          fill={doc.isBookmarked ? 'currentColor' : 'none'}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleDownloadRawMd(doc, e)}
                        aria-label={`下载 ${doc.title} Markdown 原文件`}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>

                      {documents.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteDocument(doc.id);
                          }}
                          aria-label={`从书架移除 ${doc.title}`}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-700 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <h2 className="font-display font-bold text-xl group-hover:text-amber-900 dark:group-hover:text-amber-400 transition-colors text-balance">
                    {doc.title}
                  </h2>
                  {doc.subtitle && (
                    <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
                      {doc.subtitle}
                    </p>
                  )}

                  {/* Excerpt preview */}
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-3 line-clamp-2 leading-relaxed">
                    {doc.content
                      .replace(/---[\s\S]*?---/, '')
                      .replace(/[#>*_`~[\]()!-]/g, '')
                      .trim()
                      .slice(0, 140)}
                    …
                  </p>
                </div>

                {/* Footer metrics & progress bar */}
                <div className="mt-6 pt-4 border-t border-stone-200/80 dark:border-stone-800 flex items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400">
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      约 {stats.readingMinutes} 分钟
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{stats.totalWordEquivalents.toLocaleString()} 字词</span>
                    <span aria-hidden="true">·</span>
                    <span>{stats.headingCount} 章节</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="tabular-nums text-[11px]">
                      已读 {doc.progress}%
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-amber-900 dark:text-amber-400">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{isCurrent ? '正在阅读' : '展卷阅读'}</span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
