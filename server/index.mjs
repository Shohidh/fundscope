import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculatePortfolioValuation } from './portfolioAnalytics.mjs';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4174);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  providers: { nse: 'public reports and security-master archives', finEdgeHistorical: Boolean(process.env.FINEDGE_API_KEY) },
  checkedAt: new Date().toISOString(),
}));

app.post('/api/stock-valuations', async (req, res) => {
  try {
    const body = req.body;
    if (!body || !Array.isArray(body.holdings) || body.holdings.length > 600) return res.status(400).json({ error: 'Expected up to 600 disclosed holdings.' });
    if (typeof body.disclosureDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.disclosureDate)) return res.status(400).json({ error: 'A portfolio disclosure date is required.' });
    const result = await calculatePortfolioValuation({
      schemeCode: String(body.schemeCode ?? ''),
      disclosureDate: body.disclosureDate,
      holdings: body.holdings.map((holding) => ({
        isin: typeof holding?.isin === 'string' ? holding.isin : null,
        type: typeof holding?.type === 'string' ? holding.type : 'unknown',
        weight: typeof holding?.weight === 'number' && Number.isFinite(holding.weight) ? holding.weight : null,
      })),
      cashPct: typeof body.cashPct === 'number' ? body.cashPct : null,
      nonEquityPct: typeof body.nonEquityPct === 'number' ? body.nonEquityPct : null,
    });
    res.json(result);
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : 'Stock valuation provider request failed.' });
  }
});

const dist = path.resolve(__dirname, '../dist');
app.use(express.static(dist));
app.get('*path', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
app.listen(port, '127.0.0.1', () => console.log(`Fundscope API and static app listening on http://127.0.0.1:${port}`));
