import {
  defaultStyle, svg, make, renderElement, pointTypes, bounds, textElement,
  measureText, readBoard, exportSVG, starterBoard, imageSource, font, labelTypes,
  labelCenter, positionLabel, listStyleOf, sizeTextItem, compactListOrder, listPasteRows,
  readClipboardTable, tableElements, updateTableCell, resizeTable,
  minimumTextWidth, reflowTextItems,
  canvasText, pasteWrapCharacters, textAlignment, textDecoration, enclosedItems, calendarDay, noteMinimumSize,
  revisionDuration, bestRevisionTime, revisionElapsed, resetNoteRevisionDates,
} from './board.js';
import { readRichClipboard, richBlockElements, safeLink } from './rich-paste.js';

const $ = id => document.getElementById(id);
const canvas = $('canvas');
const surface = $('surface');
const elements = $('elements');
const overlay = $('overlay');
const selectionHit = $('selection-hit');
const searchPanel = $('canvas-search');
const searchQuery = $('search-query');
const searchHighlights = $('search-highlights');
const workspace = canvas.closest('.workspace');
const notesDialog = $('notes-dialog');
const revisionClearDialog = $('revision-clear-dialog');
const noteTitleInput = $('note-title-editor');
const notice = $('notice');

const paths = {
  select: '<path d="m5 3 13 10-6 .8-2.7 5.5L5 3Z"/>',
  hand: '<path d="M8 12V5a1.4 1.4 0 0 1 2.8 0v5-7a1.4 1.4 0 0 1 2.8 0v7-5a1.4 1.4 0 0 1 2.8 0v6-3a1.4 1.4 0 0 1 2.8 0v7a6 6 0 0 1-11.3 2.8l-3-4.2a1.5 1.5 0 0 1 2.3-1.9L8 12Z"/>',
  rectangle: '<rect x="4" y="5" width="16" height="14" rx="2"/>',
  'revision-cover': '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M4 9h16M7 13h10m-10 3h7"/>',
  notes: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7 9h10m-10 4h8m-8 3h5"/>',
  diamond: '<path d="m12 3 9 9-9 9-9-9 9-9Z"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8" ry="8"/>',
  arrow: '<path d="M4 18 19 5m-8 0h8v8"/>',
  line: '<path d="M4 19 20 5"/>',
  freehand: '<path d="m15.5 4.5 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19l-5 1Z"/>',
  text: '<path d="M5 7V4h14v3M12 4v16m-3 0h6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 4-3 3 2 4-5 5 6"/>',
  eraser: '<path d="m13 5-9 9a2 2 0 0 0 0 2.8L7.2 20H12l8-8a2 2 0 0 0 0-2.8L16 5a2 2 0 0 0-3 0ZM8 10l7 7m-3 3h8"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 3.3 2.2c-.7.3-1 .7-1 1.8m0 3.4h.01"/>',
  board: '<rect x="4" y="4" width="16" height="14" rx="2"/><path d="M8 8h8m-8 4h4m0 6v3m-3 0h6"/>',
  menu: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  export: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  reset: '<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  undo: '<path d="m8 5-4 5 4 5m-4-5h10a5 5 0 0 1 5 5v2"/>',
  redo: '<path d="m16 5 4 5-4 5m4-5H10a5 5 0 0 0-5 5v2"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  fit: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="15" cy="17" r="2" fill="white"/>',
  keyboard: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6.5 9h.01m3.65 0h.01m3.65 0h.01m3.65 0h.01M6.5 12h.01m3.65 0h.01m3.65 0h.01m3.65 0h.01M8 15h8"/>',
  duplicate: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  front: '<rect x="8" y="4" width="12" height="12" rx="2"/><path d="M8 8H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2"/>',
  back: '<rect x="4" y="8" width="12" height="12" rx="2"/><path d="M16 16h2a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v2"/>',
  delete: '<path d="M4 7h16m-14 0 1 13h10l1-13m-9 0V4h6v3m-5 4v5m4-5v5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  previous: '<path d="m6 15 6-6 6 6"/>',
  next: '<path d="m6 9 6 6 6-6"/>',
};
function icon(name, size = 19) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

const toolGroups = [
  [['select', 'Select', 'V'], ['hand', 'Hand', 'H']],
  [['rectangle', 'Rectangle', 'R'], ['revision-cover', 'Revision cover', 'C'], ['diamond', 'Diamond', 'D'], ['ellipse', 'Ellipse', 'O'], ['arrow', 'Arrow', 'A'], ['line', 'Line', 'L'], ['freehand', 'Draw', 'P'], ['text', 'Text', 'T'], ['image', 'Image', 'I']],
  [['notes', 'Note container', 'N']],
  [['eraser', 'Eraser', 'E']],
];
const shortcuts = new Map(toolGroups.flat().map(([id, , key]) => [key.toLowerCase(), id]));
for (const [groupIndex, group] of toolGroups.entries()) {
  if (groupIndex) {
    const divider = document.createElement('span');
    divider.className = 'tool-divider';
    $('tools').append(divider);
  }
  for (const [id, label, key] of group) {
    const button = document.createElement('button');
    button.innerHTML = icon(id, 20);
    button.className = 'tool-button';
    button.dataset.tool = id;
    button.title = label + ' (' + key + ')';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-keyshortcuts', key);
    button.addEventListener('click', () => chooseTool(id));
    $('tools').append(button);
  }
}
const icons = {
  'board-icon': 'board', 'file-menu-button': 'menu', 'export-icon': 'export', 'properties-icon': 'sliders',
  'help': 'help', 'empty-icon': 'freehand', 'undo': 'undo', 'redo': 'redo', 'zoom-out': 'minus',
  'zoom-in': 'plus', 'fit': 'fit', 'shortcut-icon': 'keyboard', 'close-help': 'close',
  'search-toggle': 'search', 'search-previous': 'previous', 'search-next': 'next', 'search-close': 'close',
  'notes-close': 'close',
};
for (const [id, name] of Object.entries(icons)) $(id).innerHTML = icon(name, id === 'empty-icon' ? 26 : 18);
for (const button of $('selection-actions').querySelectorAll('button')) {
  button.innerHTML = icon(button.dataset.action, 18);
  button.className = 'icon-button';
}

const localKey = 'fieldnote.board.v1';
$('reset-board').innerHTML = icon('reset', 17) + '<span>Reset</span>';
let board;
try {
  board = readBoard(JSON.parse(localStorage.getItem(localKey)));
} catch {
  board = starterBoard();
}
let tool = 'select';
let spaceHeld = false;
let view = { x: 0, y: 0, scale: 1 };
let selection = new Set();
let inspectedId = null;
let style = { ...defaultStyle };
let undo = [];
let redo = [];
let gesture = null;
let textEditor = null;
let lastCanvasClick = null;
const noteClickDelay = 350;
let pendingNoteOpen;
let renamingNoteId = null;
let copyBuffer = [];
let noticeTimer;
let searchResults = [];
let searchIndex = -1;
let searchDelay;
let searchRun;
let noteSession = null;
let pendingConfirmation = null;

function confirmAction(title, description, label, action) {
  const dialog = $('confirm-dialog');
  if (dialog.open) return;
  $('confirm-heading').textContent = title;
  $('confirm-description').textContent = description;
  $('confirm-action').textContent = label;
  pendingConfirmation = action;
  dialog.showModal();
}
$('confirm-action').addEventListener('click', () => {
  const action = pendingConfirmation;
  pendingConfirmation = null;
  $('confirm-dialog').close();
  action?.();
});
$('confirm-dialog').addEventListener('close', () => { pendingConfirmation = null; });

function readOnly() {
  return noteSession?.locked === true;
}

function parentBoard(scene, session) {
  if (scene === session.original) return session.board;
  const { board: parent, id } = session;
  const { title, items: contents, grid, done, revisedAt, manualRevisedAt, revisionStartedAt, revisionHistory, view: noteView } = scene;
  const items = parent.items.map(item => {
    if (item.id !== id) return item;
    const minimum = noteMinimumSize(scene);
    return {
      ...item, title, items: contents, grid, done, revisedAt, manualRevisedAt, revisionStartedAt, revisionHistory,
      view: noteView,
      w: Math.max(item.w, minimum.w), h: Math.max(item.h, minimum.h),
    };
  });
  return { ...parent, items };
}

function mainBoard() {
  let scene = board;
  let sceneView = noteSession ? storedView(view) : undefined;
  for (let session = noteSession; session; session = session.parent) {
    scene = parentBoard(sceneView ? { ...scene, view: sceneView } : scene, session);
    sceneView = session.parent ? storedView(session.view) : undefined;
  }
  return scene;
}

function storedView(current = view) {
  return {
    scale: current.scale,
    centerX: (canvas.clientWidth / 2 - current.x) / current.scale,
    centerY: (canvas.clientHeight / 2 - current.y) / current.scale,
  };
}

function restoreStoredView(saved) {
  if (!saved) return null;
  return {
    scale: saved.scale,
    x: canvas.clientWidth / 2 - saved.centerX * saved.scale,
    y: canvas.clientHeight / 2 - saved.centerY * saved.scale,
  };
}

function notify(message) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 3200);
}
function persist() {
  try {
    localStorage.setItem(localKey, JSON.stringify(mainBoard()));
    $('save-status').innerHTML = icon('check', 14) + 'Saved locally';
  } catch {
    $('save-status').textContent = 'Local save unavailable';
    notify('Local storage is unavailable. Export a board file to keep your work.');
  }
}
function commit(next, previous = board) {
  undo.push(previous);
  if (undo.length > 100) undo.shift();
  redo = [];
  board = { ...next, items: compactListOrder(next.items) };
  persist();
  render();
  if (noteSession) updateRevisionTracker();
  if (next.items !== previous.items) refreshSearch();
}
function commitItems(items) {
  commit({ ...board, items });
}
function history(direction) {
  if (gesture || readOnly()) return;
  const source = direction === 'undo' ? undo : redo;
  const destination = direction === 'undo' ? redo : undo;
  if (!source.length) return;
  destination.push(board);
  board = source.pop();
  selection.clear();
  persist();
  render();
  if (noteSession) updateRevisionTracker();
  refreshSearch();
}
function chooseTool(value) {
  if (gesture || readOnly()) return;
  if (value === 'image') {
    $('image-file').click();
    return;
  }
  tool = value;
  if (value !== 'select') selection.clear();
  render();
}

function updateNotesHeader() {
  const locked = readOnly();
  $('notes-delete').hidden = Boolean(noteSession?.parent?.locked);
  $('notes-heading').textContent = board.title;
  $('notes-status').textContent = locked ? 'Read-only' : 'Editing';
  $('notes-done').setAttribute('aria-pressed', String(board.done === true));
  $('notes-lock').textContent = locked ? 'Unlock' : 'Lock';
  $('notes-close').setAttribute('aria-label', noteSession.parent ? 'Back to parent notes' : 'Close notes');
  notesDialog.classList.toggle('notes-locked', locked);
  canvas.setAttribute('aria-label', locked ? 'Read-only notes canvas' : 'Notes drawing canvas');
}

const revisionDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const revisionPercent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
let displayedRevisionHistory;

function updateRevisionTracker() {
  const running = board.revisionStartedAt !== undefined;
  $('revision-toggle').textContent = running ? 'Finish Revision' : 'Start Revision';

  const history = board.revisionHistory;
  if (history === displayedRevisionHistory) return;
  displayedRevisionHistory = history;
  const entries = history ?? [];
  const first = entries[0];
  const last = entries.at(-1);
  $('revision-count').textContent = entries.length;
  $('revision-best').textContent = last ? revisionDuration(bestRevisionTime(entries)) : '—';
  $('revision-last').textContent = last
    ? revisionDuration(last.durationSeconds) + ' · ' + revisionDate.format(last.finishedAt)
    : '—';
  $('revision-history').hidden = !entries.length;
  if (!entries.length) $('revision-history').open = false;
  const rows = entries.map((entry, index) => {
    const row = document.createElement('li');
    const date = document.createElement('time');
    date.dateTime = new Date(entry.finishedAt).toISOString();
    date.textContent = revisionDate.format(entry.finishedAt);
    const duration = document.createElement('strong');
    duration.textContent = revisionDuration(entry.durationSeconds);
    const comparison = document.createElement('span');
    const change = (first.durationSeconds - entry.durationSeconds) / first.durationSeconds;
    comparison.textContent = index === 0 ? 'Baseline' : change === 0 ? 'Same as first'
      : revisionPercent.format(Math.abs(change)) + (change > 0 ? ' faster' : ' slower');
    row.append(date, duration, comparison);
    return row;
  });
  $('revision-entries').replaceChildren(...rows.reverse());
}

