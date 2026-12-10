# MarketMap

A website for seeing what US markets are doing at a glance:

- **Overview** (`/`): nine market indicators as heat tiles, plus a head-to-head chart and S&P 500 sectors.
- **Heat maps** (`/heatmap`): S&P 500 and Dow 30 components, sized by weight and colored by % change, from 1 day to 10 years.
- **Asset classes** (`/asset-classes`): asset classes ranked best to worst each year, or by rolling 5, 10 and 15-year returns.
- **Simulator** (`/simulator`): compare two investment mixes using past returns or simulated futures.
- A link to the separate **Retirement Planner** (`PLANNER_URL` in `public/js/common.js`).

> **All numbers are sample data for now.** The site says so in the header ("Sample data · not live prices") until a real data provider is connected.

## How it's built

No frameworks and no build step: plain HTML, CSS and JavaScript modules.

```
public/            the website (served as-is)
  index.html, heatmap.html, asset-classes.html, simulator.html
  css/site.css     all styling
  js/common.js     header, footer, formatting, colors, chart helpers
  js/*.js          one script per page
  shared/sample.js sample data generator (used by the API and as an offline fallback)
worker.js          Cloudflare entry point: sends /api/* to the handlers below
functions/         API handlers
  api/markets.js        GET /api/markets?period=1D|1W|1M|YTD|1Y|5Y
  api/heatmap.js        GET /api/heatmap?index=spx|dji&period=1D|5D|1M|1Y|10Y
  api/history.js        GET /api/history?sym=AAPL&period=1M
  api/annual-returns.js GET /api/annual-returns
  _lib/data.js     THE place to connect a real data provider
  _lib/respond.js  edge caching, so visitors share one copy of each response
scripts/dev.mjs    local preview server
```

The data-provider key will live on the server side (in `functions/`), never in the pages, so visitors can't see it.

## Preview locally

Requires Node 18 or later.

```
npm run dev
```

Then open http://localhost:8788.

## Deploy on Cloudflare (Workers)

The site runs as a Cloudflare Worker with static assets: `worker.js` handles `/api/*` and everything in `public/` is served as-is (`wrangler.toml` holds the settings).

1. In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**, and pick `marketmap-site`.
2. Leave the defaults (deploy command `npx wrangler deploy`, no build command).
3. Deploy. The site goes live at `https://marketmap-site.<your-subdomain>.workers.dev`.

Every push to `main` redeploys automatically. To use your own domain: Worker → **Settings → Domains & Routes**.

## Connecting real market data

1. Choose a provider and get an API key.
2. In Cloudflare: the Worker → **Settings → Variables and Secrets** → add `DATA_API_KEY` as a **secret**.
3. Fill in the `TODO(provider)` blocks in `functions/_lib/data.js`. Each function must return the same shape the sample functions return (see `public/shared/sample.js`), so the pages don't change.
4. Replace the sample annual returns with real yearly total returns (1928–latest) for each asset class, plus inflation.

## Data shapes the pages expect

- **markets**: `{ period, colorScale, assets: [{ id, name, kind, level, decimals, prefix, suffix, unit: 'pct'|'bps', change, colorScale, color, charted, series: [% or bp from start] }], sectors: [{ name, weight, change }], sample, asOf }`
- **heatmap**: `{ index, period, colorScale, sizedBy: 'marketCap'|'price', complete, stocks: [{ sym, name, sector, size, weight, change }], sample, asOf }`
- **history**: `{ sym, period, series: [% from start] }`
- **annual-returns**: `{ firstYear, lastYear, classes: [{ id, name, abbr, color, ink, since, core, assumption: { mean, stdev, marketBeta } }], years: { 1928: { inflation, usl, uss, tsy, ig, ... } }, sample }`

## Educational use

This site is educational and not investment advice. Past performance doesn't predict future results.
