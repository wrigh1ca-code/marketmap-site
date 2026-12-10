// Cloudflare Worker entry point. Static files in ./public are served automatically;
// anything under /api/ comes here and is handed to the matching handler in ./functions/api.
import * as markets from './functions/api/markets.js';
import * as heatmap from './functions/api/heatmap.js';
import * as history from './functions/api/history.js';
import * as annualReturns from './functions/api/annual-returns.js';

const ROUTES = {
  '/api/markets': markets,
  '/api/heatmap': heatmap,
  '/api/history': history,
  '/api/annual-returns': annualReturns
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const route = ROUTES[url.pathname.replace(/\/$/, '')];
    if (route) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
      return route.onRequestGet({ request, env, waitUntil: (p) => ctx.waitUntil(p) });
    }
    if (url.pathname.startsWith('/api/')) return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json' } });
    return env.ASSETS.fetch(request);
  }
};
