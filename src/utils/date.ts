export function parseDateValue(input: string | null | undefined): Date | null {
  if (!input) return null;

  const value = input.trim();
  if (!value) return null;

  const dateParts = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (dateParts) {
    return makeLocalDate(Number(dateParts[1]), Number(dateParts[2]), Number(dateParts[3]));
  }

  const compactParts = value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactParts) {
    return makeLocalDate(Number(compactParts[1]), Number(compactParts[2]), Number(compactParts[3]));
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function makeLocalDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export function toDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

export function addDays(date: Date, amount: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + amount);
  return result;
}

export function daysBetween(start: Date, end: Date): number {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endUtc - startUtc) / 86400000);
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function formatMonth(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

export function formatDay(date: Date, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, options ?? { month: 'short', day: 'numeric' }).format(date);
}

export function preserveTime(original: unknown, dateKey: string): string {
  if (typeof original === 'string') {
    const timeIndex = original.indexOf('T');
    if (timeIndex >= 0) return dateKey + original.slice(timeIndex);
  }
  return dateKey;
}
