import { matchesName, matchesText, normalizeText } from './text-match';
import { TEXT_MATCH_EXAMPLES } from './text-match.examples';

// Ο πίνακας παραδειγμάτων του SPEC-text-matching.md, γραμμή προς γραμμή. Ο ίδιος
// πίνακας υπάρχει στο BE (src/common/text-match.spec.ts) και τρέχει εκεί και σε SQL
// (text-match.integration.spec.ts), ώστε οι τρεις υλοποιήσεις να μην αποκλίνουν.
describe('text-match: spec example table', () => {
  it.each(TEXT_MATCH_EXAMPLES)(
    '$value / $term ($kind) → $match',
    ({ value, term, kind, match }) => {
      const [first, ...rest] = value.split(' ');
      const result =
        kind === 'name'
          ? matchesName(first, rest.join(' '), term)
          : matchesText(value, term);
      expect(result).toBe(match);
    },
  );
});

describe('normalizeText', () => {
  it.each([
    ['Βλάχος', 'βλαχος'],
    ['ΒΛΆΧΟΣ', 'βλαχοΣ'],
    ['Αϊδίνης', 'αιδινης'],
    ['ΐΰ', 'ιυ'],
    ['Athlos ACADEMY', 'athlos academy'],
    ['  Βασίλης \t  Βλάχος  ', 'βασιλης βλαχος'],
    ['σςΣ', 'σςΣ'],
    ['', ''],
  ])('%j → %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  it('gives the same result for precomposed and decomposed input', () => {
    const precomposed = 'Ά ΐ ώ'.normalize('NFC');
    const decomposed = 'Ά ΐ ώ'.normalize('NFD');
    expect(precomposed).not.toBe(decomposed);
    expect(normalizeText(precomposed)).toBe(normalizeText(decomposed));
  });
});

describe('matchesText', () => {
  it('matches everything with an empty or blank term', () => {
    expect(matchesText('Βλάχος', undefined)).toBe(true);
    expect(matchesText('Βλάχος', '')).toBe(true);
    expect(matchesText('Βλάχος', '   ')).toBe(true);
    expect(matchesText(null, '  ')).toBe(true);
  });

  it('never matches a null value with a real term', () => {
    expect(matchesText(null, 'β')).toBe(false);
  });

  it('ignores leading and trailing spaces in the term', () => {
    expect(matchesText('Βλάχος', '  βλαχ  ')).toBe(true);
  });

  it.each([
    '.',
    '(',
    '+',
    '*',
    '[',
    '\\',
    '?',
    '$',
    '^',
    '|',
    '-',
    '{',
    '}',
    ']',
    ')',
  ])('treats %j in the term literally', (special) => {
    expect(matchesText(`a${special}b`, `a${special}b`)).toBe(true);
    expect(matchesText('axb', `a${special}b`)).toBe(false);
  });
});

describe('matchesName', () => {
  it('matches the first name, the last name and both orders', () => {
    expect(matchesName('Βασίλης', 'Βλάχος', 'βασιλης')).toBe(true);
    expect(matchesName('Βασίλης', 'Βλάχος', 'ΒΛΑΧΟΣ')).toBe(true);
    expect(matchesName('Βασίλης', 'Βλάχος', 'Βασίλης Βλάχος')).toBe(true);
    expect(matchesName('Βασίλης', 'Βλάχος', 'Βλάχος Βασίλης')).toBe(true);
    expect(matchesName('Βασίλης', 'Βλάχος', 'Γιώργος')).toBe(false);
  });

  it('matches everything with an empty term', () => {
    expect(matchesName('Βασίλης', 'Βλάχος', undefined)).toBe(true);
  });
});
