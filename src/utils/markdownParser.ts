export interface TocItem {
  id: string;
  text: string;
  level: 1 | 2 | 3 | 4;
  lineIndex: number;
}

export interface DocumentStats {
  totalChars: number;
  cjkChars: number;
  englishWords: number;
  totalWordEquivalents: number;
  readingMinutes: number;
  headingCount: number;
  codeBlockCount: number;
  paragraphCount: number;
}

export interface AnnotationItem {
  id: string;
  docId: string;
  quote: string;
  note: string;
  color: 'amber' | 'terracotta' | 'emerald' | 'lapis';
  sectionHeading?: string;
  createdAt: string;
}

export interface MarkdownDocument {
  id: string;
  title: string;
  subtitle?: string;
  author?: string;
  category: string;
  fileName: string;
  content: string;
  updatedAt: string;
  progress: number; // 0 to 100
  isBookmarked: boolean;
  isUploaded?: boolean;
}

export type ReadingTheme = 'paper' | 'gallery' | 'sepia' | 'night';
export type FontFamilyChoice = 'serif' | 'sans' | 'mono';
export type MeasureWidth = 'narrow' | 'standard' | 'wide';
export type ViewMode = 'reader' | 'split' | 'library' | 'annotations';

export interface ReaderPreferences {
  theme: ReadingTheme;
  fontFamily: FontFamilyChoice;
  fontSize: number; // px, 15 to 24
  lineHeight: number; // 1.6 to 2.1
  measure: MeasureWidth;
  dropCap: boolean;
  bionicReading: boolean;
  paragraphSpacing: 'compact' | 'relaxed';
}

export type MarkdownBlock =
  | { type: 'heading'; id: string; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string; isFirstParagraph?: boolean }
  | { type: 'blockquote'; lines: string[]; attribution?: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'list'; ordered: boolean; items: { text: string; checked?: boolean }[] }
  | { type: 'table'; headers: string[]; alignments: ('left' | 'center' | 'right')[]; rows: string[][] }
  | { type: 'hr' }
  | { type: 'callout'; kind: 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING'; title: string; content: string };

export interface SearchMatch {
  blockIndex: number;
  headingText: string;
  snippet: string;
  matchCount: number;
}

/**
 * Generates a deterministic slug ID from heading text and line number.
 */
export function slugifyHeading(text: string, index: number): string {
  const clean = text
    .replace(/[`*_~[\]()]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u4e00-\u9fa5-]/g, '');
  return `section-${index}-${clean || 'heading'}`;
}

/**
 * Extracts YAML frontmatter if present and returns metadata + stripped body.
 */
export function extractFrontmatter(raw: string): {
  meta: Record<string, string>;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { meta: {}, body: normalized };
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return { meta: {}, body: normalized };
  }
  const yamlBlock = normalized.slice(4, endIdx);
  const meta: Record<string, string> = {};
  for (const line of yamlBlock.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim().toLowerCase();
      const val = line.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && val) meta[key] = val;
    }
  }
  const body = normalized.slice(endIdx + 5).trimStart();
  return { meta, body };
}

/**
 * Computes comprehensive document statistics (CJK characters, English words, reading time).
 */
export function computeDocumentStats(rawMarkdown: string): DocumentStats {
  const { body } = extractFrontmatter(rawMarkdown);
  const lines = body.split('\n');

  let codeBlockCount = 0;
  let headingCount = 0;
  let inCode = false;

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (!inCode) codeBlockCount++;
      inCode = !inCode;
      continue;
    }
    if (!inCode && /^#{1,4}\s+/.test(line.trim())) {
      headingCount++;
    }
  }

  // Strip code block syntax & markdown tokens for cleaner word count
  const plainText = body
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*\n?/g, ''))
    .replace(/[#>*_`~[\]()!-]/g, ' ');

  const cjkMatches = plainText.match(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g);
  const cjkChars = cjkMatches ? cjkMatches.length : 0;

  const nonCjkText = plainText.replace(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g, ' ');
  const englishMatches = nonCjkText.trim().split(/\s+/).filter(Boolean);
  const englishWords = englishMatches.length;

  const totalChars = body.replace(/\s+/g, '').length;
  const totalWordEquivalents = cjkChars + englishWords;

  // Average reading speed: ~320 CJK chars/min or ~220 English words/min
  const minutesRaw = cjkChars / 320 + englishWords / 220;
  const readingMinutes = Math.max(1, Math.ceil(minutesRaw));

  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !p.startsWith('#') && !p.startsWith('---'));

  return {
    totalChars,
    cjkChars,
    englishWords,
    totalWordEquivalents,
    readingMinutes,
    headingCount,
    codeBlockCount,
    paragraphCount: paragraphs.length,
  };
}

