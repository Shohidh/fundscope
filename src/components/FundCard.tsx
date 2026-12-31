import { useNavigate } from 'react-router-dom';
import { Box, Card, Checkbox, Chip, IconButton, Skeleton, Tooltip, Typography } from '@mui/material';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import NorthEastRoundedIcon from '@mui/icons-material/NorthEastRounded';
import type { PortfolioEntry } from '../types/fund';
import { usePortfolioStore } from '../store/portfolioStore';
import { cagr, pointReturn, sinceInceptionCagr } from '../utils/returns';
import { money, percent, shortDate } from '../utils/format';

export interface FundDataState {
  nav?: { data?: { nav: number | null; date: string | null; changePct: number | null; ter: number | null; terDate: string | null; aumCrore: number | null; aumPeriod: string | null; amc: string | null; schemeName: string | null; plan: string; option: string } | undefined; isLoading: boolean; isError: boolean };
  history?: { data?: Array<{ date: string; nav: number }>; isLoading: boolean; isError: boolean };
  metrics?: { data?: { horizons: Record<string, { cagr: number | null }>; benchmark: string | null; aumCrore: number | null; aumPeriod: string | null; dataAsOf: string | null }; isLoading: boolean; isError: boolean };
}

const returnLabels = [{ label: '1M', months: 1 }, { label: '3M', months: 3 }, { label: '6M', months: 6 }];

export function FundCard({ entry, data, selectable = false }: { entry: PortfolioEntry; data?: FundDataState; selectable?: boolean }) {
  const navigate = useNavigate();
  const toggleFavorite = usePortfolioStore((state) => state.toggleFavorite);
  const toggleComparison = usePortfolioStore((state) => state.toggleComparison);
  const comparisonCodes = usePortfolioStore((state) => state.comparisonCodes);
  const scheme = entry.scheme;
  const nav = data?.nav?.data;
  const history = data?.history?.data ?? [];
  const metrics = data?.metrics?.data;
  const busy = !scheme.code || data?.nav?.isLoading;
  const returns = [
    ...returnLabels.map(({ label, months }) => ({ label, value: pointReturn(history, months) })),
    { label: '1Y', value: metrics?.horizons['1Y']?.cagr ?? pointReturn(history, 12) },
    { label: '3Y CAGR', value: metrics?.horizons['3Y']?.cagr ?? cagr(history, 3) },
    { label: '5Y CAGR', value: metrics?.horizons['5Y']?.cagr ?? cagr(history, 5) },
    { label: 'Since inception', value: sinceInceptionCagr(history) },
  ];
  return <Card className="fund-card" onClick={() => scheme.code && navigate(`/fund/${scheme.code}`)}>
    <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}><Box className="fund-avatar">{(nav?.amc ?? scheme.amc ?? scheme.name).replace(/\b(mutual fund|fund|limited|ltd)\b/gi, '').trim().slice(0, 2).toUpperCase()}</Box><Box sx={{ flex: 1, minWidth: 0 }}><Box sx={{ display: 'flex', gap: .7, alignItems: 'center', flexWrap: 'wrap' }}><Typography noWrap sx={{ fontWeight: 650, fontSize: 13, maxWidth: '100%' }}>{nav?.schemeName ?? scheme.name}</Typography><Chip label={`${scheme.plan === 'Unknown' ? nav?.plan ?? 'Plan unavailable' : scheme.plan} · ${scheme.option === 'Unknown' ? nav?.option ?? 'Option unavailable' : scheme.option}`} size="small" variant="outlined" sx={{ height: 21, fontSize: 9, borderColor: 'divider', color: 'text.secondary' }} /></Box><Typography noWrap sx={{ fontSize: 10, color: 'text.secondary', mt: .55 }}>{nav?.amc ?? scheme.amc ?? 'AMC unavailable'} · {scheme.category ?? 'Category unavailable'}</Typography></Box>{selectable && <Checkbox size="small" checked={comparisonCodes.includes(scheme.code)} onClick={(event) => event.stopPropagation()} onChange={() => toggleComparison(scheme.code)} sx={{ p: .25 }} />}
      <Tooltip title={entry.favorite ? 'Remove from favourites' : 'Add to favourites'}><IconButton size="small" onClick={(event) => { event.stopPropagation(); toggleFavorite(scheme.code); }} sx={{ color: entry.favorite ? '#f0a0ad' : 'text.secondary' }}>{entry.favorite ? <FavoriteRoundedIcon sx={{ fontSize: 18 }} /> : <FavoriteBorderRoundedIcon sx={{ fontSize: 18 }} />}</IconButton></Tooltip></Box>
    {entry.scheme.assumedVariant && <Typography sx={{ mt: 1, fontSize: 9, color: '#dbba83' }}>Direct Growth selected by default · assumption</Typography>}
    {entry.scheme.variantNote && <Typography sx={{ mt: 1, fontSize: 9, color: '#dbba83' }}>{entry.scheme.variantNote}</Typography>}
    {!scheme.code ? <Box sx={{ mt: 2 }}><Skeleton width="55%" /><Typography sx={{ color: 'warning.main', fontSize: 10 }}>Resolving exact scheme from live directory…</Typography></Box> : data?.nav?.isError ? <Box sx={{ mt: 2 }}><Typography sx={{ color: 'error.main', fontSize: 11 }}>NAV unavailable · retry with Refresh</Typography></Box> : <>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.2, mt: 2 }}><Typography className="ticker" sx={{ fontSize: 22, fontWeight: 650, letterSpacing: '-.05em' }}>{busy ? <Skeleton width={90} /> : money(nav?.nav)}</Typography><Typography className={nav?.changePct != null && nav.changePct >= 0 ? 'positive' : 'negative'} sx={{ fontSize: 11, fontWeight: 650 }}>{nav?.changePct == null ? '—' : percent(nav.changePct)}</Typography><Typography sx={{ ml: 'auto', fontSize: 9, color: 'text.secondary' }}>NAV · {shortDate(nav?.date)}</Typography></Box>
      <Box sx={{ height: 1, bgcolor: 'divider', my: 1.8 }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '13px 8px' }}>{returns.map((item) => <Box key={item.label}><Typography sx={{ fontSize: 9, color: 'text.secondary' }}>{item.label}</Typography><Typography className={item.value == null ? '' : item.value >= 0 ? 'positive' : 'negative'} sx={{ font: '600 11px "DM Mono",monospace', mt: .35 }}>{percent(item.value)}</Typography></Box>)}</Box>
      <Box sx={{ display: 'flex', gap: 2, mt: 2.2, pt: 1.4, borderTop: '1px solid', borderColor: 'divider', color: 'text.secondary' }}><Typography sx={{ fontSize: 9 }}>TER <b style={{ color: '#d9e2e7', fontWeight: 600 }}>{nav?.ter == null ? 'Data unavailable' : `${nav.ter.toFixed(2)}%`}</b></Typography><Typography sx={{ fontSize: 9 }}>AUM <b style={{ color: '#d9e2e7', fontWeight: 600 }}>{money(metrics?.aumCrore ?? nav?.aumCrore, true)}</b></Typography><Typography sx={{ ml: 'auto', fontSize: 9, display: 'flex', alignItems: 'center', gap: .5 }}>Details <NorthEastRoundedIcon sx={{ fontSize: 12 }} /></Typography></Box>
    </>}
  </Card>;
}
