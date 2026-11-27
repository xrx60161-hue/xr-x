import React, { useState } from 'react';
import { Check, Copy, Info, Lightbulb, AlertTriangle, Flame } from 'lucide-react';
import {
  MarkdownBlock,
  ReaderPreferences,
  AnnotationItem,
} from '../utils/markdownParser';

interface MarkdownContentRendererProps {
  blocks: MarkdownBlock[];
  preferences: ReaderPreferences;
  searchQuery: string;
  highlightedBlockIndex: number | null;
  annotations: AnnotationItem[];
  omitLeadingH1?: boolean;
  onQuickAnnotateBlock?: (quote: string, headingContext: string) => void;
}

/**
 * Applies Bionic Reading emphasis to Latin words while preserving Chinese typography.
 */
function formatBionicWord(word: string): React.ReactNode {
  if (!/^[a-zA-Z]{3,}$/.test(word)) return word;
  const boldLen = Math.ceil(word.length * 0.45);
  return (
    <>
      <strong className="font-semibold">{word.slice(0, boldLen)}</strong>
      {word.slice(boldLen)}
    </>
  );
}

/**
 * Highlights search query occurrences inside plain text.
 */
function highlightSearchText(
  text: string,
  searchQuery: string,
  bionic: boolean
): React.ReactNode {
  const q = searchQuery.trim();
  if (!q) {
    if (!bionic) return text;
    const parts = text.split(/(\s+)/);
    return parts.map((part, idx) => (
      <React.Fragment key={idx}>{formatBionicWord(part)}</React.Fragment>
    ));
  }

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const segments = text.split(regex);

  return segments.map((seg, i) =>
    seg.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        className="bg-amber-300/80 dark:bg-amber-500/40 text-stone-950 dark:text-amber-100 px-1 rounded-xs"
      >
        {seg}
      </mark>
    ) : bionic ? (
      seg.split(/(\s+)/).map((w, j) => (
        <React.Fragment key={`${i}-${j}`}>{formatBionicWord(w)}</React.Fragment>
      ))
    ) : (
      seg
    )
  );
}

/**
 * Renders inline Markdown syntax: **bold**, *italic*, `code`, ~~strike~~, ==highlight==, [link](url)
 */
export function renderInlineMarkdown(
  text: string,
  searchQuery: string,
  bionic: boolean
): React.ReactNode {
  // Tokenize inline markdown patterns
  const tokenRegex =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|~~[^~]+~~|==[^=]+==|\[[^\]]+\]\([^)]+\))/g;
  const tokens = text.split(tokenRegex);

  return tokens.map((token, idx) => {
    if (!token) return null;

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const inner = token.slice(2, -2);
      return (
        <strong key={idx} className="font-semibold text-current">
          {highlightSearchText(inner, searchQuery, false)}
        </strong>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const inner = token.slice(1, -1);
      return (
        <em key={idx} className="italic font-serif-prose">
          {highlightSearchText(inner, searchQuery, false)}
        </em>
      );
    }

    if (token.startsWith('~~') && token.endsWith('~~') && token.length > 4) {
      const inner = token.slice(2, -2);
      return (
        <del key={idx} className="opacity-65 decoration-stone-400">
          {highlightSearchText(inner, searchQuery, false)}
        </del>
      );
    }

    if (token.startsWith('==') && token.endsWith('==') && token.length > 4) {
      const inner = token.slice(2, -2);
      return (
        <mark
          key={idx}
          className="bg-amber-200/75 dark:bg-amber-500/30 text-current px-1 py-0.5 rounded-xs"
        >
          {highlightSearchText(inner, searchQuery, false)}
        </mark>
      );
    }

    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      const inner = token.slice(1, -1);
      return (
        <code
          key={idx}
          className="font-mono-code text-[0.88em] px-1.5 py-0.5 mx-0.5 rounded bg-stone-200/75 dark:bg-stone-800 text-amber-900 dark:text-amber-300 border border-stone-300/60 dark:border-stone-700"
        >
          {inner}
        </code>
      );
    }

    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-amber-700/60 dark:decoration-amber-400/60 underline-offset-4 hover:text-amber-800 dark:hover:text-amber-300 transition-colors"
        >
          {highlightSearchText(linkMatch[1], searchQuery, false)}
        </a>
      );
    }

    return (
      <React.Fragment key={idx}>
        {highlightSearchText(token, searchQuery, bionic)}
      </React.Fragment>
    );
  });
}

