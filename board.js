export const svgNS = 'http://www.w3.org/2000/svg';
export const font = 'Avenir Next, Avenir, Segoe UI, system-ui, sans-serif';
export const defaultStyle = { stroke: '#223b30', fill: 'none', width: 2, pattern: 'solid', opacity: 100 };
export const types = ['rectangle', 'revision-cover', 'diamond', 'ellipse', 'arrow', 'line', 'freehand', 'text', 'image', 'table-cell', 'notes'];
export const pointTypes = new Set(['arrow', 'line', 'freehand']);
export const labelTypes = new Set(['rectangle', 'diamond', 'ellipse', 'arrow']);
export const pasteWrapCharacters = 50;
const listStyles = new Set(['none', 'bullets', 'numbers', 'letters']);
const bulletPrefix = /^([ \t]*)•[ \t]+/;
const sourceMarker = /^(?:[-+*•▪◦‣∙●○–—]|\d+[.)]|[a-z][.)])[ \t\u00a0]+/i;
const htmlBlocks = new Set(['ADDRESS', 'ARTICLE', 'BLOCKQUOTE', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'PRE', 'SECTION']);
export const imageSource = /^data:image\/(?:png|jpeg|webp|gif|avif|bmp);base64,[a-z0-9+/]+=*$/i;

export function svg(tag, attrs = {}, content) {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (content !== undefined) node.textContent = content;
  return node;
}

export function make(type, properties = {}, style = defaultStyle) {
  return {
    id: crypto.randomUUID(), type, x: 0, y: 0, w: 0, h: 0,
    ...style, ...properties,
  };
}

const textMetrics = document.createElement('canvas').getContext('2d');
function measureLine(size, weight, italic = false, family = font) {
  textMetrics.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + family;
  return line => textMetrics.measureText(line).width;
}

export function measureText(text, size = 24, weight = 500, italic = false) {
  const measure = measureLine(size, weight, italic);
  const lines = text.split('\n');
  return {
    w: lines.reduce((max, line) => Math.max(max, measure(line)), 1),
    h: Math.max(1, lines.length) * size * 1.25,
  };
}

export function textElement(text, x, y, props = {}, style = defaultStyle) {
  const { size = 24, weight = 500 } = props;
  return sizeTextItem(make('text', { text, x, y, size, weight, ...props }, style));
}

export function listStyleOf(item) {
  if (item?.type !== 'text') return null;
  if (item.listId || item.text.split('\n').some(line => bulletPrefix.test(line))) {
    return item.listStyle ?? 'bullets';
  }
  return null;
}

function listMarker(style, index) {
  if (style === 'none') return '';
  if (style === 'bullets') return '• ';
  if (style === 'numbers') return (index + 1) + '. ';
  let letters = '';
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    letters = String.fromCharCode(65 + (value - 1) % 26) + letters;
  }
  return letters + '. ';
}

function nextListOrdinal(counters, depth) {
  for (const level of counters.keys()) {
    if (level > depth) counters.delete(level);
  }
  const ordinal = (counters.get(depth) ?? -1) + 1;
  counters.set(depth, ordinal);
  return ordinal;
}

function htmlOutline(html) {
  if (!html) return [];
  const template = document.createElement('template');
  template.innerHTML = html;
  if (!template.content.querySelector('li')) return [];
  const rows = [];
  let pending = '';
  function flush(item) {
    const text = pending.trim();
    pending = '';
    if (!text) return;
    rows.push({ text, depth: item?.depth ?? 0, marked: Boolean(item && !item.emitted) });
    if (item) item.emitted = true;
  }
  function walk(node, depth = 0, item = null) {
    if (node.nodeType === Node.TEXT_NODE) {
      pending += node.textContent.replace(/\s+/g, ' ');
      return;
    }
    const tag = node.tagName;
    if (['SCRIPT', 'STYLE', 'HEAD', 'NOSCRIPT', 'TEMPLATE'].includes(tag)) return;
    if (tag === 'BR') {
      flush(item);
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      flush(item);
      for (const child of node.children) walk(child, depth + 1);
      return;
    }
    if (tag === 'LI') {
      flush(item);
      const entry = { depth, emitted: false };
      for (const child of node.childNodes) walk(child, depth, entry);
      flush(entry);
      return;
    }
    if (htmlBlocks.has(tag)) flush(item);
    for (const child of node.childNodes) walk(child, depth, item);
    if (htmlBlocks.has(tag)) flush(item);
  }
  walk(template.content);
  flush(null);
  if (!rows.some(row => row.marked)) return [];
  const initialDepth = rows.reduce((min, row) => Math.min(min, row.depth), Infinity);
  return rows.map(row => ({ ...row, depth: row.depth - initialDepth }));
}

export function listPasteRows(text, html) {
  const rich = htmlOutline(html);
  if (rich.length) return rich;
  const rows = text.split(/\r\n|\r|\n/).filter(line => line.trim()).map(line => {
    const leading = /^[ \t\u00a0]*/.exec(line)[0];
    const raw = line.trim();
    const marker = sourceMarker.exec(raw)?.[0];
    return { raw, marker, indent: leading.replace(/\t/g, '    ').length };
  });
  if (!rows.length) return [];
  const explicit = rows.some(row => row.marker);
  const first = rows[0];
  const outlineHeading = /^-[ \t\u00a0]/.test(first.raw) && rows.length > 1
    && rows.slice(1).every(row => row.marker && row.indent > first.indent);
  const levels = [rows.reduce((min, row) => Math.min(min, row.indent), Infinity)];
  return rows.map(({ raw, marker, indent }, index) => {
    while (levels.at(-1) > indent) levels.pop();
    if (indent > levels.at(-1)) levels.push(indent);
    const marked = (!explicit || Boolean(marker)) && !(outlineHeading && index === 0);
    return { text: marked && marker ? raw.slice(marker.length) : raw, depth: levels.length - 1, marked };
  });
}

function plainTableCell(text, header = false) {
  return { text, header, rowSpan: 1, colSpan: 1 };
}

