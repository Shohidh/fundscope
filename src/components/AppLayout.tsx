import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Divider, Drawer, IconButton, InputAdornment, Snackbar, TextField, Tooltip, Typography } from '@mui/material';
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import ExploreRoundedIcon from '@mui/icons-material/ExploreRounded';
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import HubRoundedIcon from '@mui/icons-material/HubRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { searchFundsDetailed } from '../services/fundApi';
import { usePortfolioStore } from '../store/portfolioStore';
import type { FundSearchResult } from '../types/fund';
import { money, shortDate } from '../utils/format';

const navigation = [
    { label: 'OVERVIEW', links: [{ to: '/', title: 'Dashboard', icon: <GridViewRoundedIcon fontSize="small" /> }, { to: '/portfolio', title: 'My Portfolio', icon: <AccountBalanceWalletRoundedIcon fontSize="small" /> }, { to: '/explore', title: 'Explore funds', icon: <ExploreRoundedIcon fontSize="small" /> }] },
    { label: 'ANALYSE', links: [{ to: '/compare', title: 'Compare funds', icon: <CompareArrowsRoundedIcon fontSize="small" /> }, { to: '/overlap', title: 'Overlap analysis', icon: <HubRoundedIcon fontSize="small" /> }] },
    { label: 'PREFERENCES', links: [{ to: '/settings', title: 'Settings', icon: <TuneRoundedIcon fontSize="small" /> }] },
];

function SearchResults({ query, onAdd, existing }: { query: string; onAdd: (fund: FundSearchResult) => void; existing: string[] }) {
    const search = useQuery({ queryKey: ['fund-search', query], queryFn: () => searchFundsDetailed(query), enabled: query.trim().length >= 2, staleTime: 10 * 60 * 1000, gcTime: 30 * 60 * 1000 });
    if (query.trim().length < 2) return <Box sx={{ p: 2, color: 'text.secondary', fontSize: 12 }}>Enter at least two characters to search schemes, AMCs and codes.</Box>;
    if (search.isLoading) return <Box sx={{ p: 2, display: 'flex', gap: 1, alignItems: 'center', color: 'text.secondary', fontSize: 12 }}><CircularProgress size={15} /> Searching live scheme directories…</Box>;
    if (search.isError) return <Box sx={{ p: 1.5 }}><Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void search.refetch()}>Retry</Button>}>Scheme search is temporarily unavailable.</Alert></Box>;
    if (!search.data?.length) return <Box sx={{ p: 2, color: 'text.secondary', fontSize: 12 }}>No scheme matches found.</Box>;
    return <>{search.data.slice(0, 10).map((fund) => {
        const added = existing.includes(fund.code);
        return <Box className="search-result" key={fund.code}><Box className="fund-avatar" sx={{ width: 33, height: 33, borderRadius: 2 }}>{(fund.amc ?? fund.name).slice(0, 2).toUpperCase()}</Box><Box sx={{ minWidth: 0, flex: 1 }}><Typography noWrap sx={{ fontSize: 12, fontWeight: 600 }}>{fund.name}</Typography><Typography noWrap sx={{ fontSize: 10, color: 'text.secondary', mt: .25 }}>{fund.amc ?? 'AMC unavailable'} · {fund.category ?? 'Category unavailable'} · {fund.plan} / {fund.option}</Typography><Typography sx={{ fontSize: 10, color: 'text.secondary', mt: .25 }}>NAV {money(fund.nav)} · {shortDate(fund.navDate)}</Typography></Box><Button size="small" variant={added ? 'outlined' : 'contained'} disabled={added} onClick={() => onAdd(fund)} startIcon={added ? <FavoriteRoundedIcon /> : <AddRoundedIcon />} sx={{ minWidth: 78, fontSize: 11 }}>{added ? 'Added' : 'Add'}</Button></Box>;
    })}</>;
}

