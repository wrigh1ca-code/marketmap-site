import { mountChrome, flagData, load, money, pathD, hover, tipLeft, segmented, niceStep, esc } from './common.js';
import { sampleAnnualReturns, rng } from '../shared/sample.js';

mountChrome('/simulator');

const $ = (id) => document.getElementById(id);
const COL = ['#338CED', '#E76624'], FILL = ['rgba(51,140,237,.20)', 'rgba(231,102,36,.20)'], NAMES = ['Portfolio A', 'Portfolio B'];
const GROWTH = ['usl', 'uss', 'intl', 'em', 'reit', 'btc', 'cmdty', 'hy'];
const PRESETS = [['All stocks', { usl: 70, uss: 30 }], ['80/20', { usl: 60, uss: 20, tsy: 10, ig: 10 }], ['60/40', { usl: 60, tsy: 20, ig: 20 }], ['Cautious', { usl: 30, tsy: 25, ig: 25, cash: 20 }]];
const SIMS = 400, MC_INFLATION = 2.5;

const state = {
  mode: 'hist', real: true, contrib: 10000, growth: 3, years: 30, extras: {},
  w: [{ usl: 50, uss: 30, tsy: 10, ig: 10 }, { usl: 60, tsy: 20, ig: 20 }],
  fh: null, sh: null, data: null, out: null
};

segmented($('modes'), [['hist', 'History'], ['mc', 'Simulated futures']], 'hist', (v) => { state.mode = v; state.fh = state.sh = null; schedule(); });
segmented($('dollars'), [['real', 'Today’s dollars'], ['nominal', 'Raw dollars']], 'real', (v) => { state.real = v === 'real'; schedule(); });

const INPUTS = [
  { key: 'contrib', label: 'Yearly contribution', min: 1000, max: 50000, step: 500, fmt: (v) => '$' + v.toLocaleString('en-US') },
  { key: 'growth', label: 'Raise it each year by', min: 0, max: 10, step: 0.5, fmt: (v) => v + '%' },
  { key: 'years', label: 'Years of saving', min: 5, max: 45, step: 1, fmt: (v) => v + ' years' }
];
$('inputs').innerHTML = INPUTS.map((i) => `<div class="field"><div class="lab"><label for="in-${i.key}">${i.label}</label><b id="out-${i.key}">${i.fmt(state[i.key])}</b></div>
  <input type="range" id="in-${i.key}" min="${i.min}" max="${i.max}" step="${i.step}" value="${state[i.key]}"></div>`).join('');
INPUTS.forEach((i) => $('in-' + i.key).addEventListener('input', (e) => {
  state[i.key] = +e.target.value; $('out-' + i.key).textContent = i.fmt(state[i.key]);
  if (i.key === 'years') state.fh = state.sh = null;
  schedule();
}));

const active = () => state.data.classes.filter((a) => a.core || state.extras[a.id]);

function buildExtras() {
  $('extras').innerHTML = state.data.classes.filter((a) => !a.core).map((a) => `<label class="check"><input type="checkbox" data-id="${a.id}"${state.extras[a.id] ? ' checked' : ''}><span>${esc(a.name)}</span><span class="muted">· data from ${a.since}</span></label>`).join('');
  $('extras').addEventListener('change', (e) => { const id = e.target.dataset.id; if (!id) return; state.extras[id] = e.target.checked; buildPorts(); schedule(); });
}

function buildPorts() {
  $('ports').innerHTML = [0, 1].map((k) => `<section class="panel" style="display:flex;flex-direction:column;gap:10px;border-top:3px solid ${COL[k]}" data-k="${k}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 class="section" style="font-size:16px;display:flex;align-items:center;gap:8px"><span style="width:12px;height:12px;background:${COL[k]}"></span>${NAMES[k]}</h2><span class="total" data-total></span></div>
    <div style="display:flex;flex-wrap:wrap;gap:4px">${PRESETS.map(([l], i) => `<button type="button" class="chip" data-preset="${i}">${l}</button>`).join('')}<button type="button" class="chip" data-fix hidden style="border-color:var(--amber);color:var(--amber);font-weight:600">Make it 100%</button></div>
    ${active().map((a) => `<div class="wrow"><label for="w${k}-${a.id}">${esc(a.name)}</label><input type="range" id="w${k}-${a.id}" data-id="${a.id}" min="0" max="100" step="5" value="${state.w[k][a.id] || 0}"><output for="w${k}-${a.id}">${state.w[k][a.id] || 0}%</output></div>`).join('')}
    <div class="mixbar" data-bar aria-hidden="true"></div></section>`).join('');
  syncPorts();
}

