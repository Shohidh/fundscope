export interface InitialFundRequest {
  id: string;
  label: string;
  search: string;
  preferredPlan: 'Direct' | 'Regular';
  preferredOption: 'Growth' | 'IDCW';
  optionKeywords?: string[];
  assumeDirectGrowth: boolean;
}

export const initialFunds: InitialFundRequest[] = [
  { id: 'pp-flexi', label: 'Parag Parikh Flexi Cap Fund', search: 'Parag Parikh Flexi Cap Fund', preferredPlan: 'Direct', preferredOption: 'Growth', assumeDirectGrowth: true },
  { id: 'icici-next50', label: 'ICICI Prudential Nifty Next 50 Index Fund', search: 'ICICI Prudential Nifty Next 50 Index Fund', preferredPlan: 'Direct', preferredOption: 'Growth', assumeDirectGrowth: true },
  { id: 'hdfc-balanced', label: 'HDFC Balanced Advantage Fund', search: 'HDFC Balanced Advantage Fund', preferredPlan: 'Direct', preferredOption: 'Growth', assumeDirectGrowth: true },
  { id: 'quant-midcap', label: 'Quant Mid Cap Fund', search: 'Quant Mid Cap Fund', preferredPlan: 'Direct', preferredOption: 'Growth', assumeDirectGrowth: true },
  { id: 'edelweiss-momentum', label: 'Edelweiss Nifty500 Multicap Momentum Quality 50 Index Fund', search: 'Edelweiss Nifty500 Multicap Momentum Quality 50 Index Fund', preferredPlan: 'Direct', preferredOption: 'Growth', assumeDirectGrowth: true },
  { id: 'kotak-momentum', label: 'Kotak Nifty Midcap 150 Momentum 50 Index Fund (IDCW Payout)', search: 'Kotak Nifty Midcap 150 Momentum 50 Index Fund', preferredPlan: 'Direct', preferredOption: 'IDCW', optionKeywords: ['payout'], assumeDirectGrowth: false },
  { id: 'hdfc-tech', label: 'HDFC Technology Fund', search: 'HDFC Technology Fund', preferredPlan: 'Direct', preferredOption: 'Growth', assumeDirectGrowth: true },
];
