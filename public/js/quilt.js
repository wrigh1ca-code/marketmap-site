import { mountChrome, flagData, load, segmented, esc } from './common.js';
import { sampleAnnualReturns } from '../shared/sample.js';

mountChrome('/asset-classes');

const state = { mode: 1, span: 15, col: null, pin: null, hov: null, crypto: true, data: null };
const $ = (id) => document.getElementById(id);
const BAL = { id: 'bal', name: '60/40 portfolio', abbr: '60/40', color: '#FFFFFF', ink: '#0B0D11', since: 1928 };

segmented($('modes'), [['1', 'Calendar year'], ['5', '5-yr rolling'], ['10', '10-yr rolling'], ['15', '15-yr rolling']], '1', (v) => { state.mode = +v; render(); });
segmented($('spans'), [['10', '10 yrs'], ['15', '15 yrs'], ['20', '20 yrs']], '15', (v) => { state.span = +v; state.col = null; render(); });
$('crypto').addEventListener('click', () => { state.crypto = !state.crypto; if (state.pin === 'btc') state.pin = null; render(); });

function classes() {
  const C = state.data.classes.filter((c) => state.crypto || c.id !== 'btc');
  const i = C.findIndex((c) => c.id === 'cash');
  return [...C.slice(0, i + 1), BAL, ...C.slice(i + 1)];
}
function annual(y, id) {
  const row = state.data.years[y]; if (!row) return undefined;
  if (id === 'bal') return row.usl === undefined ? undefined : 0.6 * row.usl + 0.2 * row.tsy + 0.2 * row.ig;
  return row[id];
}
function value(id, y, K) {
  let p = 1;
  for (let k = 0; k < K; k++) { const x = annual(y - k, id); if (x === undefined) return null; p *= 1 + x / 100; }
  return (Math.pow(p, 1 / K) - 1) * 100;
}
const fmt = (v) => (v > -0.05 ? '' : '−') + (Math.abs(v) >= 100 ? Math.round(Math.abs(v)).toLocaleString('en-US') : Math.abs(v).toFixed(1)) + '%';

function render() {
  const d = state.data; if (!d) return;
  const K = state.mode, END = d.lastYear, START = END - state.span + 1;
  const C = classes();
  const focus = state.pin || state.hov;
  const colY = state.col !== null ? state.col : END;

  $('lede').textContent = K === 1
    ? 'Each column is one calendar year, with the asset classes stacked from best return to worst. Follow one color across to see how it bounces around.'
    : `Each cell is the average annual return over the ${K} years ending that year. Longer windows smooth out the swings and show which asset classes have paid off over time.`;
  $('ex-year').textContent = colY + ' column';
  $('ex-text').textContent = K === 1 ? `= returns for calendar year ${colY} only` : `= average annual return, ${colY - K + 1}–${colY} (${K} years, compounded)`;
  $('unit').textContent = 'Best at top, worst at bottom. ' + (K === 1 ? 'Total return for each calendar year.' : `Annualized (compound) total return over each trailing ${K}-year window.`);
  $('crypto').textContent = state.crypto ? 'Bitcoin: shown' : 'Bitcoin: hidden';
  $('crypto').setAttribute('aria-pressed', String(state.crypto));
  Object.assign($('crypto').style, state.crypto ? { background: '#7C3AED', color: '#fff', borderColor: '#7C3AED' } : { background: 'transparent', color: 'var(--muted)', borderColor: 'var(--line-2)' });

  let tl = '';
  for (let y = END - 34; y <= END; y++) {
    const inWin = y <= colY && y > colY - K;
    tl += `<div class="${inWin ? 'in' : ''}">${y % 5 === 0 || (inWin && (y === colY || y === colY - K + 1)) ? "'" + String(y).slice(2) : ''}</div>`;
  }
  $('timeline').innerHTML = tl;

  $('keys').innerHTML = C.map((c) => `<button type="button" data-id="${c.id}" aria-pressed="${state.pin === c.id}"><span class="sw" style="background:${c.color}"></span>${esc(c.name)}</button>`).join('');

  let html = '';
  for (let y = START; y <= END; y++) {
    const all = C.map((c) => ({ c, v: value(c.id, y, K) }));
    const cells = all.filter((a) => a.v !== null).sort((a, b) => b.v - a.v).concat(all.filter((a) => a.v === null));
    html += `<div class="qcol" data-year="${y}" role="list" aria-label="${y}"><div class="qhead${y === colY ? ' on' : ''}">${y}</div>` +
      cells.map(({ c, v }) => {
        const dim = focus && focus !== c.id ? 'opacity:.16;' : '';
        return v === null
          ? `<div class="qcell na" role="listitem" data-id="${c.id}" style="${dim}box-shadow:inset 0 0 0 1px ${c.color}"><span class="a">${c.abbr}</span><span class="v">n/a</span></div>`
          : `<div class="qcell" role="listitem" data-id="${c.id}" style="${dim}background:${c.color};color:${c.ink}${c.id === 'bal' ? ';box-shadow:inset 0 0 0 1px #0B0D11' : ''}"><span class="a">${c.abbr}</span><span class="v">${fmt(v)}</span></div>`;
      }).join('') + '</div>';
  }
  const q = $('quilt');
  q.style.minWidth = state.span * 59 + 'px';
  q.innerHTML = html;
}

$('keys').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; state.pin = state.pin === b.dataset.id ? null : b.dataset.id; render(); });
$('quilt').addEventListener('pointerover', (e) => {
  const col = e.target.closest('.qcol'); const cell = e.target.closest('.qcell');
  const y = col ? +col.dataset.year : null, id = cell ? cell.dataset.id : null;
  if (y !== state.col || id !== state.hov) { state.col = y; state.hov = id; render(); }
});
$('quilt').addEventListener('pointerleave', () => { state.col = null; state.hov = null; render(); });

(async () => {
  state.data = await load('/api/annual-returns', () => sampleAnnualReturns());
  flagData(state.data);
  render();
})();