function openNotes(item) {
  if (!item) return;
  if (!searchPanel.hidden) closeSearch();
  const lastTimedRevision = item.revisionHistory?.at(-1)?.finishedAt;
  const manualRevisedAt = item.manualRevisedAt ?? (item.revisedAt !== lastTimedRevision ? item.revisedAt : undefined);
  const original = {
    format: 'fieldnote', version: 1, title: item.title, items: item.items, grid: item.grid !== false,
    done: item.done, revisedAt: item.revisedAt, manualRevisedAt,
    revisionStartedAt: item.revisionStartedAt, revisionHistory: item.revisionHistory, view: item.view,
  };
  noteSession = { id: item.id, original, board, view, style, undo, redo, locked: true, parent: noteSession };
  board = original;
  selection.clear();
  inspectedId = null;
  lastCanvasClick = null;
  undo = [];
  redo = [];
  tool = 'hand';
  updateNotesHeader();
  $('revision-history').open = false;
  updateRevisionTracker();
  if (!notesDialog.open) {
    notesDialog.append(workspace, notice);
    notesDialog.showModal();
  }
  canvasSize = { w: canvas.clientWidth, h: canvas.clientHeight };
  view = restoreStoredView(item.view) ?? view;
  if (item.view) view = clampReadOnlyView(view);
  if (item.view) render();
  else fit();
  $('notes-close').focus();
}

function closeNotes() {
  if (!noteSession) return;
  if (gesture) endGesture(true);
  if (textEditor) textEditor.input.blur();
  if (!searchPanel.hidden) closeSearch();
  const parent = noteSession;
  const next = parentBoard({ ...board, view: storedView(view) }, parent);
  ({ board, view, style, undo, redo } = parent);
  noteSession = parent.parent;
  selection.clear();
  inspectedId = null;
  lastCanvasClick = null;
  spaceHeld = false;
  tool = readOnly() ? 'hand' : 'select';
  if (!noteSession) {
    notesDialog.before(workspace);
    notesDialog.after(notice);
    canvas.setAttribute('aria-label', 'Drawing canvas');
    notesDialog.close();
  }
  canvasSize = { w: canvas.clientWidth, h: canvas.clientHeight };
  if (next !== board) commit(next);
  else {
    render();
    if (noteSession) updateRevisionTracker();
  }
  const trigger = [...elements.querySelectorAll('[data-id]')].find(node => node.dataset.id === parent.id);
  (trigger ?? canvas).focus({ preventScroll: true });
}

$('notes-close').addEventListener('click', closeNotes);
$('notes-done').addEventListener('click', () => {
  commit({ ...board, done: !board.done });
});
$('notes-revised').addEventListener('click', () => {
  const now = Date.now();
  commit({ ...board, revisedAt: now, manualRevisedAt: now });
  notify('Marked revised today.');
});
$('revision-clear').addEventListener('click', () => {
  revisionClearDialog.showModal();
});
$('revision-clear-confirm').addEventListener('click', () => {
  revisionClearDialog.close();
  commit({ ...board, revisedAt: board.manualRevisedAt, revisionHistory: undefined });
  $('revision-toggle').focus();
  notify('Revision history cleared.');
});
$('revision-toggle').addEventListener('click', () => {
  const now = Date.now();
  const startedAt = board.revisionStartedAt;
  if (startedAt === undefined) {
    commit({ ...board, revisionStartedAt: now });
    return;
  }
  const history = board.revisionHistory ?? [];
  const durationSeconds = Math.max(1, revisionElapsed(startedAt, now));
  const newBest = history.length > 0 && durationSeconds < bestRevisionTime(history);
  commit({
    ...board, revisedAt: now, revisionStartedAt: undefined,
    revisionHistory: [...history, { finishedAt: now, durationSeconds }],
  });
  notify(newBest ? '🎉 New Personal Best!' : 'Revision saved.');
});
function positionNoteTitleInput() {
  const item = byId(renamingNoteId);
  if (!item) return;
  const width = Math.min(Math.max(160, item.w * view.scale), canvas.clientWidth - 16);
  const x = view.x + (item.x + item.w / 2) * view.scale;
  const y = view.y + (item.y + item.h / 2) * view.scale;
  noteTitleInput.style.width = width + 'px';
  noteTitleInput.style.left = Math.max(8, Math.min(x - width / 2, canvas.clientWidth - width - 8)) + 'px';
  noteTitleInput.style.top = Math.max(22, Math.min(y, canvas.clientHeight - 22)) + 'px';
}

function startNoteRename(item) {
  clearTimeout(pendingNoteOpen);
  selection = new Set([item.id]);
  inspectedId = null;
  renamingNoteId = item.id;
  noteTitleInput.value = item.title;
  noteTitleInput.hidden = false;
  render();
  noteTitleInput.focus({ preventScroll: true });
  noteTitleInput.select();
}

function finishNoteRename(cancelled = false) {
  if (!renamingNoteId) return;
  const item = byId(renamingNoteId);
  const title = noteTitleInput.value.trim() || 'Notes';
  renamingNoteId = null;
  noteTitleInput.hidden = true;
  if (!cancelled && item && title !== item.title) {
    commitItems(board.items.map(other => other.id === item.id ? { ...item, title } : other));
  } else {
    render();
  }
}

noteTitleInput.addEventListener('blur', () => finishNoteRename());
noteTitleInput.addEventListener('keydown', event => {
  if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
  event.preventDefault();
  finishNoteRename(event.key === 'Escape');
  canvas.focus({ preventScroll: true });
});

$('notes-lock').addEventListener('click', () => {
  if (gesture) endGesture(true);
  if (textEditor) textEditor.input.blur();
  const lockedView = { ...view };
  noteSession.locked = !noteSession.locked;
  selection.clear();
  inspectedId = null;
  tool = readOnly() ? 'hand' : 'select';
  render();
  view = lockedView;
  if (readOnly()) view = clampReadOnlyView(view);
  canvasSize = { w: canvas.clientWidth, h: canvas.clientHeight };
  applyView();
  renderOverlay();
  persist();
});
$('notes-delete').addEventListener('click', () => {
  if (!noteSession || noteSession.parent?.locked) return;
  const { id } = noteSession;
  const title = board.title;
  confirmAction('Delete Notes?', 'Delete “' + title + '” and all notes inside? You can undo this action.', 'Delete', () => {
    closeNotes();
    selection.clear();
    commitItems(board.items.filter(item => item.id !== id));
  });
});
notesDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeNotes();
});

function cancelSearchRun() {
  clearTimeout(searchDelay);
  if (!searchRun) return;
  clearTimeout(searchRun.timeout);
  searchRun.worker.terminate();
  searchRun = null;
}

function renderSearchHighlights() {
  if (!searchResults.length) {
    searchHighlights.replaceChildren();
    return;
  }
  const ids = new Set(searchResults);
  const activeId = searchResults[searchIndex];
  const outline = item => {
    const current = item.id === activeId;
    const padding = (current ? 5 : 3) / view.scale;
    return svg('rect', {
      x: item.x - padding, y: item.y - padding, width: item.w + padding * 2, height: item.h + padding * 2,
      rx: 4 / view.scale, fill: current ? '#eab94a28' : 'none', stroke: current ? '#9a600b' : '#c58b39',
      'stroke-width': current ? 2 : 1.25, 'vector-effect': 'non-scaling-stroke',
      'data-search-match': item.id, 'data-search-active': current,
    });
  };
  searchHighlights.replaceChildren(...board.items.filter(item => ids.has(item.id)).map(outline));
}

function revealSearchResult() {
  const item = byId(searchResults[searchIndex]);
  if (!item || gesture || textEditor) {
    renderSearchHighlights();
    return;
  }
  const canvasBounds = canvas.getBoundingClientRect();
  const panelBottom = searchPanel.getBoundingClientRect().bottom - canvasBounds.top;
  const top = Math.min(panelBottom + 16, canvas.clientHeight * .5);
  const height = canvas.clientHeight - top;
  const scale = Math.max(.08, Math.min(
    Math.max(.85, view.scale), (canvas.clientWidth - 42) / Math.max(item.w, 1), (height - 40) / Math.max(item.h, 1),
  ));
  view = {
    scale,
    x: canvas.clientWidth / 2 - (item.x + item.w / 2) * scale,
    y: top + height / 2 - (item.y + item.h / 2) * scale,
  };
  applyView();
  renderOverlay();
}

function updateSearchUI(message, reveal = false) {
  $('search-status').textContent = message ?? (searchResults.length
    ? searchResults.length === 1 ? '1 matching text block' : (searchIndex + 1) + ' of ' + searchResults.length + ' matching text blocks'
    : 'No matches');
  $('search-previous').disabled = searchResults.length < 2;
  $('search-next').disabled = searchResults.length < 2;
  if (reveal && searchResults.length) revealSearchResult();
  else renderSearchHighlights();
}

function refreshSearch(reveal = false) {
  if (searchPanel.hidden) return;
  cancelSearchRun();
  const current = reveal ? null : searchResults[searchIndex];
  searchResults = [];
  searchIndex = -1;
  const mode = $('search-mode').value;
  const query = mode === 'regex' ? searchQuery.value : searchQuery.value.trim();
  if (!query.length) {
    updateSearchUI('');
    return;
  }
  updateSearchUI('Searching…');
  searchDelay = setTimeout(() => {
    let worker;
    try {
      worker = new Worker(new URL('./search.js', import.meta.url), { type: 'module' });
    } catch {
      updateSearchUI('Could not start search');
      return;
    }
    function finish({ ids = [], error }) {
      if (searchRun?.worker !== worker) return;
      cancelSearchRun();
      searchResults = ids;
      searchIndex = ids.length ? Math.max(0, ids.indexOf(current)) : -1;
      updateSearchUI(error, reveal);
    }
    const timeout = setTimeout(() => finish({ error: 'Search took too long. Try a simpler query.' }), 2000);
    searchRun = { worker, timeout };
    worker.onmessage = event => finish(event.data);
    worker.onerror = () => finish({ error: 'Could not search this board' });
    const entries = [...board.items].sort((a, b) => a.y - b.y || a.x - b.x)
      .map(item => ({ id: item.id, text: canvasText(item) })).filter(entry => entry.text.trim());
    worker.postMessage({ query, mode, matchCase: $('search-case').checked, entries });
  }, 90);
}

function stepSearch(direction) {
  if (!searchResults.length) return;
  searchIndex = (searchIndex + direction + searchResults.length) % searchResults.length;
  updateSearchUI(undefined, true);
}

function openSearch() {
  if (searchPanel.hidden) {
    searchPanel.hidden = false;
    $('search-toggle').setAttribute('aria-expanded', 'true');
    refreshSearch(true);
  }
  searchQuery.focus();
  searchQuery.select();
}

function closeSearch() {
  cancelSearchRun();
  searchPanel.hidden = true;
  $('search-toggle').setAttribute('aria-expanded', 'false');
  searchResults = [];
  searchIndex = -1;
  renderSearchHighlights();
  (readOnly() ? canvas : $('search-toggle')).focus();
}

$('search-toggle').addEventListener('click', () => searchPanel.hidden ? openSearch() : closeSearch());
$('search-close').addEventListener('click', closeSearch);
$('search-previous').addEventListener('click', () => stepSearch(-1));
$('search-next').addEventListener('click', () => stepSearch(1));
searchQuery.addEventListener('input', () => refreshSearch(true));
$('search-mode').addEventListener('change', () => refreshSearch(true));
$('search-case').addEventListener('change', () => refreshSearch(true));
searchQuery.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  stepSearch(event.shiftKey ? -1 : 1);
});

const strokeColors = [
  ['Ink', '#223b30'], ['Royal Blue', '#1647ED'], ['Amethyst', '#8226D9'],
  ['Emerald', '#00895D'], ['Ruby', '#D91E48'], ['Gold', '#A85F00'],
];
const fillColors = [
  ['Transparent', 'none'], ['Royal Blue', '#82AEFF'], ['Amethyst', '#C693FF'],
  ['Emerald', '#43DB9B'], ['Ruby', '#FF7891'], ['Gold', '#FFCC4D'],
];

