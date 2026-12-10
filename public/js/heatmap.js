import { mountChrome, flagData, load, pct, heat, rgb, colors, pathD, segmented, esc } from './common.js';
import { sampleHeatmap, sampleHistory, HEAT_PERIODS } from '../shared/sample.js';

mountChrome('/heatmap');

const params = new URLSearchParams(location.search);
const state = { index: params.get('index') === 'dji' ? 'dji' : 'spx', period: '1D', sel: null, data: null, layout: null, history: {} };
const $ = (id) => document.getElementById(id);

segmented($('indices'), [['spx', 'S&P 500'], ['dji', 'Dow 30']], state.index, (v) => { state.index = v; state.sel = null; refresh(); });
segmented($('periods'), Object.keys(HEAT_PERIODS).map((k) => [k, k]), state.period, (v) => { state.period = v; refresh(); });
document.addEventListener('palettechange', render);
let narrow = matchMedia('(max-width: 700px)');
narrow.addEventListener('change', () => { state.layout = null; render(); });

async function refresh() {
  const { index, period } = state;
  const data = await load(`/api/heatmap?index=${index}&period=${period}`, () => sampleHeatmap(index, period));
  if (index !== state.index || period !== state.period) return;
  state.data = data; state.layout = null;
  flagData(data);
  render();
}

function squarify(vals, r) {
  const out = [];
  const worst = (row, side) => { const s = row.reduce((a, b) => a + b, 0); return Math.max(side * side * Math.max(...row) / (s * s), (s * s) / (side * side * Math.min(...row))); };
  const place = (row, r) => {
    const s = row.reduce((a, b) => a + b, 0);
    if (r.w >= r.h) { const cw = s / r.h; let y = r.y; row.forEach((a) => { const h = a / cw; out.push({ x: r.x, y, w: cw, h }); y += h; }); return { x: r.x + cw, y: r.y, w: r.w - cw, h: r.h }; }
    const rh = s / r.w; let x = r.x; row.forEach((a) => { const w = a / rh; out.push({ x, y: r.y, w, h: rh }); x += w; }); return { x: r.x, y: r.y + rh, w: r.w, h: r.h - rh };
  };
  const tot = vals.reduce((a, b) => a + b, 0); const areas = vals.map((v) => v / tot * r.w * r.h);
  let row = [], i = 0, rect = { ...r };
  while (i < areas.length) {
    const side = Math.min(rect.w, rect.h);
    if (!row.length || worst(row.concat(areas[i]), side) <= worst(row, side)) { row.push(areas[i]); i++; }
    else { rect = place(row, rect); row = []; }
  }
  if (row.length) place(row, rect);
  return out;
}

function sectorsOf(stocks) {
  const names = [...new Set(stocks.map((s) => s.sector))];
  return names.map((name) => {
    const members = stocks.filter((s) => s.sector === name).sort((a, b) => b.size - a.size);
    const w = members.reduce((a, s) => a + s.size, 0);
    return { name, members, w, change: members.reduce((a, s) => a + s.change * s.size, 0) / w };
  }).sort((a, b) => b.w - a.w);
}