function syncPorts() {
  const A = active();
  document.querySelectorAll('#ports section').forEach((sec) => {
    const k = +sec.dataset.k, w = state.w[k];
    const tot = A.reduce((s, a) => s + (w[a.id] || 0), 0);
    const t = sec.querySelector('[data-total]'); t.textContent = 'Total ' + tot + '%'; t.classList.toggle('off', tot !== 100);
    sec.querySelector('[data-fix]').hidden = tot === 100 || tot === 0;
    sec.querySelectorAll('input[type=range]').forEach((inp) => { const v = w[inp.dataset.id] || 0; if (+inp.value !== v) inp.value = v; inp.nextElementSibling.textContent = v + '%'; });
    sec.querySelector('[data-bar]').innerHTML = A.filter((a) => (w[a.id] || 0) > 0).map((a) => `<div style="flex:${w[a.id]} 1 0;background:${a.color}"></div>`).join('');
  });
}

$('ports').addEventListener('input', (e) => {
  const sec = e.target.closest('section'); if (!sec || !e.target.dataset.id) return;
  state.w[+sec.dataset.k] = { ...state.w[+sec.dataset.k], [e.target.dataset.id]: +e.target.value };
  syncPorts(); schedule();
});
$('ports').addEventListener('click', (e) => {
  const sec = e.target.closest('section'); if (!sec) return; const k = +sec.dataset.k;
  const p = e.target.closest('[data-preset]');
  if (p) { state.w[k] = { ...PRESETS[+p.dataset.preset][1] }; syncPorts(); schedule(); return; }
  if (e.target.closest('[data-fix]')) {
    const A = active(), w = state.w[k], tot = A.reduce((s, a) => s + (w[a.id] || 0), 0); if (!tot) return;
    const nw = {}; let s = 0, big = null;
    A.forEach((a) => { const v = Math.round((w[a.id] || 0) / tot * 20) * 5; nw[a.id] = v; s += v; if (!big || v > nw[big]) big = a.id; });
    nw[big] += 100 - s; state.w[k] = nw; syncPorts(); schedule();
  }
});

let queued = false;
function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; compute(); renderResults(); }); }

const pctl = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))];

function compute() {
  const A = active(), N = state.years, isHist = state.mode === 'hist';
  const ports = state.w.map((w) => { const t = A.reduce((s, a) => s + (w[a.id] || 0), 0); return { t, f: A.filter((a) => (w[a.id] || 0) > 0).map((a) => ({ id: a.id, f: w[a.id] / t })) }; });
  const contribs = Array.from({ length: N }, (_, t) => state.contrib * Math.pow(1 + state.growth / 100, t));
  const used = A.filter((a) => (state.w[0][a.id] || 0) > 0 || (state.w[1][a.id] || 0) > 0);
  const limiter = used.reduce((m, a) => (a.since > m.since ? a : m), { since: state.data.firstYear, name: '' });
  const first = limiter.since, lastStart = state.data.lastYear - N + 1;
  const run = (getRow) => ports.map((p) => {
    let bal = 0; const s = new Array(N);
    for (let t = 0; t < N; t++) {
      const r = getRow(t);
      let pr = 0; for (const x of p.f) pr += x.f * r[x.id];
      if (state.real) pr = ((1 + pr / 100) / (1 + r.inflation / 100) - 1) * 100;
      bal = (bal + contribs[t]) * (1 + pr / 100); s[t] = bal;
    }
    return s;
  });
  const paths = [[], []], starts = [];
  const okWeights = ports[0].t > 0 && ports[1].t > 0;
  if (okWeights && isHist && lastStart >= first) {
    for (let s0 = first; s0 <= lastStart; s0++) { starts.push(s0); run((t) => state.data.years[s0 + t]).forEach((s, k) => paths[k].push(s)); }
  } else if (okWeights && !isHist) {
    for (let i = 0; i < SIMS; i++) {
      const r = rng('mc' + i);
      run(() => {
        const m = r.gauss(), row = { inflation: MC_INFLATION };
        for (const a of A) { const { mean, stdev, marketBeta: b } = a.assumption; row[a.id] = Math.max(-75, mean + stdev * (b * m + Math.sqrt(1 - b * b) * r.gauss())); }
        return row;
      }).forEach((s, k) => paths[k].push(s));
    }
  }
  const ok = paths[0].length > 0;
  const lo = isHist ? 0 : 0.1, hi = isHist ? 1 : 0.9;
  const bands = ok ? [0, 1].map((k) => {
    const b = { lo: [], md: [], hi: [] };
    for (let t = 0; t < N; t++) { const col = paths[k].map((s) => s[t]).sort((x, y) => x - y); b.lo.push(pctl(col, lo)); b.md.push(pctl(col, 0.5)); b.hi.push(pctl(col, hi)); }
    return b;
  }) : null;
  const ends = paths.map((ps) => ps.map((s) => s[N - 1]));
  state.out = { ok, okWeights, isHist, N, ports, contribs, limiter, first, starts, ends, bands, lo, hi };
}

