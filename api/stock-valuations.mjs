import { calculatePortfolioValuation } from '../server/portfolioAnalytics.mjs';

export const config = { maxDuration: 60 };

export default async function stockValuations(request, response) {
    if (request.method !== 'POST') {
        response.setHeader('Allow', 'POST');
        return response.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    try {
        const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body;
        if (!body || !Array.isArray(body.holdings) || body.holdings.length > 600) {
            return response.status(400).json({ error: 'Expected up to 600 disclosed holdings.' });
        }
        if (typeof body.disclosureDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.disclosureDate)) {
            return response.status(400).json({ error: 'A portfolio disclosure date is required.' });
        }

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
        return response.status(200).json(result);
    } catch (error) {
        return response.status(502).json({ error: error instanceof Error ? error.message : 'Stock valuation provider request failed.' });
    }
}
