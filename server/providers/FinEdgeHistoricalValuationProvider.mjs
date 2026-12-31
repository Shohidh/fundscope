import { cacheGet, cacheSet } from '../cacheStore.mjs';
import { StockValuationProvider } from './StockValuationProvider.mjs';

const BASE_URL = process.env.FINEDGE_API_BASE_URL || 'https://data.finedgeapi.com';
const finiteNumber = (value) => typeof value === 'number' && Number.isFinite(value) ? value : null;

/** Authenticated historical provider. The API token remains server-only. */
export class FinEdgeHistoricalValuationProvider extends StockValuationProvider {
  name = 'FinEdge API · daily historical price ratios';

  async getHistory(symbol, fromYear, toYear) {
    const apiKey = process.env.FINEDGE_API_KEY;
    if (!apiKey) return null;
    const cacheKey = `${symbol.toUpperCase()}:${fromYear}:${toYear}`;
    const cached = await cacheGet('observations', `finedge-history:${cacheKey}`);
    if (cached) return cached;
    const url = new URL(`${BASE_URL}/api/v1/daily-price-ratios/${encodeURIComponent(symbol)}`);
    url.searchParams.set('statement_type', 'c');
    url.searchParams.set('from', String(fromYear));
    url.searchParams.set('to', String(toYear));
    url.searchParams.set('token', apiKey);
    let response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    let statementType = 'consolidated';
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) return null;
    let payload = await response.json();
    let ratios = Array.isArray(payload?.price_ratios) ? payload.price_ratios : [];
    if (!ratios.length) {
      url.searchParams.set('statement_type', 's');
      response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
      if (!response.ok) return null;
      payload = await response.json();
      ratios = Array.isArray(payload?.price_ratios) ? payload.price_ratios : [];
      statementType = 'standalone';
    }
    const fetchedAt = new Date().toISOString();
    const history = ratios.map((row) => ({
      observationDate: typeof row?.quote_date === 'string' ? row.quote_date.slice(0, 10) : null,
      pe: finiteNumber(row?.pe),
      pb: finiteNumber(row?.pb),
      symbol,
      source: `${this.name} (${statementType})`,
      retrievedAt: fetchedAt,
    })).filter((row) => row.observationDate && !Number.isNaN(Date.parse(`${row.observationDate}T00:00:00Z`)));
    const value = history.length ? { symbol, history, fetchedAt } : null;
    if (value) await cacheSet('observations', `finedge-history:${cacheKey}`, value);
    return value;
  }

  async getLatestOnOrBefore({ symbol, asOf }) {
    if (!process.env.FINEDGE_API_KEY || !symbol || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return null;
    const history = await this.getHistory(symbol, 2018, Number(asOf.slice(0, 4)));
    const observation = history?.history.filter((row) => row.observationDate <= asOf).sort((a, b) => b.observationDate.localeCompare(a.observationDate))[0];
    if (!observation) return null;
    return observation;
  }
}
