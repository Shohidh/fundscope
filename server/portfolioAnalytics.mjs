import { cacheSet } from './cacheStore.mjs';
import { NseDailyValuationProvider } from './providers/NseDailyValuationProvider.mjs';
import { FinEdgeHistoricalValuationProvider } from './providers/FinEdgeHistoricalValuationProvider.mjs';

const nse = new NseDailyValuationProvider();
const finEdge = new FinEdgeHistoricalValuationProvider();
const parseWeight = (value) => typeof value === 'number' && Number.isFinite(value) ? value : null;
const eligibleRatio = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

function harmonicPortfolioRatio(eligible) {
  const weightTotal = eligible.reduce((sum, item) => sum + item.weight, 0);
  if (!(weightTotal > 0)) return null;
  const denominator = eligible.reduce((sum, item) => sum + (item.weight / weightTotal) / item.ratio, 0);
  return denominator > 0 && Number.isFinite(denominator) ? 1 / denominator : null;
}

function aggregateMetric(holdings, valuationByIsin, metric, equityWeightTotal) {
  const eligible = [];
  let excludedWeight = 0;
  let missingWeight = 0;
  for (const holding of holdings) {
    if (String(holding.type ?? '').toLowerCase() !== 'equity') continue;
    const weight = parseWeight(holding.weight);
    if (weight == null || weight <= 0) continue;
    const ratio = eligibleRatio(valuationByIsin.get(String(holding.isin ?? '').toUpperCase())?.[metric]);
    if (ratio == null) { excludedWeight += weight; missingWeight += weight; }
    else eligible.push({ weight, ratio });
  }
  const eligibleWeight = eligible.reduce((sum, item) => sum + item.weight, 0);
  return {
    value: harmonicPortfolioRatio(eligible),
    eligibleWeightPct: equityWeightTotal > 0 ? eligibleWeight / equityWeightTotal * 100 : null,
    eligibleFundWeightPct: eligibleWeight,
    excludedEquityWeightPct: excludedWeight,
    missingOrNonPositiveWeightPct: missingWeight,
    eligibleHoldings: eligible.length,
  };
}

