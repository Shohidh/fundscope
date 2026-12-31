# Fundscope India

A responsive personal mutual-fund research dashboard. NAV, historical NAV, scheme search, performance/risk metrics, quarterly AUM and monthly holdings use the documented public Charlie API. MFapi.in is used as a fallback for scheme search and NAV history. Portfolio preferences and manually entered transactions remain in browser local storage.

## Run locally

Install Node.js 20.19+ or 22.12+, then run `npm install`, `npm run dev` and open the local URL printed by Vite. `npm run build` performs strict TypeScript checking and production bundling.

## Deploy to Vercel

1. Push this repository to GitHub and import `Shohidh/fundscope` from the Vercel dashboard.
2. Leave **Root Directory** as `.` and use the committed Vite settings: framework **Vite**, build command `npm run build`, output directory `dist`.
3. Optionally add the server-only environment variable `FINEDGE_API_KEY` in Vercel Project → Settings → Environment Variables (Production and Preview as needed). Never use a `VITE_` prefix. Without it, official NSE daily P/E still works; P/B remains unavailable.
4. Deploy. Vercel serves the static React app and the serverless endpoints at `/api/health` and `/api/stock-valuations`.

The browser persists the portfolio and manual transactions in local storage. Vercel's function filesystem is ephemeral; the valuation cache uses `/tmp` for best-effort per-instance reuse and does not survive all cold starts or share state between instances. For durable/shared cache storage, configure a hosted database/KV and replace the cache adapter before relying on historical request caching at scale. NSE limits the available daily P/E history; dates or ISIN mappings without verified data are returned unavailable.

## Stock valuation setup

The official NSE daily PE Ratio CSV has been verified to include `SYMBOL`, `SYMBOL P/E`, and `ADJUSTED P/E`; the implementation uses the reported `SYMBOL P/E` and leaves P/B unavailable unless FinEdge supplies it. NSE PE archives were verified for at least 2024–2026; older archives returned not found in the probe, so the application fails closed for unavailable dates. NSE's dated CM security master supplies the historical `ISIN` ↔ `TckrSymb` mapping.

FinEdge's official Swagger schema documents `/api/v1/daily-price-ratios/{symbol}` with dated `quote_date`, `pe`, and `pb` observations and `from`/`to` year parameters, but requests require the `token` query parameter. The endpoint returned 401 without a key; the official price page lists free sample coverage for ITC, Reliance, and HDFC Bank, with full access listed at ₹2,000/month billed quarterly or higher. No credentials are bundled. If you independently obtain a key, put it in root `.env` as `FINEDGE_API_KEY=...` (do not use a `VITE_` prefix); requests are made only by the Node server.

Upstox key ratios are current-only in the documented response (no observation date or historical date parameter) and require a Bearer access token. The app does not use this endpoint for historical look-through valuation.

The calculated P/E/P/B is a positive-ratio weighted harmonic mean using each ISIN-mapped equity weight, normalised over eligible holdings. Missing, non-positive and unmapped ratios are excluded, with eligible/excluded weights reported. Cash and non-equity allocation remain separate. Provider observations are saved in `.data/stock-valuations.json` with source, quote date, symbol, ISIN and retrieval timestamp. The current holdings feed exposes its latest disclosure only, so prior disclosure-period portfolio valuations cannot be built from this endpoint yet.

## Data scope and integrity

- The seven starting funds are resolved by live name search. Direct Growth is preferred only when the requested name did not specify a different option; that assumption is shown in the app. Kotak Momentum 50 starts with the requested IDCW Payout variant and is never silently switched.
- NAV and performance/risk observations come from the Charlie API. Quarterly AUM uses the provider's explicit as-of quarter. Portfolio holdings use the provider's monthly disclosure date.
- Fund-level AMC P/E/P/B and provider-reported fund valuation are not included in the verified responses. Independent P/E is calculated from official NSE symbol P/E values and P/B stays unavailable unless an authenticated historical FinEdge response supplies an as-of value. Dividend yield, benchmark NAV series and fund managers remain unavailable rather than estimated.
- Values describe the fetched scheme, not a transaction-based personal return. Invested amount/current position value remain unavailable until transactions/units are entered.
- The upstream API is unauthenticated and browser requests are subject to provider availability, CORS and rate limits. Responses are cached; retry controls are provided.

## Provider references

- MFapi.in API docs: https://www.mfapi.in/docs/
- Charlie API docs: https://api.charliealpha.in/
- mfnav.in API docs: https://mfnav.in/api-docs

This is an informational research tool, not investment advice. Confirm data with the fund house/AMFI before acting.
