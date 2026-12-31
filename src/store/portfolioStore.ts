import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { FundScheme, ManualTransaction, PortfolioEntry } from '../types/fund';
import { initialFunds } from '../data/initialFunds';

interface PortfolioState {
  portfolio: PortfolioEntry[];
  transactions: ManualTransaction[];
  comparisonCodes: string[];
  view: 'cards' | 'table';
  addFund: (scheme: FundScheme) => boolean;
  resolveSeed: (seedId: string, scheme: FundScheme) => void;
  removeFund: (code: string) => void;
  toggleFavorite: (code: string) => void;
  toggleComparison: (code: string) => void;
  setView: (view: 'cards' | 'table') => void;
  addTransaction: (transaction: ManualTransaction) => void;
  removeTransaction: (id: string) => void;
}

const seedPortfolio: PortfolioEntry[] = initialFunds.map((fund) => ({
  scheme: { code: '', name: fund.label, amc: null, category: null, plan: 'Unknown', option: 'Unknown', isin: null, seedLabel: fund.id, assumedVariant: fund.assumeDirectGrowth },
  favorite: false,
  addedAt: new Date().toISOString(),
}));

export const usePortfolioStore = create<PortfolioState>()(persist((set, get) => ({
  portfolio: seedPortfolio,
  transactions: [],
  comparisonCodes: [],
  view: 'cards',
  addFund: (scheme) => {
    const exists = get().portfolio.some((entry) => entry.scheme.code === scheme.code);
    if (exists) return false;
    set((state) => ({ portfolio: [...state.portfolio, { scheme, favorite: false, addedAt: new Date().toISOString() }] }));
    return true;
  },
  resolveSeed: (seedId, scheme) => set((state) => ({ portfolio: state.portfolio.map((entry) => entry.scheme.seedLabel === seedId ? { ...entry, scheme: { ...scheme, seedLabel: seedId } } : entry) })),
  removeFund: (code) => set((state) => ({ portfolio: state.portfolio.filter((entry) => entry.scheme.code !== code), comparisonCodes: state.comparisonCodes.filter((item) => item !== code), transactions: state.transactions.filter((item) => item.code !== code) })),
  toggleFavorite: (code) => set((state) => ({ portfolio: state.portfolio.map((entry) => entry.scheme.code === code ? { ...entry, favorite: !entry.favorite } : entry) })),
  toggleComparison: (code) => set((state) => ({ comparisonCodes: state.comparisonCodes.includes(code) ? state.comparisonCodes.filter((item) => item !== code) : [...state.comparisonCodes, code] })),
  setView: (view) => set({ view }),
  addTransaction: (transaction) => set((state) => ({ transactions: [...state.transactions, transaction] })),
  removeTransaction: (id) => set((state) => ({ transactions: state.transactions.filter((transaction) => transaction.id !== id) })),
}), {
  name: 'fundscope-portfolio-v1',
  storage: createJSONStorage(() => localStorage),
  partialize: (state) => ({ portfolio: state.portfolio, transactions: state.transactions, comparisonCodes: state.comparisonCodes, view: state.view }),
}));
