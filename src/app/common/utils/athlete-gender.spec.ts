import { ATHLETE_GENDERS, genderFromKey, genderKey, genderLabelKey } from './athlete-gender';

describe('athlete-gender', () => {
  it('maps each value to its URL key and back', () => {
    for (const gender of ATHLETE_GENDERS) {
      expect(genderFromKey(genderKey(gender))).toBe(gender);
    }
    expect(genderKey('Άρρεν')).toBe('male');
    expect(genderKey('Θήλυ')).toBe('female');
  });

  it.each([null, undefined, '', 'Male', 'Άρρεν', 'other'])('treats %j as no gender', (key) => {
    expect(genderFromKey(key)).toBeNull();
  });

  it('gives the i18n key of the label', () => {
    expect(genderLabelKey('Άρρεν')).toBe('gender.male');
    expect(genderLabelKey('Θήλυ')).toBe('gender.female');
  });
});
