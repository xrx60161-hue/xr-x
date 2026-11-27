import React from 'react';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';
import {
  ReaderPreferences,
  ReadingTheme,
  FontFamilyChoice,
  MeasureWidth,
} from '../utils/markdownParser';

interface TypographyDrawerProps {
  preferences: ReaderPreferences;
  onUpdate: (partial: Partial<ReaderPreferences>) => void;
  onReset: () => void;
}

export const THEME_OPTIONS: {
  id: ReadingTheme;
  label: string;
  bgPreview: string;
  textPreview: string;
  borderPreview: string;
}[] = [
  {
    id: 'paper',
    label: '宣纸暖白',
    bgPreview: 'bg-[#FBF9F5]',
    textPreview: 'text-[#1C1917]',
    borderPreview: 'border-[#D6CEBE]',
  },
  {
    id: 'gallery',
    label: '美术馆白',
    bgPreview: 'bg-white',
    textPreview: 'text-stone-950',
    borderPreview: 'border-stone-300',
  },
  {
    id: 'sepia',
    label: '古籍羊皮',
    bgPreview: 'bg-[#F3EAD8]',
    textPreview: 'text-[#2C221E]',
    borderPreview: 'border-[#C8B99E]',
  },
  {
    id: 'night',
    label: '深邃夜读',
    bgPreview: 'bg-[#121316]',
    textPreview: 'text-[#E6E2DC]',
    borderPreview: 'border-stone-700',
  },
];

export const TypographyDrawer: React.FC<TypographyDrawerProps> = ({
  preferences,
  onUpdate,
  onReset,
}) => {
  const fontOptions: { id: FontFamilyChoice; label: string; sample: string }[] = [
    { id: 'serif', label: '典藏宋体', sample: '衬线人文' },
    { id: 'sans', label: '现代黑体', sample: '几何无衬线' },
    { id: 'mono', label: '等宽手稿', sample: 'Monospace' },
  ];

  const measureOptions: { id: MeasureWidth; label: string; desc: string }[] = [
    { id: 'narrow', label: '紧凑 620px', desc: '专注诗词与短评' },
    { id: 'standard', label: '黄金 720px', desc: '经典长文阅读行宽' },
    { id: 'wide', label: '舒展 880px', desc: '适合代码与宽表' },
  ];

  return (
    <div className="p-5 rounded-2xl border border-stone-300/80 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 shadow-lg backdrop-blur-md space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-2 font-semibold text-sm">
          <SlidersHorizontal className="w-4 h-4 text-amber-800 dark:text-amber-400" />
          <span>排版与护眼光谱控制台</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1 text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>恢复默认</span>
        </button>
      </div>

      {/* Theme Selector */}
      <div>
        <div className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-2.5">
          阅读画布色温
        </div>
        <div className="grid grid-cols-4 gap-2">
          {THEME_OPTIONS.map((t) => {
            const active = preferences.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdate({ theme: t.id })}
                className={`py-2.5 px-2 rounded-xl border text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 flex flex-col items-center gap-1.5 ${
                  t.bgPreview
                } ${t.textPreview} ${
                  active
                    ? 'ring-2 ring-amber-800 dark:ring-amber-400 border-transparent font-semibold'
                    : t.borderPreview
                }`}
              >
                <span className="text-sm font-display">文</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Family Selector */}
      <div>
        <div className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-2.5">
          正文字体家族
        </div>
        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/90">
          {fontOptions.map((f) => {
            const active = preferences.fontFamily === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onUpdate({ fontFamily: f.id })}
                className={`py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Size & Line Height Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-stone-500 dark:text-stone-400">正文字号</span>
            <span className="font-mono-code tabular-nums font-medium">
              {preferences.fontSize}px
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdate({ fontSize: Math.max(15, preferences.fontSize - 1) })
              }
              aria-label="减小字号"
              className="px-2.5 py-1 rounded-lg border border-stone-300 dark:border-stone-700 text-xs hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              A-
            </button>
            <input
              type="range"
              aria-label="正文字号滑块"
              min={15}
              max={24}
              step={1}
              value={preferences.fontSize}
              onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
              className="w-full accent-amber-800 dark:accent-amber-500"
            />
            <button
              type="button"
              onClick={() =>
                onUpdate({ fontSize: Math.min(24, preferences.fontSize + 1) })
              }
              aria-label="增大字号"
              className="px-2.5 py-1 rounded-lg border border-stone-300 dark:border-stone-700 text-xs hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              A+
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-stone-500 dark:text-stone-400">行距呼吸感</span>
            <span className="font-mono-code tabular-nums font-medium">
              {preferences.lineHeight.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            aria-label="行距滑块"
            min={1.55}
            max={2.15}
            step={0.05}
            value={preferences.lineHeight}
            onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
            className="w-full mt-2 accent-amber-800 dark:accent-amber-500"
          />
        </div>
      </div>

      {/* Measure Width Selector */}
      <div>
        <div className="text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">
          版心阅读行宽
        </div>
        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/90">
          {measureOptions.map((m) => {
            const active = preferences.measure === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdate({ measure: m.id })}
                className={`py-2 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Toggles */}
      <div className="pt-2 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
          <input
            type="checkbox"
            checked={preferences.dropCap}
            onChange={(e) => onUpdate({ dropCap: e.target.checked })}
            className="w-4 h-4 rounded accent-amber-800 dark:accent-amber-500"
          />
          <span>开篇首字下沉 (Drop Cap)</span>
        </label>

        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
          <input
            type="checkbox"
            checked={preferences.bionicReading}
            onChange={(e) => onUpdate({ bionicReading: e.target.checked })}
            className="w-4 h-4 rounded accent-amber-800 dark:accent-amber-500"
          />
          <span>英文仿生速读加粗</span>
        </label>
      </div>
    </div>
  );
};