function renderResults() {
  const o = state.out, el = $('results');
  $('savings-note').textContent = `Money goes in at the start of each year and grows ${state.growth}% a year. ` + (state.real ? 'Today’s dollars: amounts and results are adjusted for inflation.' : 'Raw dollars: no inflation adjustment.');
  const method = `<div class="note" style="line-height:1.6">${o.isHist ? `History mode replays every ${o.N}-year stretch of past returns. ` : `Simulated futures draws ${SIMS} random paths from each asset’s long-run average return and volatility, with ${MC_INFLATION}% inflation. `}Both portfolios rebalance to their mix every year. No fees or taxes.${state.data.sample ? ' <b style="color:var(--amber)">Returns are sample data until real figures are loaded.</b>' : ''}</div>`;
  const cta = `<a class="cta" href="https://wrigh1ca-code.github.io/retirement-calculator/" target="_blank" rel="noopener" style="padding:22px 24px"><div><h3>This shows the mix. Want the whole plan?</h3><p>Your savings, Social Security, pensions and other income in one plan, with how much income you can expect and what closes any gap.</p></div><span class="go">Open the Retirement Planner ↗</span></a>`;
  if (!o.ok) {
    el.innerHTML = `<div class="warn">${!o.okWeights ? 'Give each portfolio at least one asset to see results.' : `Not enough history: with ${esc(o.limiter.name)} in the mix, data starts in ${o.first}, which can’t cover a ${o.N}-year plan. Shorten the years, remove ${esc(o.limiter.name)}, or switch to Simulated futures.`}</div>${method}${cta}`;
    return;
  }
  const sorted = o.ends.map((e) => e.slice().sort((a, b) => a - b));
  const mix = (p) => { const g = Math.round(p.f.filter((x) => GROWTH.includes(x.id)).reduce((s, x) => s + x.f, 0) * 100); return `${g}% growth / ${100 - g}% defensive`; };
  const wins = o.ends[0].filter((v, i) => v > o.ends[1][i]).length;
  el.innerHTML = `<div class="cards">${[0, 1].map((k) => `<div class="card" style="background:${COL[k]}">
      <div style="font-size:13px;font-weight:600">${NAMES[k]} · ${mix(o.ports[k])}</div>
      <div class="med">${money(pctl(sorted[k], 0.5))}</div><div style="font-size:13px">${o.isHist ? 'typical (median) ending value' : 'median ending value'}</div>
      <div class="pair"><div>${o.isHist ? 'Worst start' : 'Unlucky (10th pct)'}<b>${money(pctl(sorted[k], o.lo))}</b></div><div>${o.isHist ? 'Best start' : 'Lucky (90th pct)'}<b>${money(pctl(sorted[k], o.hi))}</b></div></div></div>`).join('')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px 24px;font-size:14px;color:var(--ink-2)"><span>You put in <b class="mono" style="color:var(--ink)">${money(o.contribs.reduce((a, b) => a + b, 0))}</b></span>
      <span>${o.isHist ? `Portfolio A finished ahead in ${wins} of ${o.ends[0].length} start years.` : `Portfolio A finished ahead in ${Math.round(wins / o.ends[0].length * 100)}% of ${SIMS} simulated futures.`}</span></div>
    <div class="panel"><div class="panel-head"><h2 class="section">Growth, year by year</h2><div class="note">${o.isHist ? 'Line = median · shaded = best to worst start year' : 'Line = median · shaded = 10th to 90th percentile'}</div></div>
      <div class="chart" id="fan" style="height:300px;margin-left:56px"></div><div class="xlabs" style="margin-left:56px"><span>Year 1</span><span>Year ${o.N}</span></div></div>
    ${o.isHist ? `<div class="panel"><div class="panel-head"><h2 class="section">Ending value by start year</h2><div class="note">Each point is one ${o.N}-year plan · history from ${o.first}${o.limiter.since > state.data.firstYear ? ` (limited by ${esc(o.limiter.name)})` : ''}</div></div>
      <div class="chart" id="starts" style="height:220px;margin-left:56px"></div><div class="xlabs" style="margin-left:56px"><span>Started ${o.starts[0]}</span><span>Started ${o.starts.at(-1)}</span></div></div>` : ''}
    ${method}${cta}`;
  drawFan();
  hover($('fan'), () => state.out.N, (i) => { state.fh = i; drawFan(); });
  if (o.isHist) { drawStarts(); hover($('starts'), () => state.out.starts.length, (i) => { state.sh = i; drawStarts(); }); }
}

