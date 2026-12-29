import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

// Canvas text measurement is only needed for layout in these Node tests.
globalThis.crypto ??= webcrypto;
globalThis.document = {
  createElement: () => ({ getContext: () => ({ measureText: text => ({ width: text.length * 10 }) }) }),
};
const { markdownBlocks, normalizePastedMarkdown, readRichClipboard, richBlockElements, safeLink } = await import('./rich-paste.js');
const { readBoard, defaultStyle } = await import('./board.js');
const fence = String.fromCharCode(96).repeat(3);
const clipboard = text => ({ getData: type => type === 'text/plain' ? text : '' });

test('mixed Markdown retains block order, marks, nesting, tables and code', () => {
  const source = [
    '# Design', '', 'A **bold** and *italic* [link](https://example.com).', '',
    '3. First', '   - Nested', '4. Second', '',
    '| Name | Value |', '| --- | --- |', '| **Alpha** | 42 |', '',
    fence + 'sql', 'SELECT id FROM urls;', fence, '',
    '> Quoted text', '', '---', '', 'After',
  ].join('\n');
  const blocks = markdownBlocks(source);
  assert.deepEqual(blocks.map(b => b.kind), ['heading', 'text', 'list', 'list', 'list', 'table', 'code', 'text', 'rule', 'text']);
  assert.equal(blocks[1].text, 'A bold and italic link.');
  assert.ok(blocks[1].textMarks.bold && blocks[1].textMarks.italic);
  assert.equal(blocks[1].textLinks[0].href, 'https://example.com/');
  assert.equal(blocks[2].ordinal, 2);
  assert.equal(blocks[3].depth, 1);
  assert.equal(blocks[5].rows[1][0].text, 'Alpha');
  assert.ok(blocks[5].rows[1][0].textMarks.bold);
  assert.equal(blocks[6].language, 'sql');
  assert.equal(blocks[7].quote, true);
  const items = richBlockElements(blocks, 0, 0, defaultStyle);
  assert.ok(items.some(item => item.type === 'table-cell'));
  assert.ok(items.find(item => item.textKind === 'code').textColors.length);
  assert.doesNotThrow(() => readBoard({ format: 'fieldnote', version: 1, items }));
});

test('escaped chat notes retain headings, bullets, tables and unfenced code', () => {
  const source = [
    '\\# System Design', '', '\\## Requirements', '', '1.\u2060 \u2060First',
    '2.\u2060 \u2060Second', '', '\\### Non-Functional', '',
    '•\u2060  \u2060\\*Low latency\\*', '', '\\## Capacity', '',
    '\\| Metric | Value |', '\\|---|---|', '\\| Reads | 100 |', '',
    '\\## Database Schema', '', '\u2060\u202fsql', 'CREATE TABLE urls (',
    '&#x20; id BIGINT PRIMARY KEY', ');', '\u2060', '',
    '\\## Cleanup', '', '\u2060\u202fbash', '\\# Runs every hour',
    '0 * * * * /usr/bin/node', '\u2060', '', '\\## Tradeoffs',
  ].join('\\\n');
  assert.match(normalizePastedMarkdown(source), /# System Design/);
  const blocks = readRichClipboard(clipboard(source));
  assert.ok(blocks.some(b => b.kind === 'table' && b.rows.length === 2));
  assert.ok(blocks.some(b => b.kind === 'list' && b.text === 'Low latency'));
  assert.ok(blocks.some(b => b.kind === 'code' && b.language === 'sql' && b.text.includes('id BIGINT')));
  assert.ok(blocks.some(b => b.kind === 'code' && b.language === 'bash' && b.text.includes('# Runs every hour')));
  assert.doesNotThrow(() => readBoard({ format: 'fieldnote', version: 1,
    items: richBlockElements(blocks, 0, 0, defaultStyle) }));
});

test('inline formatting is recognized and unsafe links are rejected', () => {
  assert.ok(readRichClipboard(clipboard('An *italic* word'))[0].textMarks.italic);
  assert.equal(safeLink('javascript:alert(1)'), null);
  assert.equal(safeLink('data:text/html,hello'), null);
  assert.equal(safeLink('mailto:hello@example.com'), 'mailto:hello@example.com');
  assert.equal(readRichClipboard(clipboard('Ordinary text with 2 * 3')), null);
});

test('code preserves indentation and fences within longer fences', () => {
  const source = '~~~~text\n  a\n' + fence + '\n    b\n~~~~';
  const [block] = markdownBlocks(source);
  assert.equal(block.kind, 'code');
  assert.equal(block.text, '  a\n' + fence + '\n    b');
});
