import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CircularProgress, InputAdornment, TextField, Typography } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { useQuery } from '@tanstack/react-query';
import { PageHeading } from '../components/PageHeading';
import { searchFundsDetailed } from '../services/fundApi';
import { usePortfolioStore } from '../store/portfolioStore';
import { money, shortDate } from '../utils/format';
import type { FundSearchResult } from '../types/fund';

export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get('q') ?? '');
  const [term, setTerm] = useState(params.get('q') ?? '');
  const portfolio = usePortfolioStore((state) => state.portfolio);
  const addFund = usePortfolioStore((state) => state.addFund);
  const [notice, setNotice] = useState('');
  useEffect(() => { const timer = window.setTimeout(() => { setTerm(input.trim()); setParams(input.trim() ? { q: input.trim() } : {}, { replace: true }); }, 300); return () => window.clearTimeout(timer); }, [input, setParams]);
  const search = useQuery({ queryKey: ['fund-search', term], queryFn: () => searchFundsDetailed(term), enabled: term.length >= 2, staleTime: 10 * 60 * 1000, retry: 1 });
  const handleAdd = (fund: FundSearchResult) => { setNotice(addFund({ code: fund.code, name: fund.name, amc: fund.amc, category: fund.category, plan: fund.plan, option: fund.option, isin: fund.isin, assumedVariant: false }) ? `${fund.name} added` : 'This scheme is already in your portfolio'); };
  const existing = new Set(portfolio.map((entry) => entry.scheme.code).filter(Boolean));
  return <><PageHeading eyebrow="Explore / Scheme directory" title="Find your next fund" subtitle="Search the Indian mutual fund universe by name, AMC, category or scheme code. Verify the plan and option before adding." />
    <TextField fullWidth value={input} onChange={(event) => setInput(event.target.value)} placeholder="Try an AMC, fund name or scheme code" InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon color="primary" /></InputAdornment> }} sx={{ mb: 2, maxWidth: 740 }} />
    {notice && <Alert severity="success" onClose={() => setNotice('')} sx={{ mb: 2 }}>{notice}</Alert>}
    {term.length < 2 && <Card sx={{ p: 3, maxWidth: 740 }}><Typography sx={{ fontWeight: 650, mb: .6 }}>Search live scheme listings</Typography><Typography sx={{ color: 'text.secondary', fontSize: 12 }}>Results include provider scheme names, category, plan/option, latest NAV and NAV date when available. Search supports partial names, AMCs and numeric scheme codes.</Typography></Card>}
    {search.isLoading && <Box sx={{ p: 3, display: 'flex', gap: 1, color: 'text.secondary', alignItems: 'center' }}><CircularProgress size={18} /> Searching scheme directory and loading NAVs…</Box>}
    {search.isError && <Alert severity="error" action={<Button color="inherit" onClick={() => void search.refetch()}>Retry</Button>}>Search provider unavailable. Check your connection and retry.</Alert>}
    {search.data?.length === 0 && <Card sx={{ p: 3, maxWidth: 740, color: 'text.secondary', fontSize: 13 }}>No schemes found for “{term}”. Try a shorter name, AMC or exact scheme code.</Card>}
    {search.data && search.data.length > 0 && <Box sx={{ maxWidth: 980, display: 'grid', gap: 1 }}>{search.data.map((fund) => { const added = existing.has(fund.code); return <Card key={fund.code} sx={{ p: { xs: 1.5, sm: 2 }, display: 'flex', alignItems: 'center', gap: 1.5 }}><Box className="fund-avatar" sx={{ width: 40, height: 40 }}>{(fund.amc ?? fund.name).slice(0, 2).toUpperCase()}</Box><Box sx={{ minWidth: 0, flex: 1 }}><Typography sx={{ fontWeight: 650, fontSize: 13 }}>{fund.name}</Typography><Typography sx={{ color: 'text.secondary', fontSize: 10, mt: .4 }}>{fund.amc ?? 'AMC unavailable'} · {fund.category ?? 'Category unavailable'}</Typography><Typography sx={{ color: 'text.secondary', fontSize: 10, mt: .35 }}>{fund.plan} plan · {fund.option} · code {fund.code}</Typography><Typography className="ticker" sx={{ fontSize: 10, mt: .45 }}>NAV {money(fund.nav)} <span style={{ color: '#87939d', fontFamily: 'DM Sans' }}>· {shortDate(fund.navDate)}</span></Typography></Box><Button variant={added ? 'outlined' : 'contained'} disabled={added} onClick={() => handleAdd(fund)} startIcon={added ? <CheckRoundedIcon /> : <AddRoundedIcon />} size="small" sx={{ flexShrink: 0 }}>{added ? 'In portfolio' : 'Add'}</Button></Card>; })}</Box>}
    <Typography sx={{ color: 'text.secondary', fontSize: 10, mt: 2 }}>Sources: mfnav.in scheme directory; Charlie API for latest NAV metadata. Unavailable scheme details are not inferred.</Typography>
  </>;
}