/**
 * Parses Markdown content into structured AST blocks and Table of Contents items.
 */
export function parseMarkdownDocument(rawMarkdown: string): {
  meta: Record<string, string>;
  blocks: MarkdownBlock[];
  toc: TocItem[];
  inferredTitle: string;
} {
  const { meta, body } = extractFrontmatter(rawMarkdown);
  const lines = body.split('\n');
  const blocks: MarkdownBlock[] = [];
  const toc: TocItem[] = [];

  let i = 0;
  let seenFirstParagraph = false;
  let headingCounter = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal Rule
    if (/^(---|\*\*\*|___)\s*$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Fenced Code Block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      blocks.push({
        type: 'code',
        language,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Headings (# to ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].replace(/\s+#+\s*$/, '').trim();
      headingCounter++;
      const id = slugifyHeading(text, headingCounter);
      blocks.push({ type: 'heading', id, level, text });
      toc.push({ id, text, level, lineIndex: i });
      i++;
      continue;
    }

    // Blockquote or GitHub-style Callout (> [!NOTE], > [!TIP], etc.)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const firstLine = quoteLines[0] || '';
      const calloutMatch = firstLine.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING)\]\s*(.*)$/i);
      if (calloutMatch) {
        const kind = calloutMatch[1].toUpperCase() as 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING';
        const customTitle = calloutMatch[2].trim();
        const defaultTitles: Record<typeof kind, string> = {
          NOTE: '阅读札记 · Note',
          TIP: '核心洞察 · Tip',
          IMPORTANT: '关键命题 · Important',
          WARNING: '思辨警示 · Warning',
        };
        blocks.push({
          type: 'callout',
          kind,
          title: customTitle || defaultTitles[kind],
          content: quoteLines.slice(1).join('\n').trim(),
        });
      } else {
        // Check if last line is an attribution (-- Author or —— Author)
        let attribution: string | undefined;
        const contentLines = [...quoteLines];
        if (contentLines.length > 1) {
          const last = contentLines[contentLines.length - 1].trim();
          if (/^(?:--|——|—)\s*(.+)$/.test(last)) {
            attribution = last.replace(/^(?:--|——|—)\s*/, '').trim();
            contentLines.pop();
          }
        }
        blocks.push({
          type: 'blockquote',
          lines: contentLines.filter((l) => l.length > 0),
          attribution,
        });
      }
      continue;
    }

    // Markdown Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*[-:]+[-|\s:]*$/.test(lines[i + 1].trim())
    ) {
      const parseTableRow = (rowStr: string): string[] => {
        const cleaned = rowStr.trim().replace(/^\|/, '').replace(/\|$/, '');
        return cleaned.split('|').map((cell) => cell.trim());
      };
      const headers = parseTableRow(trimmed);
      const alignCells = parseTableRow(lines[i + 1]);
      const alignments: ('left' | 'center' | 'right')[] = alignCells.map((c) => {
        if (c.startsWith(':') && c.endsWith(':')) return 'center';
        if (c.endsWith(':')) return 'right';
        return 'left';
      });
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Unordered or Ordered Lists (including task lists - [ ] / - [x])
    const isUnordered = /^[-*+]\s+/.test(trimmed);
    const isOrdered = /^\d+\.\s+/.test(trimmed);
    if (isUnordered || isOrdered) {
      const items: { text: string; checked?: boolean }[] = [];
      while (
        i < lines.length &&
        (isUnordered ? /^[-*+]\s+/.test(lines[i].trim()) : /^\d+\.\s+/.test(lines[i].trim()))
      ) {
        const rawItem = lines[i]
          .trim()
          .replace(isUnordered ? /^[-*+]\s+/ : /^\d+\.\s+/, '');
        const taskMatch = rawItem.match(/^\[([ xX])\]\s+(.+)$/);
        if (taskMatch) {
          items.push({
            checked: taskMatch[1].toLowerCase() === 'x',
            text: taskMatch[2],
          });
        } else {
          items.push({ text: rawItem });
        }
        i++;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }

    // Standard Paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^(---|\*\*\*|___)\s*$/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    const paragraphText = paraLines.join(' ');
    if (paragraphText) {
      const isFirst = !seenFirstParagraph;
      seenFirstParagraph = true;
      blocks.push({
        type: 'paragraph',
        text: paragraphText,
        isFirstParagraph: isFirst,
      });
    }
  }

  const firstH1 = toc.find((t) => t.level === 1)?.text;
  const inferredTitle = meta.title || firstH1 || toc[0]?.text || '未命名文稿';

  return {
    meta,
    blocks,
    toc,
    inferredTitle,
  };
}

