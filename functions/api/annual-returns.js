import { cached } from '../_lib/respond.js';
import { getAnnualReturns } from '../_lib/data.js';

export async function onRequestGet(context) {
  return cached(context, 86400, () => getAnnualReturns(context.env));
}
