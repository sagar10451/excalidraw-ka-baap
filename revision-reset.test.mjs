import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = {
  createElement: () => ({ getContext: () => ({ measureText: text => ({ width: text.length }) }) }),
};
const { resetNoteRevisionDates, revisionAppearance, calendarDay } = await import('./board.js');

test('reset updates dates for all nested notes and preserves revision history and content', () => {
  const now = Date.now();
  const history = [{ finishedAt: now - 86400000, durationSeconds: 42 }];
  const text = { type: 'text', text: 'Keep this' };
  const original = [
    { type: 'notes', title: 'Outer', revisedAt: 1, revisionHistory: history, done: true, items: [
      text, { type: 'notes', title: 'Inner', items: [] },
    ] },
    { type: 'notes', title: 'Other', items: [] },
  ];
  const result = resetNoteRevisionDates(original, now);
  for (const note of [result[0], result[0].items[1], result[1]]) {
    assert.equal(note.revisedAt, now);
    assert.equal(note.manualRevisedAt, now);
    assert.equal(revisionAppearance(note.revisedAt, calendarDay(new Date(now))).label, 'Last revised today');
  }
  assert.equal(result[0].revisionHistory, history);
  assert.equal(result[0].done, true);
  assert.equal(result[0].items[0], text);
  assert.equal(original[0].revisedAt, 1);
  assert.equal(original[0].items[1].revisedAt, undefined);
});