export async function calculatePortfolioValuation(input) {
  const disclosureDate = input.disclosureDate;
  const holdings = input.holdings;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(disclosureDate) || Number.isNaN(Date.parse(`${disclosureDate}T00:00:00Z`))) {
    throw new Error('The provider disclosure date is missing or invalid.');
  }
  const equities = holdings.filter((holding) => String(holding.type ?? '').toLowerCase() === 'equity');
  const equityWeightTotal = equities.reduce((sum, holding) => {
    const weight = parseWeight(holding.weight);
    return sum + (weight != null && weight > 0 ? weight : 0);
  }, 0);
  const uniqueIsins = [...new Set(equities.map((holding) => String(holding.isin ?? '').trim().toUpperCase()).filter(Boolean))];

  // NSE publishes a dated ISIN-to-NSE-symbol master; its date is never later than the portfolio disclosure.
  const nseBatch = await nse.getAsOfData(equities, disclosureDate);
  const nseByIsin = new Map((nseBatch?.records ?? []).map((row) => [row.isin, row]));
  const valuationByIsin = new Map();
  const observations = [];
  const symbolMappings = [];

  const candidates = uniqueIsins.map((isin) => ({ isin, nseRow: nseByIsin.get(isin) })).filter((item) => item.nseRow?.symbol);
  for (let offset = 0; offset < candidates.length; offset += 6) {
    const chunk = candidates.slice(offset, offset + 6);
    await Promise.all(chunk.map(async ({ isin, nseRow }) => {
      symbolMappings.push({ isin, symbol: nseRow.symbol, mappingDate: nseRow.mappingDate, source: 'NSE CM security master' });
      const finEdgeObservation = await finEdge.getLatestOnOrBefore({ isin, symbol: nseRow.symbol, asOf: disclosureDate });
    const peObservation = eligibleRatio(finEdgeObservation?.pe) != null ? finEdgeObservation : nseRow;
    const pbObservation = eligibleRatio(finEdgeObservation?.pb) != null ? finEdgeObservation : null;
    if (!peObservation && !pbObservation) return;
    const value = {
      isin,
      symbol: nseRow.symbol,
      pe: eligibleRatio(finEdgeObservation?.pe) ?? eligibleRatio(nseRow.pe),
      pb: eligibleRatio(finEdgeObservation?.pb),
      observationDate: peObservation?.observationDate ?? pbObservation?.observationDate ?? null,
      peObservationDate: peObservation?.observationDate ?? null,
      pbObservationDate: pbObservation?.observationDate ?? null,
      peSource: eligibleRatio(finEdgeObservation?.pe) != null ? finEdgeObservation.source : nseRow.source,
      pbSource: pbObservation?.source ?? null,
      retrievedAt: finEdgeObservation?.retrievedAt ?? nseRow.retrievedAt,
    };
    if ([value.peObservationDate, value.pbObservationDate].some((date) => date && date > disclosureDate)) return;
    valuationByIsin.set(isin, value);
    if (finEdgeObservation) observations.push({ ...finEdgeObservation, isin, symbol: nseRow.symbol });
    if (peObservation === nseRow) observations.push({ ...nseRow, isin, symbol: nseRow.symbol });
    if (finEdgeObservation) await cacheSet('observations', `${isin}:${finEdgeObservation.source}:${finEdgeObservation.observationDate}`, { ...finEdgeObservation, isin, symbol: nseRow.symbol });
    if (peObservation === nseRow) await cacheSet('observations', `${isin}:${nseRow.source}:${nseRow.observationDate}`, { ...nseRow, isin, symbol: nseRow.symbol });
    }));
  }

  const pe = aggregateMetric(holdings, valuationByIsin, 'pe', equityWeightTotal);
  const pb = aggregateMetric(holdings, valuationByIsin, 'pb', equityWeightTotal);
  const totalEquityWeight = equityWeightTotal;
  const excludedEquityWeight = pe.excludedEquityWeightPct;
  const cashFromHoldings = parseWeight(input.cashPct) ?? holdings.filter((holding) => String(holding.type ?? '').toLowerCase() === 'cash').reduce((sum, holding) => sum + Math.max(0, parseWeight(holding.weight) ?? 0), 0);
  const otherNonEquity = parseWeight(input.nonEquityPct) ?? holdings.filter((holding) => !['equity', 'cash'].includes(String(holding.type ?? '').toLowerCase())).reduce((sum, holding) => sum + Math.max(0, parseWeight(holding.weight) ?? 0), 0);
  const observationsDates = observations.map((item) => item.observationDate).sort();
  const sourceNames = [...new Set(observations.map((item) => item.source))];

  return {
    schemeCode: String(input.schemeCode ?? ''),
    disclosureDate,
    valuationObservationDate: observationsDates.length ? observationsDates.at(-1) : null,
    valuationObservationDateFrom: observationsDates.length ? observationsDates[0] : null,
    valuationObservationDateTo: observationsDates.length ? observationsDates.at(-1) : null,
    mappingDate: nseBatch?.mappingDate ?? null,
    retrievedAt: new Date().toISOString(),
    provider: sourceNames.length ? sourceNames.join(' + ') : 'No eligible stock valuation data',
    peProvider: [...new Set([...valuationByIsin.values()].map((value) => value.peSource).filter(Boolean))].join(' + ') || null,
    pbProvider: [...new Set([...valuationByIsin.values()].map((value) => value.pbSource).filter(Boolean))].join(' + ') || null,
    methodology: 'Independently calculated weighted harmonic ratio: 1 / Σ(normalised eligible holding weight ÷ stock ratio). Equity weights are renormalised separately for P/E and P/B; only positive ratios are included.',
    pe: pe.value,
    pb: pb.value,
    eligibleHoldings: pe.eligibleHoldings,
    eligibleWeightCoveragePct: pe.eligibleWeightPct,
    eligibleFundWeightPct: pe.eligibleFundWeightPct,
    excludedHoldingsPct: totalEquityWeight > 0 ? excludedEquityWeight / totalEquityWeight * 100 : null,
    excludedEquityWeightPct: excludedEquityWeight,
    peEligibleWeightCoveragePct: pe.eligibleWeightPct,
    pbEligibleWeightCoveragePct: pb.eligibleWeightPct,
    peExcludedEquityWeightPct: pe.excludedEquityWeightPct,
    pbExcludedEquityWeightPct: pb.excludedEquityWeightPct,
    equityWeightPct: totalEquityWeight,
    cashWeightPct: cashFromHoldings,
    nonEquityWeightPct: otherNonEquity,
    peExcludedCount: equities.filter((holding) => {
      const ratio = valuationByIsin.get(String(holding.isin ?? '').toUpperCase())?.pe;
      return eligibleRatio(ratio) == null;
    }).length,
    pbExcludedCount: equities.filter((holding) => {
      const ratio = valuationByIsin.get(String(holding.isin ?? '').toUpperCase())?.pb;
      return eligibleRatio(ratio) == null;
    }).length,
    mappingsCount: symbolMappings.length,
    mappedHoldings: symbolMappings,
    securityValuations: [...valuationByIsin.values()].map((value) => ({
      isin: value.isin,
      symbol: value.symbol,
      pe: value.pe,
      pb: value.pb,
      peObservationDate: value.peObservationDate,
      pbObservationDate: value.pbObservationDate,
      peSource: value.peSource,
      pbSource: value.pbSource,
      mappingDate: nseBatch?.mappingDate ?? null,
      retrievedAt: value.retrievedAt,
    })),
    // Ratios and their source/date/retrieval metadata are persisted in the server's local data store.
    observationsCount: observations.length,
    notes: [
      'Negative, zero, missing, and unmapped stock ratios are excluded; eligible equity weights are normalised for each ratio.',
      'NSE PE Ratio CSV has SYMBOL P/E and ADJUSTED P/E fields but no P/B. SYMBOL P/E is used; NSE-derived P/B remains unavailable.',
      'Cash and non-equity lines are reported separately and are not included in either harmonic ratio.',
      'Historical NSE symbol mapping is taken from a security master dated on or before the portfolio disclosure.',
    ],
  };
}