function clipboardTitle(text) {
  return text.trim().replace(/^#{1,6}[ \t]+/, '').replace(/^\*\*([^\n]+)\*\*$/, '$1');
}

function htmlCellText(cell) {
  const content = cell.cloneNode(true);
  for (const node of content.querySelectorAll('table, script, style, noscript, template')) node.remove();
  for (const node of content.querySelectorAll('br')) node.replaceWith('\n');
  for (const node of content.querySelectorAll('div, p')) node.after('\n');
  return content.textContent.trim().replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n');
}

function htmlTable(html) {
  if (!html) return null;
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const table of template.content.querySelectorAll('table')) {
    const rows = Array.from(table.rows, row => Array.from(row.cells, cell => ({
      text: htmlCellText(cell), header: cell.tagName === 'TH' || row.parentElement?.tagName === 'THEAD',
      rowSpan: Math.min(cell.rowSpan || 1, table.rows.length), colSpan: Math.min(cell.colSpan, 100),
    })));
    if (!rows.some(row => row.some(cell => cell.text))) continue;
    const heading = [...template.content.querySelectorAll('h1, h2, h3, h4, h5, h6')]
      .findLast(node => !node.closest('table') && (node.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING));
    const title = table.caption ?? heading;
    return { title: title ? htmlCellText(title) : '', rows };
  }
  return null;
}

function markdownRow(line) {
  const content = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return content.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

function clipboardTextTable(text) {
  const lines = text.trim().split(/\r\n|\r|\n/);
  for (let index = 1; index < lines.length; index++) {
    if (!lines[index].includes('|')) continue;
    const rule = markdownRow(lines[index]);
    const header = markdownRow(lines[index - 1]);
    if (rule.length < 2 || header.length !== rule.length || !rule.every(cell => /^:?-+:?$/.test(cell))) continue;
    const rows = [header.map(cell => plainTableCell(cell, true))];
    for (const line of lines.slice(index + 1)) {
      if (!line.includes('|')) break;
      const row = markdownRow(line);
      if (row.length !== rule.length) break;
      rows.push(row.map(cell => plainTableCell(cell)));
    }
    const title = lines.slice(0, index - 1).findLast(line => /^#{1,6}\s/.test(line));
    return { title: title ? clipboardTitle(title) : '', rows };
  }

  const delimited = text.replace(/(?:\r\n|\r|\n)+$/, '').split(/\r\n|\r|\n/).map(line => line.split('\t'));
  if (delimited.length > 1 && delimited[0].length > 1 && delimited.every(row => row.length === delimited[0].length)) {
    return { title: '', rows: delimited.map((row, index) => row.map(cell => plainTableCell(cell, index === 0))) };
  }

  // Some copied history tables serialize each cell after an empty Markdown table.
  const [heading, ...values] = text.split(/^[ \t]*\|[ \t]*\|[ \t]*\r?\n[ \t]*\|[ \t]*-+[ \t]*\|[ \t]*$/m);
  const cells = values.map(value => value.trim());
  const isYear = value => /^\d{3,4}$/.test(value);
  const columns = cells.findIndex(isYear);
  if (/^year$/i.test(cells[0] ?? '') && columns > 1 && cells.length >= 3 * columns && cells.length % columns === 0
    && cells.every((cell, index) => cell && !/[\r\n]/.test(cell) && (index < columns || index % columns !== 0 || isYear(cell)))) {
    const rows = [];
    for (let offset = 0; offset < cells.length; offset += columns) {
      rows.push(cells.slice(offset, offset + columns).map(cell => plainTableCell(cell, offset === 0)));
    }
    return { title: clipboardTitle(heading), rows };
  }
  return null;
}

export function readClipboardTable(clipboard) {
  return htmlTable(clipboard?.getData('text/html')) ?? clipboardTextTable(clipboard?.getData('text/plain') ?? '');
}

function formattedText(item) {
  const style = item.listStyle ?? 'bullets';
  if (item.listId) return listMarker(style, item.listOrdinal ?? item.listOrder) + item.text;
  if (style === 'bullets') return item.text;
  const counters = new Map();
  return item.text.split('\n').map(line => line.replace(bulletPrefix, (_, indent) =>
    indent + listMarker(style, nextListOrdinal(counters, indent.length)))).join('\n');
}

export function canvasText(item) {
  if (item.type === 'text') return formattedText(item);
  if (item.type === 'notes') return item.title;
  return item.type === 'table-cell' ? item.text : '';
}

function textLinePrefix(line) {
  return /^[ \t]*(?:(?:[-+*•▪◦‣∙●○–—]|\d+[.)]|[A-Z]+[.)])[ \t]+)?/.exec(line)[0];
}

function codeRows(item, text) {
  const measure = measureLine(item.size, item.weight, false, 'ui-monospace, SFMono-Regular, Consolas, monospace');
  const limit = item.wrapWidth ? Math.max(1, Math.floor((item.wrapWidth - 24) / Math.max(1, measure('M')))) : Infinity;
  const rows = [];
  let offset = 0;
  for (const original of text.split('\n')) {
    let line = '';
    let offsets = [];
    let count = 0;
    for (const { segment, index } of graphemes.segment(original)) {
      const value = segment === '\t' ? '    ' : segment;
      if (count && count + value.length > limit) {
        rows.push({ line, inset: 0, offsets });
        line = '';
        offsets = [];
        count = 0;
      }
      line += value;
      offsets.push(...Array.from({ length: value.length }, (_, i) => offset + index + (segment === '\t' ? 0 : i)));
      count += value.length;
    }
    rows.push({ line, inset: 0, offsets });
    offset += original.length + 1;
  }
  return rows;
}

