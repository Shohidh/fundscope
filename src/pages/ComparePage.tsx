import { useMemo } from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, Stack, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useQueries } from '@tanstack/react-query';
import { PageHeading } from '../components/PageHeading';
import { usePortfolioData } from '../hooks/useFundData';
import { getHoldings } from '../services/fundApi';
import { usePortfolioStore } from '../store/portfolioStore';
import { number } from '../utils/format';

export function ComparePage() {
  const { entries, data } = usePortfolioData();
  const selectedCodes = usePortfolioStore((state) => state.comparisonCodes);
  const toggleComparison = usePortfolioStore((state) => state.toggleComparison);
  const selected = entries.filter((entry) => selectedCodes.includes(entry.scheme.code));
  const holdingQueries = useQueries({ queries: selected.map((entry) => ({ queryKey: ['fund', 'holdings', entry.scheme.code], queryFn: () => getHoldings(entry.scheme.code), staleTime: 12 * 60 * 60 * 1000, gcTime: 48 * 60 * 60 * 1000 })) });
  const chartData = selected.map((entry) => {
    const fund = data.get(entry.scheme.code);
    return { name: entry.scheme.name.replace(/ Fund.*$/i, ''), '1Y': fund?.metrics?.data?.horizons['1Y']?.cagr ?? null, '3Y': fund?.metrics?.data?.horizons['3Y']?.cagr ?? null, '5Y': fund?.metrics?.data?.horizons['5Y']?.cagr ?? null };
  });
  const sectors = useMemo(() => selected.map((entry, index) => {
    const holdings = holdingQueries[index]?.data?.holdings ?? [];
    const allocation = new Map<string, number>();
    holdings.filter((item) => item.type === 'equity' && item.weight != null).forEach((item) => allocation.set(item.sector ?? 'Sector unavailable', (allocation.get(item.sector ?? 'Sector unavailable') ?? 0) + item.weight!));
    return { code: entry.scheme.code, values: [...allocation].sort((a, b) => b[1] - a[1]).slice(0, 5) };
  }), [selected, holdingQueries]);
  const compareRows: Array<{ label: string; values: (string | number | null)[] }> = [
    { label: 'Portfolio P/E', values: selected.map(() => null) },
    { label: 'Portfolio P/B', values: selected.map(() => null) },
    { label: 'Expense ratio · TER', values: selected.map((entry) => data.get(entry.scheme.code)?.nav?.data?.ter ?? null) },
    { label: 'Quarterly average AUM · ₹ crore', values: selected.map((entry) => data.get(entry.scheme.code)?.metrics?.data?.aumCrore ?? data.get(entry.scheme.code)?.nav?.data?.aumCrore ?? null) },
    { label: '1-year return / CAGR', values: selected.map((entry) => data.get(entry.scheme.code)?.metrics?.data?.horizons['1Y']?.cagr ?? null) },
    { label: '3-year CAGR', values: selected.map((entry) => data.get(entry.scheme.code)?.metrics?.data?.horizons['3Y']?.cagr ?? null) },
    { label: '5-year CAGR', values: selected.map((entry) => data.get(entry.scheme.code)?.metrics?.data?.horizons['5Y']?.cagr ?? null) },
    { label: '3-year standard deviation / volatility', values: selected.map((entry) => data.get(entry.scheme.code)?.metrics?.data?.horizons['3Y']?.volatility ?? null) },
    { label: '3-year Sharpe ratio', values: selected.map((entry) => data.get(entry.scheme.code)?.metrics?.data?.horizons['3Y']?.sharpe ?? null) },
    { label: 'Top disclosed sectors', values: sectors.map((item) => item.values.slice(0, 3).map(([name, value]) => `${name} ${number(value)}%`).join(' · ') || null) },
  ];
  const clear = () => selectedCodes.forEach((code) => toggleComparison(code));
  return <><PageHeading eyebrow="Analyse / Side by side" title="Compare funds" subtitle="A neutral view of source-reported metrics. Differences are descriptive, not recommendations." action={selected.length > 0 ? <Button variant="outlined" onClick={clear} sx={{ color: 'text.secondary', borderColor: 'divider' }}>Clear selection</Button> : undefined} />
    <Card sx={{ mb: 2 }}><CardContent><Typography className="section-title">Select schemes</Typography><Typography className="section-caption" sx={{ mb: 1.5 }}>Selections are saved in your browser. Choose 2 or more funds to compare.</Typography><Box sx={{ display: 'flex', gap: .8, flexWrap: 'wrap' }}>{entries.map((entry) => <Chip key={entry.scheme.code} avatar={<Checkbox checked={selectedCodes.includes(entry.scheme.code)} size="small" onChange={() => toggleComparison(entry.scheme.code)} sx={{ p: 0 }} />} label={entry.scheme.name} variant={selectedCodes.includes(entry.scheme.code) ? 'filled' : 'outlined'} onClick={() => toggleComparison(entry.scheme.code)} sx={{ height: 'auto', minHeight: 34, py: .5, maxWidth: '100%', '& .MuiChip-label': { whiteSpace: 'normal', fontSize: 10 } }} />)}</Box></CardContent></Card>
    {selected.length < 2 && <Alert severity="info">Select at least two resolved schemes to see their reported metrics side by side.</Alert>}
    {selected.length >= 2 && <Stack spacing={2}><Card><CardContent><Box className="section-head"><Box><Typography className="section-title">Return profile</Typography><Typography className="section-caption">Provider-reported trailing CAGR · Charlie API · benchmark methodologies may vary by scheme</Typography></Box><Chip label={`${selected.length} schemes`} size="small" variant="outlined" sx={{ borderColor: 'divider' }} /></Box><Box sx={{ height: 320, width: '100%' }}><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 18, right: 16, left: 0, bottom: 52 }}><CartesianGrid stroke="rgba(180,200,215,.08)" vertical={false} /><XAxis dataKey="name" interval={0} angle={-15} textAnchor="end" height={74} tick={{ fill: '#87939d', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: '#87939d', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}%`} /><Tooltip contentStyle={{ background: '#18222b', border: '1px solid rgba(180,200,215,.16)', borderRadius: 8, fontSize: 11 }} formatter={(value) => [value == null ? 'Data unavailable' : `${number(Number(value))}%`, 'CAGR']} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="1Y" fill="#e8bc78" radius={[3, 3, 0, 0]} /><Bar dataKey="3Y" fill="#9bc6b3" radius={[3, 3, 0, 0]} /><Bar dataKey="5Y" fill="#c3a7e6" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></Box></CardContent></Card>
      <Card><CardContent sx={{ p: 0 }}><Box sx={{ p: 2 }}><Typography className="section-title">Metric comparison</Typography><Typography className="section-caption">AUM is quarterly average, TER is provider-reported. Data dates vary by metric.</Typography></Box><Box className="table-wrap"><table className="plain-table"><thead><tr><th>Dimension</th>{selected.map((entry) => <th key={entry.scheme.code}>{entry.scheme.name}</th>)}</tr></thead><tbody>{compareRows.map((row) => <tr key={row.label}><td>{row.label}</td>{row.values.map((value, index) => <td key={`${row.label}-${index}`}>{typeof value === 'number' ? row.label.includes('AUM') ? number(value) : row.label.includes('Sharpe') ? number(value, 2) : `${number(value)}%` : value ?? 'Data unavailable'}</td>)}</tr>)}</tbody></table></Box></CardContent></Card>
      <Card><CardContent><Typography className="section-title">Sector allocation</Typography><Typography className="section-caption" sx={{ mb: 1 }}>Top five sectors per fund from their latest available portfolio disclosure</Typography>{sectors.map((fund) => <Box key={fund.code} sx={{ mb: 1.5 }}><Typography sx={{ fontSize: 11, fontWeight: 650, mb: .6 }}>{selected.find((item) => item.scheme.code === fund.code)?.scheme.name}</Typography><Box sx={{ display: 'flex', gap: .7, flexWrap: 'wrap' }}>{fund.values.map(([name, value]) => <Chip key={name} size="small" label={`${name} · ${number(value)}%`} variant="outlined" sx={{ borderColor: 'divider', fontSize: 10 }} />)}{fund.values.length === 0 && <Typography sx={{ color: 'text.secondary', fontSize: 10 }}>Disclosure unavailable</Typography>}</Box></Box>)}</CardContent></Card>
      <Typography sx={{ color: 'text.secondary', fontSize: 10 }}>P/E/P/B values are unavailable in the verified API responses. Risk metrics are provider-reported. Sector and AUM observations can have different as-of dates.</Typography>
    </Stack>}
  </>;
}
