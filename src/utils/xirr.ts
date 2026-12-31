import { differenceInCalendarDays } from 'date-fns';
import type { ManualTransaction } from '../types/fund';

export function calculateXirr(transactions: ManualTransaction[], terminalValue: number, asOf = new Date()): number | null {
  if (!transactions.length || terminalValue <= 0) return null;
  const cashflows = transactions.map((transaction) => ({ date: new Date(`${transaction.date}T00:00:00`), amount: transaction.type === 'purchase' ? -transaction.amount : transaction.amount }));
  cashflows.push({ date: asOf, amount: terminalValue });
  const first = cashflows.reduce((oldest, item) => item.date < oldest ? item.date : oldest, cashflows[0]!.date);
  const years = (date: Date) => differenceInCalendarDays(date, first) / 365.25;
  const npv = (rate: number) => cashflows.reduce((sum, flow) => sum + flow.amount / Math.pow(1 + rate, years(flow.date)), 0);
  const derivative = (rate: number) => cashflows.reduce((sum, flow) => sum - years(flow.date) * flow.amount / Math.pow(1 + rate, years(flow.date) + 1), 0);
  let rate = 0.1;
  for (let index = 0; index < 100; index += 1) {
    const slope = derivative(rate);
    if (!Number.isFinite(slope) || Math.abs(slope) < 1e-9) return null;
    const next = rate - npv(rate) / slope;
    if (!Number.isFinite(next) || next <= -0.9999 || next > 100) return null;
    if (Math.abs(next - rate) < 1e-7) return next * 100;
    rate = next;
  }
  return null;
}
