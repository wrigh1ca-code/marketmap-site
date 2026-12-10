// Pieces every page shares: header, footer, formatting, data loading, colors, chart hover.

export const PLANNER_URL = 'https://wrigh1ca-code.github.io/retirement-calculator/';
export const SITE_NAME = 'MarketMap';

const NAV = [
  ['/', 'Overview'],
  ['/heatmap', 'Heat maps'],
  ['/asset-classes', 'Asset classes'],
  ['/simulator', 'Simulator']
];

const EXT = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M4 2h6v6M10 2L3 9" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const LOGO = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><rect width="14" height="14" fill="#1E7D3A"/><rect x="15" width="9" height="9" fill="#B3261E"/><rect x="15" y="10" width="9" height="14" fill="#1E7D3A"/><rect y="15" width="14" height="9" fill="#3A424D"/></svg>';

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function mountChrome(current) {
  const header = document.querySelector('.site-header');
  header.innerHTML = `<div class="wrap">
    <a class="brand" href="/">${LOGO}${SITE_NAME.toUpperCase()}</a>
    <nav class="nav" aria-label="Main">
      ${NAV.map(([href, label]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      <a class="planner" href="${PLANNER_URL}" target="_blank" rel="noopener">Retirement planner${EXT}</a>
    </nav>
    <div class="data-flag" id="data-flag"></div>
  </div>`;
  const footer = document.querySelector('.site-footer');
  footer.innerHTML = `<div class="wrap">
    <span>Educational tool, not investment advice. Past performance doesn’t predict future results.</span>
    <span><button type="button" id="palette-toggle"></button></span>
  </div>`;
  const btn = footer.querySelector('#palette-toggle');
  const label = () => { btn.textContent = palette() === 'blue' ? 'Colors: blue / orange (switch to green / red)' : 'Colors: green / red (switch to blue / orange)'; };
  label();
  btn.addEventListener('click', () => { setPalette(palette() === 'blue' ? 'green' : 'blue'); label(); document.dispatchEvent(new CustomEvent('palettechange')); });
}

export function flagData(data) {
  const el = document.getElementById('data-flag');
  if (!el) return;
  if (data && data.sample) { el.textContent = 'Sample data · not live prices'; el.className = 'data-flag sample'; }
  else if (data && data.asOf) { el.textContent = 'Updated ' + new Date(data.asOf).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); el.className = 'data-flag'; }
}

// Fetch from our API; if it can't be reached (e.g. opening the files directly), fall back to
// the built-in sample data so the page still works.
export async function load(url, fallback) {
  try {
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } catch (e) {
    const data = await fallback();
    return { ...data, sample: true };
  }
}

// ---------------------------------------------------------------- formatting
export function num(v, d = 2) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
export function pct(c) { const a = Math.abs(c); return (c >= 0 ? '+' : '−') + (a >= 100 ? Math.round(a).toLocaleString('en-US') : a.toFixed(2)) + '%'; }
export function bps(c) { return (c >= 0 ? '+' : '−') + Math.abs(Math.round(c)) + ' bp'; }
export function money(v) { const s = v < 0 ? '−$' : '$'; v = Math.abs(v); return v >= 1e6 ? s + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2) + 'M' : v >= 1e3 ? s + Math.round(v / 1e3) + 'K' : s + Math.round(v); }

// ---------------------------------------------------------------- colors
function palette() { try { return localStorage.getItem('mm-palette') === 'blue' ? 'blue' : 'green'; } catch (e) { return 'green'; } }
function setPalette(p) { try { localStorage.setItem('mm-palette', p); } catch (e) { /* storage unavailable */ } }
export function colors() {
  const blue = palette() === 'blue';
  return {
    up: blue ? '#58A6FF' : '#3FB950', down: blue ? '#F0883E' : '#F85149',
    upStrong: blue ? [31, 111, 235] : [30, 125, 58], downStrong: blue ? [194, 65, 12] : [179, 38, 30]
  };
}
// Diverging fill: grey at zero, full color at ±max.
export function heat(change, max, neutral = [58, 66, 77]) {
  const c = colors();
  const t = Math.pow(Math.min(1, Math.abs(change) / (max || 1)), 0.78);
  const s = change >= 0 ? c.upStrong : c.downStrong;
  return 'rgb(' + neutral.map((x, k) => Math.round(x + (s[k] - x) * t)).join(',') + ')';
}
export function rgb(a) { return 'rgb(' + a.join(',') + ')'; }

// ---------------------------------------------------------------- charts
export function niceStep(range, ticks = 4) {
  const raw = range / ticks; const p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
}
export function pathD(values, X, Y) { return 'M' + values.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' L'); }

// Crosshair hover: calls onIndex(i or null) as the pointer moves over el. widthFrac = share of
// the element's width the data spans (the rest holds end labels).
export function hover(el, count, onIndex, widthFrac = 1) {
  let last = null;
  const at = (clientX) => {
    const r = el.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / (r.width * widthFrac)));
    const i = Math.round(f * (count() - 1));
    if (i !== last) { last = i; onIndex(i); }
  };
  el.addEventListener('pointermove', (e) => at(e.clientX));
  el.addEventListener('pointerdown', (e) => at(e.clientX));
  el.addEventListener('pointerleave', () => { last = null; onIndex(null); });
}
export function tipLeft(xFrac, width) {
  return xFrac > 0.6 ? `left: calc(${(xFrac * 100).toFixed(2)}% - ${width + 16}px)` : `left: calc(${(xFrac * 100).toFixed(2)}% + 14px)`;
}

// Segmented control: buttons with data-value; calls onPick(value).
export function segmented(el, options, value, onPick) {
  el.innerHTML = options.map(([v, label]) => `<button type="button" data-value="${esc(v)}" aria-pressed="${v === value}">${esc(label)}</button>`).join('');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-value]'); if (!b) return;
    el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onPick(b.dataset.value);
  });
}
