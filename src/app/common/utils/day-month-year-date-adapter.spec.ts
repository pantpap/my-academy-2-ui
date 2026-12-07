import { TestBed } from '@angular/core/testing';
import { MAT_NATIVE_DATE_FORMATS } from '@angular/material/core';
import { DAY_MONTH_YEAR, DayMonthYearDateAdapter, fromIsoDate, toIsoDate } from './day-month-year-date-adapter';

describe('DayMonthYearDateAdapter', () => {
  let adapter: DayMonthYearDateAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [DayMonthYearDateAdapter] });
    adapter = TestBed.inject(DayMonthYearDateAdapter);
  });

  it('formats the input as dd/MM/yyyy', () => {
    expect(adapter.format(new Date(2026, 11, 7), DAY_MONTH_YEAR)).toBe('07/12/2026');
  });

  it('leaves the other formats (calendar labels) to the native adapter', () => {
    const native = adapter.format(new Date(2026, 11, 7), MAT_NATIVE_DATE_FORMATS.display.monthYearLabel);
    expect(native).not.toBe('07/12/2026');
  });

  it('reads dd/MM/yyyy as day first', () => {
    const date = adapter.parse('07/12/2026', DAY_MONTH_YEAR)!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 7]);
    expect(toIsoDate(adapter.parse('5/3/2012', DAY_MONTH_YEAR)!)).toBe('2012-03-05');
  });

  it('gives null for an empty input', () => {
    expect(adapter.parse('  ', DAY_MONTH_YEAR)).toBeNull();
  });

  it.each(['31/02/2026', '2026-12-07', 'abc', '07/13/2026'])('treats %s as an invalid date', (value) => {
    const date = adapter.parse(value, DAY_MONTH_YEAR);
    expect(date).not.toBeNull();
    expect(adapter.isValid(date!)).toBe(false);
  });

  it('turns dates into YYYY-MM-DD and back, without time zones', () => {
    expect(toIsoDate(new Date(2012, 2, 4))).toBe('2012-03-04');
    const date = fromIsoDate('2012-03-04');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2012, 2, 4]);
  });
});
