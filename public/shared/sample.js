// Sample (made-up) market data. Used by the API until a real data provider is connected,
// and by the pages as a fallback when the API can't be reached. Deterministic: the same
// inputs always give the same numbers. Nothing here is real market data.

export function rng(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, gauss: () => { const u = next() || 1e-9, v = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); } };
}

function walk(r, n, target, scale) {
  const w = [0];
  for (let i = 1; i < n; i++) w.push(w[i - 1] + r.gauss());
  const last = w[n - 1];
  return w.map((v, i) => (v - last * i / (n - 1)) * scale + target * i / (n - 1));
}

// ---------------------------------------------------------------- home page: nine indicators
export const MARKET_PERIODS = {
  '1D': { sd: 0.9, mu: 0.05, n: 79, label: 'today', max: 2.5, days: 0 },
  '1W': { sd: 2, mu: 0.2, n: 35, label: 'this week', max: 5, days: 7 },
  '1M': { sd: 4, mu: 0.8, n: 22, label: 'this month', max: 10, days: 30 },
  'YTD': { sd: 11, mu: 9, n: 48, label: 'year to date', max: 30, days: 343 },
  '1Y': { sd: 12, mu: 10, n: 52, label: 'over the past year', max: 30, days: 365 },
  '5Y': { sd: 35, mu: 65, n: 60, label: 'over five years', max: 150, days: 1826 }
};

export const INDICATORS = [
  { id: 'dji', name: 'Dow Jones', kind: 'Index', level: 47850.12, decimals: 2, color: '#338CED', charted: true, vol: 0.95, corr: 1 },
  { id: 'spx', name: 'S&P 500', kind: 'Index', level: 6842.37, decimals: 2, color: '#E76624', charted: true, vol: 1.05, corr: 1 },
  { id: 'r3k', name: 'Russell 3000', kind: 'Index', level: 3891.55, decimals: 2, color: '#00A888', charted: true, vol: 1.1, corr: 1 },
  { id: 'tsy10', name: '10-Yr Treasury', kind: 'Yield', level: 4.12, decimals: 2, suffix: '%', unit: 'bps', charted: false },
  { id: 'dxy', name: 'US Dollar', kind: 'DXY index', level: 99.42, decimals: 2, color: '#9887EF', charted: true },
  { id: 'vix', name: 'VIX', kind: 'Volatility', level: 16.84, decimals: 2, charted: false },
  { id: 'gold', name: 'Gold', kind: '$/oz', level: 4182.4, decimals: 1, prefix: '$', color: '#D28E05', charted: true, vol: 1.1, corr: -0.1 },
  { id: 'oil', name: 'Oil', kind: 'WTI · $/bbl', level: 62.48, decimals: 2, prefix: '$', color: '#E24D8B', charted: true, vol: 2, corr: 0.3 },
  { id: 'btc', name: 'Bitcoin', kind: 'USD', level: 91240, decimals: 0, prefix: '$', color: '#0AAC23', charted: true, vol: 3, corr: 0.5 }
];

const SECTOR_WEIGHTS = [['Technology', 33], ['Financials', 13], ['Comm. Services', 10], ['Consumer Disc.', 10], ['Health Care', 9], ['Industrials', 8], ['Staples', 5], ['Energy', 3], ['Utilities', 2.5], ['Materials', 2], ['Real Estate', 2]];

export function sampleMarkets(period) {
  const cfg = MARKET_PERIODS[period] || MARKET_PERIODS['1D'];
  const n = cfg.n;
  const TSY = { '1D': [0, 5, 8], '1W': [1, 12, 20], '1M': [3, 22, 35], 'YTD': [-20, 40, 60], '1Y': [-25, 45, 60], '5Y': [250, 60, 300] }[period] || [0, 5, 8];
  const VIX = { '1D': [0, 6], '1W': [-1, 12], '1M': [-3, 20], 'YTD': [-8, 25], '1Y': [-10, 30], '5Y': [-15, 30] }[period] || [0, 6];
  const mf = rng('mkt' + period).gauss();
  const assets = INDICATORS.map((a) => {
    const r = rng(a.id + period);
    let chg, sd, max;
    if (a.id === 'tsy10') { chg = TSY[0] + TSY[1] * (0.4 * mf + 0.65 * r.gauss()); sd = TSY[1]; max = TSY[2]; }
    else if (a.id === 'vix') { chg = VIX[0] + VIX[1] * (-0.85 * mf + 0.65 * r.gauss()); sd = VIX[1]; max = VIX[1] * 1.6; }
    else if (a.id === 'dxy') { sd = cfg.sd * 0.4; chg = sd * (-0.2 * mf + 0.65 * r.gauss()); max = cfg.max * 0.5; }
    else { sd = cfg.sd * a.vol; chg = cfg.mu * (a.corr > 0.5 ? 1 : 0.6) + sd * (0.75 * a.corr * mf + 0.65 * r.gauss()); max = cfg.max; }
    return {
      id: a.id, name: a.name, kind: a.kind, level: a.level, decimals: a.decimals, prefix: a.prefix || '', suffix: a.suffix || '',
      unit: a.unit || 'pct', change: chg, colorScale: max, color: a.color || null, charted: !!a.charted,
      series: walk(r, n, chg, sd * 0.35)
    };
  });
  const sectors = SECTOR_WEIGHTS.map(([name, weight]) => ({ name, weight, change: cfg.mu + cfg.sd * (0.6 * mf + 0.6 * rng('sec' + name + period).gauss()) }));
  return { period, points: n, colorScale: cfg.max, assets, sectors };
}