function textRows(item, text) {
  if (item.textKind === 'code') return codeRows(item, text);
  const paragraphs = text.split('\n');
  let paragraphStart = 0;
  if (!item.wrapWidth && !item.wrapCharacters) return paragraphs.map(line => {
    const offsets = Array.from({ length: line.length }, (_, index) => paragraphStart + index);
    const row = { line, inset: 0, offsets };
    paragraphStart += line.length + 1;
    return row;
  });
  const measure = measureLine(item.size, item.weight, item.italic);
  const count = value => Array.from(graphemes.segment(value)).length;
  const measureWrap = item.wrapWidth ? measure : count;
  return paragraphs.flatMap(line => {
    const lineStart = paragraphStart;
    paragraphStart += line.length + 1;
    const prefix = textLinePrefix(line);
    const inset = measure(prefix);
    const originalContent = line.slice(prefix.length);
    const content = originalContent.replace(/\t/g, '    ');
    const contentOffsets = [];
    for (let index = 0; index < originalContent.length; index++) {
      for (let copy = 0; copy < (originalContent[index] === '\t' ? 4 : 1); copy++) {
        contentOffsets.push(lineStart + prefix.length + index);
      }
    }
    const limit = item.wrapWidth ? item.wrapWidth - inset : item.wrapCharacters;
    if (measureWrap(content) <= limit) {
      return [{ line, inset: 0, offsets: Array.from({ length: line.length }, (_, index) => lineStart + index) }];
    }
    let searchFrom = 0;
    return wrapLine(content, limit, measureWrap).map((part, index) => {
      const partStart = content.indexOf(part, searchFrom);
      searchFrom = Math.max(searchFrom, partStart + part.length);
      const offsets = contentOffsets.slice(partStart, partStart + part.length);
      if (index) return { line: part, inset, offsets };
      const prefixOffsets = Array.from({ length: prefix.length }, (_, offset) => lineStart + offset);
      return { line: prefix + part, inset: 0, offsets: [...prefixOffsets, ...offsets] };
    });
  });
}

export function sizeTextItem(item) {
  const text = formattedText(item);
  if (item.textKind === 'code') {
    const measure = measureLine(item.size, item.weight, false, 'ui-monospace, SFMono-Regular, Consolas, monospace');
    const lines = text.split('\n');
    const width = lines.reduce((max, line) => Math.max(max, measure(line.replace(/\t/g, '    '))), 1) + 24;
    return { ...item, w: item.wrapWidth ?? width, h: codeRows(item, text).length * item.size * 1.25 + 24 + (item.codeLanguage ? 20 : 0) };
  }
  if (!item.wrapWidth && !item.wrapCharacters) return { ...item, ...measureText(text, item.size, item.weight, item.italic) };
  const rows = textRows(item, text);
  const measure = measureLine(item.size, item.weight, item.italic);
  const width = item.wrapWidth ?? rows.reduce((max, row) => Math.max(max, row.inset + measure(row.line)), 1);
  return { ...item, w: width, h: rows.length * item.size * 1.25 };
}

export function minimumTextWidth(item) {
  const measure = measureLine(item.size, item.weight, item.italic);
  const prefixWidth = formattedText(item).replace(/\t/g, '    ').split('\n')
    .reduce((max, line) => Math.max(max, measure(textLinePrefix(line))), 0);
  return prefixWidth + item.size * 3;
}

export function textAlignment(item) {
  return item.align ?? (item.labelFor && !item.wrapCharacters ? 'center' : 'left');
}

export function textDecoration(item) {
  return [item.underline && 'underline', item.strikethrough && 'line-through'].filter(Boolean).join(' ') || 'none';
}

export function reflowTextItems(items, right) {
  const ordered = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  let oldRowBottom = -Infinity;
  let newRowBottom = -Infinity;
  let shift = 0;
  return ordered.map(item => {
    if (oldRowBottom !== -Infinity && item.y >= oldRowBottom - 1e-6) {
      shift = newRowBottom - oldRowBottom;
      oldRowBottom = newRowBottom = -Infinity;
    }
    const next = sizeTextItem({ ...item, wrapCharacters: undefined, wrapWidth: right - item.x, y: item.y + shift });
    oldRowBottom = Math.max(oldRowBottom, item.y + item.h);
    newRowBottom = Math.max(newRowBottom, next.y + next.h);
    return next;
  });
}

export function compactListOrder(items) {
  const lists = new Map();
  for (const item of items) {
    if (!item.listId) continue;
    if (!lists.has(item.listId)) lists.set(item.listId, []);
    lists.get(item.listId).push(item);
  }
  const changed = new Map();
  for (const list of lists.values()) {
    list.sort((a, b) => a.listOrder - b.listOrder);
    const counters = new Map();
    list.forEach((item, index) => {
      if (!counters.has(item.listDepth ?? 0) && Number.isSafeInteger(item.listStart)) {
        counters.set(item.listDepth ?? 0, item.listStart - 2);
      }
      const ordinal = nextListOrdinal(counters, item.listDepth ?? 0);
      if (item.listOrder !== index || (item.listOrdinal ?? item.listOrder) !== ordinal) {
        changed.set(item.id, sizeTextItem({ ...item, listOrder: index, listOrdinal: ordinal }));
      }
    });
  }
  return changed.size ? items.map(item => changed.get(item.id) ?? item) : items;
}

export function labelCenter(container) {
  if (container.type !== 'arrow') {
    return { x: container.x + container.w / 2, y: container.y + container.h / 2 };
  }
  const lengths = container.points.slice(1).map(([x, y], index) => {
    const [previousX, previousY] = container.points[index];
    return Math.hypot(x - previousX, y - previousY);
  });
  let remaining = lengths.reduce((sum, length) => sum + length, 0) / 2;
  for (const [index, length] of lengths.entries()) {
    if (length && remaining <= length) {
      const [x, y] = container.points[index];
      const [endX, endY] = container.points[index + 1];
      const fraction = remaining / length;
      return { x: container.x + x + (endX - x) * fraction, y: container.y + y + (endY - y) * fraction };
    }
    remaining -= length;
  }
  const [x, y] = container.points[0];
  return { x: container.x + x, y: container.y + y };
}

