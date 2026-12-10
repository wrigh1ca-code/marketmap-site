import { cached, pick } from '../_lib/respond.js';
import { getHistory } from '../_lib/data.js';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const sym = (url.searchParams.get('sym') || '').toUpperCase().replace(/[^A-Z0-9.]/g, '').slice(0, 10);
  if (!sym) return new Response(JSON.stringify({ error: 'missing sym' }), { status: 400, headers: { 'content-type': 'application/json' } });
  const period = pick(url.searchParams.get('period'), ['1D', '5D', '1M', '1Y', '10Y'], '1D');
  const change = Math.max(-100, Math.min(10000, Number(url.searchParams.get('chg')) || 0));
  return cached(context, period === '1D' ? 120 : 3600, () => getHistory(context.env, sym, period, change));
}
