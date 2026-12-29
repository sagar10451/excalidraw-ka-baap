import { marked } from './marked.js';
import { make, sizeTextItem, tableElements, resizeTable, bounds } from './board.js';

// Clipboard content is converted to data. No clipboard HTML is inserted into the page.
const markNames = ['bold', 'italic', 'underline', 'strikethrough', 'code'];
const ignored = new Set(['SCRIPT', 'STYLE', 'HEAD', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'OBJECT']);
const blockTags = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'LI', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'TABLE', 'HR', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

export function safeLink(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function decodeEntities(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const number = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff) ? String.fromCodePoint(number) : '\ufffd';
    }
    if (named[entity]) return named[entity];
    if (typeof document !== 'undefined') {
      const input = document.createElement('textarea');
      input.innerHTML = match;
      return input.value;
    }
    return match;
  });
}

// Some chat exports escape Markdown punctuation and use a backslash at every
// line ending. Only undo that convention when there is strong evidence of it.
export function normalizePastedMarkdown(source) {
  let text = source.replace(/\r\n?/g, '\n');
  const escaped = /^\s*\\#{1,6}[ \t]/m.test(text) && /\\\n/.test(text);
  if (!escaped) return text;
  text = decodeEntities(text).replace(/\\\n/g, '\n')
    .replace(/^[ \t\u202f\u00a0]*[\u200b\u2060\ufeff][ \t\u202f\u00a0\u200b\u2060\ufeff]*$/gm, '\u0000')
    .replace(/[\u200b\u2060\ufeff]/g, '').replace(/[\u202f\u00a0]/g, ' ')
    .replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]^_`{|}~])/g, '$1');
  const lines = text.split('\n');
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    const language = /^\s*(sql|bash|sh|shell|json|javascript|typescript|python|java|yaml|html|css)\s*$/i.exec(lines[i]);
    if (language && /^\s*(?:CREATE\b|SELECT\b|INSERT\b|#|\{|\[|\d+\s+\*|[\w./-]+\s)/i.test(lines[i + 1] ?? '')) {
      const body = [];
      let j = i + 1;
      while (j < lines.length && lines[j] !== '\u0000' && !/^\s*(?:#{2,6}\s|---\s*$)/.test(lines[j])) body.push(lines[j++]);
      while (body.length && !body.at(-1).trim()) body.pop();
      result.push('', '````' + language[1], ...body, '````', '');
      i = lines[j] === '\u0000' ? j : j - 1;
      continue;
    }
    result.push(lines[i] === '\u0000' ? '' : lines[i]);
  }
  // Chat responses sometimes show JSON after Request/Response without fences.
  return result.join('\n').replace(/(^|\n)([ \t]*)([\[{])\n([\s\S]*?\n[ \t]*[\]}])(?=\n|$)/g, (all, lead, indent, open, body) =>
    /"[^"\n]+"\s*:/.test(body) ? lead + indent + '```json\n' + open + '\n' + body + '\n```' : all);
}

function richBuilder() {
  let text = '';
  const marks = {};
  const colors = [];
  const links = [];
  function range(list, entry) {
    const last = list.at(-1);
    if (last && last.end === entry.start && last.value === entry.value && last.color === entry.color && last.href === entry.href) last.end = entry.end;
    else list.push(entry);
  }
  return {
    add(value, style = {}) {
      if (!value) return;
      const start = text.length;
      text += value;
      const end = text.length;
      for (const name of markNames) if (style[name]) range(marks[name] ??= [], { start, end, value: true });
      if (style.color) range(colors, { start, end, color: style.color });
      if (style.href) range(links, { start, end, href: style.href });
    },
    get text() { return text; },
    finish(trim = true) {
      const start = trim ? text.length - text.trimStart().length : 0;
      const end = trim ? text.trimEnd().length : text.length;
      const clip = list => list.map(r => ({ ...r, start: Math.max(start, r.start) - start, end: Math.min(end, r.end) - start })).filter(r => r.end > r.start);
      return { text: text.slice(start, end), textMarks: Object.fromEntries(Object.entries(marks).map(([key, list]) => [key, clip(list)]).filter(([, list]) => list.length)), textColors: clip(colors), textLinks: clip(links) };
    },
  };
}

function markdownInline(tokens, builder, style = {}) {
  for (const token of tokens ?? []) {
    const next = { ...style };
    if (token.type === 'strong') next.bold = true;
    if (token.type === 'em') next.italic = true;
    if (token.type === 'del') next.strikethrough = true;
    if (token.type === 'codespan') next.code = true;
    if (token.type === 'link' || token.type === 'image') next.href = safeLink(token.href);
    if (token.type === 'br') builder.add('\n', next);
    else if (token.tokens) markdownInline(token.tokens, builder, next);
    else if (token.type === 'html') {
      if (/^<br\s*\/?\s*>$/i.test(token.text)) builder.add('\n', next);
      else builder.add(decodeEntities(token.text.replace(/<[^>]*>/g, '')), next);
    } else builder.add(decodeEntities(token.text ?? token.raw ?? ''), next);
  }
}

function markdownRich(tokens) {
  const builder = richBuilder();
  markdownInline(tokens, builder);
  return builder.finish();
}

export function markdownBlocks(source) {
  // Unicode bullets are common in copied notes, including chat responses.
  // Leave fenced code untouched while making those lists readable to Marked.
  let fence = '';
  const normalized = normalizePastedMarkdown(source).split('\n').map(line => {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && (!fence || marker[0] === fence[0] && marker.length >= fence.length)) {
      fence = fence ? '' : marker;
      return line;
    }
    return fence ? line : line.replace(/^([ \t]*)[•▪◦‣∙●○][ \t\u00a0]+/, '$1- ');
  }).join('\n');
  const tokens = marked.lexer(normalized, { gfm: true, breaks: false });
  const blocks = [];
  let listSequence = 0;
  function walk(entries, context = {}) {
    for (const token of entries ?? []) {
      const common = { depth: context.depth ?? 0, quote: context.quote ?? false };
      if (token.type === 'space' || token.type === 'def') continue;
      if (token.type === 'heading') blocks.push({ kind: 'heading', level: token.depth, ...common, ...markdownRich(token.tokens) });
      else if (token.type === 'paragraph' || token.type === 'text') blocks.push({ kind: 'text', ...common, ...markdownRich(token.tokens ?? [{ type: 'text', text: token.text }]) });
      else if (token.type === 'code') blocks.push({ kind: 'code', language: (token.lang ?? '').split(/\s/)[0].slice(0, 30), ...common, text: token.text });
      else if (token.type === 'hr') blocks.push({ kind: 'rule', ...common });
      else if (token.type === 'blockquote') walk(token.tokens, { ...context, quote: true });
      else if (token.type === 'table') {
        const cell = (entry, header) => ({ ...markdownRich(entry.tokens), header, rowSpan: 1, colSpan: 1 });
        blocks.push({ kind: 'table', ...common, rows: [token.header.map(entry => cell(entry, true)), ...token.rows.map(row => row.map(entry => cell(entry, false)))] });
      } else if (token.type === 'list') {
        const listKey = ++listSequence;
        const depth = context.depth ?? 0;
        const start = token.ordered ? Number(token.start) || 1 : 1;
        token.items.forEach((item, index) => {
          const children = item.tokens.filter(child => child.type !== 'space');
          const first = children[0];
          if (first && ['text', 'paragraph'].includes(first.type)) {
            blocks.push({ kind: 'list', ...common, listKey, listStyle: token.ordered ? 'numbers' : 'bullets', ordinal: start - 1 + index, checked: item.task ? Boolean(item.checked) : undefined, ...markdownRich(first.tokens ?? [{ type: 'text', text: first.text }]) });
            walk(children.slice(1), { ...context, depth: depth + 1 });
          } else {
            blocks.push({ kind: 'list', ...common, listKey, listStyle: token.ordered ? 'numbers' : 'bullets', ordinal: start - 1 + index, text: '' });
            walk(children, { ...context, depth: depth + 1 });
          }
        });
      } else if (token.type === 'html') {
        if (typeof document !== 'undefined') blocks.push(...htmlBlocks(token.text));
        else blocks.push({ kind: 'text', ...common, text: token.text });
      }
    }
  }
  walk(tokens);
  return blocks.filter(block => block.kind === 'rule' || block.kind === 'table' || block.text?.length);
}

function cssColor(value) {
  if (!value) return null;
  if (/^#[\da-f]{6}$/i.test(value)) return value.toLowerCase();
  if (/^#[\da-f]{3}$/i.test(value)) return '#' + [...value.slice(1)].map(char => char + char).join('').toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(value);
  return rgb && rgb.slice(1, 4).every(part => Number(part) <= 255) ? '#' + rgb.slice(1, 4).map(part => Number(part).toString(16).padStart(2, '0')).join('') : null;
}

function domInline(node, builder, style = {}, pre = false) {
  if (node.nodeType === 3) {
    let value = node.textContent;
    if (!pre) {
      value = value.replace(/\s+/g, ' ');
      if (builder.text.endsWith(' ') || builder.text.endsWith('\n') || !builder.text) value = value.replace(/^ /, '');
    }
    builder.add(value, style);
    return;
  }
  const tag = node.tagName;
  if (ignored.has(tag)) return;
  if (tag === 'BR') { builder.add('\n', style); return; }
  if (tag === 'IMG') { builder.add(node.getAttribute('alt') || '', style); return; }
  const paragraph = !pre && ['P', 'DIV'].includes(tag);
  if (paragraph && builder.text && !builder.text.endsWith('\n')) builder.add('\n', style);
  const next = { ...style };
  if (['B', 'STRONG'].includes(tag) || Number(node.style?.fontWeight) >= 600 || node.style?.fontWeight === 'bold') next.bold = true;
  if (['I', 'EM'].includes(tag) || node.style?.fontStyle === 'italic') next.italic = true;
  if (tag === 'U' || node.style?.textDecorationLine?.includes('underline')) next.underline = true;
  if (['S', 'DEL', 'STRIKE'].includes(tag) || node.style?.textDecorationLine?.includes('line-through')) next.strikethrough = true;
  if (tag === 'CODE' || /monospace|consolas|courier/i.test(node.style?.fontFamily ?? '')) next.code = true;
  if (tag === 'A') next.href = safeLink(node.getAttribute('href'));
  const color = cssColor(node.style?.color ?? node.getAttribute?.('color'));
  if (color) next.color = color;
  for (const child of node.childNodes) domInline(child, builder, next, pre);
  if (paragraph && builder.text && !builder.text.endsWith('\n')) builder.add('\n', style);
}

function domRich(nodes, pre = false) {
  const builder = richBuilder();
  for (const node of nodes) domInline(node, builder, {}, pre);
  return builder.finish(!pre);
}

export function htmlBlocks(html) {
  if (!html || typeof document === 'undefined') return [];
  const template = document.createElement('template');
  template.innerHTML = html;
  const blocks = [];
  let listSequence = 0;
  function walk(nodes, context = {}) {
    let pending = [];
    function flush() {
      if (!pending.length) return;
      const rich = domRich(pending);
      pending = [];
      if (rich.text) blocks.push({ kind: 'text', ...context, ...rich });
    }
    for (const node of nodes) {
      const tag = node.tagName;
      if (ignored.has(tag)) continue;
      if (!blockTags.has(tag)) { pending.push(node); continue; }
      flush();
      if (/^H[1-6]$/.test(tag)) blocks.push({ kind: 'heading', level: Number(tag[1]), ...context, ...domRich(node.childNodes) });
      else if (tag === 'HR') blocks.push({ kind: 'rule', ...context });
      else if (tag === 'PRE') {
        const code = node.querySelector('code');
        const language = /(?:language-|lang-)([\w+-]+)/i.exec(code?.className ?? node.className ?? '')?.[1] ?? '';
        blocks.push({ kind: 'code', ...context, language, text: (code ?? node).textContent.replace(/\r\n?/g, '\n').replace(/\n$/, '') });
      } else if (tag === 'BLOCKQUOTE') walk(node.childNodes, { ...context, quote: true });
      else if (tag === 'TABLE') {
        const rows = [...node.querySelectorAll('tr')].filter(row => row.closest('table') === node).map(row => [...row.cells].map(cell => ({
          ...domRich(cell.childNodes), header: cell.tagName === 'TH' || row.parentElement?.tagName === 'THEAD',
          rowSpan: Math.max(1, Math.min(cell.rowSpan || node.rows.length, node.rows.length)), colSpan: Math.max(1, Math.min(cell.colSpan || 1, 100)),
        })));
        if (rows.some(row => row.some(cell => cell.text))) blocks.push({ kind: 'table', ...context, rows });
      } else if (tag === 'UL' || tag === 'OL') {
        const listKey = ++listSequence;
        let ordinal = Math.max(0, (Number(node.getAttribute('start')) || 1) - 1);
        for (const li of node.children) {
          if (li.tagName !== 'LI') continue;
          const children = [...li.childNodes];
          const nested = children.filter(child => ['UL', 'OL'].includes(child.tagName));
          const content = children.filter(child => !['UL', 'OL'].includes(child.tagName));
          const rich = domRich(content);
          const checked = li.querySelector('input[type="checkbox"]');
          if (rich.text) blocks.push({ kind: 'list', ...context, depth: context.depth ?? 0, listKey, listStyle: tag === 'OL' ? 'numbers' : 'bullets', ordinal: Number(li.getAttribute('value')) ? Number(li.getAttribute('value')) - 1 : ordinal, checked: checked ? checked.hasAttribute('checked') : undefined, ...rich });
          ordinal++;
          walk(nested, { ...context, depth: (context.depth ?? 0) + 1 });
        }
      } else walk(node.childNodes, context);
    }
    flush();
  }
  walk(template.content.childNodes);
  return blocks.filter(block => block.kind === 'rule' || block.kind === 'table' || block.text?.length);
}

export function readRichClipboard(clipboard) {
  const text = clipboard?.getData('text/plain') ?? '';
  const html = clipboard?.getData('text/html') ?? '';
  const markdownSignal = /^\s*(?:\\?#{1,6}\s|\\?```|\\?~~~|\\?\|.+\||>\s|[-*+]\s|\d+\.\s|---\s*$)/m.test(text)
    || /\*\*\S|`[^`\n]+`|(?:^|[\s(])\*[^*\n]+\*(?=$|[\s).,!?])|~~[^~\n]+~~|\[[^\]\n]+\]\(https?:\/\//m.test(text);
  const richHtml = /<(?:h[1-6]|ul|ol|li|table|pre|blockquote|hr|strong|b|em|i|u|s|del|code|a)\b|(?:font-weight|font-style|text-decoration|font-family|color)\s*:/i.test(html);
  if (markdownSignal && (!richHtml || /^\s*\\#{1,6}\s/m.test(text))) return markdownBlocks(text);
  if (richHtml || (html && /<p\b/i.test(html) && /<p\b[\s\S]*<p\b/i.test(html))) {
    const blocks = htmlBlocks(html);
    if (blocks.length) return blocks;
  }
  return null;
}

function codeColors(text, language) {
  const lang = language.toLowerCase();
  const sql = /^(sql|mysql|postgres|postgresql|sqlite)$/.test(lang);
  const json = /^(json|jsonc)$/.test(lang);
  const shell = /^(bash|sh|shell|zsh)$/.test(lang);
  const python = /^(python|py)$/.test(lang);
  const script = /^(javascript|js|typescript|ts|java|go|c|cpp|csharp|rust)$/.test(lang);
  if (!sql && !json && !shell && !python && !script) return [];
  const keywords = new Set(('create table primary key not null unique default current_timestamp index on select from where insert into values update delete alter drop join left right inner as and or order by group having limit bigint varchar text timestamp int true false auto_increment ' +
    'const let var function return if else for while class import export async await def in from try except raise pass with echo then fi do done case esac null').split(' '));
  const pattern = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60|\/\*[\s\S]*?\*\/|--[^\n]*|\/\/[^\n]*|#[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][\w]*\b/g;
  const colors = [];
  for (const match of text.matchAll(pattern)) {
    const value = match[0];
    let color;
    if (/^["'`]/.test(value)) color = json && /^\s*:/.test(text.slice(match.index + value.length)) ? '#245dc4' : '#18734b';
    else if ((sql && value.startsWith('--')) || ((script || json) && value.startsWith('//'))
      || ((shell || python) && value.startsWith('#')) || value.startsWith('/*')) color = '#61776b';
    else if (/^\d/.test(value)) color = '#a14d15';
    else if (keywords.has(value.toLowerCase())) color = '#7446bc';
    if (color) colors.push({ start: match.index, end: match.index + value.length, color });
  }
  return colors;
}

