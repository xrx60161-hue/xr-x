import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFrontmatter,
  computeDocumentStats,
  parseMarkdownDocument,
  searchMarkdownBlocks,
  exportAnnotationsToMarkdown,
} from './markdownParser';

test('extractFrontmatter parses YAML metadata and strips it from body', () => {
  const raw = `---
title: 光与建筑的诗学
author: 林徽因 / 梁思成
category: 建筑美学
---

# 第一章 空间与光影

建筑不仅是砖石的堆叠。`;

  const { meta, body } = extractFrontmatter(raw);
  assert.equal(meta.title, '光与建筑的诗学');
  assert.equal(meta.author, '林徽因 / 梁思成');
  assert.equal(meta.category, '建筑美学');
  assert.ok(body.startsWith('# 第一章 空间与光影'));
});

test('computeDocumentStats counts CJK characters, English words, and reading time accurately', () => {
  const sample = `# 现代排版艺术 Typography Craft

这是一段包含中文字符与 English words 的测试文本。

\`\`\`ts
const x = 42;
\`\`\`

## 第二节 网格系统

栅格系统让版面具有秩序感。`;

  const stats = computeDocumentStats(sample);
  assert.equal(stats.headingCount, 2);
  assert.equal(stats.codeBlockCount, 1);
  assert.ok(stats.cjkChars >= 25);
  assert.ok(stats.englishWords >= 4);
  assert.equal(stats.readingMinutes, 1);
});

test('parseMarkdownDocument builds AST blocks and multi-level TOC', () => {
  const md = `# 主标题

开篇第一段文字，用于测试首字下沉标记。

## 二级章节

> [!TIP] 排版提示
> 保持行宽在 65 到 75 字符之间。

- [x] 完成解析器
- [ ] 支持文件上传

| 属性 | 推荐值 |
| :--- | :---: |
| 字号 | 18px |`;

  const parsed = parseMarkdownDocument(md);
  assert.equal(parsed.inferredTitle, '主标题');
  assert.equal(parsed.toc.length, 2);
  assert.equal(parsed.toc[0].level, 1);
  assert.equal(parsed.toc[1].level, 2);

  const firstPara = parsed.blocks.find((b) => b.type === 'paragraph');
  assert.ok(firstPara && firstPara.type === 'paragraph');
  assert.equal(firstPara.isFirstParagraph, true);

  const callout = parsed.blocks.find((b) => b.type === 'callout');
  assert.ok(callout && callout.type === 'callout');
  assert.equal(callout.kind, 'TIP');

  const table = parsed.blocks.find((b) => b.type === 'table');
  assert.ok(table && table.type === 'table');
  assert.deepEqual(table.headers, ['属性', '推荐值']);
});

test('searchMarkdownBlocks finds keyword matches with heading context', () => {
  const { blocks } = parseMarkdownDocument(`# 导论\n\n普通的介绍段落。\n\n## 核心架构\n\n采用响应式网格与沉浸式阅读流设计。`);
  const matches = searchMarkdownBlocks(blocks, '沉浸式');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].headingText, '核心架构');
  assert.ok(matches[0].snippet.includes('沉浸式'));
});

test('exportAnnotationsToMarkdown formats study notes cleanly', () => {
  const mdOut = exportAnnotationsToMarkdown(
    {
      id: 'doc-1',
      title: '测试书稿',
      category: '设计',
      fileName: 'test.md',
      content: '# 测试',
      updatedAt: '2026-03-20',
      progress: 80,
      isBookmarked: true,
    },
    [
      {
        id: 'ann-1',
        docId: 'doc-1',
        quote: '留白不是空无，而是呼吸的节奏。',
        note: '适合用于长文阅读器的版心设计。',
        color: 'amber',
        sectionHeading: '第一章 负空间',
        createdAt: '2026-03-20 14:30',
      },
    ]
  );

  assert.ok(mdOut.includes('# 《测试书稿》阅读批注与摘录札记'));
  assert.ok(mdOut.includes('> 留白不是空无，而是呼吸的节奏。'));
  assert.ok(mdOut.includes('**札记思考**：适合用于长文阅读器的版心设计。'));
});
