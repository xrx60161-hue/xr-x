import React, { useState } from 'react';
import {
  Highlighter,
  Download,
  Trash2,
  Plus,
  BookOpen,
  Quote,
} from 'lucide-react';
import {
  AnnotationItem,
  MarkdownDocument,
  exportAnnotationsToMarkdown,
} from '../utils/markdownParser';

interface AnnotationsViewProps {
  documents: MarkdownDocument[];
  activeDoc: MarkdownDocument;
  annotations: AnnotationItem[];
  onAddAnnotation: (item: Omit<AnnotationItem, 'id' | 'createdAt'>) => void;
  onDeleteAnnotation: (id: string) => void;
  onJumpToDocument: (docId: string) => void;
}

export const AnnotationsView: React.FC<AnnotationsViewProps> = ({
  documents,
  activeDoc,
  annotations,
  onAddAnnotation,
  onDeleteAnnotation,
  onJumpToDocument,
}) => {
  const [selectedDocFilter, setSelectedDocFilter] = useState<string>('all');
  const [quoteInput, setQuoteInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [colorInput, setColorInput] =
    useState<AnnotationItem['color']>('amber');
  const [formError, setFormError] = useState<string | null>(null);

  const visibleAnnotations =
    selectedDocFilter === 'all'
      ? annotations
      : annotations.filter((a) => a.docId === selectedDocFilter);

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteInput.trim() && !noteInput.trim()) {
      setFormError('请至少填写一段原文摘录或一条阅读札记。');
      return;
    }
    setFormError(null);
    const targetDocId =
      selectedDocFilter === 'all' ? activeDoc.id : selectedDocFilter;

    onAddAnnotation({
      docId: targetDocId,
      quote: quoteInput.trim() || '（整章综合札记）',
      note: noteInput.trim(),
      color: colorInput,
      sectionHeading: '手动札记摘录',
    });
    setQuoteInput('');
    setNoteInput('');
  };

  const handleExportCurrentMarkdown = () => {
    const targetDoc =
      documents.find((d) => d.id === selectedDocFilter) || activeDoc;
    const mdText = exportAnnotationsToMarkdown(targetDoc, annotations);
    const blob = new Blob([mdText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${targetDoc.title}-阅读批注札记.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const colorAccentMap: Record<
    AnnotationItem['color'],
    { label: string; dot: string; cardBg: string }
  > = {
    amber: {
      label: '琥珀金',
      dot: 'bg-amber-600',
      cardBg:
        'bg-amber-950/[0.03] dark:bg-amber-950/20 border-amber-800/25 dark:border-amber-700/40',
    },
    terracotta: {
      label: '朱砂红',
      dot: 'bg-rose-700',
      cardBg:
        'bg-rose-950/[0.03] dark:bg-rose-950/20 border-rose-800/25 dark:border-rose-700/40',
    },
    emerald: {
      label: '松石绿',
      dot: 'bg-emerald-700',
      cardBg:
        'bg-emerald-950/[0.03] dark:bg-emerald-950/20 border-emerald-800/25 dark:border-emerald-700/40',
    },
    lapis: {
      label: '青金石',
      dot: 'bg-sky-700',
      cardBg:
        'bg-sky-950/[0.03] dark:bg-sky-950/20 border-sky-800/25 dark:border-sky-700/40',
    },
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-stone-300/80 dark:border-stone-800">
        <div>
          <div className="text-xs uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-2">
            MARGINALIA & READING NOTES · 划词摘录与批注档案
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
            读书札记与高亮批注中心
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-2">
            在阅读视图中用鼠标划选任意句子即可快速高亮批注，也可在此处统一整理并导出为独立的 <code className="font-mono-code">.md</code> 笔记文件。
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCurrentMarkdown}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-900 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>导出批注为 .md 文件</span>
        </button>
      </div>

      {/* Filter & Quick Add Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* New Annotation Form (5 cols) */}
        <form
          onSubmit={handleCreateNote}
          className="lg:col-span-5 p-6 rounded-2xl border border-stone-300/80 dark:border-stone-800 bg-white/80 dark:bg-stone-900/80 space-y-4"
        >
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Plus className="w-4 h-4 text-amber-800 dark:text-amber-400" />
            <span>新增《{activeDoc.title.slice(0, 14)}》读书札记</span>
          </div>

          <div>
            <label
              htmlFor="note-quote-input"
              className="block text-xs text-stone-500 dark:text-stone-400 mb-1"
            >
              原文金句摘录
            </label>
            <textarea
              id="note-quote-input"
              rows={3}
              value={quoteInput}
              onChange={(e) => setQuoteInput(e.target.value)}
              placeholder="粘贴或输入触动你的原文段落..."
              className="w-full p-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-700"
            />
          </div>

          <div>
            <label
              htmlFor="note-thought-input"
              className="block text-xs text-stone-500 dark:text-stone-400 mb-1"
            >
              批注思考与批语
            </label>
            <textarea
              id="note-thought-input"
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="记录你的批判性思考、灵感或跨学科联想..."
              className="w-full p-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-700"
            />
          </div>

          <div>
            <span className="block text-xs text-stone-500 dark:text-stone-400 mb-2">
              批注墨色标签
            </span>
            <div className="grid grid-cols-4 gap-2">
              {(
                Object.keys(colorAccentMap) as Array<AnnotationItem['color']>
              ).map((colorKey) => (
                <button
                  key={colorKey}
                  type="button"
                  onClick={() => setColorInput(colorKey)}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    colorInput === colorKey
                      ? 'border-amber-800 dark:border-amber-400 bg-stone-100 dark:bg-stone-800 font-semibold'
                      : 'border-stone-200 dark:border-stone-800 opacity-75 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${colorAccentMap[colorKey].dot}`}
                  />
                  <span>{colorAccentMap[colorKey].label}</span>
                </button>
              ))}
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-rose-700 dark:text-rose-400">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-950 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            保存至批注档案库
          </button>
        </form>

        {/* Annotations List (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-900">
              <button
                type="button"
                onClick={() => setSelectedDocFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedDocFilter === 'all'
                    ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                全部文稿 ({annotations.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedDocFilter(activeDoc.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedDocFilter === activeDoc.id
                    ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                仅当前文稿 (
                {annotations.filter((a) => a.docId === activeDoc.id).length})
              </button>
            </div>
          </div>

          {visibleAnnotations.length === 0 ? (
            <div className="p-12 rounded-2xl border border-stone-300/70 dark:border-stone-800 text-center space-y-2">
              <Highlighter className="w-8 h-8 mx-auto text-stone-400" />
              <div className="font-display text-lg font-semibold">
                暂无高亮摘录或批注
              </div>
              <p className="text-xs text-stone-500">
                在左侧表单直接记录你的第一条读书笔记，或在阅读正文中划词高亮。
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleAnnotations.map((item) => {
                const doc = documents.find((d) => d.id === item.docId);
                const styleInfo =
                  colorAccentMap[item.color] || colorAccentMap.amber;

                return (
                  <article
                    key={item.id}
                    className={`p-5 rounded-2xl border ${styleInfo.cardBg} transition-all space-y-3`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-medium text-stone-800 dark:text-stone-200 truncate">
                          《{doc?.title || '已归档文稿'}》
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {item.sectionHeading || '正文摘录'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.createdAt}</span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {doc && (
                          <button
                            type="button"
                            onClick={() => onJumpToDocument(doc.id)}
                            className="inline-flex items-center gap-1 text-amber-900 dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>阅读原文</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteAnnotation(item.id)}
                          aria-label="删除此条批注"
                          className="p-1 rounded hover:bg-stone-200/60 dark:hover:bg-stone-800 text-stone-400 hover:text-rose-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <blockquote className="font-serif-prose italic text-sm leading-relaxed text-stone-800 dark:text-stone-200 flex items-start gap-2.5">
                      <Quote className="w-4 h-4 text-amber-800/60 dark:text-amber-400/60 shrink-0 mt-1" />
                      <span>{item.quote}</span>
                    </blockquote>

                    {item.note && (
                      <div className="pt-2.5 border-t border-stone-200/70 dark:border-stone-800/70 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          札记：
                        </span>
                        {item.note}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