export const MarkdownContentRenderer: React.FC<MarkdownContentRendererProps> = ({
  blocks,
  preferences,
  searchQuery,
  highlightedBlockIndex,
  annotations,
  omitLeadingH1 = false,
}) => {
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);

  const handleCopyCode = (code: string, index: number) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopiedCodeIdx(index);
    setTimeout(() => {
      setCopiedCodeIdx((prev) => (prev === index ? null : prev));
    }, 1800);
  };

  const fontClass =
    preferences.fontFamily === 'serif'
      ? 'font-serif-prose'
      : preferences.fontFamily === 'mono'
      ? 'font-mono-code'
      : 'font-sans-prose';

  const paraSpacingClass =
    preferences.paragraphSpacing === 'relaxed' ? 'mb-7' : 'mb-4';

  // Map saved annotations quotes so we can subtly underline annotated sentences
  const annotatedQuotes = annotations.map((a) => a.quote.trim()).filter(Boolean);

  return (
    <div
      className={`${fontClass} transition-all duration-150`}
      style={{
        fontSize: `${preferences.fontSize}px`,
        lineHeight: preferences.lineHeight,
      }}
    >
      {blocks.map((block, index) => {
        if (
          omitLeadingH1 &&
          index === 0 &&
          block.type === 'heading' &&
          block.level === 1
        ) {
          return <div key={index} id={block.id} className="sr-only" />;
        }

        const isSearchFocused = highlightedBlockIndex === index;
        const focusRingClass = isSearchFocused
          ? 'ring-2 ring-amber-600/60 dark:ring-amber-400/60 bg-amber-100/40 dark:bg-amber-950/30 rounded-lg px-3 -mx-3 transition-all'
          : '';

        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h1
                key={index}
                id={block.id}
                className={`font-display font-bold tracking-tight text-balance mt-10 mb-6 pb-4 border-b border-stone-300/80 dark:border-stone-800 ${focusRingClass}`}
                style={{ fontSize: '1.95em', lineHeight: 1.25 }}
              >
                {renderInlineMarkdown(block.text, searchQuery, false)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2
                key={index}
                id={block.id}
                className={`font-display font-semibold tracking-tight text-balance mt-11 mb-4 pb-2.5 border-b border-stone-200/80 dark:border-stone-800/80 ${focusRingClass}`}
                style={{ fontSize: '1.45em', lineHeight: 1.35 }}
              >
                {renderInlineMarkdown(block.text, searchQuery, false)}
              </h2>
            );
          }
          if (block.level === 3) {
            return (
              <h3
                key={index}
                id={block.id}
                className={`font-semibold tracking-tight mt-8 mb-3 ${focusRingClass}`}
                style={{ fontSize: '1.2em', lineHeight: 1.4 }}
              >
                {renderInlineMarkdown(block.text, searchQuery, false)}
              </h3>
            );
          }
          return (
            <h4
              key={index}
              id={block.id}
              className={`font-semibold mt-6 mb-2 opacity-90 ${focusRingClass}`}
              style={{ fontSize: '1.05em', lineHeight: 1.45 }}
            >
              {renderInlineMarkdown(block.text, searchQuery, false)}
            </h4>
          );
        }

        if (block.type === 'paragraph') {
          const dropCapClass =
            block.isFirstParagraph && preferences.dropCap
              ? 'first-letter:text-5xl first-letter:font-display first-letter:font-bold first-letter:float-left first-letter:mr-3.5 first-letter:mt-1 first-letter:leading-none first-letter:text-amber-900 dark:first-letter:text-amber-400'
              : '';

          const hasAnnotation = annotatedQuotes.some(
            (q) => q.length >= 6 && block.text.includes(q)
          );

          return (
            <p
              key={index}
              data-block-index={index}
              className={`${paraSpacingClass} ${dropCapClass} ${focusRingClass} ${
                hasAnnotation
                  ? 'underline decoration-amber-500/60 decoration-wavy underline-offset-4'
                  : ''
              } text-pretty`}
            >
              {renderInlineMarkdown(
                block.text,
                searchQuery,
                preferences.bionicReading
              )}
            </p>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <figure
              key={index}
              data-block-index={index}
              className={`my-8 py-5 px-6 rounded-xl bg-stone-200/45 dark:bg-stone-900/70 border border-stone-300/70 dark:border-stone-800 ${focusRingClass}`}
            >
              <blockquote className="font-serif-prose italic text-[1.06em] leading-relaxed space-y-2">
                {block.lines.map((line, lIdx) => (
                  <p key={lIdx}>
                    {renderInlineMarkdown(line, searchQuery, false)}
                  </p>
                ))}
              </blockquote>
              {block.attribution && (
                <figcaption className="mt-3 text-right text-xs tracking-wider opacity-75 font-sans-prose">
                  —— {block.attribution}
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.type === 'callout') {
          const iconMap = {
            NOTE: <Info className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />,
            TIP: <Lightbulb className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />,
            IMPORTANT: <Flame className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0" />,
            WARNING: <AlertTriangle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />,
          };

          const surfaceMap = {
            NOTE: 'bg-sky-950/[0.04] dark:bg-sky-950/25 border-sky-800/20 dark:border-sky-800/40',
            TIP: 'bg-emerald-950/[0.04] dark:bg-emerald-950/25 border-emerald-800/20 dark:border-emerald-800/40',
            IMPORTANT: 'bg-amber-950/[0.05] dark:bg-amber-950/25 border-amber-800/25 dark:border-amber-700/40',
            WARNING: 'bg-rose-950/[0.05] dark:bg-rose-950/25 border-rose-800/25 dark:border-rose-800/40',
          };

          return (
            <aside
              key={index}
              data-block-index={index}
              className={`my-7 p-5 rounded-xl border ${surfaceMap[block.kind]} ${focusRingClass}`}
            >
              <div className="flex items-center gap-2 font-sans-prose font-semibold text-sm mb-2">
                {iconMap[block.kind]}
                <span>{block.title}</span>
              </div>
              <div className="text-[0.95em] opacity-90 leading-relaxed">
                {renderInlineMarkdown(block.content, searchQuery, false)}
              </div>
            </aside>
          );
        }

        if (block.type === 'code') {
          const lines = block.code.split('\n');
          return (
            <div
              key={index}
              data-block-index={index}
              className={`my-7 rounded-xl overflow-hidden border border-stone-300 dark:border-stone-800 bg-stone-900 text-stone-100 shadow-xs ${focusRingClass}`}
            >
              <div className="flex items-center justify-between px-4 py-2 bg-stone-950/80 border-b border-stone-800 text-xs font-mono-code text-stone-400">
                <span className="uppercase tracking-wider">{block.language}</span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(block.code, index)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded hover:bg-stone-800 text-stone-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="复制代码"
                >
                  {copiedCodeIdx === index ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>复制代码</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 overflow-x-auto text-[14px] leading-relaxed font-mono-code">
                <code>
                  {lines.map((line, lIdx) => (
                    <div key={lIdx} className="table-row">
                      <span className="table-cell pr-4 text-right select-none text-stone-600 tabular-nums text-xs">
                        {lIdx + 1}
                      </span>
                      <span className="table-cell whitespace-pre">{line}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={index}
              data-block-index={index}
              className={`${paraSpacingClass} pl-6 space-y-2.5 ${
                block.ordered ? 'list-decimal' : 'list-disc'
              } ${focusRingClass}`}
            >
              {block.items.map((item, itemIdx) => (
                <li
                  key={itemIdx}
                  className={
                    item.checked !== undefined ? 'list-none -ml-5 flex items-start gap-2.5' : ''
                  }
                >
                  {item.checked !== undefined && (
                    <input
                      type="checkbox"
                      checked={item.checked}
                      readOnly
                      aria-label={item.text}
                      className="mt-1.5 w-4 h-4 rounded accent-amber-800 dark:accent-amber-500"
                    />
                  )}
                  <span className={item.checked ? 'opacity-70 line-through' : ''}>
                    {renderInlineMarkdown(
                      item.text,
                      searchQuery,
                      preferences.bionicReading
                    )}
                  </span>
                </li>
              ))}
            </ListTag>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={index}
              data-block-index={index}
              className={`my-8 overflow-x-auto rounded-xl border border-stone-300/90 dark:border-stone-800 ${focusRingClass}`}
            >
              <table className="w-full border-collapse text-left text-[0.92em] tabular-nums">
                <thead>
                  <tr className="border-b border-stone-300 dark:border-stone-800 bg-stone-200/60 dark:bg-stone-900/90 font-sans-prose font-semibold">
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        className="py-3 px-4"
                        style={{ textAlign: block.alignments[hIdx] || 'left' }}
                      >
                        {renderInlineMarkdown(header, searchQuery, false)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200/80 dark:divide-stone-800/70">
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-stone-200/30 dark:hover:bg-stone-900/40 transition-colors"
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="py-3 px-4"
                          style={{ textAlign: block.alignments[cIdx] || 'left' }}
                        >
                          {renderInlineMarkdown(cell, searchQuery, false)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'hr') {
          return (
            <div
              key={index}
              className="my-10 flex items-center justify-center gap-4 opacity-40"
              role="separator"
            >
              <span className="h-px w-16 bg-current" />
              <span className="font-display text-sm">❦</span>
              <span className="h-px w-16 bg-current" />
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
