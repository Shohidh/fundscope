import axios from 'axios';
import type { HoldingsSnapshot, PortfolioValuation } from '../types/fund';

export async function calculateStockValuation(schemeCode: string, disclosure: HoldingsSnapshot): Promise<PortfolioValuation> {
  const response = await axios.post<PortfolioValuation>('/api/stock-valuations', {
    schemeCode,
    disclosureDate: disclosure.asOf,
    holdings: disclosure.holdings.map((holding) => ({ isin: holding.isin, type: holding.type, weight: holding.weight })),
    cashPct: disclosure.cashPct,
    nonEquityPct: disclosure.nonEquityPct,
  }, { timeout: 120_000, headers: { 'Content-Type': 'application/json' } });
  return response.data;
}
