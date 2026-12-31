import { gunzipSync } from 'node:zlib';
import { cacheGet, cacheSet } from '../cacheStore.mjs';
import { parseCsv } from '../csv.mjs';
import { StockValuationProvider } from './StockValuationProvider.mjs';

const NSE = 'https://nsearchives.nseindia.in';
const REPORT_LIMIT_DAYS = 21;
const MASTER_LIMIT_DAYS = 21;
const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; Fundscope research dashboard)', Accept: '*/*', Referer: 'https://www.nseindia.in/all-reports' };
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const compactDate = (iso) => `${iso.slice(8, 10)}${iso.slice(5, 7)}${iso.slice(2, 4)}`;
const masterDate = (iso) => `${iso.slice(8, 10)}${iso.slice(5, 7)}${iso.slice(0, 4)}`;
const shiftDate = (iso, days) => { const date = new Date(`${iso}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); };
const n = (value) => { const result = Number(String(value ?? '').replace(/,/g, '').trim()); return Number.isFinite(result) ? result : null; };

async function fetchText(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) return null;
  return response.text();
}

async function fetchBuffer(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(25_000) });
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

export class NseDailyValuationProvider extends StockValuationProvider {
  name = 'NSE India · daily PE Ratio report';

  async #loadMapping(asOf) {
    for (let offset = 0; offset <= MASTER_LIMIT_DAYS; offset += 1) {
      const date = shiftDate(asOf, -offset);
      const dateCode = masterDate(date);
      const cached = await cacheGet('mappings', date);
      if (cached) return { asOf: date, map: cached };
      const bytes = await fetchBuffer(`${NSE}/content/cm/NSE_CM_security_${dateCode}.csv.gz`);
      if (!bytes) continue;
      let csv;
      try { csv = gunzipSync(bytes).toString('utf8'); } catch { continue; }
      const rows = parseCsv(csv);
      const map = {};
      for (const row of rows) {
        const isin = String(row.ISIN ?? '').trim().toUpperCase();
        const symbol = String(row.TckrSymb ?? '').trim().toUpperCase();
        const series = String(row.SctySrs ?? '').trim().toUpperCase();
        if (isin && symbol && series === 'EQ' && /^[A-Z0-9&._-]+$/.test(symbol)) map[isin] = symbol;
      }
      if (Object.keys(map).length) {
        await cacheSet('mappings', date, map);
        return { asOf: date, map };
      }
    }
    return null;
  }

  async #loadPeReport(asOf) {
    for (let offset = 0; offset <= REPORT_LIMIT_DAYS; offset += 1) {
      const date = shiftDate(asOf, -offset);
      const key = `nse:${date}`;
      const cached = await cacheGet('reports', key);
      if (cached) return cached;
      const csv = await fetchText(`${NSE}/content/equities/peDetail/PE_${compactDate(date)}.csv`);
      if (!csv) continue;
      const records = parseCsv(csv);
      if (!records.length || !('SYMBOL' in records[0]) || !('SYMBOL P/E' in records[0])) continue;
      const values = {};
      for (const record of records) {
        const symbol = String(record.SYMBOL ?? '').trim().toUpperCase();
        if (!symbol) continue;
        values[symbol] = { pe: n(record['SYMBOL P/E']), adjustedPe: n(record['ADJUSTED P/E']) };
      }
      const result = { observationDate: date, values, retrievedAt: new Date().toISOString(), source: 'NSE India · PE Ratio CSV (SYMBOL P/E)' };
      await cacheSet('reports', key, result);
      return result;
    }
    return null;
  }

  async getLatestOnOrBefore({ isin, symbol, asOf }) {
    if (!validDate(asOf)) return null;
    const mapping = await this.#loadMapping(asOf);
    const mappedSymbol = mapping?.map[String(isin ?? '').trim().toUpperCase()] ?? null;
    // A supplied symbol is not trusted unless the disclosure-date NSE master independently maps the ISIN to it.
    if (!mapping || !mappedSymbol || (symbol && symbol.toUpperCase() !== mappedSymbol)) return null;
    const report = await this.#loadPeReport(asOf);
    if (!report || report.observationDate > asOf) return null;
    const values = report.values[mappedSymbol];
    if (!values) return null;
    return {
      symbol: mappedSymbol,
      pe: values.pe,
      pb: null,
      observationDate: report.observationDate,
      source: report.source,
      retrievedAt: report.retrievedAt,
      mappingDate: mapping.asOf,
    };
  }

  async getAsOfData(holdings, asOf) {
    if (!validDate(asOf)) throw new Error('A valid disclosure date is required');
    const mapping = await this.#loadMapping(asOf);
    const report = await this.#loadPeReport(asOf);
    if (!mapping || !report || report.observationDate > asOf) return null;
    const records = [];
    for (const holding of holdings) {
      const isin = String(holding.isin ?? '').trim().toUpperCase();
      const symbol = mapping.map[isin] ?? null;
      records.push({
        isin,
        symbol,
        pe: symbol ? report.values[symbol]?.pe ?? null : null,
        pb: null,
        observationDate: report.observationDate,
        mappingDate: mapping.asOf,
        source: report.source,
        retrievedAt: report.retrievedAt,
      });
    }
    return { mappingDate: mapping.asOf, observationDate: report.observationDate, retrievedAt: report.retrievedAt, records, source: report.source };
  }
}