// Lay out blocks as separate, editable canvas objects in reading order.
export function richBlockElements(blocks, x, y, style, availableWidth = 640) {
  const items = [];
  const listIds = new Map();
  const sizes = [36, 30, 26, 24, 22, 20];
  for (const block of blocks) {
    const depth = Math.min(12, block.depth ?? 0);
    const left = x + Math.min(depth * 26, availableWidth * .4) + (block.quote ? 18 : 0);
    const maxWidth = Math.max(120, availableWidth - (left - x));
    if (block.kind === 'table') {
      let table = tableElements(block, left, y);
      const tableBox = bounds(table);
      if (tableBox?.w > maxWidth) table = resizeTable(table, table[0].tableId, left + maxWidth);
      items.push(...table);
      y += (bounds(table)?.h ?? 0) + 18;
      continue;
    }
    if (block.kind === 'rule') {
      items.push(make('line', { x: left, y: y + 6, w: maxWidth, h: 0, points: [[0, 0], [maxWidth, 0]], stroke: '#9eb5a7', width: 1 }, style));
      y += 26;
      continue;
    }
    const size = block.kind === 'heading' ? sizes[(block.level ?? 1) - 1] ?? 20 : block.kind === 'code' ? 18 : 20;
    let text = block.text ?? '';
    let marks = block.textMarks ?? {};
    let colors = block.textColors ?? [];
    let links = block.textLinks ?? [];
    let list = {};
    if (block.kind === 'list') {
      if (block.checked !== undefined) {
        const prefix = block.checked ? '☑ ' : '☐ ';
        text = prefix + text;
        const shift = range => ({ ...range, start: range.start + prefix.length, end: range.end + prefix.length });
        marks = Object.fromEntries(Object.entries(marks).map(([name, ranges]) => [name, ranges.map(shift)]));
        colors = colors.map(shift);
        links = links.map(shift);
      } else {
        if (!listIds.has(block.listKey)) listIds.set(block.listKey, { id: crypto.randomUUID(), order: 0 });
        const group = listIds.get(block.listKey);
        list = { listId: group.id, listOrder: group.order++, listDepth: depth, listStyle: block.listStyle,
          listOrdinal: block.ordinal ?? 0, listStart: (block.ordinal ?? 0) + 1 };
      }
    }
    const base = { ...style, type: 'text', id: crypto.randomUUID(), x: left, y, text, size,
      weight: block.kind === 'heading' ? 750 : 500, stroke: style.stroke, textMarks: marks,
      textColors: colors, textLinks: links, ...list };
    if (block.kind === 'code') {
      base.textKind = 'code';
      base.codeLanguage = block.language || '';
      base.textColors = codeColors(text, base.codeLanguage);
    } else if (block.quote) base.textKind = 'quote';
    else if (block.kind === 'heading') base.textKind = 'heading';
    let item = sizeTextItem(base);
    if (item.w > maxWidth) item = sizeTextItem({ ...base, wrapWidth: maxWidth });
    items.push(item);
    y += item.h + (block.kind === 'heading' ? 14 : block.kind === 'list' ? 5 : 13);
  }
  return items;
}
