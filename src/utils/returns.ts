import { differenceInCalendarDays, subMonths, subYears } from 'date-fns';
import type { NavPoint } from '../types/fund';

export const pointReturn = (history: NavPoint[], months: number): number | null => {
  if (!history.length) return null;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted.at(-1)!;
  const target = subMonths(new Date(`${latest.date}T00:00:00`), months);
  const base = [...sorted].reverse().find((point) => new Date(`${point.date}T00:00:00`) <= target);
  return base && base.nav > 0 ? (latest.nav / base.nav - 1) * 100 : null;
};

export const cagr = (history: NavPoint[], years: number): number | null => {
  if (!history.length) return null;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted.at(-1)!;
  const target = subYears(new Date(`${latest.date}T00:00:00`), years);
  const base = [...sorted].reverse().find((point) => new Date(`${point.date}T00:00:00`) <= target);
  if (!base || base.nav <= 0 || latest.nav <= 0) return null;
  const elapsedDays = differenceInCalendarDays(new Date(`${latest.date}T00:00:00`), new Date(`${base.date}T00:00:00`));
  return elapsedDays > 0 ? (Math.pow(latest.nav / base.nav, 365.25 / elapsedDays) - 1) * 100 : null;
};

export const sinceInceptionCagr = (history: NavPoint[]): number | null => {
  if (history.length < 2) return null;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0]!;
  const last = sorted.at(-1)!;
  const elapsedDays = differenceInCalendarDays(new Date(`${last.date}T00:00:00`), new Date(`${first.date}T00:00:00`));
  return elapsedDays > 0 && first.nav > 0 ? (Math.pow(last.nav / first.nav, 365.25 / elapsedDays) - 1) * 100 : null;
};
