export type Plan = 'Direct' | 'Regular' | 'Unknown';
export type Option = 'Growth' | 'IDCW' | 'IDCW Payout' | 'IDCW Reinvestment' | 'Unknown';

export interface FundScheme {
  code: string;
  name: string;
  amc: string | null;
  category: string | null;
  plan: Plan;
  option: Option;
  isin: string | null;
  seedLabel?: string;
  assumedVariant?: boolean;
  variantNote?: string;
}

export interface PortfolioEntry {
  scheme: FundScheme;
  favorite: boolean;
  addedAt: string;
}

export interface FundNav {
  nav: number | null;
  date: string | null;
  previousNav: number | null;
  previousDate: string | null;
  change: number | null;
  changePct: number | null;
  ter: number | null;
  terDate: string | null;
  aumCrore: number | null;
  aumPeriod: string | null;
  source: string;
}

export interface NavPoint { date: string; nav: number; }
export interface FundMetrics {
  benchmark: string | null;
  dataAsOf: string | null;
  aumCrore: number | null;
  aumPeriod: string | null;
  age: string | null;
  horizons: Record<string, { cagr: number | null; volatility: number | null; sharpe: number | null; sortino: number | null; beta: number | null; alpha: number | null; maxDrawdown: number | null }>;
  source: string;
}
export interface FundHolding {
  isin: string | null;
  name: string;
  sector: string | null;
  type: string;
  weight: number | null;
  marketCap: string | null;
}
export interface HoldingsSnapshot {
  schemeName: string;
  asOf: string | null;
  totalHoldings: number;
  equityPct: number | null;
  debtPct: number | null;
  cashPct: number | null;
  nonEquityPct?: number | null;
  largeCapPct: number | null;
  midCapPct: number | null;
  smallCapPct: number | null;
  holdings: FundHolding[];
  source: string;
}

export interface PortfolioValuation {
  schemeCode: string;
  disclosureDate: string;
  valuationObservationDate: string | null;
  valuationObservationDateFrom: string | null;
  valuationObservationDateTo: string | null;
  mappingDate: string | null;
  retrievedAt: string;
  provider: string;
  peProvider: string | null;
  pbProvider: string | null;
  methodology: string;
  pe: number | null;
  pb: number | null;
  eligibleHoldings: number;
  eligibleWeightCoveragePct: number | null;
  eligibleFundWeightPct: number;
  excludedHoldingsPct: number | null;
  excludedEquityWeightPct: number;
  peEligibleWeightCoveragePct: number | null;
  pbEligibleWeightCoveragePct: number | null;
  peExcludedEquityWeightPct: number;
  pbExcludedEquityWeightPct: number;
  equityWeightPct: number;
  cashWeightPct: number;
  nonEquityWeightPct: number;
  peExcludedCount: number;
  pbExcludedCount: number;
  mappingsCount: number;
  observationsCount: number;
  securityValuations: Array<{
    isin: string;
    symbol: string;
    pe: number | null;
    pb: number | null;
    peObservationDate: string | null;
    pbObservationDate: string | null;
    peSource: string | null;
    pbSource: string | null;
    mappingDate: string | null;
    retrievedAt: string;
  }>;
  notes: string[];
}
export interface FundSearchResult extends FundScheme {
  nav?: number | null;
  navDate?: string | null;
}
export interface ManualTransaction {
  id: string;
  code: string;
  date: string;
  type: 'purchase' | 'redemption';
  amount: number;
  units: number;
}
