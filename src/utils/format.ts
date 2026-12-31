import { format, isValid, parseISO } from 'date-fns';

export const money = (value: number | null | undefined, compact = false): string => {
  if (value == null || !Number.isFinite(value)) return 'Data unavailable';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: compact ? 'compact' : 'standard', maximumFractionDigits: compact ? 2 : 2 }).format(value);
};
export const number = (value: number | null | undefined, digits = 2): string => value == null || !Number.isFinite(value) ? 'Data unavailable' : value.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const percent = (value: number | null | undefined): string => value == null || !Number.isFinite(value) ? 'Data unavailable' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
export const shortDate = (value: string | null | undefined): string => {
  if (!value) return 'Date unavailable';
  const date = parseISO(value);
  return isValid(date) ? format(date, 'd MMM yyyy') : value;
};
export const safeNumber = (value: unknown): number | null => {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};