// ---------------------------------------------------------------- heat maps
export const HEAT_PERIODS = {
  '1D': { sd: 1.1, mu: 0.05, max: 3, n: 78, label: 'Today' },
  '5D': { sd: 2.4, mu: 0.2, max: 6, n: 40, label: 'Past 5 days' },
  '1M': { sd: 5, mu: 0.9, max: 10, n: 22, label: 'Past month' },
  '1Y': { sd: 18, mu: 11, max: 40, n: 52, label: 'Past year' },
  '10Y': { sd: 140, mu: 210, max: 400, n: 60, label: 'Past 10 years' }
};

const DJIA = [['GS','Goldman Sachs','Financials',812],['CAT','Caterpillar','Industrials',598],['MSFT','Microsoft','Technology',486],['HD','Home Depot','Consumer Discretionary',382],['SHW','Sherwin-Williams','Materials',352],['V','Visa','Financials',344],['AXP','American Express','Financials',336],['UNH','UnitedHealth','Health Care',328],['MCD',"McDonald's",'Consumer Discretionary',304],['AMGN','Amgen','Health Care',298],['JPM','JPMorgan Chase','Financials',302],['IBM','IBM','Technology',292],['TRV','Travelers','Financials',274],['AAPL','Apple','Technology',272],['CRM','Salesforce','Technology',244],['AMZN','Amazon','Consumer Discretionary',228],['BA','Boeing','Industrials',218],['HON','Honeywell','Industrials',208],['JNJ','Johnson & Johnson','Health Care',204],['NVDA','Nvidia','Technology',182],['MMM','3M','Industrials',162],['CVX','Chevron','Energy',156],['PG','Procter & Gamble','Consumer Staples',150],['DIS','Disney','Communication Services',112],['WMT','Walmart','Consumer Staples',104],['MRK','Merck','Health Care',86],['CSCO','Cisco','Technology',72],['KO','Coca-Cola','Consumer Staples',70],['NKE','Nike','Consumer Discretionary',64],['VZ','Verizon','Communication Services',41]];

