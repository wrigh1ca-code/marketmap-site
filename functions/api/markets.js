import { cached, pick } from '../_lib/respond.js';
import { getMarkets } from '../_lib/data.js';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const period = pick(url.searchParams.get('period'), ['1D', '1W', '1M', 'YTD', '1Y', '5Y'], '1D');
  return cached(context, period === '1D' ? 60 : 900, () => getMarkets(context.env, period));
}
