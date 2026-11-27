import React, { useState, useRef } from 'react';
import {
  FileUp,
  ClipboardPaste,
  X,
  FileText,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface UploadMarkdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportDocument: (payload: {
    title: string;
    category: string;
    fileName: string;
    content: string;
  }) => void;
}

export const UploadMarkdownModal: React.FC<UploadMarkdownModalProps> = ({
  isOpen,
  onClose,
  onImportDocument,
}) => {
  const [activeTab, setActiveTab] = useState<'file' | 'paste'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('本地导入');
  const [fileName, setFileName] = useState('');
  const [content, setContent] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const processSelectedFile = (file: File) => {
    setErrorMsg(null);
    const validExts = ['.md', '.markdown', '.txt', '.mdx'];
    const lowerName = file.name.toLowerCase();
    const isAllowed =
      validExts.some((ext) => lowerName.endsWith(ext)) ||
      file.type.startsWith('text/');

    if (!isAllowed) {
      setErrorMsg('请上传 .md、.markdown 或 .txt 文本格式的文件。');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawText = String(event.target?.result || '');
      if (!rawText.trim()) {
        setErrorMsg('所选文件内容为空，请检查后重新上传。');
        return;
      }
      setFileName(file.name);
      setContent(rawText);
      const firstH1Match = rawText.match(/^#\s+(.+)$/m);
      const cleanName = file.name.replace(/\.(md|markdown|txt|mdx)$/i, '');
      setTitle(firstH1Match ? firstH1Match[1].trim() : cleanName);
    };
    reader.onerror = () => {
      setErrorMsg('读取文件失败，请确保文件编码为 UTF-8。');
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processSelectedFile(file);
  };

  const handleConfirmImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setErrorMsg('请先选择本地 Markdown 文件或粘贴 Markdown 文本内容。');
      return;
    }
    const inferredH1 = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
    const finalTitle = title.trim() || inferredH1 || '未命名导入文稿';
    const finalFileName =
      fileName.trim() ||
      `${finalTitle.slice(0, 20).replace(/\s+/g, '-')}.md`;

    onImportDocument({
      title: finalTitle,
      category: category.trim() || '本地导入',
      fileName: finalFileName,
      content,
    });
    // Reset form
    setTitle('');
    setFileName('');
    setContent('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-stone-300 dark:border-stone-800 bg-[#FBF9F5] dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-stone-800">
          <div>
            <h2
              id="upload-modal-title"
              className="font-display font-bold text-xl tracking-tight"
            >
              导入 Markdown 文稿至书架
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              支持本地 .md / .markdown / .txt 文件拖拽上传或直接粘贴源码
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导入窗口"
            className="p-2 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab('file');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'file'
                  ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>上传本地 .md 文件</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('paste');
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'paste'
                  ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>直接粘贴 Markdown 源码</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleConfirmImport} className="p-6 space-y-4">
          {activeTab === 'file' ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,.txt,.mdx,text/markdown,text/plain"
                onChange={handleFileChange}
                className="hidden"
                aria-label="选择本地 Markdown 文件"
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-8 rounded-xl border-2 border-dashed text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-amber-700 bg-amber-50/60 dark:bg-amber-950/30'
                    : 'border-stone-300 dark:border-stone-700 hover:border-amber-700/70 dark:hover:border-amber-500/60 bg-white/50 dark:bg-stone-950/40'
                }`}
              >
                <FileText className="w-9 h-9 mx-auto mb-3 text-amber-800 dark:text-amber-400 opacity-85" />
                <div className="text-sm font-medium">
                  点击选择本地 <code className="font-mono-code">.md</code> 文件，或将文件拖拽至此处
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  支持 UTF-8 编码的 Markdown (.md / .markdown) 与纯文本 (.txt) 手稿
                </p>

                {fileName && (
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-950/10 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      已载入：{fileName}（{content.length.toLocaleString()} 字符）
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="markdown-paste-textarea"
                className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Markdown 源码内容
              </label>
              <textarea
                id="markdown-paste-textarea"
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={'# 在此粘贴或输入 Markdown 文章内容\n\n支持多级标题、引用、表格、代码块与任务列表...'}
                className="w-full p-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 text-sm font-mono-code focus:outline-none focus:ring-2 focus:ring-amber-700"
              />
            </div>
          )}

          {/* Metadata inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="import-doc-title"
                className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
              >
                文稿标题（留空则自动提取首行 H1 标题）
              </label>
              <input
                id="import-doc-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：深度学习论文精读笔记"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-amber-700"
              />
            </div>
            <div>
              <label
                htmlFor="import-doc-category"
                className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
              >
                书架分类
              </label>
              <input
                id="import-doc-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="本地导入"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 text-sm focus:outline-none focus:ring-2 focus:ring-amber-700"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 rounded-xl bg-rose-950/10 dark:bg-rose-950/40 border border-rose-800/30 text-rose-800 dark:text-rose-300 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-200 dark:border-stone-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-medium hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-amber-900 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              立即导入并开启阅读
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
