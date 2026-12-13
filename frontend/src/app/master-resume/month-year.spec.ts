import { formatMonthYear, parseMonthYear } from './month-year';

describe('month-year', () => {
  const ym = (d: Date) => [d.getFullYear(), d.getMonth()];

  it('parses supported formats', () => {
    expect(ym(parseMonthYear('Mar 2021'))).toEqual([2021, 2]);
    expect(ym(parseMonthYear('September 2019'))).toEqual([2019, 8]);
    expect(ym(parseMonthYear('2020-11'))).toEqual([2020, 10]);
    expect(ym(parseMonthYear('07/2018'))).toEqual([2018, 6]);
    expect(ym(parseMonthYear('2015'))).toEqual([2015, 0]);
  });

  it('falls back to today for empty, Present and unknown values', () => {
    const now = ym(new Date());
    expect(ym(parseMonthYear(''))).toEqual(now);
    expect(ym(parseMonthYear('Present'))).toEqual(now);
    expect(ym(parseMonthYear('sometime'))).toEqual(now);
  });

  it('formats as Mon YYYY and round-trips', () => {
    const d = new Date(2022, 4, 1);
    expect(formatMonthYear(d)).toBe('May 2022');
    expect(ym(parseMonthYear(formatMonthYear(d)))).toEqual([2022, 4]);
  });
});
