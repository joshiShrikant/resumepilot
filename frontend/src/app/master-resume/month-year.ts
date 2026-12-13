const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Formats a date as "Mon YYYY", the format stored in the master resume. */
export function formatMonthYear(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Parses "Mon YYYY", "Month YYYY", "YYYY-MM", "MM/YYYY" or "YYYY" into the
 * first day of that month. Empty, "Present" and unknown values give today.
 */
export function parseMonthYear(value: string | null | undefined): Date {
  const raw = (value || '').trim();
  if (!raw || raw.toLowerCase() === 'present') {
    return new Date();
  }
  const named = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (named) {
    const idx = MONTHS.findIndex((m) => m.toLowerCase() === named[1].slice(0, 3).toLowerCase());
    if (idx >= 0) {
      return new Date(Number(named[2]), idx, 1);
    }
  }
  const iso = raw.match(/^(\d{4})-(\d{1,2})/);
  if (iso) {
    return new Date(Number(iso[1]), Math.max(0, Number(iso[2]) - 1), 1);
  }
  const slash = raw.match(/^(\d{1,2})\/(\d{4})$/);
  if (slash) {
    return new Date(Number(slash[2]), Math.max(0, Number(slash[1]) - 1), 1);
  }
  const yearOnly = raw.match(/^(\d{4})$/);
  if (yearOnly) {
    return new Date(Number(yearOnly[1]), 0, 1);
  }
  return new Date();
}