function yAxis(max, H, Y) {
  const step = niceStep(max), out = [];
  for (let v = step; v < max; v += step) out.push(v);
  return { lines: out.map((v) => `<line class="grid" x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}"/>`).join(''), labels: out.map((v) => `<div class="ylab" style="left:-56px;width:50px;text-align:right;top:${Y(v) / H * 100}%">${money(v)}</div>`).join('') };
}

function drawFan() {
  const o = state.out, el = $('fan'); if (!el) return;
  const N = o.N, H = 300, max = Math.max(...o.bands.map((b) => Math.max(...b.hi))) * 1.05 || 1;
  const X = (t) => (N > 1 ? t / (N - 1) : 0) * 1000, Y = (v) => H - 4 - (v / max) * (H - 10);
  const ax = yAxis(max, H, Y);
  const fans = o.bands.map((b, k) => `<path d="${pathD(b.hi, X, Y)} L${b.lo.map((v, t) => X(t).toFixed(1) + ' ' + Y(v).toFixed(1)).reverse().join(' L')} Z" fill="${FILL[k]}"/><path class="ln" d="${pathD(b.md, X, Y)}" stroke="${COL[k]}" stroke-width="2.5"/>`).join('');
  let tip = '', cross = '';
  if (state.fh !== null && state.fh < N) {
    const t = state.fh; cross = `<line class="cross" x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}"/>`;
    tip = `<div class="tip" style="width:240px;${tipLeft(X(t) / 1000, 240)}"><div class="muted">Year ${t + 1} · put in so far ${money(o.contribs.slice(0, t + 1).reduce((a, b) => a + b, 0))}</div>` +
      [0, 1].map((k) => `<div class="row"><span class="sw" style="background:${COL[k]}"></span><span>${NAMES[k]}</span><span class="mono">${money(o.bands[k].md[t])}</span></div><div class="muted" style="padding-left:16px;font-size:11px">${o.isHist ? 'range' : '10th–90th'} ${money(o.bands[k].lo[t])} – ${money(o.bands[k].hi[t])}</div>`).join('') + '</div>';
  }
  el.innerHTML = `<svg aria-hidden="true" viewBox="0 0 1000 ${H}" preserveAspectRatio="none">${ax.lines}${fans}${cross}</svg>${ax.labels}${tip}`;
}

function drawStarts() {
  const o = state.out, el = $('starts'); if (!el) return;
  const M = o.starts.length, H = 220, max = Math.max(...o.ends[0], ...o.ends[1]) * 1.05 || 1;
  const X = (i) => (M > 1 ? i / (M - 1) : 0.5) * 1000, Y = (v) => H - 4 - (v / max) * (H - 10);
  const ax = yAxis(max, H, Y);
  let tip = '', cross = '';
  if (state.sh !== null && state.sh < M) {
    const i = state.sh; cross = `<line class="cross" x1="${X(i)}" x2="${X(i)}" y1="0" y2="${H}"/>`;
    tip = `<div class="tip" style="${tipLeft(X(i) / 1000, 220)}"><div class="muted">Saved ${o.starts[i]}–${o.starts[i] + o.N - 1}</div>` +
      [0, 1].map((k) => `<div class="row"><span class="sw" style="background:${COL[k]}"></span><span>${NAMES[k]}</span><span class="mono">${money(o.ends[k][i])}</span></div>`).join('') + '</div>';
  }
  el.innerHTML = `<svg aria-hidden="true" viewBox="0 0 1000 ${H}" preserveAspectRatio="none">${ax.lines}${[0, 1].map((k) => `<path class="ln" d="${pathD(o.ends[k], X, Y)}" stroke="${COL[k]}" stroke-width="2"/>`).join('')}${cross}</svg>${ax.labels}${tip}`;
}

(async () => {
  state.data = await load('/api/annual-returns', () => sampleAnnualReturns());
  flagData(state.data);
  buildExtras(); buildPorts(); compute(); renderResults();
})();