function GlobalSearch() {
    const [input, setInput] = useState('');
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [message, setMessage] = useState('');
    const addFund = usePortfolioStore((state) => state.addFund);
    const portfolio = usePortfolioStore((state) => state.portfolio);
    const navigate = useNavigate();
    useEffect(() => { const timer = window.setTimeout(() => setQuery(input.trim()), 350); return () => window.clearTimeout(timer); }, [input]);
    const handleAdd = (fund: FundSearchResult) => {
        const added = addFund({ code: fund.code, name: fund.name, amc: fund.amc, category: fund.category, plan: fund.plan, option: fund.option, isin: fund.isin, assumedVariant: false });
        setMessage(added ? `${fund.name} added to your portfolio` : 'This scheme is already in your portfolio');
        setOpen(false); setInput(''); setQuery('');
    };
    return <Box sx={{ position: 'relative', flex: '0 1 430px', minWidth: 190 }}>
        <TextField size="small" fullWidth placeholder="Search schemes, AMC, code…" value={input} onChange={(event) => { setInput(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); if (event.key === 'Enter' && input.trim()) { setOpen(false); navigate(`/explore?q=${encodeURIComponent(input.trim())}`); } }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ color: 'text.secondary', fontSize: 19 }} /></InputAdornment>, sx: { bgcolor: 'rgba(255,255,255,.025)', borderRadius: 2, fontSize: 12, '& fieldset': { borderColor: 'divider' } } }} />
        {open && <><Box onClick={() => setOpen(false)} sx={{ position: 'fixed', inset: 0, zIndex: 39 }} /><Box className="search-results"><SearchResults query={query} onAdd={handleAdd} existing={portfolio.map((entry) => entry.scheme.code).filter(Boolean)} /></Box></>}
        <Snackbar open={Boolean(message)} autoHideDuration={2800} onClose={() => setMessage('')} message={message} />
    </Box>;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
    const funds = usePortfolioStore((state) => state.portfolio);
    return <Box className="sidebar"><Box className="brand"><Box className="brand-mark">F</Box><Box><Typography className="brand-title">fundscope</Typography><Typography className="brand-sub">India · Intelligence</Typography></Box></Box>
        {navigation.map((group) => <Box key={group.label} sx={{ mb: 2.2 }}><Typography className="nav-label">{group.label}</Typography>{group.links.map((link) => <NavLink key={link.to} to={link.to} end={link.to === '/'} onClick={onNavigate} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}><span className="nav-icon">{link.icon}</span>{link.title}</NavLink>)}</Box>)}
        <Box className="sidebar-bottom"><Divider sx={{ mb: 1.4 }} /><Box className="nav-label">WATCHLIST <span style={{ float: 'right' }}>{funds.filter((entry) => entry.favorite).length}</span></Box>{funds.filter((entry) => entry.favorite).slice(0, 3).map((entry) => <NavLink key={entry.scheme.code || entry.scheme.seedLabel} to={entry.scheme.code ? `/fund/${entry.scheme.code}` : '/'} className="nav-item" onClick={onNavigate}><span className="nav-icon"><FavoriteRoundedIcon sx={{ fontSize: 15 }} /></span><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.scheme.name}</span></NavLink>)}<Box className="sidebar-note">Market data is informational. Verify scheme details and disclosures with the fund house before making decisions.</Box></Box>
    </Box>;
}

export function AppLayout() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const queryClient = useQueryClient();
    const [syncing, setSyncing] = useState(false);
    const [synced, setSynced] = useState<number | null>(null);
    const sync = async () => { setSyncing(true); await queryClient.invalidateQueries({ queryKey: ['fund'] }); await queryClient.invalidateQueries({ queryKey: ['seed-resolution'] }); setSynced(Date.now()); setSyncing(false); };
    const lastSync = synced ? formatDistanceToNow(synced, { addSuffix: true }) : 'Provider observations are dated per metric';
    return <Box className="shell"><Sidebar /><Box className="main"><Box component="header" className="topbar"><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.1, flex: 1, minWidth: 0 }}><IconButton className="mobile-menu" onClick={() => setMobileOpen(true)} size="small"><MenuRoundedIcon /></IconButton><GlobalSearch /></Box><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}><Tooltip title={`Public data sources; observations are cached separately by metric. ${lastSync}`}><Box className="topbar-status" sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: .7, color: 'text.secondary', fontSize: 11 }}><Box sx={{ width: 7, height: 7, bgcolor: '#e8bc78', borderRadius: '50%' }} />Public APIs</Box></Tooltip><Tooltip title="Refresh NAV, performance and available fund data"><Button onClick={() => void sync()} disabled={syncing} variant="outlined" size="small" startIcon={syncing ? <CircularProgress size={14} /> : <RefreshRoundedIcon sx={{ fontSize: 17 }} />} sx={{ color: 'text.secondary', borderColor: 'divider', minWidth: 40, px: { xs: 1, sm: 1.5 } }}><span className="mobile-hide">Refresh</span></Button></Tooltip></Box></Box><Box component="main" className="content"><Outlet /></Box></Box><Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} PaperProps={{ sx: { width: 260, bgcolor: '#0d1218' } }}><Sidebar onNavigate={() => setMobileOpen(false)} /></Drawer><Snackbar open={false} message="" />
    </Box>;
}