function render() {
  const d = state.data; if (!d) return;
  const H = narrow.matches ? 1100 : 620;
  const secs = sectorsOf(d.stocks);
  if (!state.sel || !d.stocks.find((s) => s.sym === state.sel)) state.sel = secs[0].members[0].sym;
  const max = d.colorScale;
  $('title').textContent = (d.index === 'spx' ? 'S&P 500' : 'Dow Jones') + ' heat map';
  $('subtitle').textContent = (d.sizedBy === 'price' ? 'Tiles sized by share price (the Dow is price-weighted), ' : 'Tiles sized by market cap, grouped by sector, ') + 'colored by % change · ' + HEAT_PERIODS[d.period].label;
  $('foot').textContent = d.complete ? 'All components shown.' : 'Showing the largest companies. The live version shows all of them.';
  const idx = d.stocks.reduce((a, s) => a + s.change * s.weight, 0);
  const c = colors();
  $('idx-chg').textContent = pct(idx); $('idx-chg').style.color = idx >= 0 ? c.up : c.down;
  $('adv').textContent = d.stocks.filter((s) => s.change >= 0).length;
  $('dec').textContent = d.stocks.filter((s) => s.change < 0).length;
  $('legend').style.background = `linear-gradient(90deg, ${rgb(c.downStrong)}, rgb(43,50,60), ${rgb(c.upStrong)})`;
  $('leg-lo').textContent = '−' + max + '%'; $('leg-hi').textContent = '+' + max + '%';

  // tiles
  const secRects = squarify(secs.map((s) => s.w), { x: 0, y: 0, w: 1000, h: H });
  let html = '';
  const labels = [];
  secs.forEach((sec, i) => {
    const r = secRects[i]; const head = r.h > 70 && r.w > (narrow.matches ? 240 : 70) ? (narrow.matches ? 30 : 18) : 0;
    if (head) labels.push(`<div class="sec" style="left:${r.x / 10}%;top:${r.y / H * 100}%;width:${r.w / 10}%;height:${head / H * 100}%;line-height:${head * 0.1}cqw">${esc(sec.name)}</div>`);
    const rr = squarify(sec.members.map((s) => s.size), { x: r.x, y: r.y + head, w: r.w, h: r.h - head });
    sec.members.forEach((s, j) => {
      const t = rr[j]; const fs = Math.min(t.w / 4.2, t.h / 2.6, 30);
      const tip = `${s.sym} · ${s.name} · ${pct(s.change)}`;
      html += `<button type="button" class="t" data-sym="${esc(s.sym)}" aria-pressed="${s.sym === state.sel}" title="${esc(tip)}" aria-label="${esc(tip)}" style="left:${t.x / 10}%;top:${t.y / H * 100}%;width:${t.w / 10}%;height:${t.h / H * 100}%;font-size:${(fs * 0.1).toFixed(2)}cqw;background:${heat(s.change, max, [43, 50, 60])}">${fs >= 8 ? `<b>${esc(s.sym)}</b><span>${pct(s.change)}</span>` : ''}</button>`;
    });
  });
  $('heat').innerHTML = html + labels.join('');

  // sectors list
  const secMax = Math.max(...secs.map((s) => Math.abs(s.change))) || 1;
  $('sec-h').textContent = 'Sectors · ' + d.period;
  $('sectors').innerHTML = secs.slice().sort((a, b) => b.change - a.change).map((s) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) 64px;gap:10px;align-items:center;font-size:13px">
      <div style="position:relative;height:22px;background:#0E141C;overflow:hidden"><div style="position:absolute;left:0;top:0;bottom:0;width:${Math.abs(s.change) / secMax * 100}%;background:${heat(s.change, max, [43, 50, 60])}"></div><div style="position:relative;padding:2px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.name)}</div></div>
      <div class="mono" style="text-align:right;font-weight:600;color:${s.change >= 0 ? c.up : c.down}">${pct(s.change)}</div></div>`).join('');

  const sorted = d.stocks.slice().sort((a, b) => b.change - a.change);
  const mover = (s) => `<button type="button" data-sym="${esc(s.sym)}"><b>${esc(s.sym)}</b><span class="mono" style="color:${s.change >= 0 ? c.up : c.down}">${pct(s.change)}</span></button>`;
  $('gainers').innerHTML = sorted.slice(0, 5).map(mover).join('');
  $('losers').innerHTML = sorted.slice(-5).reverse().map(mover).join('');
  renderDetail();
}

async function renderDetail() {
  const d = state.data, s = d.stocks.find((x) => x.sym === state.sel), c = colors();
  const key = `${s.sym}|${d.period}`;
  if (!state.history[key]) {
    state.history[key] = 'loading';
    const h = await load(`/api/history?sym=${encodeURIComponent(s.sym)}&period=${d.period}&chg=${s.change.toFixed(3)}`, () => ({ series: sampleHistory(s.sym, d.period, s.change) }));
    state.history[key] = h.series;
    if (state.sel === s.sym) renderDetail();
    return;
  }
  const series = Array.isArray(state.history[key]) ? state.history[key] : null;
  let svg = '';
  if (series) {
    const n = series.length, lo = Math.min(0, ...series), hi = Math.max(0, ...series), span = (hi - lo) || 1;
    const line = pathD(series, (i) => (i / (n - 1)) * 200, (v) => 52 - ((v - lo) / span) * 48);
    const y0 = (52 - ((0 - lo) / span) * 48).toFixed(1);
    const col = s.change >= 0 ? c.up : c.down;
    svg = `<svg aria-hidden="true" viewBox="0 0 200 56" preserveAspectRatio="none" style="width:100%;height:72px;display:block;margin-top:12px"><path d="${line} L200 ${y0} L0 ${y0} Z" fill="${col}" fill-opacity=".14"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  $('detail').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><div style="font-size:22px;font-weight:700">${esc(s.sym)}</div><div class="mono" style="font-size:18px;font-weight:600;color:${s.change >= 0 ? c.up : c.down}">${pct(s.change)}</div></div>
    <div style="font-size:14px;color:var(--ink-2)">${esc(s.name)}</div>
    <div class="note">${esc(s.sector)} · ${(s.weight * 100).toFixed(1)}% of index</div>${svg}
    <div class="note" style="margin-top:6px">${HEAT_PERIODS[d.period].label} · click any tile to inspect it</div>`;
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sym]'); if (!b || !state.data) return;
  state.sel = b.dataset.sym;
  document.querySelectorAll('#heat .t').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.sym === state.sel)));
  renderDetail();
});

refresh();