/**
 * Searches parsed blocks for a query string and returns matching snippets with section context.
 */
export function searchMarkdownBlocks(blocks: MarkdownBlock[], query: string): SearchMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches: SearchMatch[] = [];
  let currentHeading = '开篇导言';

  blocks.forEach((block, index) => {
    if (block.type === 'heading') {
      currentHeading = block.text;
    }

    let textToSearch = '';
    if (block.type === 'heading') textToSearch = block.text;
    else if (block.type === 'paragraph') textToSearch = block.text;
    else if (block.type === 'blockquote') textToSearch = block.lines.join(' ');
    else if (block.type === 'callout') textToSearch = `${block.title} ${block.content}`;
    else if (block.type === 'code') textToSearch = block.code;
    else if (block.type === 'list') textToSearch = block.items.map((it) => it.text).join(' ');
    else if (block.type === 'table') {
      textToSearch = [...block.headers, ...block.rows.flat()].join(' ');
    }

    const lower = textToSearch.toLowerCase();
    const pos = lower.indexOf(q);
    if (pos !== -1) {
      // Count occurrences in block
      let count = 0;
      let cursor = 0;
      while ((cursor = lower.indexOf(q, cursor)) !== -1) {
        count++;
        cursor += q.length;
      }

      const start = Math.max(0, pos - 28);
      const end = Math.min(textToSearch.length, pos + q.length + 48);
      const prefix = start > 0 ? '…' : '';
      const suffix = end < textToSearch.length ? '…' : '';
      const snippet = `${prefix}${textToSearch.slice(start, end)}${suffix}`;

      matches.push({
        blockIndex: index,
        headingText: currentHeading,
        snippet,
        matchCount: count,
      });
    }
  });

  return matches;
}

/**
 * Formats annotations and document metadata into an exportable Markdown study report.
 */
export function exportAnnotationsToMarkdown(
  doc: MarkdownDocument,
  annotations: AnnotationItem[]
): string {
  const docNotes = annotations.filter((a) => a.docId === doc.id);
  const lines: string[] = [
    `# 《${doc.title}》阅读批注与摘录札记`,
    '',
    `- **原文件名**：\`${doc.fileName}\``,
    `- **分类**：${doc.category}`,
    `- **导出时间**：${new Date().toLocaleDateString('zh-CN')}`,
    `- **批注总数**：${docNotes.length} 条`,
    '',
    '---',
    '',
  ];

  if (docNotes.length === 0) {
    lines.push('> 当前文稿暂无摘录或批注。');
  } else {
    docNotes.forEach((item, idx) => {
      lines.push(`### ${idx + 1}. ${item.sectionHeading || '正文摘录'}`);
      lines.push('');
      lines.push(`> ${item.quote}`);
      lines.push('');
      if (item.note) {
        lines.push(`**札记思考**：${item.note}`);
        lines.push('');
      }
      lines.push(`*记录于 ${item.createdAt}*`);
      lines.push('');
      lines.push('---');
      lines.push('');
    });
  }

  return lines.join('\n');
}
