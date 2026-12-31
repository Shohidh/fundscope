import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded';
import ViewModuleRoundedIcon from '@mui/icons-material/ViewModuleRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useQueryClient } from '@tanstack/react-query';
import { PageHeading } from '../components/PageHeading';
import { MetricCard } from '../components/MetricCard';
import { FundCard, type FundDataState } from '../components/FundCard';
import { usePortfolioData } from '../hooks/useFundData';
import { useInitialResolution } from '../hooks/useInitialResolution';
import { usePortfolioStore } from '../store/portfolioStore';
import { money, number, percent, shortDate } from '../utils/format';
import { calculateXirr } from '../utils/xirr';
import type { NavPoint } from '../types/fund';

function indexedHistory(history: NavPoint[]) {
  if (!history.length) return [];
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const step = Math.max(1, Math.ceil(sorted.length / 130));
  const sampled = sorted.filter((_, index) => index % step === 0 || index === sorted.length - 1);
  const base = sampled[0]!.nav;
  return sampled.map((point) => ({ date: point.date, value: base ? (point.nav / base) * 100 : null }));
}

export function DashboardPage({ portfolioOnly = false }: { portfolioOnly?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const resolver = useInitialResolution();
  const { entries, data, isLoading, isError } = usePortfolioData();
  const transactions = usePortfolioStore((state) => state.transactions);
  const storedEntries = usePortfolioStore((state) => state.portfolio);
  const view = usePortfolioStore((state) => state.view);
  const setView = usePortfolioStore((state) => state.setView);
  const [chartCode, setChartCode] = useState('');
  const transactedCodes = [...new Set(transactions.map((transaction) => transaction.code))];
  const trackedInvested = transactions.filter((item) => item.type === 'purchase').reduce((sum, item) => sum + item.amount, 0);
  const trackedRedemptions = transactions.filter((item) => item.type === 'redemption').reduce((sum, item) => sum + item.amount, 0);
  const trackedValue = transactedCodes.reduce((sum, code) => {
    const units = transactions.filter((item) => item.code === code).reduce((total, item) => total + (item.type === 'purchase' ? item.units : -item.units), 0);
    const latest = data.get(code)?.nav?.data?.nav;
    return sum + (latest != null ? Math.max(0, units) * latest : 0);
  }, 0);
  const hasTransactionValuation = transactions.length > 0 && transactedCodes.every((code) => data.get(code)?.nav?.data?.nav != null);
  const absoluteReturn = hasTransactionValuation ? trackedValue + trackedRedemptions - trackedInvested : null;
  const xirr = hasTransactionValuation ? calculateXirr(transactions, trackedValue) : null;
  const chosenCode = chartCode && data.has(chartCode) ? chartCode : entries[0]?.scheme.code ?? '';
  const chartState = chosenCode ? data.get(chosenCode)?.history : undefined;
  const chartData = useMemo(() => indexedHistory(chartState?.data ?? []), [chartState?.data]);
  const lastNavDate = entries.map((entry) => data.get(entry.scheme.code)?.nav?.data?.date).filter(Boolean).sort().at(-1);
  const metrics = [
    { label: portfolioOnly ? 'Invested amount · manual entries' : 'Total invested amount', value: transactions.length ? money(trackedInvested, true) : 'Data unavailable', foot: transactions.length ? 'Based on manually entered purchases' : 'Add transactions to calculate' },
    { label: portfolioOnly ? 'Tracked current position' : 'Current portfolio value', value: hasTransactionValuation ? money(trackedValue, true) : 'Data unavailable', foot: transactions.length ? 'Positions with manual unit history only' : 'NAV is not a personal position value' },
    { label: 'Absolute return', value: absoluteReturn == null ? 'Data unavailable' : money(absoluteReturn, true), foot: transactions.length ? 'Includes entered redemptions; partial history may omit flows' : 'Requires complete transaction history', accent: absoluteReturn == null ? undefined : absoluteReturn >= 0 ? '#70d1a0' : '#f08080' },
    { label: 'XIRR', value: xirr == null ? 'Data unavailable' : percent(xirr), foot: 'Calculated from entered cash flows and latest position NAV' },
    { label: 'Mutual funds', value: String(storedEntries.length), foot: `${storedEntries.filter((item) => item.scheme.code).length} schemes resolved from live search` },
    { label: 'Average portfolio P/E', value: 'Data unavailable', foot: 'No verified fund-level P/E in connected data source' },
    { label: 'Average portfolio P/B', value: 'Data unavailable', foot: 'No verified fund-level P/B in connected data source' },
    { label: 'Weighted portfolio TER', value: 'Data unavailable', foot: 'Requires holding values to calculate a portfolio weight' },
  ];
  const navFor = (code: string) => data.get(code);
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['seed-resolution'] }); void queryClient.invalidateQueries({ queryKey: ['fund'] }); };

  return <>
    <PageHeading eyebrow={portfolioOnly ? 'Portfolio / Holdings' : 'Fund intelligence · India'} title={portfolioOnly ? 'My portfolio' : 'Good morning'} subtitle={portfolioOnly ? 'Live scheme data alongside positions you have entered manually.' : `Your mutual fund universe, measured with live NAV data · last NAV ${shortDate(lastNavDate ?? null)}`} action={<Stack direction="row" spacing={1}><Button variant="outlined" onClick={refresh} sx={{ borderColor: 'divider', color: 'text.secondary' }}>Refresh data</Button><Button variant="contained" endIcon={<ArrowForwardRoundedIcon />} onClick={() => navigate(portfolioOnly ? '/settings' : '/explore')}>{portfolioOnly ? 'Add transaction' : 'Explore funds'}</Button></Stack>} />
    {resolver.failed && <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={resolver.retry}>Retry</Button>}>Some starting schemes could not be matched. They remain unresolved; no substitute has been selected.</Alert>}
    {isError && <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={refresh}>Retry</Button>}>One or more provider requests failed. Existing cached values remain visible where available.</Alert>}
    {!portfolioOnly && <Box className="metric-grid-small" sx={{ gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', md: 'repeat(4,minmax(0,1fr))' }, mb: 3 }}>{metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}</Box>}
    {portfolioOnly && <Alert severity="info" sx={{ mb: 3 }}>Personal invested amount and returns are calculated only from transactions you record here. Holdings without complete entries are excluded. No personal valuation is inferred from NAV alone.</Alert>}
    <Box className="detail-grid" sx={{ mb: 3 }}>
      <Card><CardContent sx={{ p: { xs: 1.7, sm: 2.2 }}}><Box className="section-head" sx={{ mb: 0 }}><Box><Typography className="section-title">NAV trajectory</Typography><Typography className="section-caption">Indexed to 100 at the beginning of the available NAV series · not portfolio-weighted</Typography></Box><Chip label={navFor(chosenCode)?.metrics?.data?.benchmark ?? 'Fund NAV'} size="small" variant="outlined" sx={{ color: 'text.secondary', borderColor: 'divider' }} /></Box><Box className="chart-wrap" sx={{ mt: 1 }}>{chartState?.isLoading || isLoading ? <Skeleton variant="rounded" height="100%" /> : chartData.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 18, right: 12, bottom: 0, left: -12 }}><CartesianGrid stroke="rgba(180,200,215,.08)" vertical={false} /><XAxis dataKey="date" tickFormatter={(value: string) => value.slice(0, 4)} minTickGap={45} tick={{ fill: '#75838d', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis domain={['auto', 'auto']} tick={{ fill: '#75838d', fontSize: 10 }} axisLine={false} tickLine={false} width={42} /><Tooltip contentStyle={{ background: '#18222b', border: '1px solid rgba(180,200,215,.16)', borderRadius: 8, fontSize: 11 }} labelFormatter={(value) => shortDate(String(value))} formatter={(value) => [number(Number(value)), 'Indexed NAV']} /><Line type="monotone" dataKey="value" stroke="#9bc6b3" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#9bc6b3' }} /></LineChart></ResponsiveContainer> : <Box sx={{ display: 'grid', placeItems: 'center', height: '100%', color: 'text.secondary', fontSize: 12 }}>Historical NAV unavailable</Box>}</Box><Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>{entries.map((entry) => <Chip key={entry.scheme.code || entry.scheme.seedLabel} label={entry.scheme.name.replace(/ Fund.*$/i, '')} size="small" onClick={() => entry.scheme.code && setChartCode(entry.scheme.code)} variant={chosenCode === entry.scheme.code ? 'filled' : 'outlined'} sx={{ fontSize: 10, cursor: 'pointer', bgcolor: chosenCode === entry.scheme.code ? 'rgba(155,198,179,.13)' : 'transparent', color: chosenCode === entry.scheme.code ? 'primary.main' : 'text.secondary', borderColor: 'divider' }} />)}</Box></CardContent></Card>
      <Card><CardContent sx={{ p: { xs: 1.7, sm: 2.2 }}}><Typography className="section-title">Data integrity</Typography><Typography className="section-caption" sx={{ mb: 2 }}>What the connected sources can verify right now</Typography><Stack spacing={1.4}>{[
        ['NAV + daily history', 'Charlie API · daily NAV observations'], ['AUM', 'Quarterly average AUM · provider period shown'], ['Holdings', 'Monthly disclosure snapshot · not refreshed daily'], ['P/E, P/B, managers', 'Data unavailable in verified API fields'],
      ].map(([label, value], i) => <Box key={label} sx={{ display: 'flex', gap: 1.1, alignItems: 'flex-start' }}><Box sx={{ mt: .55, width: 7, height: 7, borderRadius: '50%', bgcolor: i < 3 ? '#70d1a0' : '#78858e' }} /><Box><Typography sx={{ fontSize: 11, fontWeight: 650 }}>{label}</Typography><Typography sx={{ fontSize: 10, color: 'text.secondary', mt: .3 }}>{value}</Typography></Box></Box>)}</Stack><Box sx={{ borderTop: '1px solid', borderColor: 'divider', mt: 2, pt: 1.4, display: 'flex', alignItems: 'center', gap: 1 }}><ShowChartRoundedIcon sx={{ color: 'primary.main', fontSize: 18 }} /><Typography sx={{ fontSize: 10, color: 'text.secondary' }}>NAV prices for IDCW payout options exclude distributions from the displayed price return.</Typography></Box></CardContent></Card>
    </Box>
    <Box className="section-head"><Box><Typography className="section-title">{portfolioOnly ? 'Your funds' : 'Portfolio watchlist'}</Typography><Typography className="section-caption">Source: Charlie API · NAV refreshes periodically · quarterly AUM and monthly holdings carry their own dates</Typography></Box><Stack direction="row" spacing={1} alignItems="center"><Chip label={`${entries.length} funds`} size="small" variant="outlined" sx={{ color: 'text.secondary', borderColor: 'divider' }} /><ToggleButtonGroup size="small" exclusive value={view} onChange={(_, value) => value && setView(value)} sx={{ '& .MuiToggleButton-root': { px: 1, py: .5, borderColor: 'divider', color: 'text.secondary' }, '& .Mui-selected': { color: 'primary.main!important' } }}><ToggleButton value="cards"><ViewModuleRoundedIcon sx={{ fontSize: 17 }} /></ToggleButton><ToggleButton value="table"><ViewListRoundedIcon sx={{ fontSize: 17 }} /></ToggleButton></ToggleButtonGroup></Stack></Box>
    {view === 'cards' ? <Box className="fund-grid">{storedEntries.map((entry) => <FundCard key={entry.scheme.code || entry.scheme.seedLabel} entry={entry} data={entry.scheme.code ? navFor(entry.scheme.code) as FundDataState : undefined} selectable />)}</Box> : <Card><Box className="table-wrap"><table className="plain-table"><thead><tr><th>Fund name</th><th>Latest NAV</th><th>NAV date</th><th>Daily change</th><th>1Y return</th><th>3Y CAGR</th><th>TER</th><th>AUM period</th></tr></thead><tbody>{storedEntries.map((entry) => { const code = entry.scheme.code; const current = code ? data.get(code) : undefined; const nav = current?.nav?.data; const oneY = current?.metrics?.data?.horizons['1Y']?.cagr; const threeY = current?.metrics?.data?.horizons['3Y']?.cagr; return <tr key={code || entry.scheme.seedLabel} onClick={() => code && navigate(`/fund/${code}`)}><td>{nav?.schemeName ?? entry.scheme.name}<small>{nav?.amc ?? entry.scheme.amc ?? 'Resolving scheme…'}</small></td><td className="ticker">{money(nav?.nav)}</td><td>{shortDate(nav?.date)}</td><td className={nav?.changePct != null && nav.changePct >= 0 ? 'positive' : 'negative'}>{percent(nav?.changePct)}</td><td>{percent(oneY ?? null)}</td><td>{percent(threeY ?? null)}</td><td>{nav?.ter == null ? 'Data unavailable' : `${number(nav.ter)}%`}<small>{shortDate(nav?.terDate)}</small></td><td>{current?.metrics?.data?.aumPeriod ?? nav?.aumPeriod ?? 'Data unavailable'}</td></tr>; })}</tbody></table></Box></Card>}
    {entries.length === 0 && <Card sx={{ p: 5, textAlign: 'center' }}><Typography color="text.secondary">No funds in your portfolio. Use search to add a scheme.</Typography></Card>}
    {transactions.length > 0 && <Typography sx={{ fontSize: 10, color: 'text.secondary', mt: 2 }}>Manual transaction records cover {number(transactedCodes.length, 0)} schemes. Invested amount is gross purchase cash; tracked value and returns omit any schemes or cash flows not entered.</Typography>}
  </>;
}