export function positionLabel(label, container) {
  const { x, y } = labelCenter(container);
  return { ...label, x: x - label.w / 2, y: y - label.h / 2 };
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function wrapLine(paragraph, width, measure) {
  const lines = [];
  let line = '';
  for (const [part, word] of paragraph.matchAll(/\s*(\S+)/gu)) {
    const next = line ? line + part : word;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    if (measure(word) <= width) {
      line = word;
      continue;
    }
    for (const { segment } of graphemes.segment(word)) {
      if (line && measure(line + segment) > width) {
        lines.push(line);
        line = '';
      }
      line += segment;
    }
  }
  lines.push(line);
  return lines;
}

function wrapCell(cell, width) {
  const measure = measureLine(cell.size, cell.weight);
  return cell.text.split('\n').flatMap(line => wrapLine(line.replace(/\s+/g, ' '), width, measure));
}

function padCell(cell) {
  return { x: cell.size * .65, y: cell.size * .45 };
}

function spanSize(sizes, start, length) {
  return sizes.slice(start, start + length).reduce((sum, size) => sum + size, 0);
}

function extendSpan(sizes, start, length, target) {
  const deficit = target - spanSize(sizes, start, length);
  if (deficit <= 0) return;
  for (let index = start; index < start + length; index++) sizes[index] += deficit / length;
}

function layoutCells(cells, x, y) {
  const size = cells[0].size;
  const columns = Array(Math.max(...cells.map(cell => cell.column + cell.colSpan))).fill(size * 4);
  const rows = Array(Math.max(...cells.map(cell => cell.row + cell.rowSpan))).fill(size * 2.15);
  for (const cell of cells) {
    const ideal = measureText(cell.text, cell.size, cell.weight).w + padCell(cell).x * 2;
    extendSpan(columns, cell.column, cell.colSpan, Math.min(ideal, cell.size * 18 * cell.colSpan));
  }
  const tableWidth = cells.find(cell => Number.isFinite(cell.tableWidth))?.tableWidth;
  if (tableWidth) {
    const minimumColumn = size * 2.4;
    const naturalWidth = columns.reduce((sum, width) => sum + width, 0);
    const requestedWidth = Math.max(tableWidth, minimumColumn * columns.length);
    columns.forEach((width, index) => { columns[index] = Math.max(minimumColumn, width * requestedWidth / naturalWidth); });
  }
  for (const cell of cells) {
    const padding = padCell(cell);
    const width = spanSize(columns, cell.column, cell.colSpan) - padding.x * 2;
    extendSpan(rows, cell.row, cell.rowSpan, wrapCell(cell, width).length * cell.size * 1.25 + padding.y * 2);
  }
  return cells.map(cell => ({
    ...cell, x: x + spanSize(columns, 0, cell.column), y: y + spanSize(rows, 0, cell.row),
    w: spanSize(columns, cell.column, cell.colSpan), h: spanSize(rows, cell.row, cell.rowSpan),
  }));
}

export function tableElements(table, x, y) {
  const tableId = crypto.randomUUID();
  const occupied = table.rows.map(() => new Set());
  const cells = [];
  table.rows.forEach((row, rowIndex) => {
    let column = 0;
    for (const cell of row) {
      const { colSpan } = cell;
      const rowSpan = Math.min(cell.rowSpan, table.rows.length - rowIndex);
      while (Array.from({ length: colSpan }, (_, index) => column + index).some(index => occupied[rowIndex].has(index))) column++;
      for (let r = rowIndex; r < rowIndex + rowSpan; r++) {
        for (let c = column; c < column + colSpan; c++) occupied[r].add(c);
      }
      cells.push(make('table-cell', {
        ...cell, row: rowIndex, column, rowSpan, tableId, size: 18, weight: cell.header ? 700 : 500,
        fill: cell.header ? '#e0eddf' : '#ffffff', stroke: '#9eb5a7', width: 1,
      }));
      column += colSpan;
    }
  });
  const title = table.title ? textElement(table.title, x, y, { tableId, size: 25, weight: 750 }) : null;
  const contents = layoutCells(cells, x, title ? y + title.h + 9 : y);
  return title ? [title, ...contents] : contents;
}

export function updateTableCell(items, cell, text) {
  const cells = items.filter(item => item.tableId === cell.tableId && item.type === 'table-cell');
  const { x, y } = bounds(cells);
  const updated = layoutCells(cells.map(item => item.id === cell.id ? { ...item, text } : item), x, y);
  const byId = new Map(updated.map(item => [item.id, item]));
  return items.map(item => byId.get(item.id) ?? item);
}

export function resizeTable(items, tableId, right) {
  const cells = items.filter(item => item.type === 'table-cell' && item.tableId === tableId);
  if (!cells.length) return items;
  const box = bounds(cells);
  const columns = Math.max(...cells.map(cell => cell.column + cell.colSpan));
  const minimumWidth = cells[0].size * 2.4 * columns;
  const tableWidth = Math.max(minimumWidth, right - box.x);
  const resized = layoutCells(cells.map(cell => ({ ...cell, tableWidth })), box.x, box.y);
  const byId = new Map(resized.map(cell => [cell.id, cell]));
  return items.map(item => byId.get(item.id) ?? item);
}

export function calendarDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

export function revisionAppearance(timestamp, today = calendarDay()) {
  const age = Math.max(0, today - calendarDay(new Date(timestamp)));
  let bright = [36, 231, 118];
  let aged = [91, 138, 100];
  let progress = age / 7;
  if (age > 10) {
    bright = [255, 78, 89];
    aged = [136, 22, 42];
    progress = (age - 11) / 9;
  } else if (age > 7) {
    bright = [255, 166, 35];
    aged = [181, 112, 56];
    progress = (age - 8) / 2;
  }
  const fraction = Math.max(0, Math.min(1, progress));
  const channels = bright.map((channel, index) => Math.round(channel + (aged[index] - channel) * fraction));
  const linear = channels.map(channel => {
    const value = channel / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  const luminance = .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  const fill = '#' + channels.map(channel => channel.toString(16).padStart(2, '0')).join('');
  const label = 'Last revised ' + (age === 0 ? 'today' : age + (age === 1 ? ' day ago' : ' days ago'));
  return { fill, label, ink: luminance >= .18 ? '#000000' : '#ffffff' };
}

export function resetNoteRevisionDates(items, timestamp) {
  return items.map(item => item.type === 'notes'
    ? { ...item, revisedAt: timestamp, manualRevisedAt: timestamp,
      items: resetNoteRevisionDates(item.items, timestamp) }
    : item);
}

export function noteMinimumSize(note) {
  if (note.revisionHistory?.length) return { w: 228, h: 96 };
  if (note.revisedAt !== undefined) return { w: 182, h: 76 };
  if (note.done) return { w: 108, h: 40 };
  return { w: 0, h: 0 };
}

export function revisionDuration(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, '0')).join(':');
}

export function bestRevisionTime(history = []) {
  return history.reduce((best, entry) => Math.min(best, entry.durationSeconds), Infinity);
}

export function revisionElapsed(startedAt, now = Date.now()) {
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

function validTextLink(value) {
  try { return ['http:', 'https:', 'mailto:'].includes(new URL(value).protocol); }
  catch { return false; }
}

function appendTextRuns(row, line, offsets, item, prefixLength = 0) {
  if (!Object.keys(item.textMarks ?? {}).length && !item.textColors?.length && !item.textLinks?.length) {
    row.textContent = line;
    return;
  }
  function styleAt(character) {
    const index = (offsets[character] ?? -1) - prefixLength;
    if (character >= line.length || index < 0) return {};
    const attrs = {};
    const find = ranges => ranges?.find(range => index >= range.start && index < range.end);
    const color = find(item.textColors)?.color;
    const href = find(item.textLinks)?.href;
    if (color) attrs.fill = color;
    const marks = Object.fromEntries(['bold', 'italic', 'underline', 'strikethrough', 'code']
      .map(mark => [mark, find(item.textMarks?.[mark])?.value]));
    if (marks.bold !== undefined) attrs['font-weight'] = marks.bold ? 700 : 500;
    if (marks.italic !== undefined) attrs['font-style'] = marks.italic ? 'italic' : 'normal';
    if (marks.code) attrs['font-family'] = 'ui-monospace, SFMono-Regular, Consolas, monospace';
    if (marks.underline !== undefined || marks.strikethrough !== undefined || href) {
      const underline = marks.underline ?? item.underline ?? Boolean(href);
      const strike = marks.strikethrough ?? item.strikethrough;
      attrs['text-decoration'] = [underline && 'underline', strike && 'line-through'].filter(Boolean).join(' ') || 'none';
    }
    if (href && validTextLink(href)) {
      attrs['data-href'] = href;
      if (!color) attrs.fill = '#245dc4';
    }
    return attrs;
  }
  let start = 0;
  let previous = styleAt(0);
  for (let index = 1; index <= line.length; index++) {
    const next = styleAt(index);
    if (JSON.stringify(next) !== JSON.stringify(previous)) {
      row.append(svg('tspan', previous, line.slice(start, index)));
      start = index;
      previous = next;
    }
  }
  if (start < line.length) row.append(svg('tspan', previous, line.slice(start)));
}

export function renderElement(item, interactive = false) {
  const { x, y, w, h, fill, stroke, width, pattern, opacity } = item;
  const attrs = {
    fill, stroke, 'stroke-width': width, opacity: opacity / 100,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  };
  if (pattern !== 'solid') attrs['stroke-dasharray'] = pattern === 'dashed' ? width * 4 + ' ' + width * 3 : '1 ' + width * 3;
  const group = svg('g', interactive ? { 'data-id': item.id } : {});
  let shape;
  switch (item.type) {
    case 'rectangle':
      shape = svg('rect', { x, y, width: w, height: h, rx: item.radius ?? 7, ...attrs });
      break;
    case 'revision-cover': {
      const labelText = 'SKIP WHILE REVISING';
      const labelMeasure = measureText(labelText, 12, 700).w;
      const labelSize = Math.max(6, Math.min(12, (w - 12) / labelMeasure * 12));
      const labelWidth = Math.min(w, measureText(labelText, labelSize, 700).w + 14);
      const labelHeight = Math.max(16, labelSize + 8);
      const labelX = x + w - labelWidth;
      shape = svg('rect', {
        x, y, width: w, height: h, rx: 4, ...attrs,
        fill: fill === 'none' ? '#c9636d' : fill, 'fill-opacity': .32,
      });
      group.append(
        svg('rect', {
          x: labelX, y, width: labelWidth, height: labelHeight, rx: 4,
          fill: '#9f3441', opacity: Math.max(.78, opacity / 100), 'pointer-events': 'none',
        }),
        svg('text', {
          x: labelX + labelWidth / 2, y: y + labelHeight / 2, 'dominant-baseline': 'central',
          'text-anchor': 'middle', 'font-family': font, 'font-size': labelSize, 'font-weight': 750,
          fill: '#ffffff', 'pointer-events': 'none',
        }, labelText),
        svg('title', {}, labelText),
      );
      break;
    }
    case 'notes': {
      const revision = item.revisedAt === undefined ? null : revisionAppearance(item.revisedAt);
      const count = item.revisionHistory?.length ?? 0;
      const stats = count ? count + (count === 1 ? ' revision' : ' revisions')
        + ' · Best ' + revisionDuration(bestRevisionTime(item.revisionHistory)) : '';
      const captions = [
        revision && { text: revision.label, marker: 'data-note-revision' },
        stats && { text: stats, marker: 'data-note-revision-stats' },
      ].filter(Boolean);
      const ink = revision?.ink ?? stroke;
      shape = svg('rect', {
        x, y, width: w, height: h, rx: 8, ...attrs, fill: revision?.fill ?? fill, 'pointer-events': 'all',
      });
      const padding = Math.min(12, w * .1);
      const badge = item.done ? Math.min(23, w / 5, h * .45) : 0;
      const titleLeft = x + padding + (badge ? badge + padding / 2 : 0);
      const labelWidth = Math.max(0, x + w - padding - titleLeft);
      const titleX = titleLeft + labelWidth / 2;
      const captionSize = Math.min(12, h / (4 + captions.length), (w - padding * 2) / 13);
      const titleHeight = h - captionSize * (captions.length ? .35 + captions.length * 1.25 : 0);
      const titleY = y + titleHeight / 2;
      const size = Math.min(22, labelWidth / 3, titleHeight * .48);
      const lineHeight = size * 1.15;
      const availableHeight = titleHeight - Math.min(12, titleHeight * .2);
      const maxLines = lineHeight > 0 ? Math.max(1, Math.floor(availableHeight / lineHeight)) : 1;
      const measure = measureLine(size, 650);
      const title = item.title;
      const lines = wrapLine(title, labelWidth, measure);
      if (lines.length > maxLines) {
        lines.length = maxLines;
        const last = [...graphemes.segment(lines.at(-1))].map(({ segment }) => segment);
        while (last.length && measure(last.join('') + '…') > labelWidth) last.pop();
        lines[lines.length - 1] = last.join('').trimEnd() + '…';
      }
      const label = svg('text', {
        'dominant-baseline': 'central', 'text-anchor': 'middle',
        'font-family': font, 'font-size': size, 'font-weight': 650, fill: ink, opacity: opacity / 100,
        'pointer-events': 'none',
      });
      lines.forEach((line, index) => label.append(svg('tspan', {
        x: titleX, y: titleY + (index - (lines.length - 1) / 2) * lineHeight,
      }, line)));
      group.append(label);
      if (badge > 0) {
        const icon = svg('svg', {
          x: x + padding, y: titleY - badge / 2, width: badge, height: badge, viewBox: '0 0 24 24',
          'pointer-events': 'none', opacity: opacity / 100, 'aria-hidden': 'true',
        });
        icon.append(
          svg('rect', { x: 1, y: 1, width: 22, height: 22, rx: 6, fill: ink }),
          svg('path', {
            d: 'M6 12.5l4 4 8-9', fill: 'none', stroke: ink === '#ffffff' ? '#171717' : '#ffffff',
            'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
          }),
        );
        group.append(icon);
      }
      if (captions.length && captionSize > 0) {
        const measureCaption = measureLine(captionSize, 600);
        captions.forEach(({ text, marker }, index) => {
          const fittedSize = captionSize * Math.min(1, (w - padding * 2) / measureCaption(text));
          group.append(svg('text', {
            x: x + w / 2, y: y + titleHeight + captionSize * (.55 + index * 1.25),
            'dominant-baseline': 'central', 'text-anchor': 'middle', 'font-family': font,
            'font-size': fittedSize, 'font-weight': 600, fill: ink, opacity: opacity / 100,
            'pointer-events': 'none', [marker]: '',
          }, text));
        });
      }
      if (interactive && item.items) {
        group.setAttribute('tabindex', '0');
        group.setAttribute('role', 'button');
        group.setAttribute('aria-label', 'Open notes: ' + title);
        group.setAttribute('aria-description', [
          item.done && 'Completed.', revision && revision.label + '.', stats && stats + '.',
          'Double-click or press F2 to rename. Drag the right edge to resize.',
        ].filter(Boolean).join(' '));
        group.append(svg('title', {}, title));
        const centerY = y + h / 2;
        const halfGrip = Math.min(10, h * .25);
        const edge = {
          x1: x + w, x2: x + w, y1: centerY - halfGrip, y2: centerY + halfGrip,
          'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke',
        };
        group.append(
          svg('line', { ...edge, stroke: 'transparent', 'stroke-width': 13, 'data-handle': 'note-width' }),
          svg('line', { ...edge, class: 'note-width-grip', 'aria-hidden': 'true' }),
        );
      }
      break;
    }
    case 'ellipse':
      shape = svg('ellipse', { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, ...attrs });
      break;
    case 'diamond':
      shape = svg('polygon', { points: [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]].join(' '), ...attrs });
      break;
    case 'arrow':
    case 'line':
    case 'freehand': {
      const points = item.points.map(([dx, dy]) => [x + dx, y + dy]);
      const path = points.length === 1 ? [points[0], [points[0][0] + 0.01, points[0][1]]] : points;
      if (interactive) group.append(svg('polyline', { points: path.join(' '), fill: 'none', stroke: 'transparent', 'stroke-width': Math.max(12, width + 8) }));
      shape = svg('polyline', { points: path.join(' '), ...attrs, fill: 'none' });
      if (item.type === 'arrow' && points.length > 1) {
        const tip = points.at(-1);
        const prev = points.slice(0, -1).findLast(([px, py]) => px !== tip[0] || py !== tip[1]);
        if (prev) {
          const angle = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
          const length = Math.min(Math.max(9, width * 4), Math.hypot(tip[0] - prev[0], tip[1] - prev[1]) * .8);
          const ends = [-.48, .48].map(delta => [tip[0] - length * Math.cos(angle + delta), tip[1] - length * Math.sin(angle + delta)]);
          group.append(svg('polyline', { points: [ends[0], tip, ends[1]].join(' '), ...attrs, fill: 'none', 'stroke-dasharray': 'none' }));
        }
      }
      break;
    }
    case 'text': {
      if (interactive) group.append(svg('rect', { x, y, width: w, height: h, fill: 'transparent' }));
      const code = item.textKind === 'code';
      const inset = code ? 12 : 0;
      const topInset = code ? 12 + (item.codeLanguage ? 20 : 0) : 0;
      const alignment = textAlignment(item);
      const factor = { left: 0, center: .5, right: 1 }[alignment];
      const textX = code ? x + inset : x + w * factor;
      shape = svg('text', {
        x: textX, y: y + topInset + item.size, fill: stroke,
        'font-family': code ? 'ui-monospace, SFMono-Regular, Consolas, monospace' : font, 'font-size': item.size,
        'font-weight': item.weight, opacity: opacity / 100, 'xml:space': 'preserve', style: 'white-space: pre',
        'font-style': item.italic ? 'italic' : 'normal', 'text-decoration': textDecoration(item),
        'text-anchor': { left: 'start', center: 'middle', right: 'end' }[alignment],
      });
      if (item.labelBackdrop === true) {
        shape.setAttribute('stroke', '#f7f8f4');
        shape.setAttribute('stroke-width', '4');
        shape.setAttribute('paint-order', 'stroke');
      }
      const listPrefixLength = item.listId ? listMarker(item.listStyle ?? 'bullets', item.listOrdinal ?? item.listOrder).length : 0;
      textRows(item, formattedText(item)).forEach(({ line, inset, offsets }, index) => {
        const row = svg('tspan', { x: textX + inset * (1 - factor), y: y + topInset + item.size + index * item.size * 1.25 });
        appendTextRuns(row, line, offsets, item, listPrefixLength);
        shape.append(row);
      });
      if (code || item.textKind === 'quote') {
        const wrapper = svg('g');
        if (code) {
          wrapper.append(svg('rect', { x, y, width: w, height: h, rx: 8, fill: '#edf1f5', stroke: '#d3dce4' }));
          if (item.codeLanguage) wrapper.append(svg('text', { x: x + 12, y: y + 17, fill: '#536476',
            'font-family': font, 'font-size': 12, 'font-weight': 650 }, item.codeLanguage));
        } else wrapper.append(svg('rect', { x: x - 10, y, width: 3, height: h, rx: 1.5, fill: '#82a68c' }));
        wrapper.append(shape);
        shape = wrapper;
      }
      break;
    }
    case 'image':
      shape = svg('image', { x, y, width: w, height: h, href: item.src, opacity: opacity / 100, preserveAspectRatio: 'none' });
      break;
    case 'table-cell': {
      shape = svg('rect', { x, y, width: w, height: h, ...attrs, 'pointer-events': 'all' });
      const padding = padCell(item);
      const lines = textRows({ ...item, wrapWidth: w - 2 * padding.x }, item.text);
      const text = svg('text', {
        fill: defaultStyle.stroke, 'font-family': font, 'font-size': item.size, 'font-weight': item.weight,
        opacity: opacity / 100, style: 'white-space: pre',
      });
      lines.forEach(({ line, offsets, inset }, index) => {
        const row = svg('tspan', { x: x + padding.x + inset, y: y + padding.y + item.size * (1 + index * 1.25) });
        appendTextRuns(row, line, offsets, item);
        text.append(row);
      });
      group.append(text);
      break;
    }
  }
  if (interactive && ['rectangle', 'revision-cover', 'ellipse', 'diamond'].includes(item.type)) shape.setAttribute('pointer-events', 'all');
  group.prepend(shape);
  return group;
}

export function bounds(items) {
  if (!items.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const item of items) {
    if (pointTypes.has(item.type)) {
      for (const [dx, dy] of item.points) {
        left = Math.min(left, item.x + dx);
        top = Math.min(top, item.y + dy);
        right = Math.max(right, item.x + dx);
        bottom = Math.max(bottom, item.y + dy);
      }
    } else {
      left = Math.min(left, item.x);
      top = Math.min(top, item.y);
      right = Math.max(right, item.x + item.w);
      bottom = Math.max(bottom, item.y + item.h);
    }
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function enclosedItems(items, rectangle) {
  const parents = new Map(items.map(item => [item.id, item.id]));
  function root(id) {
    while (id !== parents.get(id)) {
      const parent = parents.get(id);
      parents.set(id, parents.get(parent));
      id = parents.get(id);
    }
    return id;
  }
  function join(a, b) {
    parents.set(root(a), root(b));
  }
  const groups = new Map();
  const tables = new Map();
  for (const item of items) {
    for (const [key, map] of [[item.group, groups], [item.tableId, tables]]) {
      if (!key) continue;
      if (map.has(key)) join(item.id, map.get(key));
      else map.set(key, item.id);
    }
    if (parents.has(item.labelFor)) join(item.id, item.labelFor);
  }

  const tolerance = 1e-6;
  const outside = new Set();
  for (const item of items) {
    const box = bounds([item]);
    if (box.x < rectangle.x - tolerance || box.y < rectangle.y - tolerance
      || box.x + box.w > rectangle.x + rectangle.w + tolerance
      || box.y + box.h > rectangle.y + rectangle.h + tolerance) outside.add(root(item.id));
  }
  return items.filter(item => !outside.has(root(item.id)));
}

export function exportSVG(items) {
  const { x, y, w, h } = bounds(items) ?? { x: 0, y: 0, w: 640, h: 400 };
  const root = svg('svg', { viewBox: [x - 24, y - 24, w + 48, h + 48].join(' '), width: w + 48, height: h + 48 });
  root.append(svg('rect', { x: x - 24, y: y - 24, width: w + 48, height: h + 48, fill: '#ffffff' }));
  for (const item of items) root.append(renderElement(item));
  return new XMLSerializer().serializeToString(root);
}

export function readBoard(raw) {
  const nested = [];
  const board = validateBoard(raw, nested);
  while (nested.length) {
    const note = nested.pop();
    validateBoard({ format: 'fieldnote', version: 1, items: note.items }, nested);
  }
  return board;
}

function validateBoard(raw, nested) {
  if (raw?.format !== 'fieldnote' || raw.version !== 1 || !Array.isArray(raw.items)) {
    throw new Error('Choose a Fieldnote board file.');
  }
  const color = /^(?:none|#[0-9a-f]{6})$/i;
  const number = value => Number.isFinite(value) && Math.abs(value) <= 1e7;
  const pair = point => Array.isArray(point) && point.length === 2 && point.every(number);
  const timestamp = value => Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
  const ids = new Set();
  const containers = new Set();
  for (const item of raw.items) {
    if (!item || !types.includes(item.type) || typeof item.id !== 'string' || ids.has(item.id)
      || ![item.x, item.y, item.w, item.h, item.width, item.opacity].every(number)
      || item.w < 0 || item.h < 0 || item.width < 1 || item.width > 32 || item.opacity < 0 || item.opacity > 100
      || !color.test(item.stroke) || !color.test(item.fill) || !['solid', 'dashed', 'dotted'].includes(item.pattern)
      || (pointTypes.has(item.type) && (!Array.isArray(item.points) || !item.points.length || !item.points.every(pair)))
      || (item.type === 'text' && (typeof item.text !== 'string' || !number(item.size) || item.size < 1 || !number(item.weight)))
      || (item.align !== undefined && (item.type !== 'text' || !['left', 'center', 'right'].includes(item.align)))
      || [item.italic, item.underline, item.strikethrough].some(value =>
        value !== undefined && (item.type !== 'text' || typeof value !== 'boolean'))
      || (item.textKind !== undefined && (item.type !== 'text' || !['heading', 'quote', 'code'].includes(item.textKind)))
      || (item.codeLanguage !== undefined && (item.textKind !== 'code' || typeof item.codeLanguage !== 'string' || item.codeLanguage.length > 30))
      || (item.textColors !== undefined && (!['text', 'table-cell'].includes(item.type) || !Array.isArray(item.textColors)
        || item.textColors.length > item.text.length || item.textColors.some((range, index) =>
          !range || !Number.isSafeInteger(range.start) || !Number.isSafeInteger(range.end)
          || range.start < 0 || range.end <= range.start || range.end > item.text.length
          || (index > 0 && item.textColors[index - 1].end > range.start)
          || typeof range.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(range.color))))
      || (item.textLinks !== undefined && (!['text', 'table-cell'].includes(item.type) || !Array.isArray(item.textLinks)
        || item.textLinks.length > item.text.length || item.textLinks.some((range, index) =>
          !range || !Number.isSafeInteger(range.start) || !Number.isSafeInteger(range.end)
          || range.start < 0 || range.end <= range.start || range.end > item.text.length
          || (index > 0 && item.textLinks[index - 1].end > range.start)
          || typeof range.href !== 'string' || !validTextLink(range.href))))
      || (item.textMarks !== undefined && (!['text', 'table-cell'].includes(item.type) || !item.textMarks || typeof item.textMarks !== 'object'
        || Array.isArray(item.textMarks) || Object.entries(item.textMarks).some(([mark, ranges]) =>
          !['bold', 'italic', 'underline', 'strikethrough', 'code'].includes(mark) || !Array.isArray(ranges)
          || ranges.length > item.text.length || ranges.some((range, index) =>
            !range || !Number.isSafeInteger(range.start) || !Number.isSafeInteger(range.end)
            || range.start < 0 || range.end <= range.start || range.end > item.text.length
            || typeof range.value !== 'boolean' || (index > 0 && ranges[index - 1].end > range.start)))))
      || (item.wrapWidth !== undefined && (item.type !== 'text' || item.labelFor || item.tableId
        || !number(item.wrapWidth) || item.wrapWidth <= 0))
      || (item.wrapCharacters !== undefined && (item.type !== 'text' || !Number.isSafeInteger(item.wrapCharacters)
        || item.wrapCharacters < 1 || item.wrapCharacters > 10000))
      || (item.listStyle !== undefined && (item.type !== 'text' || !listStyles.has(item.listStyle)))
      || ((item.listId !== undefined || item.listOrder !== undefined)
        && (item.type !== 'text' || typeof item.listId !== 'string' || !item.listId
          || !Number.isSafeInteger(item.listOrder) || item.listOrder < 0))
      || [item.listDepth, item.listOrdinal].some(value =>
        value !== undefined && (!item.listId || !Number.isSafeInteger(value) || value < 0))
      || (item.listStart !== undefined && (!item.listId || !Number.isSafeInteger(item.listStart) || item.listStart < 1))
      || (item.type === 'image' && (typeof item.src !== 'string' || !imageSource.test(item.src)))) {
      throw new Error('This board file contains an invalid element.');
    }
    if ((item.tableId !== undefined && (typeof item.tableId !== 'string' || !item.tableId || !['text', 'table-cell'].includes(item.type)))
      || (item.tableWidth !== undefined && (item.type !== 'table-cell' || !number(item.tableWidth) || item.tableWidth <= 0))
      || (item.type === 'table-cell' && (!item.tableId || typeof item.text !== 'string' || !number(item.size) || item.size < 1
        || !number(item.weight) || ![item.row, item.column, item.rowSpan, item.colSpan].every(value =>
          Number.isSafeInteger(value) && value >= 0 && value <= 10000) || !item.rowSpan || !item.colSpan))) {
      throw new Error('This board file contains an invalid table cell.');
    }
    if (item.type === 'notes') {
      if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 80 || !Array.isArray(item.items)) {
        throw new Error('This board file contains an invalid note container.');
      }
      if ((item.done !== undefined && typeof item.done !== 'boolean')
        || (item.revisedAt !== undefined && !timestamp(item.revisedAt))
        || (item.manualRevisedAt !== undefined && !timestamp(item.manualRevisedAt))
        || (item.revisionStartedAt !== undefined && !timestamp(item.revisionStartedAt))
        || (item.view !== undefined && (!item.view || typeof item.view !== 'object' || Array.isArray(item.view)
          || !Number.isFinite(item.view.scale) || item.view.scale < .08 || item.view.scale > 8
          || !Number.isFinite(item.view.centerX) || Math.abs(item.view.centerX) > 1e8
          || !Number.isFinite(item.view.centerY) || Math.abs(item.view.centerY) > 1e8))
        || (item.revisionHistory !== undefined && (!Array.isArray(item.revisionHistory)
          || item.revisionHistory.some(entry => !entry || !timestamp(entry.finishedAt)
            || !Number.isSafeInteger(entry.durationSeconds) || entry.durationSeconds < 1)))) {
        throw new Error('This board file contains an invalid note status.');
      }
      nested.push(item);
    }
    ids.add(item.id);
    if (labelTypes.has(item.type)) containers.add(item.id);
  }
  const labels = new Set();
  for (const item of raw.items) {
    if (item.labelFor === undefined) continue;
    if (item.type !== 'text' || !containers.has(item.labelFor) || labels.has(item.labelFor)) {
      throw new Error('This board file contains an invalid label.');
    }
    labels.add(item.labelFor);
  }
  return {
    format: 'fieldnote', version: 1,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 80) || 'Untitled board' : 'Untitled board',
    items: raw.items,
    grid: raw.grid !== false,
  };
}

export function starterBoard() {
  const label = (text, x, y, props) => textElement(text, x, y, props);
  const arrow = (x, y, points) => make('arrow', { x, y, points, stroke: '#668473', width: 1.8 });
  const card = (x, y, w, h, fill, heading, subheading, stroke = '#719582') => {
    const group = crypto.randomUUID();
    return [
      make('rectangle', { x, y, w, h, fill, stroke, group, radius: 13, width: 1.7 }),
      label(heading, x + 18, y + 13, { group, size: 18, weight: 700 }),
      label(subheading, x + 18, y + 40, { group, size: 12, stroke: '#486457' }),
    ];
  };
  const intake = card(0, 142, 162, 79, '#e0eddf', 'New idea', 'Capture it early');
  const review = card(226, 142, 162, 79, '#f6ead3', 'Review', 'Is it ready to try?', '#a18e61');
  const build = card(495, 91, 181, 77, '#dcece5', 'Build a draft', 'Make the smallest version');
  const park = card(495, 207, 181, 77, '#ede8f4', 'Park for later', 'Keep the idea handy', '#998aac');
  return {
    format: 'fieldnote', version: 1, title: 'Project kickoff', grid: true,
    items: [
      label('PROJECT KICKOFF', 0, 0, { size: 12, weight: 800, stroke: '#527a64' }),
      label('From idea to first draft', 0, 25, { size: 37, weight: 750 }),
      arrow(174, 181, [[0, 0], [40, 0]]),
      arrow(400, 181, [[0, 0], [28, 0], [28, -51], [83, -51]]),
      arrow(428, 181, [[0, 0], [0, 64], [55, 64]]),
      ...intake, ...review, ...build, ...park,
      label('Ready', 444, 106, { size: 12, weight: 650, stroke: '#527a64' }),
      label('Later', 444, 221, { size: 12, weight: 650, stroke: '#527a64' }),
      make('freehand', { x: 7, y: 266, points: [[0, 0], [2, 9], [8, 15], [17, 18], [27, 17], [38, 12], [47, 6]], stroke: '#648a72', width: 1.7 }),
      label('Start with one good question.', 61, 269, { size: 17, weight: 550, stroke: '#527a64' }),
    ],
  };
}