function buildStyles() {
  for (const [key, colors] of [['stroke', strokeColors], ['fill', fillColors]]) {
    for (const [name, value] of colors) {
      const button = document.createElement('button');
      button.className = 'swatch' + (value === 'none' ? ' transparent' : '');
      button.style.setProperty('--swatch', value);
      button.title = name;
      button.setAttribute('aria-label', name);
      button.dataset.value = value;
      button.addEventListener('click', () => setStyle(key, value));
      $(key + '-colors').append(button);
    }
  }
  for (const [key, values] of [['width', [[1, 'Thin'], [2, 'Medium'], [4, 'Thick']]], ['pattern', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]]]) {
    for (const [value, name] of values) {
      const button = document.createElement('button');
      button.dataset.value = value;
      button.title = name;
      button.setAttribute('aria-label', name);
      const dash = { dashed: '5 3', dotted: '1 4' }[value] ?? 'none';
      button.innerHTML = `<svg width="26" height="17" viewBox="0 0 26 17" aria-hidden="true"><path d="M3 8.5h20" fill="none" stroke="currentColor" stroke-width="${key === 'width' ? value : 1.7}" stroke-dasharray="${dash}" stroke-linecap="round"/></svg>`;
      button.addEventListener('click', () => setStyle(key, value));
      $(key + '-controls').append(button);
    }
  }
  $('opacity').addEventListener('input', event => { $('opacity-value').value = event.target.value + '%'; });
  $('opacity').addEventListener('change', event => setStyle('opacity', Number(event.target.value)));
}
function setStyle(key, value) {
  const selected = board.items.filter(item => selection.has(item.id) && acceptsStyle(item, key));
  if (selected.length) {
    const ids = new Set(selected.map(item => item.id));
    if (selected.some(item => item[key] !== value)) {
      commitItems(board.items.map(item => ids.has(item.id) ? { ...item, [key]: value } : item));
    }
  } else if (!selection.size) {
    style = { ...style, [key]: value };
  }
  renderUI();
}
function acceptsStyle(item, key) {
  if (key === 'opacity') return true;
  if (item.type === 'image') return false;
  if (item.type === 'text') return key === 'stroke';
  if (key === 'fill') return !pointTypes.has(item.type);
  return true;
}

const textSizeInput = $('text-size');
const textAlignmentInput = $('text-alignment');
const textMarkButtons = [...$('text-properties').querySelectorAll('[data-text-mark]')];
const textMarkShortcuts = new Map([['b', 'bold'], ['i', 'italic'], ['u', 'underline']]);

function selectedText() {
  return board.items.filter(item => item.type === 'text' && selection.has(item.id));
}

function hasTextMark(item, mark) {
  return mark === 'bold' ? item.weight >= 600 : item[mark] === true;
}

function formatText(items, changes) {
  if (readOnly() || gesture || !items.length) return;
  const ids = new Set(items.map(item => item.id));
  if (!items.some(item => Object.entries(changes).some(([key, value]) => item[key] !== value))) return;
  const updated = board.items.map(item => ids.has(item.id) ? sizeTextItem({ ...item, ...changes }) : item);
  commitItems(alignLabels(updated));
}

function toggleTextMark(mark, items = selectedText()) {
  const enabled = !items.every(item => hasTextMark(item, mark));
  formatText(items, mark === 'bold' ? { weight: enabled ? 700 : 500 } : { [mark]: enabled });
}

function renderTextProperties(items) {
  $('text-properties').hidden = !items.length;
  if (!items.length) return;
  for (const button of textMarkButtons) {
    const values = items.map(item => hasTextMark(item, button.dataset.textMark));
    button.setAttribute('aria-pressed', values.every(Boolean) ? 'true' : values.some(Boolean) ? 'mixed' : 'false');
  }
  const [first] = items;
  const alignment = textAlignment(first);
  textSizeInput.value = items.every(item => item.size === first.size) ? first.size : '';
  textAlignmentInput.value = items.every(item => textAlignment(item) === alignment) ? alignment : '';
}

for (const button of textMarkButtons) {
  button.addEventListener('click', () => toggleTextMark(button.dataset.textMark));
}
textSizeInput.addEventListener('change', () => {
  if (textSizeInput.validity.valid && Number.isFinite(textSizeInput.valueAsNumber)) {
    formatText(selectedText(), { size: textSizeInput.valueAsNumber });
  }
  renderTextProperties(selectedText());
});
textSizeInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') textSizeInput.blur();
});
textAlignmentInput.addEventListener('change', () => {
  if (textAlignmentInput.value) formatText(selectedText(), { align: textAlignmentInput.value });
});

function inspectedListItem() {
  const item = byId(inspectedId);
  if (!item) return null;
  if (listStyleOf(item)) return item;
  return board.items.find(other => (other.labelFor === item.id || (item.group && other.group === item.group))
    && listStyleOf(other)) ?? null;
}
$('list-style').addEventListener('change', event => {
  const item = inspectedListItem();
  const listStyle = event.target.value;
  if (!item || listStyle === listStyleOf(item)) return;
  const items = board.items.map(other => other.id === item.id || (item.listId && other.listId === item.listId)
    ? sizeTextItem({ ...other, listStyle }) : other);
  commitItems(alignLabels(items));
});