const SPX = [['NVDA','Nvidia','Technology',4500],['AAPL','Apple','Technology',3800],['MSFT','Microsoft','Technology',3700],['AVGO','Broadcom','Technology',1600],['ORCL','Oracle','Technology',700],['PLTR','Palantir','Technology',400],['AMD','AMD','Technology',350],['CSCO','Cisco','Technology',270],['IBM','IBM','Technology',260],['CRM','Salesforce','Technology',250],['MU','Micron','Technology',200],['NOW','ServiceNow','Technology',180],['INTU','Intuit','Technology',180],['QCOM','Qualcomm','Technology',180],['INTC','Intel','Technology',180],['TXN','Texas Instruments','Technology',170],['AMAT','Applied Materials','Technology',170],['ADBE','Adobe','Technology',150],
  ['GOOGL','Alphabet','Communication Services',3000],['META','Meta Platforms','Communication Services',1800],['NFLX','Netflix','Communication Services',450],['TMUS','T-Mobile US','Communication Services',260],['DIS','Disney','Communication Services',200],['T','AT&T','Communication Services',190],['VZ','Verizon','Communication Services',170],
  ['AMZN','Amazon','Consumer Discretionary',2400],['TSLA','Tesla','Consumer Discretionary',1400],['HD','Home Depot','Consumer Discretionary',380],['MCD',"McDonald's",'Consumer Discretionary',220],['BKNG','Booking','Consumer Discretionary',170],['TJX','TJX','Consumer Discretionary',150],['LOW',"Lowe's",'Consumer Discretionary',140],['NKE','Nike','Consumer Discretionary',100],['SBUX','Starbucks','Consumer Discretionary',100],
  ['BRK.B','Berkshire Hathaway','Financials',1050],['JPM','JPMorgan Chase','Financials',850],['V','Visa','Financials',680],['MA','Mastercard','Financials',530],['BAC','Bank of America','Financials',350],['WFC','Wells Fargo','Financials',270],['GS','Goldman Sachs','Financials',250],['MS','Morgan Stanley','Financials',230],['AXP','American Express','Financials',220],['C','Citigroup','Financials',180],['SCHW','Charles Schwab','Financials',170],['BLK','BlackRock','Financials',170],
  ['LLY','Eli Lilly','Health Care',900],['JNJ','Johnson & Johnson','Health Care',450],['ABBV','AbbVie','Health Care',380],['UNH','UnitedHealth','Health Care',300],['MRK','Merck','Health Care',230],['ABT','Abbott','Health Care',220],['TMO','Thermo Fisher','Health Care',200],['ISRG','Intuitive Surgical','Health Care',190],['AMGN','Amgen','Health Care',170],['PFE','Pfizer','Health Care',140],
  ['GE','GE Aerospace','Industrials',320],['CAT','Caterpillar','Industrials',280],['RTX','RTX','Industrials',220],['UBER','Uber','Industrials',190],['BA','Boeing','Industrials',160],['HON','Honeywell','Industrials',140],['UNP','Union Pacific','Industrials',140],['DE','Deere','Industrials',130],
  ['WMT','Walmart','Consumer Staples',830],['COST','Costco','Consumer Staples',420],['PG','Procter & Gamble','Consumer Staples',360],['KO','Coca-Cola','Consumer Staples',300],['PM','Philip Morris','Consumer Staples',260],['PEP','PepsiCo','Consumer Staples',200],
  ['XOM','Exxon Mobil','Energy',480],['CVX','Chevron','Energy',300],['COP','ConocoPhillips','Energy',120],
  ['LIN','Linde','Materials',210],['SHW','Sherwin-Williams','Materials',85],['ECL','Ecolab','Materials',75],
  ['NEE','NextEra Energy','Utilities',160],['SO','Southern Co.','Utilities',100],['DUK','Duke Energy','Utilities',95],
  ['PLD','Prologis','Real Estate',100],['WELL','Welltower','Real Estate',100],['AMT','American Tower','Real Estate',90]];

export function sampleHeatmap(index, period) {
  const cfg = HEAT_PERIODS[period] || HEAT_PERIODS['1D'];
  const raw = index === 'dji' ? DJIA : SPX;
  const total = raw.reduce((a, r) => a + r[3], 0);
  const mf = rng('m' + period).gauss();
  const stocks = raw.map(([sym, name, sector, size]) => {
    const sf = rng('s' + sector + period).gauss(), id = rng(sym + period).gauss();
    let change = cfg.mu + cfg.sd * (0.55 * mf + 0.45 * sf + 0.7 * id);
    if (change < -85) change = -85 + Math.abs(id);
    return { sym, name, sector, size, weight: size / total, change };
  });
  return { index, period, colorScale: cfg.max, sizedBy: index === 'dji' ? 'price' : 'marketCap', complete: index === 'dji', stocks };
}

export function sampleHistory(sym, period, change) {
  const cfg = HEAT_PERIODS[period] || HEAT_PERIODS['1D'];
  return walk(rng('p' + sym + period), cfg.n, change, cfg.sd * 0.3);
}

// ---------------------------------------------------------------- annual returns, 1928–2025
export const ASSET_CLASSES = [
  { id: 'usl', name: 'US large cap', abbr: 'US LARGE', color: '#2F6FDB', ink: '#FFFFFF', since: 1928, mu: 10, sd: 19, b: 0.95, group: 'stocks', core: true },
  { id: 'uss', name: 'US small cap', abbr: 'US SMALL', color: '#8DBBF7', ink: '#0B0D11', since: 1928, mu: 12, sd: 27, b: 0.9, group: 'stocks', core: true },
  { id: 'intl', name: 'Intl developed', abbr: 'INTL DEV', color: '#177E7A', ink: '#FFFFFF', since: 1970, mu: 8, sd: 19, b: 0.8, group: 'stocks' },
  { id: 'em', name: 'Emerging markets', abbr: 'EMERG', color: '#7ED9CB', ink: '#0B0D11', since: 1988, mu: 9, sd: 26, b: 0.8, group: 'stocks' },
  { id: 'reit', name: 'Real estate (REITs)', abbr: 'REITS', color: '#C2410C', ink: '#FFFFFF', since: 1972, mu: 9.5, sd: 19, b: 0.8, group: 'real' },
  { id: 'hy', name: 'High-yield bonds', abbr: 'HIGH YLD', color: '#9BD88C', ink: '#0B0D11', since: 1980, mu: 7, sd: 9, b: 0.55, group: 'bonds' },
  { id: 'ig', name: 'IG corporates', abbr: 'IG CORP', color: '#4FA35C', ink: '#0B0D11', since: 1928, mu: 5.8, sd: 8, b: 0.3, group: 'bonds', core: true },
  { id: 'tsy', name: 'US Treasuries', abbr: 'TREASURY', color: '#1F6B2E', ink: '#FFFFFF', since: 1928, mu: 4.8, sd: 7, b: -0.25, group: 'bonds', core: true },
  { id: 'cmdty', name: 'Commodities', abbr: 'CMDTY', color: '#F59E0B', ink: '#0B0D11', since: 1970, mu: 4, sd: 20, b: 0.4, group: 'real' },
  { id: 'gold', name: 'Gold', abbr: 'GOLD', color: '#F6D776', ink: '#0B0D11', since: 1971, mu: 7.5, sd: 19, b: -0.1, group: 'real', core: true },
  { id: 'cash', name: 'Cash (T-bills)', abbr: 'CASH', color: '#8A94A3', ink: '#0B0D11', since: 1928, mu: 3.3, sd: 1, b: 0, group: 'cash', core: true },
  { id: 'btc', name: 'Bitcoin', abbr: 'BITCOIN', color: '#7C3AED', ink: '#FFFFFF', since: 2011, mu: 35, sd: 75, b: 0.4, group: 'crypto' }
];

