// Κανόνας ταιριάσματος κειμένου για όλα τα φίλτρα/αναζητήσεις (SPEC-text-matching.md):
// χωρίς τόνους και διαλυτικά, πεζά = κεφαλαία (και ελληνικά), πολλά κενά = ένα.
// Το πεζό σ δεν ταιριάζει με το ς· το κεφαλαίο Σ ταιριάζει και με τα δύο.
// Αντίγραφο του BE src/common/text-match.ts (χωρίς το κομμάτι SQL): οποιαδήποτε
// αλλαγή γίνεται και στα δύο, και ο πίνακας text-match.examples.ts μένει ίδιος.

// Συνδυαστικά σημάδια μετά από NFD: τόνος (U+0301), διαλυτικά (U+0308) κ.λπ.
const COMBINING_MARKS = /[\u0300-\u036f]/g;
const WHITESPACE_RUN = /\s+/g;

// Το Σ μένει κεφαλαίο ως «σίγμα που ταιριάζει με σ και ς».
const CAPITAL_SIGMA = 'Σ';
const SIGMA_CLASSES: Record<string, string> = {
  σ: '[σΣ]',
  ς: '[ςΣ]',
  Σ: '[σςΣ]',
};

const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/;

export function normalizeText(value: string): string {
  return Array.from(value.normalize('NFD').replace(COMBINING_MARKS, ''))
    .map((char) => (char === CAPITAL_SIGMA ? char : char.toLowerCase()))
    .join('')
    .replace(WHITESPACE_RUN, ' ')
    .trim();
}

// Regex (χωρίς flags) για ήδη κανονικοποιημένο κείμενο φίλτρου: κάθε χαρακτήρας
// κυριολεκτικά, εκτός από τα σίγμα που γίνονται κλάσεις. Ίδιο pattern σε JS και σε
// Postgres (`~`), άρα ίδια συμπεριφορά στη μνήμη και στη βάση.
function sigmaAwarePattern(normalizedTerm: string): string {
  return Array.from(normalizedTerm)
    .map((char) => {
      if (SIGMA_CLASSES[char]) {
        return SIGMA_CLASSES[char];
      }
      return REGEX_SPECIAL.test(char) ? `\\${char}` : char;
    })
    .join('');
}

// Μέρος της τιμής. Κενό φίλτρο ταιριάζει πάντα· τιμή null μόνο με κενό φίλτρο.
export function matchesText(
  value: string | null,
  term: string | undefined,
): boolean {
  const needle = normalizeText(term ?? '');
  if (!needle) {
    return true;
  }
  if (value === null) {
    return false;
  }
  return new RegExp(sigmaAwarePattern(needle), 'u').test(normalizeText(value));
}

// Όνομα, επώνυμο, «όνομα επώνυμο» ή «επώνυμο όνομα».
export function matchesName(
  firstName: string,
  lastName: string,
  term: string | undefined,
): boolean {
  return (
    matchesText(`${firstName} ${lastName}`, term) ||
    matchesText(`${lastName} ${firstName}`, term)
  );
}
