// Shared helpers for the API. Responses are cached at Cloudflare's edge so that many visitors
// share one copy instead of each one calling the data provider.

export async function cached(context, ttlSeconds, build) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(new URL(context.request.url).toString(), { method: 'GET' });
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  let body, status = 200;
  try {
    body = await build();
  } catch (err) {
    status = 502;
    body = { error: 'data_unavailable', message: String(err && err.message || err) };
  }
  const res = new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': status === 200 ? `public, max-age=${ttlSeconds}` : 'no-store'
    }
  });
  if (cache && status === 200 && context.waitUntil) context.waitUntil(cache.put(key, res.clone()));
  return res;
}

export function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}
