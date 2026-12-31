import { useQueries, useQuery } from '@tanstack/react-query';
import { getFundMetrics, getLatestNav, getNavHistory, getHoldings } from '../services/fundApi';
import { calculateStockValuation } from '../services/stockValuationApi';
import { usePortfolioStore } from '../store/portfolioStore';
import type { HoldingsSnapshot } from '../types/fund';

export function usePortfolioData() {
  const entries = usePortfolioStore((state) => state.portfolio).filter((entry) => entry.scheme.code);
  const latest = useQueries({ queries: entries.map(({ scheme }) => ({ queryKey: ['fund', 'latest', scheme.code], queryFn: () => getLatestNav(scheme.code), staleTime: 5 * 60 * 1000, refetchInterval: 15 * 60 * 1000, gcTime: 24 * 60 * 60 * 1000 })) });
  const histories = useQueries({ queries: entries.map(({ scheme }) => ({ queryKey: ['fund', 'history', scheme.code], queryFn: () => getNavHistory(scheme.code), staleTime: 60 * 60 * 1000, gcTime: 24 * 60 * 60 * 1000 })) });
  const metrics = useQueries({ queries: entries.map(({ scheme }) => ({ queryKey: ['fund', 'metrics', scheme.code], queryFn: () => getFundMetrics(scheme.code), staleTime: 6 * 60 * 60 * 1000, gcTime: 24 * 60 * 60 * 1000 })) });
  const data = new Map(entries.map((entry, index) => [entry.scheme.code, { nav: latest[index]!, history: histories[index]!, metrics: metrics[index]! }] as const));
  const queries = [...latest, ...histories, ...metrics];
  return { entries, data, isLoading: queries.some((query) => query.isLoading), isError: queries.some((query) => query.isError) };
}

export function useHoldings(code: string) {
  return useQuery({ queryKey: ['fund', 'holdings', code], queryFn: () => getHoldings(code), enabled: Boolean(code), staleTime: 12 * 60 * 60 * 1000, gcTime: 48 * 60 * 60 * 1000, retry: 1 });
}

export function useStockValuation(code: string, disclosure?: HoldingsSnapshot) {
  return useQuery({
    queryKey: ['fund', 'stock-valuation', code, disclosure?.asOf],
    queryFn: () => calculateStockValuation(code, disclosure!),
    enabled: Boolean(code && disclosure?.asOf && disclosure.holdings.length),
    staleTime: 12 * 60 * 60 * 1000,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 1,
  });
}