export function sampleAnnualReturns() {
  const MKT = { 1929: -0.9, 1930: -1.5, 1931: -2.4, 1932: -0.6, 1933: 2.4, 1935: 1.5, 1937: -1.9, 1941: -0.7, 1954: 2.1, 1958: 1.6, 1962: -0.6, 1966: -0.7, 1969: -0.7, 1973: -1.3, 1974: -1.8, 1975: 1.6, 1977: -0.4, 1981: -0.5, 1987: 0, 1990: -0.5, 1995: 1.6, 1997: 1.4, 2000: -0.8, 2001: -1.1, 2002: -1.6, 2003: 1.5, 2008: -2.4, 2009: 1.4, 2011: -0.5, 2013: 1.5, 2015: -0.4, 2018: -0.7, 2019: 1.5, 2020: 0.8, 2021: 1.3, 2022: -1.3, 2023: 1.2, 2024: 1.2 };
  const INF = { 1930: -6, 1931: -9, 1932: -10, 1933: 1, 1942: 9, 1946: 18, 1947: 9, 1951: 6, 1973: 9, 1974: 12, 1975: 7, 1979: 13, 1980: 12, 1981: 9, 2009: 3, 2021: 7, 2022: 6.5, 2023: 3.4 };
  const BTC = { 2011: 1400, 2013: 1200, 2014: -58, 2017: 1300, 2018: -73, 2020: 300, 2022: -64 };
  const years = {};
  for (let y = 1928; y <= 2025; y++) {
    const r = rng('h' + y);
    const m = MKT[y] !== undefined ? MKT[y] : r.gauss() * 0.55 + 0.15;
    const inf = INF[y] !== undefined ? INF[y] : (y >= 1966 && y <= 1982 ? 6 : 2.8) + r.gauss() * 1.2;
    const row = { inflation: +inf.toFixed(2) };
    for (const a of ASSET_CLASSES) {
      if (y < a.since) continue;
      const g = rng(a.id + y).gauss();
      let v;
      if (a.id === 'cash') v = Math.max(0, inf * 0.6 + (y >= 1966 && y <= 1990 ? 3 : 0.8) + g * 0.5);
      else if (a.id === 'tsy') v = a.mu + a.sd * 0.7 * g - (inf - 3) * 0.7 - m * 1.4;
      else if (a.id === 'ig') v = a.mu + a.sd * 0.7 * g - (inf - 3) * 0.6 + m * 2.6;
      else if (a.id === 'gold') v = a.mu + a.sd * (0.8 * g - 0.2 * m) + (inf - 3) * 2.5;
      else if (a.id === 'btc') v = BTC[y] !== undefined ? BTC[y] : 70 + 90 * (0.5 * m + 0.7 * g);
      else v = a.mu + a.sd * (a.b * m * 0.85 + Math.sqrt(1 - a.b * a.b * 0.72) * 0.6 * g);
      row[a.id] = +Math.max(a.id === 'btc' ? -75 : -60, v).toFixed(2);
    }
    years[y] = row;
  }
  return {
    sample: true,
    note: 'Made-up sample returns for building the site. Replace with real annual total returns before launch.',
    firstYear: 1928, lastYear: 2025,
    classes: ASSET_CLASSES.map(({ id, name, abbr, color, ink, since, mu, sd, b, group, core }) => ({ id, name, abbr, color, ink, since, group, core: !!core, assumption: { mean: mu, stdev: sd, marketBeta: b } })),
    years
  };
}
