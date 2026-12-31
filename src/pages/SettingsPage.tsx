import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { PageHeading } from '../components/PageHeading';
import { usePortfolioStore } from '../store/portfolioStore';
import { money, number, shortDate } from '../utils/format';
import { providerStatus } from '../services/fundApi';

export function SettingsPage() {
	const portfolio = usePortfolioStore((state) => state.portfolio);
	const transactions = usePortfolioStore((state) => state.transactions);
	const addTransaction = usePortfolioStore((state) => state.addTransaction);
	const removeTransaction = usePortfolioStore((state) => state.removeTransaction);
	const [code, setCode] = useState(portfolio.find((entry) => entry.scheme.code)?.scheme.code ?? '');
	const [type, setType] = useState<'purchase' | 'redemption'>('purchase');
	const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
	const [amount, setAmount] = useState('');
	const [units, setUnits] = useState('');
	const [error, setError] = useState('');
	const schemes = portfolio.filter((entry) => entry.scheme.code);

	const submit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const cash = Number(amount);
		const quantity = Number(units);
		if (!code || !date || !Number.isFinite(cash) || cash <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
			setError('Choose a resolved scheme and enter a valid date, amount and unit quantity.');
			return;
		}
		addTransaction({ id: crypto.randomUUID(), code, date, type, amount: cash, units: quantity });
		setAmount(''); setUnits(''); setError('');
	};

	return <><PageHeading eyebrow="Preferences / Local data" title="Settings & transactions" subtitle="Portfolio configuration and manual transaction entries are stored in this browser only." />
		<Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) minmax(0,1fr)' }, gap: 2, alignItems: 'start' }}>
			<Card><CardContent sx={{ p: { xs: 2, sm: 2.5 } }}><Typography className="section-title">Add a transaction</Typography><Typography className="section-caption" sx={{ mb: 2 }}>Enter actual transaction details from your statement. This form does not import or invent holdings.</Typography>
				{error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
				{schemes.length === 0 ? <Alert severity="info">Resolve a scheme or add a fund before entering a transaction.</Alert> : <Box component="form" onSubmit={submit} sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1.3 }}>
					<TextField select label="Mutual fund scheme" value={code} onChange={(event) => setCode(event.target.value)} sx={{ gridColumn: '1 / -1' }}>{schemes.map((entry) => <MenuItem value={entry.scheme.code} key={entry.scheme.code}>{entry.scheme.name}</MenuItem>)}</TextField>
					<TextField select label="Transaction type" value={type} onChange={(event) => setType(event.target.value as 'purchase' | 'redemption')}><MenuItem value="purchase">Purchase / SIP</MenuItem><MenuItem value="redemption">Redemption</MenuItem></TextField>
					<TextField type="date" label="Transaction date" value={date} onChange={(event) => setDate(event.target.value)} InputLabelProps={{ shrink: true }} />
					<TextField type="number" label="Cash amount (₹)" value={amount} onChange={(event) => setAmount(event.target.value)} inputProps={{ min: 0, step: '0.01' }} />
					<TextField type="number" label="Units transacted" value={units} onChange={(event) => setUnits(event.target.value)} inputProps={{ min: 0, step: '0.000001' }} />
					<Button type="submit" variant="contained" sx={{ gridColumn: '1 / -1', justifySelf: 'start' }}>Save transaction</Button>
				</Box>}
				<Alert severity="info" sx={{ mt: 2, fontSize: 11 }}>XIRR and position value are estimates based only on the transactions entered here and fetched NAVs. Enter all purchases, redemptions and units for meaningful personal results.</Alert>
			</CardContent></Card>
			<Card><CardContent sx={{ p: { xs: 2, sm: 2.5 } }}><Typography className="section-title">Transaction history <span style={{ color: '#87939d', fontSize: 12 }}>({transactions.length})</span></Typography><Typography className="section-caption" sx={{ mb: 1.5 }}>Locally stored records · never sent to the data provider</Typography>
				{transactions.length === 0 ? <Box sx={{ p: 2, border: '1px dashed', borderColor: 'divider', borderRadius: 2, color: 'text.secondary', fontSize: 12 }}>No transaction records yet. Enter transactions above to calculate a personal position value and returns.</Box> : <Stack spacing={.7}>{[...transactions].sort((a, b) => b.date.localeCompare(a.date)).map((item) => { const scheme = schemes.find((entry) => entry.scheme.code === item.code)?.scheme; return <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.1, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}><Box sx={{ minWidth: 0, flex: 1 }}><Typography noWrap sx={{ fontWeight: 600, fontSize: 11 }}>{scheme?.name ?? item.code}</Typography><Typography sx={{ color: 'text.secondary', fontSize: 10, mt: .25 }}>{item.type} · {shortDate(item.date)} · {number(item.units, 4)} units</Typography></Box><Typography className="ticker" sx={{ fontSize: 11 }}>{money(item.amount)}</Typography><Button color="inherit" onClick={() => removeTransaction(item.id)} sx={{ minWidth: 32, px: .5 }} aria-label="Delete transaction"><DeleteOutlineRoundedIcon sx={{ fontSize: 18 }} /></Button></Box>; })}</Stack>}
			</CardContent></Card>
			<Card><CardContent sx={{ p: { xs: 2, sm: 2.5 } }}><Typography className="section-title">Data providers</Typography><Typography className="section-caption" sx={{ mb: 2 }}>Documented sources and the fields connected to this application</Typography><Stack spacing={1.4}>{[
				['Charlie API', 'Scheme search, latest NAV, daily NAV history, TER, quarterly average AUM, performance/risk metrics and monthly holdings disclosures.'],
				['NSE India', 'Official daily PE Ratio CSV (SYMBOL P/E) and dated CM security master for historical ISIN-to-symbol mapping. This source does not provide stock P/B.'],
				['FinEdge API', 'Historical daily P/E and P/B by NSE/BSE symbol; requires a server-side API key. P/B is used only for an observation date on or before the portfolio disclosure.'],
				['MFapi.in', 'Fallback scheme name search and historical NAV. No authentication required.'],
				['mfnav.in', 'Scheme discovery with plan and option metadata.'],
			].map(([title, detail]) => <Box key={title}><Typography sx={{ fontSize: 12, fontWeight: 650 }}>{title}</Typography><Typography sx={{ mt: .35, fontSize: 10, color: 'text.secondary', lineHeight: 1.6 }}>{detail}</Typography></Box>)}</Stack><Alert severity="warning" sx={{ mt: 2, fontSize: 11 }}>AMC/provider-reported fund P/E/P/B, dividend yield, riskometer, benchmark TRI history and fund-manager fields remain unavailable in the verified data responses. Independently calculated portfolio P/E uses dated NSE stock-level observations; P/B is unavailable until a server-side FinEdge key supplies historical per-stock P/B.</Alert></CardContent></Card>
			<Card><CardContent sx={{ p: { xs: 2, sm: 2.5 } }}><Typography className="section-title">Refresh & privacy</Typography><Typography className="section-caption" sx={{ mb: 2 }}>API status: {providerStatus}</Typography><Typography sx={{ color: 'text.secondary', fontSize: 11, lineHeight: 1.8 }}>NAV and risk data refresh separately from holdings. Portfolio snapshots are cached for up to 12 hours because fund holdings are periodically disclosed, not updated daily. The portfolio, favourites, comparison choices and transaction records are persisted to local browser storage. Clearing browser storage removes them.</Typography><Typography sx={{ mt: 2, fontSize: 10, color: 'text.secondary' }}>Informational research tool only · not investment advice.</Typography></CardContent></Card>
		</Box>
	</>;
}
