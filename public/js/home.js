import { mountChrome, flagData, load, num, pct, bps, heat, pathD, hover, tipLeft, segmented, niceStep, esc } from './common.js';
import { sampleMarkets, MARKET_PERIODS } from '../shared/sample.js';

mountChrome('/');

const state = { period: '1D', focus: null, hi: null, data: null };
const $ = (id) => document.getElementById(id);
const END = new Date();

segmented($('periods'), Object.keys(MARKET_PERIODS).map((k) => [k, k]), state.period, (p) => { state.period = p; state.hi = null; refresh(); });
document.addEventListener('palettechange', render);

async function refresh() {
  const period = state.period;
  const data = await load(`/api/markets?period=${period}`, () => sampleMarkets(period));
  if (period !== state.period) return;
  state.data = data;
  flagData(data);
  render();
}

const chg = (a) => (a.unit === 'bps' ? bps(a.change) : pct(a.change));
const level = (a) => a.prefix + num(a.level, a.decimals) + a.suffix;

function render() {
  const d = state.data; if (!d) return;
  const cfg = MARKET_PERIODS[d.period];
  const A = d.assets, charted = A.filter((a) => a.charted);
  const stocks = A.filter((a) => ['dji', 'spx', 'r3k'].includes(a.id));
  const avg = stocks.reduce((s, a) => s + a.change, 0) / stocks.length;
  $('headline').textContent = (avg > 0.25 ? 'Stocks are up ' : avg < -0.25 ? 'Stocks are down ' : 'Stocks are flat ') + cfg.label;
  const ranked = charted.slice().sort((a, b) => b.change - a.change);
  $('sub').textContent = `${ranked[0].name} leads at ${chg(ranked[0])} · ${ranked.at(-1).name} trails at ${chg(ranked.at(-1))}`;

  // tiles
  $('tiles').innerHTML = A.map((a) => {
    const lo = Math.min(...a.series), hi = Math.max(...a.series), span = (hi - lo) || 1, n = a.series.length;
    const spark = pathD(a.series, (i) => (i / (n - 1)) * 200, (v) => 58 - ((v - lo) / span) * 50);
    return `<button type="button" class="tile" data-id="${a.id}" aria-pressed="${state.focus === a.id}" style="background:${heat(a.change, a.colorScale)}" aria-label="${esc(a.name)} ${chg(a)}${a.charted ? ', highlight in chart' : ''}">
      <svg aria-hidden="true" viewBox="0 0 200 60" preserveAspectRatio="none"><path d="${spark} L200 60 L0 60 Z" fill="rgba(255,255,255,.10)"/><path d="${spark}" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
      <span class="top"><span class="name">${a.charted ? `<span class="key" style="background:${a.color}"></span>` : ''}${esc(a.name)}</span><span class="kind">${esc(a.kind)}</span></span>
      <span class="big"><span class="chg">${chg(a)}</span><span class="lvl">${level(a)}</span></span>
    </button>`;
  }).join('');

  renderChart(charted);

  // sectors
  $('sec-title').textContent = 'S&P 500 sectors · ' + d.period;
  $('sectors').innerHTML = d.sectors.map((s) => `<div class="sector" style="flex:${s.weight} 1 0;background:${heat(s.change, d.colorScale)}"><div>${esc(s.name)}</div><div>${pct(s.change)}</div></div>`).join('');
}

$('tiles').addEventListener('click', (e) => {
  const t = e.target.closest('.tile'); if (!t) return;
  state.focus = state.focus === t.dataset.id ? null : t.dataset.id;
  render();
});

function xLabel(i, n, period) {
  if (period === '1D') { const m = 570 + Math.round((i / (n - 1)) * 390); const h = Math.floor(m / 60); return ((h - 1) % 12 + 1) + ':' + String(m % 60).padStart(2, '0') + (h >= 12 ? ' PM' : ' AM') + ' ET'; }
  const start = period === 'YTD' ? new Date(END.getFullYear(), 0, 1).getTime() : END.getTime() - MARKET_PERIODS[period].days * 86400000;
  const dt = new Date(start + (END.getTime() - start) * i / (n - 1));
  const opts = period === '5Y' ? { month: 'short', year: 'numeric' } : period === '1Y' ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' };
  return dt.toLocaleDateString('en-US', opts);
}

