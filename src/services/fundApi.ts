import axios, { type AxiosInstance } from 'axios';
import { safeNumber } from '../utils/format';
import type { FundHolding, FundMetrics, FundNav, FundSearchResult, HoldingsSnapshot, NavPoint, Option, Plan } from '../types/fund';

const charlieBase = import.meta.env.VITE_CHARLIE_API_URL || 'https://api.charliealpha.in/v1';
const mfapiBase = import.meta.env.VITE_MFAPI_URL || 'https://api.mfapi.in';
const charlie: AxiosInstance = axios.create({ baseURL: charlieBase, timeout: 18000, headers: { Accept: 'application/json' } });
const mfapi: AxiosInstance = axios.create({ baseURL: mfapiBase, timeout: 18000, headers: { Accept: 'application/json' } });

async function request<T>(client: AxiosInstance, url: string, params?: Record<string, string | number>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try { return (await client.get<T>(url, { params })).data; }
    catch (error) {
      lastError = error;
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (attempt > 0 || (status != null && status < 500 && status !== 429)) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

const text = (value: unknown): string => typeof value === 'string' ? value : '';
const getPlan = (name: string, value?: unknown): Plan => {
  const raw = `${text(value)} ${name}`.toLowerCase();
  return raw.includes('direct') ? 'Direct' : raw.includes('regular') ? 'Regular' : 'Unknown';
};
const getOption = (name: string, value?: unknown): Option => {
  const raw = `${text(value)} ${name}`.toLowerCase();
  if (raw.includes('payout')) return 'IDCW Payout';
  if (raw.includes('reinvest')) return 'IDCW Reinvestment';
  if (raw.includes('idcw') || raw.includes('dividend')) return 'IDCW';
  return raw.includes('growth') ? 'Growth' : 'Unknown';
};
const amcFrom = (name: string): string | null => {
  const cleaned = name.replace(/\s*[-–].*$/, '').trim();
  const words = cleaned.split(/\s+/).slice(0, 4).join(' ');
  return words || null;
};

interface MfNavSearch { results?: Array<Record<string, unknown>>; }
interface CharlieSearch { fields?: string[]; data?: unknown[][]; results?: Array<Record<string, unknown>>; }

function parseSearchPayload(payload: MfNavSearch | CharlieSearch | unknown, source: 'mfnav' | 'charlie'): FundSearchResult[] {
  if (Array.isArray(payload)) return payload.map((row) => {
    const item = row as Record<string, unknown>;
    return mapSearchItem(item, source);
  });
  const raw = payload as CharlieSearch & MfNavSearch;
  if (Array.isArray(raw.results)) return raw.results.map((item) => mapSearchItem(item, source));
  if (Array.isArray(raw.fields) && Array.isArray(raw.data)) {
    return raw.data.map((values) => mapSearchItem(Object.fromEntries(raw.fields!.map((field, index) => [field, values[index]])), source));
  }
  return [];
}

function mapSearchItem(item: Record<string, unknown>, source: 'mfnav' | 'charlie'): FundSearchResult {
  const code = text(item.scheme_code ?? item.schemeCode ?? item.code);
  const name = text(item.scheme_name ?? item.schemeName ?? item.name);
  const fundHouse = text(item.fund_house ?? item.amc ?? item.fundHouse);
  return {
    code, name, amc: fundHouse || amcFrom(name), category: text(item.sub_category ?? item.category) || null,
    plan: getPlan(name, item.plan_type ?? item.plan), option: getOption(name, item.option_type ?? item.option),
    isin: text(item.isin ?? item.isin_growth) || null,
    nav: safeNumber(item.nav ?? item.latest_nav), navDate: text(item.nav_date ?? item.date) || null,
    ...(source === 'charlie' ? {} : {}),
  };
}

export async function searchFunds(query: string): Promise<FundSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  try {
    const result = await request<CharlieSearch>(charlie, '/mf/search', { q: trimmed, limit: 30, compact: 'false' });
    const parsed = parseSearchPayload(result, 'charlie');
    if (parsed.length) return parsed;
  } catch { /* use the independently documented mfnav scheme directory as fallback */ }
  const result = await request<MfNavSearch>(mfapi, 'https://mfnav.in/api/funds/search', { q: trimmed, page: 1, page_size: 30 });
  return parseSearchPayload(result, 'mfnav');
}

export async function searchFundsDetailed(query: string): Promise<FundSearchResult[]> {
  const schemes = await searchFunds(query);
  const candidates = schemes.slice(0, 10);
  const latest = await Promise.allSettled(candidates.map((scheme) => getLatestNav(scheme.code)));
  return candidates.map((scheme, index) => {
    const response = latest[index];
    return response?.status === 'fulfilled' ? {
      ...scheme,
      name: response.value.schemeName ?? scheme.name,
      amc: response.value.amc ?? scheme.amc,
      category: response.value.category ?? scheme.category,
      plan: response.value.plan !== 'Unknown' ? response.value.plan : scheme.plan,
      option: response.value.option !== 'Unknown' ? response.value.option : scheme.option,
      isin: response.value.isin ?? scheme.isin,
      nav: response.value.nav,
      navDate: response.value.date,
    } : scheme;
  });
}

export interface ResolvedFund extends FundSearchResult { assumedVariant?: boolean; }
export async function resolveInitialFund(query: string, preferredPlan: Plan, preferredOption: Option, optionKeywords: string[] = []): Promise<ResolvedFund | null> {
  const results = await searchFunds(query);
  const exactFamily = results.filter((item) => item.name.toLowerCase().includes(query.toLowerCase().replace(/\s+idcw.*$/i, '').trim()));
  const candidates = exactFamily.length ? exactFamily : results;
  const specific = optionKeywords.length ? candidates.filter((item) => optionKeywords.every((keyword) => item.name.toLowerCase().includes(keyword) || `${item.option}`.toLowerCase().includes(keyword))) : candidates;
  const pool = specific.length ? specific : candidates;
  const matches = pool.filter((item) => item.plan === preferredPlan && (item.option === preferredOption || (preferredOption === 'Growth' && item.option === 'Unknown')));
  const selected = matches[0] ?? pool.find((item) => item.plan === preferredPlan) ?? pool[0];
  if (!selected) return null;
  try {
    const latest = await getLatestNav(selected.code);
    return {
      ...selected,
      name: latest.schemeName ?? selected.name,
      amc: latest.amc ?? selected.amc,
      category: latest.category ?? selected.category,
      plan: latest.plan !== 'Unknown' ? latest.plan : selected.plan,
      option: latest.option !== 'Unknown' ? latest.option : selected.option,
      isin: latest.isin ?? selected.isin,
      assumedVariant: preferredPlan === 'Direct' && preferredOption === 'Growth' && latest.plan === 'Direct' && latest.option === 'Growth',
      variantNote: optionKeywords.includes('payout') && !`${latest.schemeName ?? selected.name}`.toLowerCase().includes('payout')
        ? 'Provider confirms Direct IDCW but does not distinguish payout from reinvestment. Confirm this option with the AMC before relying on the subtype.'
        : undefined,
    };
  } catch {
    return {
      ...selected,
      assumedVariant: preferredPlan === 'Direct' && preferredOption === 'Growth' && selected.plan === 'Direct' && selected.option === 'Growth',
      variantNote: optionKeywords.includes('payout') && !selected.name.toLowerCase().includes('payout')
        ? 'Provider confirms IDCW only; payout vs reinvestment subtype is unavailable. Confirm the variant with the AMC.'
        : undefined,
    };
  }
}

interface CharlieLatest {
  scheme_code?: string; scheme_name?: string; category?: string; plan?: string; option?: string;
  amc?: string; isin?: string; nav?: number; date?: string; previous_nav?: number; previous_date?: string;
  change?: number; change_pct?: number; ter?: number; ter_date?: string; avg_aum_crore?: number; aum_period?: string;
}
export async function getLatestNav(code: string): Promise<FundNav & { schemeName: string | null; amc: string | null; category: string | null; plan: Plan; option: Option; isin: string | null }> {
  const data = await request<CharlieLatest>(charlie, `/mf/lnav/${encodeURIComponent(code)}`);
  return {
    nav: safeNumber(data.nav), date: data.date ?? null, previousNav: safeNumber(data.previous_nav), previousDate: data.previous_date ?? null,
    change: safeNumber(data.change), changePct: safeNumber(data.change_pct), ter: safeNumber(data.ter), terDate: data.ter_date ?? null,
    aumCrore: safeNumber(data.avg_aum_crore), aumPeriod: data.aum_period ?? null, source: 'Charlie API',
    schemeName: data.scheme_name ?? null, amc: data.amc ?? null, category: data.category ?? null,
    plan: getPlan(data.scheme_name ?? '', data.plan), option: getOption(data.scheme_name ?? '', data.option), isin: data.isin ?? null,
  };
}

interface CharlieHistory { dates?: string[]; nav?: number[]; }
interface MfApiHistory { meta?: { scheme_name?: string; fund_house?: string }; data?: Array<{ date: string; nav: string }>; }
export async function getNavHistory(code: string): Promise<NavPoint[]> {
  try {
    const history = await request<CharlieHistory>(charlie, `/mf/hnav/${encodeURIComponent(code)}`);
    if (history.dates?.length && history.nav?.length) return history.dates.map((date, index) => ({ date, nav: history.nav![index]! })).filter((point) => Number.isFinite(point.nav));
  } catch { /* try MFapi.in's documented scheme history */ }
  const history = await request<MfApiHistory>(mfapi, `/mf/${encodeURIComponent(code)}`);
  return (history.data ?? []).map((point) => {
    const [day, month, year] = point.date.split('-');
    return { date: `${year}-${month}-${day}`, nav: Number(point.nav) };
  }).filter((point) => Number.isFinite(point.nav));
}

type RawMetric = { trailing_cagr?: number; amfi_volatility?: number; sharpe_ratio?: number; sortino_ratio?: number; beta?: number; alpha?: number; trailing_max_drawdown?: number };
interface CharlieMetrics { benchmark?: string; data_as_of?: string; avg_aum_crore?: number; aum_period?: string; age?: string; metrics?: Record<string, RawMetric>; }
export async function getFundMetrics(code: string): Promise<FundMetrics> {
  const data = await request<CharlieMetrics>(charlie, `/mf/metrics/${encodeURIComponent(code)}`);
  const horizons: FundMetrics['horizons'] = {};
  for (const [horizon, metric] of Object.entries(data.metrics ?? {})) {
    horizons[horizon] = {
      cagr: safeNumber(metric.trailing_cagr), volatility: safeNumber(metric.amfi_volatility), sharpe: safeNumber(metric.sharpe_ratio),
      sortino: safeNumber(metric.sortino_ratio), beta: safeNumber(metric.beta), alpha: safeNumber(metric.alpha), maxDrawdown: safeNumber(metric.trailing_max_drawdown),
    };
  }
  return { benchmark: data.benchmark ?? null, dataAsOf: data.data_as_of ?? null, aumCrore: safeNumber(data.avg_aum_crore), aumPeriod: data.aum_period ?? null, age: data.age ?? null, horizons, source: 'Charlie API (provider-reported)' };
}

interface CharlieHolding { isin?: string | null; name?: string; industry?: string; holding_type?: string; holding_pct?: number; market_cap?: string; }
interface CharlieHoldings { scheme_name?: string; as_of?: string; total_holdings?: number; asset_allocation?: { spot?: { equity_pct?: number; debt_pct?: number; mf_pct?: number; commodity_pct?: number; cash_pct?: number } }; market_cap_allocation?: { large_cap_pct?: number; mid_cap_pct?: number; small_cap_pct?: number }; holdings?: CharlieHolding[]; }
export async function getHoldings(code: string): Promise<HoldingsSnapshot> {
  const data = await request<CharlieHoldings>(charlie, `/mf/holdings/${encodeURIComponent(code)}`);
  return {
    schemeName: data.scheme_name ?? 'Fund holdings', asOf: data.as_of ?? null, totalHoldings: data.total_holdings ?? data.holdings?.length ?? 0,
    equityPct: safeNumber(data.asset_allocation?.spot?.equity_pct), debtPct: safeNumber(data.asset_allocation?.spot?.debt_pct), cashPct: safeNumber(data.asset_allocation?.spot?.cash_pct),
    nonEquityPct: [data.asset_allocation?.spot?.debt_pct, data.asset_allocation?.spot?.mf_pct, data.asset_allocation?.spot?.commodity_pct].reduce<number>((total, value) => total + (safeNumber(value) ?? 0), 0),
    largeCapPct: safeNumber(data.market_cap_allocation?.large_cap_pct), midCapPct: safeNumber(data.market_cap_allocation?.mid_cap_pct), smallCapPct: safeNumber(data.market_cap_allocation?.small_cap_pct),
    holdings: (data.holdings ?? []).map((item: CharlieHolding): FundHolding => ({ isin: item.isin ?? null, name: item.name ?? 'Unnamed security', sector: item.industry || null, type: item.holding_type ?? 'unknown', weight: safeNumber(item.holding_pct), marketCap: item.market_cap ?? null })),
    source: 'Charlie API (latest portfolio disclosure)',
  };
}

export interface OverlapResponse {
  status: string; warnings: string[]; requested_schemes_count: number; analyzed_schemes_count: number; unavailable_scheme_codes: string[];
  funds: Array<{ scheme_code: string; scheme_name: string; as_of: string; holdings_count: number }>;
  overall_summary?: { overall_overlap_pct?: number; overall_common_holdings_count?: number; overall_common_holdings?: Array<{ isin: string; instrument: string; industry: string; overlap_pct: number; weights: Record<string, number> }> };
}
export async function getOverlap(codes: string[]): Promise<OverlapResponse> {
  return request<OverlapResponse>(charlie, '/mf/overlap', { schemes: codes.join(','), include_pairwise: 'true' });
}

export const providerStatus = 'Charlie API · MFapi.in fallback';
