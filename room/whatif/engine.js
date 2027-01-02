/* JARVIS What-If engine: calculations only. No AI, no drawing, no network.
   Runs in a Web Worker in the headset and in Node for testing.
   Results are illustrations of stated assumptions, not forecasts, and have not been validated against outcomes. */
(function (root) {
'use strict';
const SRC = {
  boe: 'Bank of England Quarterly Bulletin 2024, average UK estimates 1997 to 2019',
  data: 'House of Commons Library, 23 December 2026',
  own: 'Assumption chosen for this simulator, not measured from data'
};
/* ---- random numbers: seeded, so the same scenario always gives the same answer ---- */
function rng(seed) {
  let a = seed >>> 0;
  const u = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let spare = null;
  const n = () => { if (spare !== null) { const s = spare; spare = null; return s; } const r = Math.sqrt(-2 * Math.log(1 - u())), t = 6.283185307179586 * u(); spare = r * Math.sin(t); return r * Math.cos(t); };
  /* triangular: lowest, most likely, highest */
  const tri = (lo, mode, hi) => { if (hi <= lo) return mode; const c = (mode - lo) / (hi - lo), x = u(); return x < c ? lo + Math.sqrt(x * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - x) * (hi - lo) * (hi - mode)); };
  return { u, n, tri };
}
const V = (id, name, unit, def, min, max, step, note, src) => ({ id, name, unit, def, min, max, step, note: note || '', src: src || 'own' });
/* ---- what each model lets you change ---- */
const MODELS = {
  economy: {
    name: 'UK economy', steps: 20, every: 'quarter',
    vars: [
      V('rate', 'Interest rate change', 'pp', 0, -4, 10, .25, 'Surprise change in Bank Rate'),
      V('infl', 'Inflation shock', 'pp', 0, -3, 15, .5, 'Extra inflation from outside'),
      V('unemp', 'Unemployment shock', 'pp', 0, -3, 12, .1, 'Direct jump in the unemployment rate'),
      V('demand', 'Spending shock', '% GDP', 0, -12, 8, .5, 'Sudden change in what people and firms spend'),
      V('gov', 'Government spending', '% GDP', 0, -8, 8, .25, 'Extra public spending, as a share of GDP'),
      V('fx', 'Value of the pound', '%', 0, -35, 30, 1, 'Positive means a stronger pound'),
      V('trade', 'Trade disruption', '%', 0, 0, 60, 1, 'Share of trade lost'),
      V('energy', 'Energy price change', '%', 0, -50, 200, 5, 'Change in wholesale energy prices'),
      V('length', 'How long it lasts', 'quarters', 6, 1, 20, 1, 'Before the shock starts to fade'),
      V('policy', 'Central bank reaction', '%', 50, 0, 100, 10, '0 means rates ignore the economy'),
      V('trend', 'Normal growth', '% a year', 1.5, -1, 4, .1, 'Growth if nothing happened'),
      V('u0', 'Starting unemployment', '%', 4.7, 1, 20, .1, 'August to October 2026', 'data'),
      V('p0', 'Starting inflation', '%', 3.6, -2, 25, .1, 'CPI, November 2026', 'data'),
      V('r0', 'Starting Bank Rate', '%', 4, 0, 20, .25, 'Held on 17 December 2026', 'data')
    ]
  },
  portfolio: {
    name: 'Investment', steps: 10, every: 'year',
    vars: [
      V('start', 'Starting amount', '£', 10000, 0, 5e6, 500), V('monthly', 'Added each month', '£', 200, -20000, 50000, 25, 'Negative means taking money out'),
      V('years', 'Years', 'years', 10, 1, 50, 1), V('ret', 'Average return', '% a year', 6, -15, 25, .25, 'Before fees'),
      V('vol', 'Ups and downs', '% a year', 15, 0, 80, 1, 'Volatility. Savings are near 0, shares often 15 to 20'), V('fee', 'Fees', '% a year', .5, 0, 5, .05),
      V('infl', 'Inflation', '% a year', 2.5, -2, 20, .1), V('crash', 'Crash size', '%', 0, 0, 90, 5, 'A one-off fall'), V('when', 'Crash in year', 'year', 3, 1, 50, 1), V('target', 'Target', '£', 0, 0, 5e7, 1000, '0 means no target')
    ]
  },
  business: {
    name: 'Business', steps: 36, every: 'month',
    vars: [
      V('cash', 'Starting cash', '£', 30000, 0, 2e7, 1000), V('price', 'Price per customer a month', '£', 30, .1, 1e5, 1), V('dprice', 'Price change', '%', 0, -80, 200, 1),
      V('elastic', 'Price sensitivity', '', -1.2, -4, 0, .1, '-1.2 means a 10% rise loses about 11% of customers'), V('unit', 'Cost per customer a month', '£', 10, 0, 1e5, 1), V('fixed', 'Fixed costs a month', '£', 4000, 0, 5e6, 250),
      V('cust', 'Starting customers', '', 100, 0, 5e6, 10), V('growth', 'Word-of-mouth growth', '% a month', 4, -20, 50, .5), V('churn', 'Customers leaving', '% a month', 3, 0, 60, .5),
      V('ads', 'Marketing a month', '£', 1000, 0, 5e6, 100), V('cac', 'Cost to win a customer', '£', 40, 1, 1e5, 1), V('market', 'Size of the market', 'customers', 20000, 10, 1e8, 500),
      V('rival', 'Rival arrives in month', 'month', 0, 0, 36, 1, '0 means no new rival'), V('hit', 'Customers the rival takes', '%', 20, 0, 95, 5), V('xcost', 'Expansion cost', '£', 0, 0, 1e7, 1000), V('xmonth', 'Expand in month', 'month', 6, 1, 36, 1), V('xgain', 'Extra market from expanding', '%', 50, 0, 1000, 10), V('xfixed', 'Extra fixed costs after', '£', 0, 0, 1e6, 250)
    ]
  },
  custom: { name: 'Your scenario', steps: 12, every: 'month', vars: [] }
};
/* peak effect per 1 unit of each shock: [lowest, most likely, highest], quarters to peak, source */
const R = (lo, m, hi, q, src) => ({ lo, m, hi, q, src: src || 'own' });
const RESP = {
  gdp: { rate: R(-1.5, -1.3, -.5, 8, 'boe'), infl: R(-.45, -.25, -.05, 4), unemp: R(-1.4, -.9, -.4, 3), demand: R(.8, 1, 1.2, 3), gov: R(.2, .6, 1.3, 3), fx: R(-.1, -.05, .01, 5), trade: R(-.2, -.12, -.05, 3), energy: R(-.022, -.012, -.004, 4) },
  infl: { rate: R(-1, -.3, -.15, 4, 'boe'), infl: R(.8, 1, 1.15, 1), unemp: R(-.45, -.25, -.05, 6), demand: R(.05, .3, .5, 5), gov: R(0, .15, .4, 6), fx: R(-.18, -.1, -.03, 3), trade: R(.02, .06, .12, 3), energy: R(.012, .03, .05, 3) },
  unemp: { rate: R(.2, .5, .8, 6, 'boe'), infl: R(-.02, .05, .15, 6), unemp: R(.92, 1, 1.08, 1), demand: R(-.65, -.45, -.25, 4), gov: R(-.4, -.2, -.05, 4), fx: R(0, .015, .04, 6), trade: R(.01, .05, .1, 4), energy: R(.001, .005, .01, 5) },
  house: { rate: R(-5, -2.8, -1, 8), infl: R(-.8, -.2, .3, 6), unemp: R(-3, -1.6, -.5, 5), demand: R(.3, .9, 1.6, 4), gov: R(0, .2, .6, 6), fx: R(-.06, -.01, .05, 6), trade: R(-.15, -.06, 0, 5), energy: R(-.03, -.012, 0, 6) }
};
const SHOCKS = ['rate', 'infl', 'unemp', 'demand', 'gov', 'fx', 'trade', 'energy'];
/* rises to 1 at quarter q, holds while the shock lasts, then fades */
function shape(t, q, hold) { if (t <= 0) return 0; const up = t < q ? (t / q) * Math.exp(1 - t / q) : 1, end = Math.max(q, hold); return t <= end ? up : Math.exp(-(t - end) / 5); }

const quant = (sorted, p) => { const i = (sorted.length - 1) * p, a = Math.floor(i), b = Math.ceil(i); return sorted[a] + (sorted[b] - sorted[a]) * (i - a); };
/* turn many runs into bands and three outcomes: the average of the best and worst fifth of runs, and the middle value at each moment */
function summarise(paths, score, steps) {
  const n = score.length, order = Array.from(score.keys()).sort((a, b) => score[a] - score[b]), k = Math.max(1, Math.round(n / 5)), mid = Math.floor((n - k) / 2);
  const groups = { bad: order.slice(0, k), mid: order.slice(mid, mid + k), good: order.slice(n - k) }, out = {};
  for (const m in paths) {
    const P = paths[m], o = out[m] = { p10: [], p50: [], p90: [], bad: [], mid: [], good: [] }, col = new Float64Array(n);
    for (let t = 0; t <= steps; t++) {
      for (let i = 0; i < n; i++) col[i] = P[i * (steps + 1) + t];
      for (const g in groups) { let s = 0; for (const i of groups[g]) s += P[i * (steps + 1) + t]; o[g].push(s / groups[g].length); }
      const s = Float64Array.from(col).sort(); o.p10.push(quant(s, .1)); o.p50.push(quant(s, .5)); o.p90.push(quant(s, .9));
    }
    o.mid = o.p50.slice();
  }
  return out;
}
/* ---- checking what was asked for ---- */
function clean(spec) {
  const notes = [], m = MODELS[spec && spec.model]; if (!m) throw new Error('I don’t know that kind of simulation.');
  const v = {}; for (const d of m.vars) { let x = spec.values && spec.values[d.id]; if (x === undefined || x === null || x === '') x = d.def; x = Number(x); if (!Number.isFinite(x)) { notes.push(d.name + ' wasn’t a number, so I used ' + d.def + '.'); x = d.def; } if (x < d.min || x > d.max) { const y = Math.min(d.max, Math.max(d.min, x)); notes.push(d.name + ' of ' + x + ' is outside what I can model, so I used ' + y + '.'); x = y; } v[d.id] = x; }
  let steps = m.steps; if (spec.model === 'portfolio') steps = Math.round(v.years); else if (Number.isFinite(+spec.steps) && +spec.steps) steps = Math.min(40, Math.max(4, Math.round(+spec.steps)));
  const out = { title: String(spec.title || m.name).slice(0, 80), model: spec.model, values: v, steps, seed: (spec.seed >>> 0) || 20270102, notes };
  if (spec.model === 'custom') out.custom = cleanCustom(spec.custom, notes, out);
  return out;
}
function cleanCustom(c, notes, out) {
  if (!c || !Array.isArray(c.nodes) || !c.nodes.length) throw new Error('That scenario needs at least one thing to measure.');
  const num = (x, d) => Number.isFinite(+x) ? +x : d, ids = new Set(), nodes = [];
  for (const q of c.nodes.slice(0, 8)) { const id = String(q.id || '').replace(/\W/g, '').slice(0, 24); if (!id || ids.has(id)) continue; ids.add(id); let min = num(q.min, 0), max = num(q.max, 100); if (max <= min) max = min + 1; nodes.push({ id, name: String(q.name || id).slice(0, 34), unit: String(q.unit || '').slice(0, 12), min, max, start: Math.min(max, Math.max(min, num(q.start, (min + max) / 2))), good: q.good === 'down' || q.good === -1 ? -1 : q.good === 'up' || q.good === 1 ? 1 : 0 }); }
  if (!nodes.length) throw new Error('That scenario needs at least one thing to measure.');
  const edges = []; for (const e of (c.edges || []).slice(0, 24)) { const a = nodes.find(n => n.id === String(e.from).replace(/\W/g, '')), b = nodes.find(n => n.id === String(e.to).replace(/\W/g, '')); if (!a || !b || a === b) continue; const cap = (b.max - b.min) / (a.max - a.min) * 2, ef = num(e.effect, 0), x = Math.max(-cap, Math.min(cap, ef)); if (x !== ef) notes.push('The effect of ' + a.name + ' on ' + b.name + ' looked too strong, so I reduced it.'); const causal = e.kind !== 'correlation'; if (!causal) notes.push(a.name + ' and ' + b.name + ' move together, but one may not cause the other, so that link isn’t used in the sums.'); edges.push({ from: a.id, to: b.id, effect: x, lag: Math.max(0, Math.min(12, Math.round(num(e.lag, 1)))), sure: Math.max(.05, Math.min(1, num(e.sure, .5))), causal, why: String(e.why || '').slice(0, 120) }); }
  const events = []; for (const e of (c.events || []).slice(0, 12)) { const b = nodes.find(n => n.id === String(e.node).replace(/\W/g, '')); if (!b) continue; events.push({ step: Math.max(1, Math.min(out.steps, Math.round(num(e.step, 1)))), node: b.id, change: Math.max(b.min - b.max, Math.min(b.max - b.min, num(e.change, 0))), chance: Math.max(0, Math.min(1, num(e.chance, 1))), lasts: Math.max(1, Math.min(40, Math.round(num(e.lasts, 40)))), what: String(e.what || '').slice(0, 90) }); }
  if (!events.length) notes.push('Nothing actually changes in this scenario, so every outcome stays close to the start.');
  const every = ['day', 'week', 'month', 'quarter', 'year'].includes(c.every) ? c.every : 'month'; return { nodes, edges, events, every };
}
/* ---- economy ---- */
function economy(s, runs, tick) {
  const v = s.values, T = s.steps, W = T + 1, K = ['gdp', 'infl', 'unemp', 'rate', 'house'], P = {}, N = {}; for (const k of K) { P[k] = new Float64Array(runs * W); N[k] = new Float64Array(runs * W); }
  const g = rng(s.seed), score = new Float64Array(runs), gq = Math.pow(1 + v.trend / 100, .25), base = t => 2 + (v.p0 - 2) * Math.exp(-t / 5), M = ['gdp', 'infl', 'unemp', 'house'];
  for (let r = 0; r < runs; r++) {
    const c = {}; for (const m of M) { c[m] = {}; for (const h of SHOCKS) { const q = RESP[m][h]; c[m][h] = [g.tri(q.lo, q.m, q.hi), Math.max(1, q.q * g.tri(.75, 1, 1.35))]; } }
    const extra = new Float64Array(W), e = { gdp: 0, infl: 0, unemp: 0, house: 0 }; let sc = 0;
    for (let t = 0; t <= T; t++) {
      if (t) { e.gdp = .8 * e.gdp + .38 * g.n(); e.infl = .72 * e.infl + .32 * g.n(); e.unemp = .85 * e.unemp - .1 * e.gdp * .5 + .09 * g.n(); e.house = .85 * e.house + .9 * g.n(); }
      const d = {}; for (const m of M) { let x = 0; for (const h of SHOCKS) if (v[h]) x += v[h] * c[m][h][0] * shape(t, c[m][h][1], v.length); const k = c[m].rate; for (let j = 1; j < t; j++) { const dr = extra[j] - extra[j - 1]; if (dr) x += dr * k[0] * shape(t - j, k[1], 40); } d[m] = x; }
      /* the central bank leans against inflation above 2% and a weak economy, a little at a time */
      if (t && t < T) { const want = v.policy / 100 * (.55 * d.infl + .22 * d.gdp) * 1.1; let n = extra[t] + .35 * (want - extra[t]); const rs = v.r0 + v.rate * shape(t, 1, v.length); if (rs + n < .1) n = .1 - rs; extra[t + 1] = n; if (t === 1) extra[1] = extra[1] || 0; }
      const i = r * W + t, L = 100 * Math.pow(gq, t); N.gdp[i] = L * (1 + e.gdp / 100); P.gdp[i] = L * (1 + Math.max(-60, d.gdp + e.gdp) / 100); N.infl[i] = base(t) + e.infl; P.infl[i] = base(t) + d.infl + e.infl; N.unemp[i] = Math.max(.5, v.u0 + e.unemp); P.unemp[i] = Math.min(60, Math.max(.5, v.u0 + d.unemp + e.unemp)); N.rate[i] = v.r0; P.rate[i] = Math.max(0, v.r0 + (t ? v.rate * shape(t, 1, v.length) : 0) + extra[t]); N.house[i] = 100 * Math.pow(1.005, t) * (1 + e.house / 100); P.house[i] = 100 * Math.pow(1.005, t) * (1 + Math.max(-75, d.house + e.house) / 100);
      sc += P.gdp[i] / L * 100 - 100 - .7 * Math.abs(P.infl[i] - 2) - .9 * (P.unemp[i] - v.u0);
    }
    score[r] = sc; if (r % 100 === 0) tick(r / runs);
  }
  const A = summarise(P, score, T), B = summarise(N, score, T), meta = { gdp: ['Economy size', 'index', 1], infl: ['Inflation', '%', 1], unemp: ['Unemployment', '%', 1], rate: ['Bank Rate', '%', 2], house: ['House prices', 'index', 1] }, metrics = {};
  for (const k of K) metrics[k] = { name: meta[k][0], unit: meta[k][1], dp: meta[k][2], ...A[k], none: B[k].p50 };
  let rec = 0, recN = 0; const two = (X, r) => { let n = 0; for (let t = 1; t <= T; t++) { n = X[r * W + t] < X[r * W + t - 1] ? n + 1 : 0; if (n > 1) return 1; } return 0; };
  for (let r = 0; r < runs; r++) { rec += two(P.gdp, r); recN += two(N.gdp, r); }
  const gap = A.gdp.p50.map((x, t) => (x / B.gdp.p50[t] - 1) * 100), lo = gap.indexOf(Math.min(...gap)), hi = A.unemp.p50.indexOf(Math.max(...A.unemp.p50)), pi = A.infl.p50.map((x, t) => x - B.infl.p50[t]), pa = pi.reduce((a, x, i) => Math.abs(x) > Math.abs(pi[a]) ? i : a, 0);
  const stats = [['Economy at its furthest from normal', Math.abs(Math.max(...gap)) > Math.abs(gap[lo]) ? Math.max(...gap) : gap[lo], '%', 1, 1], ['Peak unemployment', A.unemp.p50[hi], '%', 1], ['Biggest inflation change', pi[pa], 'pp', 1, 1], ['Chance of two falling quarters in a row', rec / runs * 100, '%', 0], ['Same chance with no change', recN / runs * 100, '%', 0]];
  const ev = [[1, 'The change happens']]; const on = SHOCKS.filter(h => v[h]); if (Math.abs(pi[pa]) > .1) ev.push([pa, 'Inflation effect is strongest, ' + sg(pi[pa], 1) + ' points']); if (A.unemp.p50[hi] - v.u0 > .15) ev.push([hi, 'Unemployment peaks near ' + A.unemp.p50[hi].toFixed(1) + '%']); if (gap[lo] < -.15) ev.push([lo, 'Economy is ' + (-gap[lo]).toFixed(1) + '% smaller than it would have been']); if (v.length < T - 1 && on.length) ev.push([Math.round(v.length), 'The shock itself starts to fade']); ev.push([T, 'End: economy ' + sg(gap[T], 1) + '% against no change']);
  const used = on.length ? on : ['rate'];
  return { metrics, stats, events: ev, runs, main: 'gdp', assumptions: [...used.flatMap(h => { const q = RESP.gdp[h], d = MODELS.economy.vars.find(x => x.id === h); return [d.name + ': each 1 ' + d.unit + ' moves the economy ' + q.lo + ' to ' + q.hi + '%, strongest after ' + q.q + ' quarters. ' + SRC[q.src] + '.']; }), 'Starting figures: ' + SRC.data + '.', 'Effects add up in straight lines. Real economies don’t always.'] };
}
const sg = (x, d) => (x >= 0 ? '+' : '') + x.toFixed(d);
/* ---- investment ---- */
function portfolio(s, runs, tick) {
  const v = s.values, Y = s.steps, W = Y + 1, P = { value: new Float64Array(runs * W), real: new Float64Array(runs * W) }, g = rng(s.seed), sig = v.vol / 100 / Math.sqrt(12), fee = Math.log(1 - v.fee / 100) / 12, score = new Float64Array(runs), dd = new Float64Array(runs), y1 = new Float64Array(runs), paid = []; let loss = 0, hit = 0, empty = 0;
  for (let t = 0; t <= Y; t++) paid.push(v.start + v.monthly * 12 * t); const mu = Math.log(1 + v.ret / 100) / 12 - sig * sig / 2;
  for (let r = 0; r < runs; r++) {
    let x = v.start, top = 1, unit = 1, worst = 0, dead = false; P.value[r * W] = P.real[r * W] = x;
    for (let m = 1; m <= Y * 12; m++) {
      /* fat tails: a Student t with 5 degrees of freedom, scaled to the volatility asked for */
      let z = g.n(); let c = 0; for (let k = 0; k < 5; k++) { const q = g.n(); c += q * q; } z = z / Math.sqrt(c / 5) * Math.sqrt(3 / 5); z = Math.max(-9, Math.min(9, z));
      let f = Math.exp(mu + sig * z + fee); if (v.crash && m === Math.min(Y, v.when) * 12 - 11) f *= 1 - v.crash / 100; unit *= f; top = Math.max(top, unit); worst = Math.min(worst, unit / top - 1); x = x * f + v.monthly; if (x <= 0) { x = 0; if (v.monthly < 0) dead = true; } if (m === 12) y1[r] = unit - 1; if (m % 12 === 0) { const t = m / 12; P.value[r * W + t] = x; P.real[r * W + t] = x / Math.pow(1 + v.infl / 100, t); }
    }
    score[r] = x; dd[r] = worst; if (x < paid[Y]) loss++; if (v.target && x >= v.target) hit++; if (dead) empty++; if (r % 100 === 0) tick(r / runs);
  }
  const A = summarise(P, score, Y), flat = paid.map((_, t) => { const q = Math.pow((1 + v.ret / 100) * (1 - v.fee / 100), 1 / 12) - 1, n = t * 12; return v.start * Math.pow(1 + q, n) + (Math.abs(q) < 1e-9 ? v.monthly * n : v.monthly * (Math.pow(1 + q, n) - 1) / q); }), sY = Float64Array.from(y1).sort(), sD = Float64Array.from(dd).sort();
  const metrics = { value: { name: 'Value', unit: '£', dp: 0, ...A.value, none: paid, noneName: 'Money paid in' }, real: { name: 'In today’s money', unit: '£', dp: 0, ...A.real, none: paid, noneName: 'Money paid in' } };
  const stats = [['Middle result', A.value.p50[Y], '£', 0], ['Total paid in', paid[Y], '£', 0], ['Chance of ending below what you paid in', loss / runs * 100, '%', 0], ['Worst 1 in 20 first year', quant(sY, .05) * 100, '%', 0, 1], ['Typical biggest fall on the way', quant(sD, .5) * 100, '%', 0, 1]]; if (v.target) stats.splice(2, 0, ['Chance of reaching the target', hit / runs * 100, '%', 0]); if (v.monthly < 0) stats.push(['Chance of running out', empty / runs * 100, '%', 0]);
  const ev = [[0, 'Start with £' + Math.round(v.start).toLocaleString('en-GB')]]; if (v.crash) ev.push([Math.min(Y, v.when), 'Crash: a one-off ' + v.crash + '% fall']); const k = A.value.p50.findIndex((x, t) => t && paid[t] > 0 && x >= paid[t] * 2); if (k > 0) ev.push([k, 'Middle result passes double what was paid in']); ev.push([Y, 'Middle result £' + Math.round(A.value.p50[Y]).toLocaleString('en-GB')]);
  return { metrics, stats, events: ev, runs, main: 'value', smooth: flat, assumptions: ['Returns average ' + v.ret + '% a year and swing by about ' + v.vol + '%. ' + SRC.own + '.', 'Big moves are more common than in a simple bell curve (Student t, 5 degrees of freedom).', 'With perfectly steady growth and no swings or crash, compound growth would give £' + Math.round(flat[Y]).toLocaleString('en-GB') + '.', 'Tax is not included.'] };
}
/* ---- business ---- */
function business(s, runs, tick) {
  const v = s.values, T = s.steps, W = T + 1, P = {}; for (const k of ['cash', 'profit', 'cust', 'rev']) P[k] = new Float64Array(runs * W); const g = rng(s.seed), score = new Float64Array(runs), be = []; let bust = 0;
  for (let r = 0; r < runs; r++) {
    const gr = v.growth / 100 * g.tri(.5, 1, 1.5), ch = Math.min(.95, v.churn / 100 * g.tri(.65, 1, 1.5)), el = v.elastic * g.tri(.5, 1, 1.6), cac = v.cac * g.tri(.65, 1, 1.7), hit = v.hit / 100 * g.tri(.5, 1, 1.4), xg = v.xgain / 100 * g.tri(.1, .85, 1.3), price = v.price * (1 + v.dprice / 100), keep = Math.pow(1 + v.dprice / 100, el);
    let n = v.cust, cash = v.cash, mk = v.market, first = 0, broke = false, run = 0, fixed = v.fixed;
    for (let t = 0; t <= T; t++) {
      let rev = 0, pr = 0;
      if (t) {
        if (t === 1 && v.dprice) n *= keep; if (v.rival && t === v.rival) n *= 1 - Math.min(.95, hit); if (v.xcost && t === v.xmonth) { cash -= v.xcost; mk *= 1 + xg; fixed += v.xfixed; }
        const room = Math.max(0, 1 - n / mk), wom = gr > 0 ? n * gr * keep * room : n * gr, won = v.ads / cac * Math.min(1.5, keep) * room * (v.xcost && t >= v.xmonth ? 1 + xg * .5 : 1); n = Math.max(0, Math.min(mk, n * (1 - ch) + (wom + won) * Math.max(0, 1 + .18 * g.n()))); rev = n * price * Math.max(.3, 1 + .05 * g.n()); pr = rev - n * v.unit - fixed - v.ads; cash += pr; if (pr > 0) { run++; if (run === 3 && !first) first = t - 2; } else run = 0; if (cash < 0) broke = true;
      } else { rev = n * v.price; pr = rev - n * v.unit - v.fixed - v.ads; }
      const i = r * W + t; P.cash[i] = cash; P.profit[i] = pr; P.cust[i] = n; P.rev[i] = rev;
    }
    if (broke) bust++; be.push(first || Infinity); score[r] = cash; if (r % 100 === 0) tick(r / runs);
  }
  const A = summarise(P, score, T), M = { cash: ['Cash in the bank', '£', 0], profit: ['Profit a month', '£', 0], cust: ['Customers', '', 0], rev: ['Sales a month', '£', 0] }, metrics = {}; for (const k in M) metrics[k] = { name: M[k][0], unit: M[k][1], dp: 0, ...A[k] };
  be.sort((a, b) => a - b); const mid = be[Math.floor(runs / 2)], got = be.filter(Number.isFinite).length, low = A.cash.p50.indexOf(Math.min(...A.cash.p50));
  const stats = [['Cash after ' + T + ' months', A.cash.p50[T], '£', 0], ['Chance of running out of cash', bust / runs * 100, '%', 0], ['Chance of becoming steadily profitable', got / runs * 100, '%', 0], ['Typical month that starts', Number.isFinite(mid) ? mid : -1, 'month', 0], ['Customers at the end', A.cust.p50[T], '', 0]];
  const ev = [[0, 'Start with £' + Math.round(v.cash).toLocaleString('en-GB')]]; if (v.dprice) ev.push([1, 'Price moves ' + sg(v.dprice, 0) + '%']); if (v.rival) ev.push([v.rival, 'A rival arrives']); if (v.xcost) ev.push([v.xmonth, 'Expansion for £' + Math.round(v.xcost).toLocaleString('en-GB')]); if (Number.isFinite(mid)) ev.push([mid, 'Steady profit in the middle outcome']); if (low > 0 && low < T) ev.push([low, 'Cash is lowest, £' + Math.round(A.cash.p50[low]).toLocaleString('en-GB')]); ev.push([T, 'End: £' + Math.round(A.cash.p50[T]).toLocaleString('en-GB') + ' in the middle outcome']);
  return { metrics, stats, events: ev, runs, main: 'cash', assumptions: ['Price sensitivity of ' + v.elastic + ', growth, customer loss and marketing costs each vary between runs. ' + SRC.own + '.', 'Customers pay monthly. Tax, loans and seasonal swings are not included.', 'The market holds ' + Math.round(v.market).toLocaleString('en-GB') + ' possible customers.'] };
}
/* ---- anything else: things that affect each other, with delays ---- */
function custom(s, runs, tick) {
  const c = s.custom, T = s.steps, W = T + 1, g = rng(s.seed), P = {}, N = c.nodes, ix = {}; N.forEach((n, i) => { ix[n.id] = i; P[n.id] = new Float64Array(runs * W); }); const E = c.edges.filter(e => e.causal), score = new Float64Array(runs);
  for (let r = 0; r < runs; r++) {
    const ef = E.map(e => { const w = 1.1 - e.sure; return e.effect * g.tri(1 - w * 1.3, 1, 1 + w * 1.3); }), on = c.events.map(e => g.u() < e.chance), D = N.map(() => new Float64Array(W)), nz = N.map(() => 0); let sc = 0;
    for (let t = 0; t <= T; t++) N.forEach((n, i) => {
      let x = 0; c.events.forEach((e, k) => { if (on[k] && ix[e.node] === i && t >= e.step) x += e.change * (t < e.step + e.lasts ? 1 : Math.exp(-(t - e.step - e.lasts + 1) / 3)); });
      E.forEach((e, k) => { if (ix[e.to] === i) { const u = t - Math.max(1, e.lag); if (u >= 0) x += ef[k] * D[ix[e.from]][u]; } });
      const half = n.max - n.min; if (t) nz[i] = .75 * nz[i] + .012 * half * g.n(); x = Math.max(n.min - n.start, Math.min(n.max - n.start, x)); D[i][t] = x; const y = Math.max(n.min, Math.min(n.max, n.start + x + nz[i])); P[n.id][r * W + t] = y; if (n.good) sc += n.good * (y - n.start) / half;
    });
    score[r] = sc; if (r % 100 === 0) tick(r / runs);
  }
  const A = summarise(P, score, T), metrics = {}; for (const n of N) metrics[n.id] = { name: n.name, unit: n.unit, dp: (n.max - n.min) > 50 ? 0 : 1, ...A[n.id], none: Array(W).fill(n.start), noneName: 'No change' };
  const stats = N.slice(0, 5).map(n => [n.name + ' at the end', A[n.id].p50[T], n.unit, (n.max - n.min) > 50 ? 0 : 1]), ev = c.events.map(e => [e.step, e.what || (N[ix[e.node]].name + ' changes')]); for (const n of N) { const q = A[n.id].p50.map(x => Math.abs(x - n.start)), k = q.indexOf(Math.max(...q)); if (q[k] > (n.max - n.min) * .05 && k > 0) ev.push([k, n.name + ' is furthest from normal, ' + A[n.id].p50[k].toFixed(1) + ' ' + n.unit]); }
  return { metrics, stats, events: ev, runs, main: N.find(n => n.good) ? N.find(n => n.good).id : N[0].id, assumptions: ['The links and their strengths were suggested by the AI for this scenario. They are guesses, not measurements.', ...E.slice(0, 6).map(e => N[ix[e.from]].name + ' moves ' + N[ix[e.to]].name + ' by ' + e.effect + ' per unit, after ' + e.lag + ' ' + c.every + 's.' + (e.why ? ' ' + e.why : ''))] };
}
const RUN = { economy, portfolio, business, custom };
function run(raw, runs, tick) {
  const s = clean(raw), o = RUN[s.model](s, Math.max(50, Math.min(5000, runs || 2000)), tick || (() => {}));
  for (const k in o.metrics) for (const q of ['p10', 'p50', 'p90']) if (!o.metrics[k][q].every(Number.isFinite)) throw new Error('Those settings don’t give a sensible result. Try less extreme numbers.');
  o.events = o.events.filter(e => e[0] <= s.steps).sort((a, b) => a[0] - b[0]); return { spec: s, model: s.model, steps: s.steps, every: s.custom ? s.custom.every : MODELS[s.model].every, ...o, notes: s.notes };
}
const api = { MODELS, RESP, SRC, run, clean, shape, rng };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else { root.WhatIf = api; if (typeof document === 'undefined') self.onmessage = e => { const { id, specs, runs } = e.data; try { const out = specs.map((s, i) => run(s, runs, p => postMessage({ id, p: (i + p) / specs.length }))); postMessage({ id, out }); } catch (x) { postMessage({ id, error: String(x && x.message || x) }); } }; }
})(typeof self !== 'undefined' ? self : this);
