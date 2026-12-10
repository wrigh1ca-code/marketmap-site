import { cached, pick } from '../_lib/respond.js';
import { getHeatmap } from '../_lib/data.js';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const index = pick(url.searchParams.get('index'), ['spx', 'dji'], 'spx');
  const period = pick(url.searchParams.get('period'), ['1D', '5D', '1M', '1Y', '10Y'], '1D');
  return cached(context, period === '1D' ? 120 : 3600, () => getHeatmap(context.env, index, period));
}
