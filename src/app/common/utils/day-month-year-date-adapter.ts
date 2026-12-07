import { Injectable, Provider } from '@angular/core';
import { DateAdapter, MAT_DATE_FORMATS, MAT_NATIVE_DATE_FORMATS, MatDateFormats, NativeDateAdapter } from '@angular/material/core';

// Η μορφή του πεδίου ημερομηνίας: ίδια με τη στήλη «Ημ. γέννησης» της λίστας (dd/MM/yyyy).
export const DAY_MONTH_YEAR = 'dd/MM/yyyy';

const DAY_MONTH_YEAR_FORMATS: MatDateFormats = {
  parse: { dateInput: DAY_MONTH_YEAR },
  display: { ...MAT_NATIVE_DATE_FORMATS.display, dateInput: DAY_MONTH_YEAR },
};

const DAY_MONTH_YEAR_PATTERN = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/;

// Native adapter που γράφει και διαβάζει το κείμενο του πεδίου ως dd/MM/yyyy, όποιο
// κι αν είναι το locale (ο native adapter θα έδειχνε 12/7/2026 και θα διάβαζε
// το 07/12/2026 ως 12 Ιουλίου). Οι ετικέτες του ημερολογίου μένουν ως έχουν.
@Injectable()
export class DayMonthYearDateAdapter extends NativeDateAdapter {
  override format(date: Date, displayFormat: object | string): string {
    if (displayFormat !== DAY_MONTH_YEAR) {
      return super.format(date, displayFormat as object);
    }
    if (!this.isValid(date)) {
      throw Error('DayMonthYearDateAdapter: Cannot format invalid date.');
    }
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${date.getFullYear()}`;
  }

  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (parseFormat !== DAY_MONTH_YEAR || typeof value !== 'string') {
      return super.parse(value, parseFormat);
    }
    if (value.trim() === '') return null;
    const match = DAY_MONTH_YEAR_PATTERN.exec(value);
    if (!match) return this.invalid();
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(year, month - 1, day);
    // 31/02/2026 → 3 Μαρτίου στο Date· το απορρίπτουμε.
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
      ? date
      : this.invalid();
  }
}

// Για τα providers ενός component που θέλει πεδίο ημερομηνίας dd/MM/yyyy.
export const provideDayMonthYearDateAdapter = (): Provider[] => [
  { provide: DateAdapter, useClass: DayMonthYearDateAdapter },
  { provide: MAT_DATE_FORMATS, useValue: DAY_MONTH_YEAR_FORMATS },
];

// Date (τοπική ημερομηνία) ↔ YYYY-MM-DD του API, χωρίς ζώνες ώρας.
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromIsoDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}