function renderUI() {
  if (noteSession) updateNotesHeader();
  for (const button of $('tools').querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
  canvas.dataset.tool = spaceHeld ? 'hand' : tool;
  canvas.classList.toggle('no-grid', !board.grid);
  $('grid-menu-item').textContent = board.grid ? 'Hide grid' : 'Show grid';
  if (document.activeElement !== $('title')) $('title').value = board.title;
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  $('zoom-level').textContent = Math.round(view.scale * 100) + '%';
  $('empty').hidden = board.items.length > 0 || Boolean(gesture) || Boolean(textEditor);
  $('empty').querySelector('strong').textContent = noteSession ? 'No notes yet' : 'Start with a sketch';
  if (!selection.has(inspectedId)) inspectedId = null;
  $('inspector').hidden = readOnly() || !inspectedId || Boolean(textEditor);
  const listStyle = listStyleOf(inspectedListItem());
  $('list-properties').hidden = !listStyle;
  if (listStyle) $('list-style').value = listStyle;
  $('selection-actions').hidden = !selection.size;
  const selected = board.items.filter(item => selection.has(item.id));
  renderTextProperties(selected.filter(item => item.type === 'text'));
  for (const [key, id] of Object.entries({ stroke: 'stroke-colors', fill: 'fill-colors', width: 'width-controls', pattern: 'pattern-controls' })) {
    const matching = selected.filter(item => acceptsStyle(item, key));
    const current = selection.size ? matching[0]?.[key] : style[key];
    for (const control of $(id).children) {
      control.disabled = selection.size > 0 && !matching.length;
      control.setAttribute('aria-pressed', String(matching.every(item => item[key] === current) && String(current) === control.dataset.value));
    }
  }
  if (document.activeElement !== $('opacity')) $('opacity').value = selected[0]?.opacity ?? style.opacity;
  $('opacity-value').value = $('opacity').value + '%';
}
function applyView() {
  $('viewport').setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.scale})`);
  const gridSize = 22 * Math.max(.7, view.scale);
  canvas.style.backgroundSize = gridSize + 'px ' + gridSize + 'px';
  canvas.style.backgroundPosition = (view.x % gridSize) + 'px ' + (view.y % gridSize) + 'px';
  $('zoom-level').textContent = Math.round(view.scale * 100) + '%';
  if (renamingNoteId) positionNoteTitleInput();
}
function canWrapText(items) {
  return items.length > 0 && items.every(item => item.type === 'text' && !item.labelFor && !item.tableId && item.textKind !== 'code');
}
function selectedTableCells(items) {
  const tableIds = new Set(items.filter(item => item.type === 'table-cell').map(item => item.tableId));
  if (tableIds.size !== 1) return [];
  const [tableId] = tableIds;
  const cells = board.items.filter(item => item.type === 'table-cell' && item.tableId === tableId);
  return cells.length && cells.every(cell => selection.has(cell.id)) ? cells : [];
}
function smartMove(items, selectedIds, box, dx, dy) {
  // Treat a table as one object for snapping; its individual cells are not
  // useful alignment targets and otherwise produce a dense set of guides.
  const peers = [];
  const seenTables = new Set();
  const selectedTables = new Set(items.filter(item => item.type === 'table-cell' && selectedIds.has(item.id)).map(item => item.tableId));
  for (const item of items) {
    if (selectedIds.has(item.id)) continue;
    if (item.type === 'table-cell') {
      if (selectedTables.has(item.tableId) || seenTables.has(item.tableId)) continue;
      seenTables.add(item.tableId);
      const tableItems = items.filter(cell => cell.type === 'table-cell' && cell.tableId === item.tableId);
      const tableBox = bounds(tableItems);
      if (tableBox) peers.push({ item, box: tableBox });
      continue;
    }
    const peerBox = bounds([item]);
    if (peerBox) peers.push({ item, box: peerBox });
  }
  // Keep the snap zone small and predictable at every zoom level.
  const tolerance = 6 / view.scale;
  const nearDistance = 28 / view.scale;
  const guides = [];
  function align(axis, offset, start, length) {
    let best = null;
    for (const movingAnchor of [start, start + length / 2, start + length]) {
      for (const { item: targetItem, box: targetBox } of peers) {
        const movingCrossStart = (axis === 'x' ? box.y + dy : box.x + dx);
        const movingCrossEnd = movingCrossStart + (axis === 'x' ? box.h : box.w);
        const targetCrossStart = axis === 'x' ? targetBox.y : targetBox.x;
        const targetCrossEnd = targetCrossStart + (axis === 'x' ? targetBox.h : targetBox.w);
        const crossGap = Math.max(0, movingCrossStart - targetCrossEnd, targetCrossStart - movingCrossEnd);
        // Also let lower text blocks align to any text above them. Restrict
        // this longer-range matching to vertical (left/center/right) alignment.
        const textAbove = axis === 'x' && targetItem.type === 'text' && targetCrossEnd <= movingCrossStart;
        if (crossGap > nearDistance && !textAbove) continue;
        const targets = axis === 'x'
          ? [targetBox.x, targetBox.x + targetBox.w / 2, targetBox.x + targetBox.w]
          : [targetBox.y, targetBox.y + targetBox.h / 2, targetBox.y + targetBox.h];
        for (const target of targets) {
          const delta = target - (movingAnchor + offset);
          if (Math.abs(delta) <= tolerance && (!best || Math.abs(delta) < Math.abs(best.delta))) {
            best = { delta, target, targetBox };
          }
        }
      }
    }
    if (best) {
      const movingStart = axis === 'x' ? box.y : box.x;
      const movingEnd = movingStart + (axis === 'x' ? box.h : box.w);
      const peerStart = axis === 'x' ? best.targetBox.y : best.targetBox.x;
      const peerEnd = peerStart + (axis === 'x' ? best.targetBox.h : best.targetBox.w);
      guides.push({
        type: 'align', axis, position: best.target,
        targetBox: best.targetBox,
      });
    }
    return offset + (best?.delta ?? 0);
  }
  dx = align('x', dx, box.x, box.w);
  dy = align('y', dy, box.y, box.h);
  let moved = { ...box, x: box.x + dx, y: box.y + dy };
  function equalGap(axis) {
    const start = axis === 'x' ? moved.x : moved.y;
    const length = axis === 'x' ? moved.w : moved.h;
    const overlaps = entry => axis === 'x'
      ? entry.box.y < moved.y + moved.h && entry.box.y + entry.box.h > moved.y
      : entry.box.x < moved.x + moved.w && entry.box.x + entry.box.w > moved.x;
    const before = peers.filter(overlaps).filter(entry =>
      (axis === 'x' ? entry.box.x + entry.box.w : entry.box.y + entry.box.h) <= start)
      .sort((a, b) => (axis === 'x' ? b.box.x + b.box.w - a.box.x - a.box.w : b.box.y + b.box.h - a.box.y - a.box.h))[0];
    const after = peers.filter(overlaps).filter(entry => (axis === 'x' ? entry.box.x : entry.box.y) >= start + length)
      .sort((a, b) => (axis === 'x' ? a.box.x - b.box.x : a.box.y - b.box.y))[0];
    if (!before || !after) return null;
    const beforeEdge = axis === 'x' ? before.box.x + before.box.w : before.box.y + before.box.h;
    const afterEdge = axis === 'x' ? after.box.x : after.box.y;
    const delta = (beforeEdge + afterEdge - length) / 2 - start;
    if (Math.abs(delta) > tolerance) return null;
    guides.push({ type: 'spacing', axis, before: before.box, after: after.box });
    return delta;
  }
  const xGap = equalGap('x');
  const yGap = equalGap('y');
  if (xGap !== null) dx += xGap;
  if (yGap !== null) dy += yGap;
  if (xGap !== null || yGap !== null) {
    moved = { ...box, x: box.x + dx, y: box.y + dy };
    for (let index = guides.length - 1; index >= 0; index--) {
      if (guides[index].type === 'align' && ((guides[index].axis === 'x' && xGap !== null) || (guides[index].axis === 'y' && yGap !== null))) {
        guides.splice(index, 1);
      }
    }
  }
  for (const guide of guides) {
    if (guide.type !== 'align') continue;
    const movingStart = guide.axis === 'x' ? moved.y : moved.x;
    const movingEnd = movingStart + (guide.axis === 'x' ? moved.h : moved.w);
    const peerStart = guide.axis === 'x' ? guide.targetBox.y : guide.targetBox.x;
    const peerEnd = peerStart + (guide.axis === 'x' ? guide.targetBox.h : guide.targetBox.w);
    guide.start = Math.min(movingStart, peerStart);
    guide.end = Math.max(movingEnd, peerEnd);
    delete guide.targetBox;
  }
  return { dx, dy, guides, box: moved };
}
function renderOverlay() {
  renderSearchHighlights();
  selectionHit.replaceChildren();
  overlay.replaceChildren();
  const draft = gesture?.draft;
  if (draft?.type === 'notes') {
    const { x, y, w, h } = draft;
    overlay.append(svg('rect', {
      x, y, width: w, height: h, fill: 'none', stroke: '#44865b',
      'stroke-width': 2, 'stroke-dasharray': '5 3', 'vector-effect': 'non-scaling-stroke',
      'data-note-preview': '',
    }));
  } else if (draft) overlay.append(renderElement(draft));
  const area = gesture?.type === 'marquee' ? gesture.area : null;
  const selected = board.items.filter(item => selection.has(item.id));
  const box = area ?? bounds(selected);
  if (!box) return;
  const scale = view.scale;
  const padding = area ? 0 : 5 / scale;
  const frame = {
    x: box.x - padding, y: box.y - padding, width: box.w + padding * 2, height: box.h + padding * 2,
  };
  if (!area && selection.size > 1 && !textEditor) {
    selectionHit.append(svg('rect', { ...frame, fill: 'transparent', 'data-selection-move': '' }));
  }
  overlay.append(svg('rect', {
    ...frame,
    fill: area ? '#4a8f6130' : 'none', stroke: '#44865b', 'stroke-width': 1.25 / scale,
    'stroke-dasharray': area ? 'none' : [4 / scale, 2.5 / scale].join(' '),
  }));
  for (const guide of gesture?.type === 'move' ? gesture.guides ?? [] : []) {
    if (guide.type === 'align') {
      const line = guide.axis === 'x'
        ? { x1: guide.position, x2: guide.position, y1: guide.start, y2: guide.end }
        : { x1: guide.start, x2: guide.end, y1: guide.position, y2: guide.position };
      overlay.append(svg('line', { ...line, stroke: '#e34d9a', 'stroke-width': 1.5 / scale, 'vector-effect': 'non-scaling-stroke', 'data-smart-guide': '' }));
    } else if (guide.axis === 'y') {
      const x = gesture.guideBox.x + gesture.guideBox.w + 7 / scale;
      for (const [top, bottom] of [[guide.before.y + guide.before.h, gesture.guideBox.y], [gesture.guideBox.y + gesture.guideBox.h, guide.after.y]]) {
        overlay.append(svg('line', { x1: x, x2: x, y1: top, y2: bottom, stroke: '#e34d9a', 'stroke-width': 1.5 / scale, 'stroke-dasharray': 3 / scale + ' ' + 2 / scale, 'vector-effect': 'non-scaling-stroke', 'data-smart-guide': '' }));
      }
    } else {
      const y = gesture.guideBox.y + gesture.guideBox.h + 7 / scale;
      for (const [left, right] of [[guide.before.x + guide.before.w, gesture.guideBox.x], [gesture.guideBox.x + gesture.guideBox.w, guide.after.x]]) {
        overlay.append(svg('line', { x1: left, x2: right, y1: y, y2: y, stroke: '#e34d9a', 'stroke-width': 1.5 / scale, 'stroke-dasharray': 3 / scale + ' ' + 2 / scale, 'vector-effect': 'non-scaling-stroke', 'data-smart-guide': '' }));
      }
    }
  }
  if (area || gesture?.type === 'move' || textEditor) return;
  const selectedObjects = selected.filter(item => !item.labelFor);
  const onlyPoint = selectedObjects.length === 1 && ['line', 'arrow'].includes(selectedObjects[0].type)
    ? selectedObjects[0] : null;
  if (onlyPoint) {
    for (const index of [0, onlyPoint.points.length - 1]) {
      const [dx, dy] = onlyPoint.points[index];
      overlay.append(svg('circle', {
        cx: onlyPoint.x + dx, cy: onlyPoint.y + dy, r: 5 / scale, fill: 'white',
        stroke: '#44865b', 'stroke-width': 1.25 / scale, 'data-handle': 'point', 'data-index': index,
        'data-item-id': onlyPoint.id,
        style: 'cursor:grab',
      }));
    }
    return;
  }
  for (const [edgeX, edgeY, cursor] of [[0, 0, 'nwse'], [1, 0, 'nesw'], [0, 1, 'nesw'], [1, 1, 'nwse']]) {
    const x = box.x + (edgeX ? box.w + padding : -padding);
    const y = box.y + (edgeY ? box.h + padding : -padding);
    overlay.append(svg('rect', {
      x: x - 4 / scale, y: y - 4 / scale, width: 8 / scale, height: 8 / scale,
      fill: 'white', stroke: '#44865b', 'stroke-width': 1.25 / scale, rx: 1 / scale,
      'data-handle': 'resize', 'data-x': edgeX, 'data-y': edgeY, style: 'cursor:' + cursor + '-resize',
    }));
  }
  if (canWrapText(selected)) {
    const canvasRect = canvas.getBoundingClientRect();
    const inspectorRect = $('inspector').getBoundingClientRect();
    const inspectorCoversCanvas = !$('inspector').hidden
      && inspectorRect.left > canvasRect.left && inspectorRect.left < canvasRect.right;
    const visibleRight = inspectorCoversCanvas
      ? inspectorRect.left - canvasRect.left
      : canvas.clientWidth;
    const visibleWorldRight = (visibleRight - view.x) / scale;
    const grip = svg('rect', {
      // Keep the width grip reachable even when the text continues beneath
      // the inspector or past the edge of the viewport.
      x: Math.min(box.x + box.w + padding - 4 / scale, visibleWorldRight - 12 / scale),
      y: box.y + box.h / 2 - 9 / scale,
      width: 8 / scale, height: 18 / scale, rx: 3 / scale, fill: '#e3efe5',
      stroke: '#44865b', 'stroke-width': 1.5 / scale,
      'data-handle': 'text-width', 'aria-label': 'Drag to wrap text', style: 'cursor:ew-resize',
    });
    grip.append(svg('title', {}, 'Drag to wrap text'));
    overlay.append(grip);
  }
  const tableCells = selectedTableCells(selected);
  if (tableCells.length) {
    const tableBox = bounds(tableCells);
    const grip = svg('rect', {
      x: tableBox.x + tableBox.w + padding - 4 / scale,
      y: tableBox.y + tableBox.h / 2 - 9 / scale,
      width: 8 / scale, height: 18 / scale, rx: 3 / scale, fill: '#e3efe5',
      stroke: '#44865b', 'stroke-width': 1.5 / scale,
      'data-handle': 'table-width', 'data-table-id': tableCells[0].tableId,
      'aria-label': 'Drag to wrap table text', style: 'cursor:ew-resize',
    });
    grip.append(svg('title', {}, 'Drag to wrap table text'));
    overlay.append(grip);
  }
}
function render() {
  const drawings = board.items.flatMap(item => {
    if (item.id !== textEditor?.id) return [renderElement(item, !readOnly() || item.type === 'notes')];
    return item.type === 'table-cell' ? [renderElement({ ...item, text: '' }, true)] : [];
  });
  elements.replaceChildren(...drawings);
  applyView();
  renderOverlay();
  renderUI();
}

function fit(allowUpscale = false) {
  const box = bounds(board.items);
  if (!box) {
    view = { x: 0, y: 0, scale: 1 };
  } else {
    const pad = canvas.clientWidth < 600 ? 49 : 135;
    const scale = Math.max(.08, Math.min(allowUpscale ? 1.65 : 1.12, (canvas.clientWidth - pad) / Math.max(20, box.w), (canvas.clientHeight - pad) / Math.max(20, box.h)));
    view = {
      scale,
      x: (canvas.clientWidth - box.w * scale) / 2 - box.x * scale,
      y: (canvas.clientHeight - box.h * scale) * .45 - box.y * scale,
    };
  }
  render();
  if (readOnly()) persist();
}
function zoom(scale, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
  if (gesture || textEditor) return;
  const previousView = view;
  scale = Math.max(.08, Math.min(8, scale));
  const change = scale / view.scale;
  view = { scale, x: x - (x - view.x) * change, y: y - (y - view.y) * change };
  if (readOnly()) view = clampReadOnlyView(view, previousView);
  applyView();
  renderOverlay();
  if (readOnly()) persist();
}
function clampReadOnlyView(nextView, previousView = view) {
  const box = bounds(board.items);
  if (!box) return { ...nextView, x: previousView.x, y: previousView.y };
  const breathingRoom = Math.min(24, canvas.clientHeight / 8);
  const top = breathingRoom - box.y * nextView.scale;
  const bottom = canvas.clientHeight - breathingRoom - (box.y + box.h) * nextView.scale;
  // When everything fits, keep it visible and stop wheel or drag movement.
  const y = bottom >= top
    ? Math.max(top, Math.min(bottom, nextView.scale === previousView.scale ? previousView.y : nextView.y))
    : Math.max(bottom, Math.min(top, nextView.y));
  return {
    ...nextView,
    x: previousView.x,
    y,
  };
}
function screenPoint(event) {
  const rect = surface.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function worldPoint({ x, y }) {
  return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
}
function region(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}
function byId(id) {
  return board.items.find(item => item.id === id);
}
function related(item, items = board.items) {
  const container = byId(item.labelFor) ?? item;
  const objects = container.group
    ? items.filter(other => other.group === container.group)
    : [container];
  const ids = new Set(objects.map(other => other.id));
  const tables = new Set(objects.map(other => other.tableId).filter(Boolean));
  return [...ids, ...items.filter(other => !ids.has(other.id) && (ids.has(other.labelFor) || tables.has(other.tableId))).map(other => other.id)];
}
function alignLabels(items) {
  const containers = new Map(items.filter(item => labelTypes.has(item.type)).map(item => [item.id, item]));
  return items.map(item => item.labelFor && containers.has(item.labelFor)
    ? positionLabel(item, containers.get(item.labelFor)) : item);
}
function targetItem(target) {
  return byId(target?.closest('[data-id]')?.dataset.id);
}

surface.addEventListener('contextmenu', event => {
  const item = targetItem(event.target);
  if (gesture || tool !== 'select' || item?.type !== 'notes') return;
  event.preventDefault();
  clearTimeout(pendingNoteOpen);
  lastCanvasClick = null;
  selection = new Set(related(item));
  inspectedId = item.id;
  render();
});

surface.addEventListener('click', event => {
  const href = safeLink(event.target.closest?.('[data-href]')?.dataset.href);
  if (href && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    window.open(href, '_blank', 'noopener,noreferrer');
  }
});

function erase(target) {
  const item = targetItem(target);
  if (item) {
    const deleted = new Set(related(item));
    if (board.items.some(other => deleted.has(other.id) && other.type === 'notes')) {
      for (const id of deleted) gesture.pendingDelete.add(id);
      return;
    }
    board = { ...board, items: board.items.filter(other => !deleted.has(other.id)) };
    render();
  }
}
function capture(event, action) {
  gesture = { ...action, pointer: event.pointerId };
  surface.setPointerCapture(event.pointerId);
  canvas.dataset.drag = 'true';
}

function captureNotes(rectangle) {
  const items = enclosedItems(board.items, rectangle);
  const captured = new Set(items.map(item => item.id));
  const note = {
    ...rectangle, title: 'Notes', grid: board.grid, fill: rectangle.fill === 'none' ? '#e3efe5' : rectangle.fill,
    items: compactListOrder(items.map(item => ({ ...item, x: item.x - rectangle.x, y: item.y - rectangle.y }))),
  };
  selection = new Set([note.id]);
  commitItems([...board.items.filter(item => !captured.has(item.id)), note]);
}

surface.addEventListener('pointerdown', event => {
  if (gesture || ![0, 1].includes(event.button)) return;
  if (textEditor) textEditor.input.blur();
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  const screen = screenPoint(event);
  const at = worldPoint(screen);
  const item = targetItem(event.target);
  const handle = event.target.dataset.handle;
  const previous = board;
  const lastClick = lastCanvasClick;
  lastCanvasClick = null;
  if (event.button === 1 || spaceHeld || tool === 'hand' || readOnly()) {
    const openNoteId = readOnly() && event.button === 0 && item?.type === 'notes' ? item.id : null;
    capture(event, { type: 'pan', screen, view, openNoteId });
  } else if (tool === 'eraser') {
    capture(event, { type: 'erase', previous, pendingDelete: new Set() });
    erase(event.target);
  } else if (tool === 'select') {
    const click = !handle && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey
      && (!item || ['text', 'table-cell', 'notes'].includes(item.type) || labelTypes.has(item.type))
      ? { id: item?.id ?? null, ...screen } : null;
    const clickDelay = item?.type === 'notes' ? noteClickDelay : 450;
    if (click && lastClick?.id === click.id && performance.now() - lastClick.time < clickDelay
      && Math.hypot(lastClick.x - screen.x, lastClick.y - screen.y) < 8) {
      if (item?.type === 'notes') startNoteRename(item);
      else if (item && ['text', 'table-cell'].includes(item.type)) openText(at, item, byId(item.labelFor));
      else if (item) {
        const label = board.items.find(other => other.labelFor === item.id);
        const groupedText = item.group && item.type !== 'arrow' && board.items.find(other =>
          other.type === 'text' && other.group === item.group && !other.labelFor
          && other.x >= item.x && other.y >= item.y && other.x + other.w <= item.x + item.w && other.y + other.h <= item.y + item.h);
        if (!label && groupedText) openText(at, groupedText);
        else openText(labelCenter(item), label, item);
      } else openText(at);
      return;
    }
    if (handle === 'note-width') {
      selection = new Set([item.id]);
      inspectedId = null;
      capture(event, { type: 'note-width', at, previous, item });
    } else if (handle === 'table-width') {
      const tableId = event.target.dataset.tableId;
      const cells = board.items.filter(other => other.type === 'table-cell' && other.tableId === tableId);
      const box = bounds(cells);
      const columns = Math.max(...cells.map(cell => cell.column + cell.colSpan));
      capture(event, {
        type: 'table-width', at, previous, tableId, right: box.x + box.w,
        minimumRight: box.x + cells[0].size * 2.4 * columns,
      });
    } else if (handle === 'text-width') {
      const items = board.items.filter(other => selection.has(other.id));
      const box = bounds(items);
      const minimumRight = items.reduce((right, other) => Math.max(right, other.x + minimumTextWidth(other)), -Infinity);
      capture(event, { type: 'text-width', at, previous, items, right: box.x + box.w, minimumRight });
    } else if (handle) {
      capture(event, {
        type: handle, at, previous, box: bounds(board.items.filter(other => selection.has(other.id))),
        edgeX: Number(event.target.dataset.x), edgeY: Number(event.target.dataset.y), index: Number(event.target.dataset.index),
        itemId: event.target.dataset.itemId,
      });
    } else if (item) {
      const ids = related(item);
      if (event.shiftKey && selection.has(item.id)) {
        ids.forEach(id => selection.delete(id));
      } else {
        if (!selection.has(item.id) && !event.shiftKey) selection.clear();
        ids.forEach(id => selection.add(id));
        inspectedId = item.type === 'notes' ? null : item.id;
        const openNoteId = item.type === 'notes' && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey
          ? item.id : null;
        capture(event, { type: 'move', at, previous, click, openNoteId });
      }
    } else if (!event.shiftKey && event.target.hasAttribute('data-selection-move')) {
      capture(event, { type: 'move', at, previous, click, clearOnClick: true });
    } else {
      if (!event.shiftKey) selection.clear();
      capture(event, { type: 'marquee', at, initial: new Set(selection), click });
    }
  } else if (tool === 'text') {
    const existing = item && ['text', 'table-cell'].includes(item.type) ? item : null;
    openText(at, existing, existing && byId(existing.labelFor));
  } else {
    const revisionCoverStyle = tool === 'revision-cover'
      ? { fill: '#c9636d', stroke: '#b94d59', width: 1.5, opacity: 100 }
      : {};
    const draft = make(tool, {
      x: at.x, y: at.y, points: pointTypes.has(tool) ? [[0, 0]] : undefined, ...revisionCoverStyle,
    }, style);
    capture(event, { type: 'draw', at, draft });
  }
  render();
});

function constrain(from, to, type) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (type === 'line' || type === 'arrow') {
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
    const length = Math.hypot(dx, dy);
    return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
  }
  const length = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: from.x + (dx < 0 ? -length : length), y: from.y + (dy < 0 ? -length : length) };
}
function resize(at, event) {
  const { previous, box, edgeX, edgeY, at: start } = gesture;
  const originalW = Math.max(.01, box.w);
  const originalH = Math.max(.01, box.h);
  const deltaX = (at.x - start.x) * (edgeX ? 1 : -1);
  const deltaY = (at.y - start.y) * (edgeY ? 1 : -1);
  let sx = Math.max(2, originalW + deltaX) / originalW;
  let sy = Math.max(2, originalH + deltaY) / originalH;
  const selected = previous.items.filter(item => selection.has(item.id));
  if (event.shiftKey || selected.some(item => ['text', 'image', 'table-cell'].includes(item.type))) {
    sx = sy = Math.abs(deltaX / originalW) > Math.abs(deltaY / originalH) ? sx : sy;
  }
  if (box.w === 0) sx = 1;
  if (box.h === 0) sy = 1;
  const anchorX = edgeX ? box.x : box.x + box.w;
  const anchorY = edgeY ? box.y : box.y + box.h;
  const items = previous.items.map(item => {
    if (!selection.has(item.id)) return item;
    const next = { ...item, x: anchorX + (item.x - anchorX) * sx, y: anchorY + (item.y - anchorY) * sy, w: item.w * sx, h: item.h * sy };
    if (pointTypes.has(item.type)) next.points = item.points.map(([x, y]) => [x * sx, y * sy]);
    if (item.type === 'text') {
      next.size = Math.max(1, item.size * sx);
      if (item.wrapWidth) next.wrapWidth = item.wrapWidth * (next.size / item.size);
      return sizeTextItem(next);
    }
    if (item.type === 'table-cell') next.size = Math.max(1, item.size * sx);
    if (item.type === 'notes') {
      const minimum = noteMinimumSize(item);
      next.w = Math.max(next.w, minimum.w);
      next.h = Math.max(next.h, minimum.h);
      if (!edgeX) next.x += item.w * sx - next.w;
      if (!edgeY) next.y += item.h * sy - next.h;
    }
    return next;
  });
  board = { ...previous, items: alignLabels(items) };
}

surface.addEventListener('pointermove', event => {
  if (gesture?.pointer !== event.pointerId) return;
  const screen = screenPoint(event);
  const at = worldPoint(screen);
  switch (gesture.type) {
    case 'pan':
      if (gesture.openNoteId && !gesture.moved) {
        if (Math.hypot(screen.x - gesture.screen.x, screen.y - gesture.screen.y) < 3) return;
        gesture.moved = true;
      }
      view = { ...gesture.view, x: gesture.view.x + screen.x - gesture.screen.x, y: gesture.view.y + screen.y - gesture.screen.y };
      if (readOnly()) view = clampReadOnlyView(view, gesture.view);
      applyView();
      return;
    case 'draw': {
      const { draft, at: start } = gesture;
      const end = event.shiftKey && tool !== 'freehand' ? constrain(start, at, tool) : at;
      const point = [end.x - start.x, end.y - start.y];
      if (tool === 'freehand') {
        const [lastX, lastY] = draft.points.at(-1);
        if (Math.hypot(point[0] - lastX, point[1] - lastY) > .9 / view.scale) draft.points.push(point);
      } else if (pointTypes.has(tool)) {
        draft.points = [[0, 0], point];
      } else {
        Object.assign(draft, region(start, end));
      }
      renderOverlay();
      return;
    }
    case 'move': {
      let dx = at.x - gesture.at.x;
      let dy = at.y - gesture.at.y;
      if (!gesture.moved && Math.hypot(dx, dy) * view.scale < 3) return;
      gesture.moved = true;
      const movingItems = gesture.previous.items.filter(item => selection.has(item.id));
      const movingBounds = bounds(movingItems);
      if (movingBounds) {
        const snapped = smartMove(gesture.previous.items, selection, movingBounds, dx, dy);
        dx = snapped.dx;
        dy = snapped.dy;
        gesture.guides = snapped.guides;
        gesture.guideBox = snapped.box;
      }
      const items = gesture.previous.items.map(item => selection.has(item.id) ? { ...item, x: item.x + dx, y: item.y + dy } : item);
      board = { ...gesture.previous, items };
      break;
    }
    case 'marquee':
      gesture.area = region(gesture.at, at);
      renderOverlay();
      return;
    case 'resize':
      resize(at, event);
      break;
    case 'note-width': {
      const { item, previous } = gesture;
      const delta = at.x - gesture.at.x;
      if (!gesture.moved && Math.abs(delta) * view.scale < 2) return;
      gesture.moved = true;
      const minimum = Math.max(Math.min(36, item.w), noteMinimumSize(item).w);
      const w = Math.max(minimum, item.w + delta);
      board = w === item.w ? previous : {
        ...previous, items: previous.items.map(other => other.id === item.id ? { ...item, w } : other),
      };
      break;
    }
    case 'text-width': {
      const delta = at.x - gesture.at.x;
      if (!gesture.moved && Math.abs(delta) * view.scale < 2) return;
      gesture.moved = true;
      const right = Math.max(gesture.minimumRight, gesture.right + delta);
      if (Math.abs(right - gesture.right) < 1e-6) {
        board = gesture.previous;
        break;
      }
      const resized = new Map(reflowTextItems(gesture.items, right).map(item => [item.id, item]));
      board = { ...gesture.previous, items: gesture.previous.items.map(item => resized.get(item.id) ?? item) };
      break;
    }
    case 'table-width': {
      const delta = at.x - gesture.at.x;
      if (!gesture.moved && Math.abs(delta) * view.scale < 2) return;
      gesture.moved = true;
      const right = Math.max(gesture.minimumRight, gesture.right + delta);
      board = {
        ...gesture.previous,
        items: resizeTable(gesture.previous.items, gesture.tableId, right),
      };
      break;
    }
    case 'point': {
      const items = gesture.previous.items.map(item => {
        if (item.id !== gesture.itemId) return item;
        const points = item.points.map((point, index) => index === gesture.index ? [at.x - item.x, at.y - item.y] : point);
        return { ...item, points };
      });
      board = { ...gesture.previous, items: alignLabels(items) };
      break;
    }
    case 'erase':
      for (const point of event.getCoalescedEvents?.() ?? []) erase(document.elementFromPoint(point.clientX, point.clientY));
      erase(document.elementFromPoint(event.clientX, event.clientY));
      return;
  }
  render();
});

function endGesture(cancelled) {
  if (!gesture) return;
  const action = gesture;
  gesture = null;
  canvas.dataset.drag = 'false';
  if (surface.hasPointerCapture(action.pointer)) surface.releasePointerCapture(action.pointer);
  if (cancelled) {
    if (action.previous) board = action.previous;
    if (action.view) view = action.view;
    render();
    return;
  }
  if (action.type === 'erase') {
    if (action.previous !== board) commit(board, action.previous);
    else render();
    if (action.pendingDelete.size) requestDelete(action.pendingDelete);
    return;
  }
  if (action.type === 'draw') {
    const item = action.draft;
    const box = bounds([item]);
    if (item.type === 'freehand' || Math.max(box.w, box.h) * view.scale > 3) {
      if (item.type === 'freehand' || pointTypes.has(item.type) || (item.w > 0 && item.h > 0)) {
        if (item.type !== 'freehand') {
          tool = 'select';
          selection = new Set([item.id]);
        }
        if (item.type === 'notes') {
          captureNotes(item);
          return;
        }
        commitItems([...board.items, item]);
        return;
      }
    }
  } else if (action.type === 'marquee' && action.area) {
    const { x, y, w, h } = action.area;
    selection = new Set(action.initial);
    for (const item of board.items) {
      const b = bounds([item]);
      if (b.x >= x && b.y >= y && b.x + b.w <= x + w && b.y + b.h <= y + h) {
        related(item).forEach(id => selection.add(id));
      }
    }
    inspectedId = selectedText()[0]?.id ?? null;
  } else if (action.previous && action.previous !== board) {
    commit(board, action.previous);
    return;
  }
  if (action.openNoteId && !action.moved) {
    if (readOnly()) openNotes(byId(action.openNoteId));
    else {
      pendingNoteOpen = setTimeout(() => {
        if (!gesture && tool === 'select' && !textEditor && !renamingNoteId) openNotes(byId(action.openNoteId));
      }, noteClickDelay);
    }
    return;
  }
  if (action.type === 'pan' && readOnly()) persist();
  if (action.clearOnClick && !action.moved) selection.clear();
  render();
}
surface.addEventListener('pointerup', event => {
  if (event.pointerId !== gesture?.pointer) return;
  const click = gesture.click;
  if (click && !gesture.moved) {
    const up = screenPoint(event);
    const area = gesture.area;
    if ((!area || Math.max(area.w, area.h) * view.scale < 4) && Math.hypot(up.x - click.x, up.y - click.y) < 4) {
      lastCanvasClick = { ...click, time: performance.now() };
    }
  }
  endGesture(false);
});
surface.addEventListener('pointercancel', event => { if (event.pointerId === gesture?.pointer) endGesture(true); });
surface.addEventListener('lostpointercapture', event => { if (event.pointerId === gesture?.pointer) endGesture(true); });
canvas.addEventListener('wheel', event => {
  if (!surface.contains(event.target) || textEditor || gesture) return;
  clearTimeout(pendingNoteOpen);
  event.preventDefault();
  const mode = [1, 18, canvas.clientHeight][event.deltaMode] ?? 1;
  if (event.ctrlKey || event.metaKey) {
    const point = screenPoint(event);
    zoom(view.scale * Math.exp(-event.deltaY * mode * .009), point.x, point.y);
  } else {
    if (readOnly()) {
      const previousView = view;
      view = clampReadOnlyView({ ...view, y: view.y - event.deltaY * mode }, previousView);
    } else {
      view.x -= (event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX) * mode;
      view.y -= (event.shiftKey ? 0 : event.deltaY) * mode;
    }
    applyView();
    if (readOnly()) persist();
  }
}, { passive: false });

function normalizeTextColors(ranges) {
  const ordered = ranges.filter(range => range.end > range.start).sort((a, b) => a.start - b.start);
  return ordered.reduce((result, range) => {
    const previous = result.at(-1);
    if (previous?.color === range.color && previous.end === range.start) previous.end = range.end;
    else result.push({ ...range });
    return result;
  }, []);
}

function remapTextColors(ranges, previousText, nextText) {
  if (previousText === nextText) return ranges;
  let prefix = 0;
  while (prefix < previousText.length && prefix < nextText.length && previousText[prefix] === nextText[prefix]) prefix++;
  let suffix = 0;
  while (suffix < previousText.length - prefix && suffix < nextText.length - prefix
    && previousText[previousText.length - suffix - 1] === nextText[nextText.length - suffix - 1]) suffix++;
  const previousSuffixStart = previousText.length - suffix;
  const mapped = [];
  for (const range of ranges) {
    const prefixEnd = Math.min(range.end, prefix);
    if (range.start < prefixEnd) mapped.push({ start: range.start, end: prefixEnd, color: range.color });
    const suffixStart = Math.max(range.start, previousSuffixStart);
    if (range.end > suffixStart) {
      mapped.push({
        start: nextText.length - (previousText.length - suffixStart),
        end: nextText.length - (previousText.length - range.end),
        color: range.color,
      });
    }
  }
  return normalizeTextColors(mapped);
}

function normalizeTextMarkRanges(ranges) {
  const ordered = ranges.filter(range => range.end > range.start).sort((a, b) => a.start - b.start);
  return ordered.reduce((result, range) => {
    const previous = result.at(-1);
    if (previous?.value === range.value && previous.end === range.start) previous.end = range.end;
    else result.push({ ...range });
    return result;
  }, []);
}

function remapTextMarks(marks, previousText, nextText) {
  return Object.fromEntries(Object.entries(marks).map(([mark, ranges]) => [
    mark,
    remapTextColors(ranges.map(range => ({ ...range, color: String(range.value) })), previousText, nextText)
      .map(({ start, end, color }) => ({ start, end, value: color === 'true' })),
  ]).filter(([, ranges]) => ranges.length));
}

function remapTextLinks(links, previousText, nextText) {
  return remapTextColors(links.map(range => ({ ...range, color: range.href })), previousText, nextText)
    .map(({ start, end, color }) => ({ start, end, href: color }));
}

function setTextMark(ranges, start, end, value, baseValue) {
  const updated = [];
  for (const range of ranges) {
    if (range.end <= start || range.start >= end) updated.push(range);
    else {
      if (range.start < start) updated.push({ ...range, end: start });
      if (range.end > end) updated.push({ ...range, start: end });
    }
  }
  if (value !== baseValue) updated.push({ start, end, value });
  return normalizeTextMarkRanges(updated);
}

function selectedMarkValue(ranges, start, end, baseValue) {
  if (start === end) return baseValue;
  for (let index = start; index < end; index++) {
    if ((ranges.find(range => index >= range.start && index < range.end)?.value ?? baseValue) !== true) return false;
  }
  return true;
}

function setTextColor(ranges, start, end, color, defaultColor) {
  const updated = [];
  for (const range of ranges) {
    if (range.end <= start || range.start >= end) updated.push(range);
    else {
      if (range.start < start) updated.push({ ...range, end: start });
      if (range.end > end) updated.push({ ...range, start: end });
    }
  }
  if (color && color !== defaultColor) updated.push({ start, end, color });
  return normalizeTextColors(updated);
}

function openText(at, existing, container) {
  const editor = document.createElement('div');
  editor.className = 'text-editor';
  const toolbar = document.createElement('div');
  toolbar.className = 'text-editor-toolbar';
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Text editing tools');
  const input = document.createElement('textarea');
  input.setAttribute('aria-label', 'Canvas text');
  input.spellcheck = false;
  input.value = existing?.text ?? '';
  let pasteMode = null;
  let wrapCharacters = existing?.wrapCharacters;
  const defaultTextColor = existing?.stroke ?? style.stroke;
  let textColors = existing?.textColors?.map(range => ({ ...range })) ?? [];
  let textLinks = existing?.textLinks?.map(range => ({ ...range })) ?? [];
  let textMarks = Object.fromEntries(Object.entries(existing?.textMarks ?? {}).map(([mark, ranges]) => [
    mark, ranges.map(range => ({ ...range })),
  ]));
  let previousText = input.value;
  const canAutoWrap = !existing?.wrapWidth && existing?.type !== 'table-cell';
  const modeButtons = new Map();
  const colorButton = document.createElement('button');
  colorButton.type = 'button';
  colorButton.textContent = 'A';
  colorButton.title = 'Color selected text';
  colorButton.setAttribute('aria-label', 'Color selected text');
  colorButton.setAttribute('aria-expanded', 'false');
  colorButton.classList.add('text-color-trigger');
  colorButton.addEventListener('mousedown', event => event.preventDefault());
  const colorMenu = document.createElement('div');
  colorMenu.className = 'text-color-menu';
  colorMenu.setAttribute('role', 'group');
  colorMenu.setAttribute('aria-label', 'Text color choices');
  colorMenu.hidden = true;
  colorButton.addEventListener('click', () => {
    colorMenu.hidden = !colorMenu.hidden;
    colorButton.setAttribute('aria-expanded', String(!colorMenu.hidden));
    input.focus();
  });
  const applySelectedColor = color => {
    const start = input.selectionStart;
    const end = input.selectionEnd;
    if (start === end) {
      notify('Select a word or phrase first.');
      input.focus();
      return;
    }
    textColors = setTextColor(textColors, start, end, color, defaultTextColor);
    colorButton.style.setProperty('--text-color', color ?? defaultTextColor);
    colorMenu.hidden = true;
    colorButton.setAttribute('aria-expanded', 'false');
    input.focus();
    input.setSelectionRange(start, end);
  };
  for (const color of ['#1748ff', '#7a22d6', '#00885f', '#e21c4b', '#e56b12', '#008db8', '#c026a8', '#111827']) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'text-color-swatch';
    swatch.style.setProperty('--swatch-color', color);
    swatch.title = color;
    swatch.setAttribute('aria-label', 'Set selected text color to ' + color);
    swatch.addEventListener('mousedown', event => event.preventDefault());
    swatch.addEventListener('click', () => applySelectedColor(color));
    colorMenu.append(swatch);
  }
  const resetColor = document.createElement('button');
  resetColor.type = 'button';
  resetColor.className = 'text-color-reset';
  resetColor.textContent = 'Default';
  resetColor.title = 'Use the text object color';
  resetColor.addEventListener('mousedown', event => event.preventDefault());
  resetColor.addEventListener('click', () => applySelectedColor(null));
  const customColor = document.createElement('input');
  customColor.type = 'color';
  customColor.value = defaultTextColor;
  customColor.title = 'Choose a custom text color';
  customColor.setAttribute('aria-label', 'Choose a custom text color');
  customColor.addEventListener('change', () => applySelectedColor(customColor.value));
  colorMenu.append(resetColor, customColor);
  toolbar.append(colorButton);
  const markButtons = new Map();
  function updateMarkButtons() {
    const start = input.selectionStart;
    const end = input.selectionEnd;
    for (const [mark, button] of markButtons) {
      const baseValue = mark === 'bold' ? weight >= 600 : existing?.[mark] === true;
      if (start === end) {
        button.setAttribute('aria-pressed', String(baseValue));
        continue;
      }
      let enabledCount = 0;
      for (let index = start; index < end; index++) {
        if (textMarks[mark]?.find(range => index >= range.start && index < range.end)?.value ?? baseValue) enabledCount++;
      }
      button.setAttribute('aria-pressed', enabledCount === end - start ? 'true' : enabledCount ? 'mixed' : 'false');
    }
  }
  for (const [mark, label, symbol] of [
    ['bold', 'Bold', 'B'], ['italic', 'Italic', 'I'], ['underline', 'Underline', 'U'],
    ['strikethrough', 'Strikethrough', 'S'],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = symbol;
    button.title = label + ' selected text';
    button.setAttribute('aria-label', label + ' selected text');
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', () => {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      if (start === end) {
        notify('Select a word or phrase first.');
        input.focus();
        return;
      }
      const baseValue = mark === 'bold' ? weight >= 600 : existing?.[mark] === true;
      const enabled = !selectedMarkValue(textMarks[mark] ?? [], start, end, baseValue);
      const updated = setTextMark(textMarks[mark] ?? [], start, end, enabled, baseValue);
      if (updated.length) textMarks[mark] = updated;
      else delete textMarks[mark];
      updateMarkButtons();
      input.focus();
      input.setSelectionRange(start, end);
    });
    markButtons.set(mark, button);
    toolbar.append(button);
  }
  input.addEventListener('select', updateMarkButtons);
  input.addEventListener('keyup', updateMarkButtons);
  input.addEventListener('mouseup', updateMarkButtons);
  for (const [mode, label] of [
    ['BP', 'Paste lines as bullet points'],
    ['LS', 'Paste lines as separate text blocks'],
    ['LSP', 'Paste lines as separate bullet points'],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = mode;
    button.title = label;
    button.setAttribute('aria-label', mode + ' — ' + label);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', () => {
      pasteMode = pasteMode === mode ? null : mode;
      for (const [key, toggle] of modeButtons) toggle.setAttribute('aria-pressed', String(key === pasteMode));
      input.focus();
    });
    modeButtons.set(mode, button);
    toolbar.append(button);
  }
  if (existing?.type === 'table-cell') {
    colorButton.hidden = true;
    for (const button of markButtons.values()) button.hidden = true;
  }
  editor.append(toolbar, colorMenu, input);
  const location = existing ?? at;
  const size = existing?.size ?? 24;
  const weight = existing?.weight ?? 500;
  const center = container && labelCenter(container);
  const left = location.x * view.scale + view.x;
  input.style.fontFamily = font;
  input.style.fontSize = size * view.scale + 'px';
  input.style.fontWeight = weight;
  input.style.color = defaultTextColor;
  input.style.fontStyle = existing?.italic ? 'italic' : 'normal';
  input.style.textDecoration = textDecoration(existing ?? {});
  if (center) input.style.textAlign = 'center';
  if (existing?.align) input.style.textAlign = existing.align;
  function sizeInput() {
    const width = existing?.wrapWidth ?? (wrapCharacters
      ? sizeTextItem({ text: input.value, size, weight, wrapCharacters, italic: existing?.italic }).w
      : measureText(input.value, size, weight, existing?.italic).w);
    const textWidth = Math.max(140, width * view.scale + (existing?.wrapWidth || wrapCharacters ? 6 : 30));
    const displayWidth = Math.min(textWidth, Math.max(100, canvas.clientWidth - 10));
    const start = center ? center.x * view.scale + view.x - displayWidth / 2 : left;
    editor.style.width = displayWidth + 'px';
    editor.style.left = Math.max(0, Math.min(canvas.clientWidth - displayWidth, start)) + 'px';
    input.style.height = 'auto';
    const toolbarHeight = toolbar.offsetHeight;
    const height = Math.min(input.scrollHeight, Math.max(40, canvas.clientHeight - toolbarHeight - 8));
    input.style.height = height + 'px';
    const top = center ? center.y * view.scale + view.y - height / 2 : location.y * view.scale + view.y;
    editor.style.top = Math.max(0, Math.min(canvas.clientHeight - height - toolbarHeight, top - toolbarHeight)) + 'px';
  }
  function finish(cancelled, splitRows = [], pastedTable = null, pastedBlocks = null) {
    textEditor = null;
    editor.remove();
    tool = 'select';
    if (cancelled) {
      render();
      return;
    }
    let items = board.items;
    let next = existing;
    if (existing?.type === 'table-cell') {
      if (input.value !== existing.text) {
        items = updateTableCell(items, existing, input.value).map(item => item.id === existing.id
          ? { ...item, textColors, textMarks, textLinks } : item);
        next = items.find(item => item.id === existing.id);
        selection = new Set(related(next, items));
      }
    } else if (input.value.trim() && (input.value !== existing?.text || wrapCharacters !== existing?.wrapCharacters
      || JSON.stringify(textColors) !== JSON.stringify(existing?.textColors ?? [])
      || JSON.stringify(textLinks) !== JSON.stringify(existing?.textLinks ?? [])
      || JSON.stringify(textMarks) !== JSON.stringify(existing?.textMarks ?? {}))) {
      next = existing
        ? sizeTextItem({ ...existing, text: input.value, textColors: textColors.length ? textColors : undefined,
          textMarks: Object.keys(textMarks).length ? textMarks : undefined, textLinks: textLinks.length ? textLinks : undefined, wrapCharacters })
        : textElement(input.value, at.x, at.y, { wrapCharacters, textColors: textColors.length ? textColors : undefined,
          textMarks: Object.keys(textMarks).length ? textMarks : undefined, textLinks: textLinks.length ? textLinks : undefined }, style);
      if (container) next = positionLabel({ ...next, labelFor: container.id, labelBackdrop: container.type === 'arrow' }, container);
      items = existing
        ? board.items.map(item => item.id === next.id ? next : item)
        : container
          ? board.items.flatMap(item => item.id === container.id ? [item, next] : [item])
          : [...board.items, next];
      selection = new Set(related(next, items));
    } else if (existing && !input.value.trim()) {
      next = null;
      selection.clear();
      items = board.items.filter(item => item.id !== existing.id);
    }
    const gap = Math.max(4, size * .25);
    const outline = next?.tableId && bounds(items.filter(item => item.tableId === next.tableId));
    const cover = container && bounds([container, ...(next ? [next] : [])]);
    const anchor = outline
      ? { x: outline.x, y: outline.y + outline.h + gap }
      : cover ? { x: cover.x + cover.w + gap * 2, y: cover.y }
        : { x: location.x, y: next ? next.y + next.h + gap : location.y };
    if (pastedBlocks?.length) {
      const blocks = richBlockElements(pastedBlocks, anchor.x, anchor.y, style);
      items = [...items, ...blocks];
      selection = new Set(blocks.map(item => item.id));
    } else if (pastedTable) {
      const table = tableElements(pastedTable, anchor.x, anchor.y);
      items = [...items, ...table];
      selection = new Set(table.map(item => item.id));
    } else if (splitRows.length) {
      let y = anchor.y;
      const pasteStyle = { ...style, stroke: existing?.stroke ?? style.stroke, opacity: existing?.opacity ?? style.opacity };
      const asBullets = pasteMode === 'LSP';
      const listId = asBullets ? crypto.randomUUID() : undefined;
      let order = 0;
      const blocks = splitRows.map(({ text, depth, marked }) => {
        const list = marked ? { listId, listOrder: order++, listDepth: depth, listStyle: 'bullets' } : {};
        const block = textElement(text, anchor.x + depth * size, y, { size, weight, wrapCharacters: pasteWrapCharacters, ...list }, pasteStyle);
        y += block.h + gap;
        return block;
      });
      items = [...items, ...blocks];
      selection = new Set(asBullets ? [] : blocks.map(item => item.id));
    }
    if (items !== board.items) commitItems(items);
    else render();
  }
  input.addEventListener('input', () => {
    textColors = remapTextColors(textColors, previousText, input.value);
    textMarks = remapTextMarks(textMarks, previousText, input.value);
    textLinks = remapTextLinks(textLinks, previousText, input.value);
    previousText = input.value;
    sizeInput();
  });
  input.addEventListener('paste', event => {
    const rich = !pasteMode && existing?.type !== 'table-cell' && existing?.textKind !== 'code'
      ? readRichClipboard(event.clipboardData) : null;
    if (rich?.length) {
      event.preventDefault();
      if (rich.length === 1 && rich[0].kind === 'text' && !rich[0].quote) {
        const block = rich[0];
        const start = input.selectionStart;
        input.setRangeText(block.text, start, input.selectionEnd, 'end');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const shift = range => ({ ...range, start: range.start + start, end: range.end + start });
        textColors = normalizeTextColors([...textColors, ...(block.textColors ?? []).map(shift)]);
        textLinks = [...textLinks, ...(block.textLinks ?? []).map(shift)].sort((a, b) => a.start - b.start);
        for (const [mark, ranges] of Object.entries(block.textMarks ?? {})) {
          textMarks[mark] = normalizeTextMarkRanges([...(textMarks[mark] ?? []), ...ranges.map(shift)]);
        }
      } else {
        input.setRangeText('', input.selectionStart, input.selectionEnd, 'end');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        finish(false, [], null, rich);
        canvas.focus();
      }
      return;
    }
    const table = readClipboardTable(event.clipboardData);
    if (table) {
      event.preventDefault();
      finish(false, [], table);
      canvas.focus();
      return;
    }
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (!pasteMode) {
      if (text && canAutoWrap) wrapCharacters = pasteWrapCharacters;
      return;
    }
    const rows = pasteMode === 'LS'
      ? text.split(/\r\n|\r|\n/).filter(line => line.trim()).map(line => ({ text: line, depth: 0, marked: false }))
      : listPasteRows(text, event.clipboardData?.getData('text/html'));
    if (!rows.length || (pasteMode === 'LS' && rows.length === 1)) {
      if (text && canAutoWrap) wrapCharacters = pasteWrapCharacters;
      return;
    }
    event.preventDefault();
    if (pasteMode === 'LS' || pasteMode === 'LSP') {
      finish(false, rows);
      canvas.focus();
      return;
    }
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const prefix = start && input.value[start - 1] !== '\n' ? '\n' : '';
    const suffix = end < input.value.length && input.value[end] !== '\n' ? '\n' : '';
    const bullets = rows.map(row => '    '.repeat(row.depth) + (row.marked ? '• ' : '') + row.text).join('\n');
    if (canAutoWrap) wrapCharacters = pasteWrapCharacters;
    input.setRangeText(prefix + bullets + suffix, start, end, 'end');
    textColors = remapTextColors(textColors, previousText, input.value);
    textMarks = remapTextMarks(textMarks, previousText, input.value);
    previousText = input.value;
    sizeInput();
  });
  editor.addEventListener('focusout', event => {
    if (textEditor?.input === input && !editor.contains(event.relatedTarget)) finish(false);
  });
  editor.addEventListener('keydown', event => {
    if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
      event.preventDefault();
      finish(event.key === 'Escape');
      canvas.focus();
    }
  });
  textEditor = { input, id: existing?.id };
  canvas.append(editor);
  sizeInput();
  render();
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

function requestDelete(ids) {
  const targets = new Set(ids);
  const notes = board.items.filter(item => targets.has(item.id) && item.type === 'notes');
  const remove = () => {
    selection.clear();
    commitItems(board.items.filter(item => !targets.has(item.id)));
  };
  if (!notes.length) {
    remove();
    return;
  }
  const name = notes.length === 1 ? '“' + notes[0].title + '”' : notes.length + ' Notes containers';
  confirmAction('Delete Notes?', 'Delete ' + name + ' and all notes inside? You can undo this action.', 'Delete', remove);
}
function removeSelected() {
  if (selection.size) requestDelete(selection);
}
function pasteItems(items) {
  const groupIds = new Map();
  const listIds = new Map();
  const tableIds = new Map();
  const ids = new Map(items.map(item => [item.id, crypto.randomUUID()]));
  const copies = items.map(item => {
    let group;
    if (item.group) {
      if (!groupIds.has(item.group)) groupIds.set(item.group, crypto.randomUUID());
      group = groupIds.get(item.group);
    }
    if (item.listId && !listIds.has(item.listId)) listIds.set(item.listId, crypto.randomUUID());
    if (item.tableId && !tableIds.has(item.tableId)) tableIds.set(item.tableId, crypto.randomUUID());
    return {
      ...item, id: ids.get(item.id), labelFor: ids.get(item.labelFor), listId: listIds.get(item.listId),
      tableId: tableIds.get(item.tableId), group, x: item.x + 20, y: item.y + 20,
    };
  });
  tool = 'select';
  selection = new Set(copies.map(item => item.id));
  commitItems([...board.items, ...copies]);
  return copies;
}
function layer(front) {
  const selected = board.items.filter(item => selection.has(item.id));
  const other = board.items.filter(item => !selection.has(item.id));
  commitItems(front ? [...other, ...selected] : [...selected, ...other]);
}
function setGroup(group) {
  if (selection.size < 2) return;
  commitItems(board.items.map(item => selection.has(item.id) ? { ...item, group } : item));
}
function moveSelection(key, amount) {
  const dx = key === 'ArrowLeft' ? -amount : key === 'ArrowRight' ? amount : 0;
  const dy = key === 'ArrowUp' ? -amount : key === 'ArrowDown' ? amount : 0;
  commitItems(board.items.map(item => selection.has(item.id) ? { ...item, x: item.x + dx, y: item.y + dy } : item));
}

function centerPoint() {
  return worldPoint({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });
}

function pasteRichDocument(blocks) {
  const width = Math.min(640, Math.max(160, (canvas.clientWidth - 48) / view.scale));
  const origin = worldPoint({ x: 34, y: 32 });
  let items = richBlockElements(blocks, origin.x, origin.y, style, width);
  const box = bounds(items);
  if (!box) return;
  const overlaps = board.items.some(item => {
    const other = bounds([item]);
    return other && box.x < other.x + other.w + 16 && box.x + box.w + 16 > other.x
      && box.y < other.y + other.h + 16 && box.y + box.h + 16 > other.y;
  });
  if (overlaps) {
    const existing = bounds(board.items);
    const dx = existing.x + existing.w + 48 - box.x;
    const dy = origin.y - box.y;
    items = items.map(item => ({ ...item, x: item.x + dx, y: item.y + dy }));
    view = { ...view, x: 24 - (box.x + dx) * view.scale, y: 32 - (box.y + dy) * view.scale };
  }
  tool = 'select';
  selection = new Set(items.map(item => item.id));
  commitItems([...board.items, ...items]);
}
async function insertImage(file, location = centerPoint(), center = true) {
  if (readOnly()) return;
  const scene = noteSession;
  try {
    const reader = new FileReader();
    const src = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    if (!imageSource.test(src)) throw new Error();
    const image = new Image();
    image.src = src;
    await image.decode();
    if (noteSession !== scene || readOnly()) return;
    const scale = Math.min(1, 440 / Math.max(image.naturalWidth, image.naturalHeight));
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    const item = make('image', { x: location.x - (center ? w / 2 : 0), y: location.y - (center ? h / 2 : 0), w, h, src });
    tool = 'select';
    selection = new Set([item.id]);
    commitItems([...board.items, item]);
  } catch {
    notify('Could not open this image.');
  }
}
$('image-file').addEventListener('change', event => {
  const file = event.target.files[0];
  if (file) insertImage(file);
  event.target.value = '';
});
$('board-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const next = readBoard(JSON.parse(await file.text()));
    if (noteSession) return;
    selection.clear();
    tool = 'select';
    commit(next);
    fit();
  } catch (error) {
    notify(error instanceof SyntaxError ? 'This board file could not be read.' : error.message);
  }
});
canvas.addEventListener('dragover', event => {
  if (event.dataTransfer.types.includes('Files')) event.preventDefault();
});
canvas.addEventListener('drop', event => {
  event.preventDefault();
  const item = [...event.dataTransfer.files].find(file => file.type.startsWith('image/'));
  if (item) insertImage(item, worldPoint(screenPoint(event)), false);
});

function download(blob, extension) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = (board.title.trim().replace(/[^\p{L}\p{N} _-]/gu, '-').trim() || 'board') + '.' + extension;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function exportImage(format) {
  const blob = new Blob([exportSVG(board.items)], { type: 'image/svg+xml;charset=utf-8' });
  if (format === 'svg') {
    download(blob, 'svg');
    return;
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const raster = document.createElement('canvas');
    const ratio = Math.min(2, 4096 / Math.max(image.naturalWidth, image.naturalHeight));
    raster.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    raster.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    raster.getContext('2d').drawImage(image, 0, 0, raster.width, raster.height);
    const png = await new Promise(resolve => raster.toBlob(resolve));
    if (!png) throw new Error();
    download(png, 'png');
  } catch {
    notify('Could not export this board as PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

const menus = [[$('file-menu-button'), $('file-menu')], [$('export-button'), $('export-menu')]];
function closeMenus() {
  for (const [button, menu] of menus) {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }
}
for (const [button, menu] of menus) {
  button.addEventListener('click', () => {
    const open = menu.hidden;
    closeMenus();
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('button').focus();
  });
}
document.addEventListener('pointerdown', event => {
  clearTimeout(pendingNoteOpen);
  if (!surface.contains(event.target)) lastCanvasClick = null;
  if (!menus.some(([button, menu]) => button.contains(event.target) || menu.contains(event.target))) closeMenus();
});
document.addEventListener('click', event => {
  if (readOnly()) return;
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  const menuTrigger = menus.find(([, menu]) => !menu.hidden)?.[0];
  closeMenus();
  menuTrigger?.focus();
  const actions = {
    new() {
      selection.clear();
      tool = 'select';
      commit({ ...board, title: 'Untitled board', items: [] });
      fit();
    },
    open: () => $('board-file').click(),
    image: () => $('image-file').click(),
    grid: () => commit({ ...board, grid: !board.grid }),
    save: () => download(new Blob([JSON.stringify(board, null, 2)], { type: 'application/json' }), 'fieldnote'),
    svg: () => exportImage('svg'),
    png: () => exportImage('png'),
    duplicate: () => pasteItems(board.items.filter(item => selection.has(item.id))),
    front: () => layer(true),
    back: () => layer(false),
    delete: removeSelected,
  };
  actions[action]?.();
});
$('title').addEventListener('change', event => {
  const title = event.target.value.trim() || 'Untitled board';
  if (title !== board.title) commit({ ...board, title });
  event.target.value = title;
});
$('title').addEventListener('keydown', event => { if (event.key === 'Enter') event.target.blur(); });
$('undo').addEventListener('click', () => history('undo'));
$('redo').addEventListener('click', () => history('redo'));
$('reset-board').addEventListener('click', () => {
  if (!board.items.some(item => item.type === 'notes')) {
    notify('No Notes containers to reset.');
    return;
  }
  confirmAction('Reset revision dates?', 'Set Last Revised to today for every Notes container? Revision history and notes will stay intact. You can undo this action.', 'Reset dates', () => {
    commitItems(resetNoteRevisionDates(board.items, Date.now()));
    notify('All Notes revision dates set to today.');
  });
});
$('zoom-in').addEventListener('click', () => zoom(view.scale * 1.25));
$('zoom-out').addEventListener('click', () => zoom(view.scale / 1.25));
$('zoom-level').addEventListener('click', () => zoom(1));
$('fit').addEventListener('click', () => fit(true));
const help = $('help-dialog');
$('help').addEventListener('click', () => help.showModal());
const keyRows = [
  ...toolGroups.flat().map(([, name, key]) => [name, key]),
  ['Pan temporarily', 'Space + drag'], ['Undo / redo', 'Ctrl/⌘ Z / Shift Z'],
  ['Duplicate', 'Ctrl/⌘ D'], ['Group / ungroup', 'Ctrl/⌘ G / Shift G'],
  ['Select everything', 'Ctrl/⌘ A'], ['Delete selection', 'Backspace / Delete'],
  ['Bold / Italic / Underline', 'Ctrl/⌘ B / I / U'],
  ['Add or edit text', 'Double-click'], ['Finish editing text', 'Ctrl/⌘ Enter'], ['Find text on canvas', 'Ctrl/⌘ F'], ['Zoom to fit', '1'],
];
for (const [label, keys] of keyRows) {
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  const kbd = document.createElement('kbd');
  dt.textContent = label;
  kbd.textContent = keys;
  dd.append(kbd);
  $('shortcuts').append(dt, dd);
}
function isEditing(target) {
  return Boolean(target.closest?.('input, textarea, select, .text-editor, .canvas-search, [contenteditable="true"]'));
}
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || help.open || revisionClearDialog.open || $('confirm-dialog').open) return;
  clearTimeout(pendingNoteOpen);
  const key = event.key.toLowerCase();
  const modifier = event.metaKey || event.ctrlKey;
  if (modifier && key === 'f' && !event.altKey && !gesture) {
    event.preventDefault();
    openSearch();
    return;
  }
  if (key === 'escape' && !searchPanel.hidden && !gesture && !textEditor) {
    event.preventDefault();
    closeSearch();
    return;
  }
  if (isEditing(event.target)) return;
  if (noteSession && key === 'escape' && !gesture) return;
  if (!modifier && !gesture && ['enter', ' ', 'f2'].includes(key)) {
    const focused = targetItem(event.target);
    const selectedNote = selection.size === 1 ? byId([...selection][0]) : null;
    const note = focused ?? (key !== ' ' && event.target === canvas ? selectedNote : null);
    if (note?.type === 'notes' && (key !== 'f2' || !readOnly())) {
      event.preventDefault();
      if (key === 'f2') startNoteRename(note);
      else openNotes(note);
      return;
    }
  }
  if (readOnly()) return;
  lastCanvasClick = null;
  if (event.key === 'Escape') {
    if (gesture) endGesture(true);
    const open = menus.find(([, menu]) => !menu.hidden);
    closeMenus();
    if (open) open[0].focus();
    tool = 'select';
    selection.clear();
    render();
    return;
  }
  if (gesture) return;
  if (modifier) {
    if (!event.altKey && !event.shiftKey && textMarkShortcuts.has(key)) {
      const items = selectedText();
      if (!items.length) return;
      toggleTextMark(textMarkShortcuts.get(key), items);
    } else if (key === 'z' || key === 'y') history(event.shiftKey || key === 'y' ? 'redo' : 'undo');
    else if (key === 'a') {
      tool = 'select';
      selection = new Set(board.items.map(item => item.id));
      inspectedId = selectedText()[0]?.id ?? null;
      render();
    } else if (key === 'd' && selection.size) pasteItems(board.items.filter(item => selection.has(item.id)));
    else if (key === 'g' && selection.size) setGroup(event.shiftKey ? undefined : crypto.randomUUID());
    else if (key === 's') download(new Blob([JSON.stringify(mainBoard(), null, 2)], { type: 'application/json' }), 'fieldnote');
    else return;
  } else if (event.code === 'Space' && !event.target.closest?.('button')) {
    spaceHeld = true;
    canvas.dataset.tool = 'hand';
  } else if (key === 'delete' || key === 'backspace') {
    if (selection.size) removeSelected();
  } else if (event.key.startsWith('Arrow') && selection.size) {
    moveSelection(event.key, event.shiftKey ? 10 : 1);
  } else if (key === '+' || key === '=') zoom(view.scale * 1.25);
  else if (key === '-') zoom(view.scale / 1.25);
  else if (key === '0') zoom(1);
  else if (key === '1') fit(true);
  else if (shortcuts.has(key) && !event.altKey && !event.repeat) chooseTool(shortcuts.get(key));
  else return;
  event.preventDefault();
});
function releaseSpace() {
  spaceHeld = false;
  canvas.dataset.tool = tool;
}
document.addEventListener('keyup', event => { if (event.code === 'Space') releaseSpace(); });
window.addEventListener('blur', releaseSpace);
for (const operation of ['copy', 'cut']) {
  document.addEventListener(operation, event => {
    if (readOnly() || isEditing(event.target) || !selection.size || help.open || gesture) return;
    copyBuffer = board.items.filter(item => selection.has(item.id));
    event.clipboardData?.setData('text/plain', JSON.stringify({ format: 'fieldnote', version: 1, items: copyBuffer }));
    if (operation === 'cut') removeSelected();
    event.preventDefault();
  });
}
document.addEventListener('paste', event => {
  if (event.defaultPrevented || readOnly() || isEditing(event.target) || help.open || gesture) return;
  const rich = readRichClipboard(event.clipboardData);
  if (rich?.length) {
    pasteRichDocument(rich);
    event.preventDefault();
    return;
  }
  const table = readClipboardTable(event.clipboardData);
  if (table) {
    const at = centerPoint();
    const cells = tableElements(table, 0, 0);
    const box = bounds(cells);
    const centered = cells.map(item => ({ ...item, x: item.x + at.x - box.w / 2, y: item.y + at.y - box.h / 2 }));
    tool = 'select';
    selection = new Set(centered.map(item => item.id));
    commitItems([...board.items, ...centered]);
    event.preventDefault();
    return;
  }
  const image = [...(event.clipboardData?.files ?? [])].find(file => file.type.startsWith('image/'));
  if (image) {
    event.preventDefault();
    insertImage(image);
    return;
  }
  const text = event.clipboardData?.getData('text/plain');
  if (!text) {
    if (copyBuffer.length) copyBuffer = pasteItems(copyBuffer);
    return;
  }
  try {
    const pasted = readBoard(JSON.parse(text));
    if (pasted.items.length) pasteItems(pasted.items);
  } catch {
    const at = centerPoint();
    const item = textElement(text, at.x, at.y, { wrapCharacters: pasteWrapCharacters }, style);
    tool = 'select';
    selection = new Set([item.id]);
    commitItems([...board.items, item]);
  }
  event.preventDefault();
});

buildStyles();
fit();
persist();

let displayedDay = calendarDay();
function refreshRevisionAges() {
  const today = calendarDay();
  if (today === displayedDay || gesture || textEditor || renamingNoteId) return;
  displayedDay = today;
  const focusedId = document.activeElement?.dataset.id;
  render();
  if (focusedId) {
    [...elements.children].find(node => node.dataset.id === focusedId)?.focus({ preventScroll: true });
  }
}
setInterval(refreshRevisionAges, 60_000);
document.addEventListener('visibilitychange', refreshRevisionAges);

let canvasSize = { w: canvas.clientWidth, h: canvas.clientHeight };
new ResizeObserver(() => {
  const next = { w: canvas.clientWidth, h: canvas.clientHeight };
  if (!textEditor && !gesture) {
    view.x += (next.w - canvasSize.w) / 2;
    view.y += (next.h - canvasSize.h) / 2;
    if (readOnly()) view = clampReadOnlyView(view);
    applyView();
  }
  canvasSize = next;
}).observe(canvas);
