// Ο πίνακας παραδειγμάτων του SPEC-text-matching.md («Examples»), γραμμή προς γραμμή.
// Δεδομένα tests μόνο (text-match.spec.ts). Αντίγραφο του BE
// src/common/text-match.examples.ts: αλλαγή εδώ = αλλαγή και στο BE και
// στο spec.
export interface TextMatchExample {
  value: string;
  term: string;
  // 'name': το value είναι «όνομα επώνυμο» και ελέγχεται με matchesName.
  kind: 'text' | 'name';
  match: boolean;
}

export const TEXT_MATCH_EXAMPLES: TextMatchExample[] = [
  { value: 'Βασίλης Βλάχος', term: 'Βλαχος', kind: 'text', match: true },
  { value: 'Βασίλης Βλάχος', term: 'ΒΛΑΧΟΣ', kind: 'text', match: true },
  { value: 'Βασίλης Βλάχος', term: 'ΒΛΆΧΟΣ', kind: 'text', match: true },
  { value: 'Βασίλης Βλάχος', term: 'βλαχοσ', kind: 'text', match: false },
  {
    value: 'Βασίλης Βλάχος',
    term: 'Βασίλης  Βλάχος',
    kind: 'text',
    match: true,
  },
  {
    value: 'Βασίλης Βλάχος',
    term: 'Βλάχος Βασίλης',
    kind: 'name',
    match: true,
  },
  { value: 'Βασιλης Βλαχος', term: 'Βασίλης', kind: 'text', match: true },
  { value: 'Αϊδίνης', term: 'Αιδινης', kind: 'text', match: true },
  { value: 'Παπασπύρου', term: 'ΠΑΠΑΣ', kind: 'text', match: true },
  { value: 'Παπασπύρου', term: 'παπας', kind: 'text', match: false },
  { value: 'ΒΛΑΧΟΣ', term: 'βλάχος', kind: 'text', match: true },
  { value: 'Athlos Academy', term: 'athlos', kind: 'text', match: true },
  { value: 'Βλάχος', term: 'Vlachos', kind: 'text', match: false },
  { value: '6912345678', term: '69123', kind: 'text', match: true },
];
