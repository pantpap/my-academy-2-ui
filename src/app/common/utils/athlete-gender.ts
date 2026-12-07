// Οι δύο τιμές φύλου (SPEC-customer-list-filters.md). Η βάση κρατά «Άρρεν»/«Θήλυ»·
// στο URL γράφονται male/female, και η ετικέτα έρχεται από το i18n (Male/Female, Άρρεν/Θήλυ).
export const ATHLETE_GENDERS = ['Άρρεν', 'Θήλυ'] as const;

export type AthleteGender = (typeof ATHLETE_GENDERS)[number];

export type AthleteGenderKey = 'male' | 'female';

const KEY_BY_GENDER: Record<AthleteGender, AthleteGenderKey> = {
  Άρρεν: 'male',
  Θήλυ: 'female',
};

const GENDER_BY_KEY: Record<AthleteGenderKey, AthleteGender> = {
  male: 'Άρρεν',
  female: 'Θήλυ',
};

export function genderKey(gender: AthleteGender): AthleteGenderKey {
  return KEY_BY_GENDER[gender];
}

// Τιμή από το URL → τιμή του API· οτιδήποτε άλλο είναι «χωρίς φίλτρο».
export function genderFromKey(key: string | null | undefined): AthleteGender | null {
  return key === 'male' || key === 'female' ? GENDER_BY_KEY[key] : null;
}

// Κλειδί Transloco της ετικέτας (gender.male / gender.female).
export function genderLabelKey(gender: AthleteGender): string {
  return `gender.${genderKey(gender)}`;
}
