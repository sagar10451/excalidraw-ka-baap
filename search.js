const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalize = value => value.normalize('NFC').replace(/\s+/gu, ' ').trim();

function wordTokens(text) {
  return [...words.segment(text)].filter(token => token.isWordLike).map(token => token.segment);
}

function withinEdits(left, right, limit) {
  if (Math.abs(left.length - right.length) > limit) return false;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  let twoRowsBack = null;
  for (let row = 1; row <= left.length; row++) {
    const current = [row];
    let minimum = row;
    for (let column = 1; column <= right.length; column++) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + Number(left[row - 1] !== right[column - 1]),
      );
      if (twoRowsBack && column > 1 && left[row - 1] === right[column - 2] && left[row - 2] === right[column - 1]) {
        current[column] = Math.min(current[column], twoRowsBack[column - 2] + 1);
      }
      minimum = Math.min(minimum, current[column]);
    }
    if (minimum > limit) return false;
    twoRowsBack = previous;
    previous = current;
  }
  return previous[right.length] <= limit;
}

function fuzzyMatcher(query) {
  const terms = wordTokens(query).map(word => {
    const characters = [...word];
    return { word, characters, limit: characters.length >= 8 ? 2 : characters.length >= 4 ? 1 : 0 };
  });
  if (!terms.length) return text => text.includes(query);
  return text => {
    const candidates = wordTokens(text).map(word => ({ word, characters: [...word] }));
    return terms.every(term => candidates.some(candidate => candidate.word.includes(term.word)
      || (term.limit && withinEdits(term.characters, candidate.characters, term.limit))));
  };
}

function matcher(query, mode, matchCase) {
  if (mode === 'regex') {
    const pattern = new RegExp(query, matchCase ? 'u' : 'iu');
    return text => pattern.test(text);
  }
  const prepare = value => matchCase ? normalize(value) : normalize(value).toLowerCase();
  const term = prepare(query);
  switch (mode) {
    case 'exact':
      return text => prepare(text) === term;
    case 'terms': {
      const pieces = term.split(' ');
      return text => {
        const candidate = prepare(text);
        return pieces.every(piece => candidate.includes(piece));
      };
    }
    case 'whole': {
      const word = '[\\p{L}\\p{M}\\p{N}_]';
      const pattern = new RegExp('(?<!' + word + ')' + escapeRegex(term) + '(?!' + word + ')', 'u');
      return text => pattern.test(prepare(text));
    }
    case 'wildcard': {
      const parts = term.split(/([*?])/u).map(part => part === '*' ? '.*' : part === '?' ? '.' : escapeRegex(part));
      const pattern = new RegExp(parts.join(''), 'u');
      return text => pattern.test(prepare(text));
    }
    case 'fuzzy': {
      const matches = fuzzyMatcher(term);
      return text => matches(prepare(text));
    }
    default:
      return text => prepare(text).includes(term);
  }
}

self.onmessage = ({ data: { query, mode, matchCase, entries } }) => {
  try {
    const matches = matcher(query, mode, matchCase);
    self.postMessage({ ids: entries.filter(entry => matches(entry.text)).map(entry => entry.id) });
  } catch (error) {
    self.postMessage({ error: error instanceof SyntaxError ? 'Invalid regular expression' : 'Could not search this board' });
  }
};
