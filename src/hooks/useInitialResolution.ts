import { useEffect } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { initialFunds } from '../data/initialFunds';
import { resolveInitialFund } from '../services/fundApi';
import { usePortfolioStore } from '../store/portfolioStore';
import type { FundScheme } from '../types/fund';

export function useInitialResolution() {
  const portfolio = usePortfolioStore((state) => state.portfolio);
  const resolveSeed = usePortfolioStore((state) => state.resolveSeed);
  const queryClient = useQueryClient();
  const requests = useQueries({ queries: initialFunds.map((fund) => ({
    queryKey: ['seed-resolution', fund.id],
    queryFn: () => resolveInitialFund(fund.search, fund.preferredPlan, fund.preferredOption, fund.optionKeywords),
    enabled: !portfolio.some((entry) => entry.scheme.seedLabel === fund.id && entry.scheme.code),
    staleTime: Infinity,
    retry: 1,
  })) });

  useEffect(() => {
    requests.forEach((request, index) => {
      const fund = initialFunds[index];
      if (fund && request.data && !portfolio.some((entry) => entry.scheme.seedLabel === fund.id && entry.scheme.code)) {
        const resolved = request.data;
        const scheme: FundScheme = { code: resolved.code, name: resolved.name, amc: resolved.amc, category: resolved.category, plan: resolved.plan, option: resolved.option, isin: resolved.isin, assumedVariant: resolved.assumedVariant, variantNote: resolved.variantNote };
        resolveSeed(fund.id, scheme);
      }
    });
  }, [requests, portfolio, resolveSeed]);

  return {
    failed: requests.some((request) => request.isError),
    pending: requests.some((request) => request.isPending),
    retry: () => initialFunds.forEach((fund) => { void queryClient.invalidateQueries({ queryKey: ['seed-resolution', fund.id] }); }),
  };
}