function renderChart(S) {
  const d = state.data, n = S[0].series.length, el = $('h2h-chart');
  const focusAsset = d.assets.find((a) => a.id === state.focus);
  const focusOn = focusAsset && focusAsset.charted ? focusAsset.id : null;
  $('h2h').textContent = 'Head to head · ' + MARKET_PERIODS[d.period].label;
  $('h2h-hint').textContent = focusAsset && !focusAsset.charted
    ? focusAsset.name + (focusAsset.unit === 'bps' ? ' moves in basis points, so it isn’t plotted here' : ' swings too far to share this scale, so it isn’t plotted here')
    : focusOn ? 'Click the tile again to show all' : 'Click a tile above to spotlight it · hover to compare';
  let lo = Math.min(0, ...S.map((s) => Math.min(...s.series))), hi = Math.max(0, ...S.map((s) => Math.max(...s.series)));
  const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const W = 880, Y = (v) => 350 - ((v - lo) / (hi - lo)) * 340, X = (i) => (i / (n - 1)) * W;
  const step = niceStep(hi - lo, 5);
  const grid = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) if (Math.abs(v) > 1e-9) grid.push(v);
  // end labels, nudged apart
  const ends = S.map((s) => ({ s, y: Y(s.change) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 22) ends[i].y = ends[i - 1].y + 22;
  const over = ends.at(-1).y - 352; if (over > 0) ends.forEach((e) => { e.y -= over; });
  const lines = S.slice().sort((a, b) => (a.id === focusOn) - (b.id === focusOn)).map((s) => {
    const w = focusOn ? (s.id === focusOn ? 3.5 : 2) : 2.5, op = focusOn && s.id !== focusOn ? 0.18 : 1;
    return `<path class="ln" d="${pathD(s.series, X, Y)}" stroke="${s.color}" stroke-width="${w}" opacity="${op}"/>`;
  }).join('');
  const hiI = state.hi;
  let hoverSvg = '', hoverHtml = '';
  if (hiI !== null && hiI < n) {
    const hx = X(hiI);
    hoverSvg = `<line class="cross" x1="${hx}" x2="${hx}" y1="0" y2="360"/>`;
    hoverHtml = S.map((s) => `<div class="dot" style="left:${hx / 10}%;top:${Y(s.series[hiI]) / 3.6}%;background:${s.color}"></div>`).join('') +
      `<div class="tip" style="${tipLeft(hx / 1000, 220)}"><div class="muted">${xLabel(hiI, n, d.period)}</div>` +
      S.slice().sort((a, b) => b.series[hiI] - a.series[hiI]).map((s) => `<div class="row"><span class="sw" style="background:${s.color}"></span><span>${esc(s.name)}</span><span class="mono">${pct(s.series[hiI])}</span></div>`).join('') + '</div>';
  }
  el.innerHTML = `<svg aria-hidden="true" viewBox="0 0 1000 360" preserveAspectRatio="none">
      ${grid.map((v) => `<line class="grid" x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/>`).join('')}
      <line class="zero" x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/>${lines}${hoverSvg}</svg>
    ${grid.map((v) => `<div class="ylab" style="left:-44px;top:${Y(v) / 3.6}%">${v > 0 ? '+' : '−'}${Math.abs(v)}%</div>`).join('')}
    ${ends.map((e) => `<div class="endlab" style="top:${e.y / 3.6}%;color:${e.s.color};opacity:${focusOn && focusOn !== e.s.id ? 0.35 : 1}">${esc(e.s.name)} ${pct(e.s.change)}</div>`).join('')}
    ${hoverHtml}
    <table class="sr-only"><caption>% change over the period</caption><tbody>${S.map((s) => `<tr><th>${esc(s.name)}</th><td>${pct(s.change)}</td></tr>`).join('')}</tbody></table>`;
  $('x0').textContent = xLabel(0, n, d.period);
  $('x1').textContent = xLabel(n - 1, n, d.period);
}

hover($('h2h-chart'), () => (state.data ? state.data.assets[0].series.length : 1), (i) => { state.hi = i; if (state.data) renderChart(state.data.assets.filter((a) => a.charted)); }, 0.88);

refresh();
