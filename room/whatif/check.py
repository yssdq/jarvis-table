"""Independent check of engine.js. Run: python3 check.py   (needs node and numpy)
It re-works key results a different way and compares. It checks the arithmetic, not whether the assumptions are true."""
import json, subprocess, pathlib, math, sys
import numpy as np
here = pathlib.Path(__file__).parent
def js(spec, runs=4000):
    code = "const e=require('./engine.js');process.stdout.write(JSON.stringify(e.run(%s,%d)))" % (json.dumps(spec), runs)
    return json.loads(subprocess.run(['node', '-e', code], cwd=here, capture_output=True, text=True, check=True).stdout)
bad = 0
def check(name, got, want, tol):
    global bad; ok = abs(got - want) <= tol; bad += not ok; print(('ok   ' if ok else 'FAIL ') + f'{name}: {got:.4g} (expected {want:.4g} within {tol:.3g})')
# 1. no swings: must equal compound growth worked out month by month
v = dict(start=10000, monthly=200, years=10, ret=6, vol=0, fee=.5, infl=2.5); x = 10000.; q = (1.06 * .995) ** (1 / 12)
for _ in range(120): x = x * q + 200
r = js(dict(model='portfolio', values=v)); check('compound growth', r['metrics']['value']['p50'][10], x, .5); check('in today\'s money', r['metrics']['real']['p50'][10], x / 1.025 ** 10, .5)
# 2. swings: compare with a separate numpy Monte Carlo
rng = np.random.default_rng(5); sg = .15 / 12 ** .5; z = np.clip(rng.standard_t(5, (60000, 120)) * (3 / 5) ** .5, -9, 9); f = np.exp(np.log(1.06) / 12 - sg * sg / 2 + sg * z + np.log(.995) / 12); x = np.full(60000, 10000.)
for m in range(120): x = x * f[:, m] + 200
r = js(dict(model='portfolio', values={**v, 'vol': 15}), 5000); A = r['metrics']['value']
for k, p in (('p10', 10), ('p50', 50), ('p90', 90)): w = np.percentile(x, p); check('investment ' + k, A[k][10], w, w * .035)
check('chance of loss %', r['stats'][2][1], (x < 34000).mean() * 100, 2)
# 3. economy: a 1 point rise must sit inside the published Bank of England ranges
e = js(dict(model='economy', values=dict(rate=1, policy=0, length=12))); g = np.array(e['metrics']['gdp']['p50']) / np.array(e['metrics']['gdp']['none']) * 100 - 100; u = np.array(e['metrics']['unemp']['p50']) - np.array(e['metrics']['unemp']['none'])
check('GDP peak effect of +1pp', g.min(), -1.0, .5); check('unemployment peak effect of +1pp', u.max(), .5, .2)
# 4. doubling the shock doubles the effect; no shock means no effect
e2 = js(dict(model='economy', values=dict(rate=2, policy=0, length=12))); g2 = np.array(e2['metrics']['gdp']['p50']) / np.array(e2['metrics']['gdp']['none']) * 100 - 100; check('twice the shock', g2.min() / g.min(), 2, .12)
e0 = js(dict(model='economy', values={})); check('no shock', max(abs(np.array(e0['metrics']['gdp']['p50']) - np.array(e0['metrics']['gdp']['none']))), 0, .02)
# 5. business: separate re-run of the same rules in numpy
def tri(lo, m, hi, n): return rng.triangular(lo, m, hi, n)
n = 40000; N = np.full(n, 100.); cash = np.full(n, 30000.); gr = .04 * tri(.5, 1, 1.5, n); ch = .03 * tri(.65, 1, 1.5, n); cac = 40 * tri(.65, 1, 1.7, n); broke = np.zeros(n, bool)
for t in range(36):
    room = np.maximum(0, 1 - N / 20000); N = np.clip(N * (1 - ch) + (N * gr * room + 1000 / cac * room) * np.maximum(0, 1 + .18 * rng.standard_normal(n)), 0, 20000); rev = N * 30 * np.maximum(.3, 1 + .05 * rng.standard_normal(n)); cash += rev - N * 10 - 5000; broke |= cash < 0
b = js(dict(model='business', values={}), 5000); w = np.median(cash); check('business cash', b['metrics']['cash']['p50'][36], w, abs(w) * .05 + 600); check('chance of running out %', b['stats'][1][1], broke.mean() * 100, 2.5); check('customers', b['metrics']['cust']['p50'][36], np.median(N), np.median(N) * .03)
# 6. custom links: A jumps by 10, B follows at half strength, two steps later
c = js(dict(model='custom', steps=10, custom=dict(nodes=[dict(id='a', start=50), dict(id='b', start=50, good='up')], edges=[{'from': 'a', 'to': 'b', 'effect': .5, 'lag': 2, 'sure': 1}, {'from': 'b', 'to': 'a', 'effect': .9, 'kind': 'correlation'}], events=[dict(step=3, node='a', change=10)]))); check('custom effect', c['metrics']['b']['p50'][9], 55, .5); check('custom before the delay', c['metrics']['b']['p50'][4], 50, .3); check('correlation is not used', c['metrics']['a']['p50'][9], 60, .5)
twice = "const e=require('./engine.js');const s=e.clean(%s);process.stdout.write(JSON.stringify(e.run(s,2000).metrics.b))" % json.dumps(dict(model='custom', custom=dict(nodes=[dict(id='a', start=50), dict(id='b', start=50, good='down')], edges=[{'from': 'a', 'to': 'b', 'effect': .5, 'sure': .3}], events=[dict(step=2, node='a', change=30)])))
q = json.loads(subprocess.run(['node', '-e', twice], cwd=here, capture_output=True, text=True, check=True).stdout); check('which way is good survives a second check', float(q['good'][10] < q['mid'][10] - 1 and q['bad'][10] > q['mid'][10] + 1), 1, 0)
# 7. the three outcomes are in order, and silly input is caught
check('outcomes in order', float(A['bad'][10] < A['mid'][10] < A['good'][10]), 1, 0); k = js(dict(model='economy', values=dict(rate=500, unemp='lots'))); check('silly input noted', len(k['notes']), 2, 0)
print('\n' + ('All checks passed.' if not bad else f'{bad} checks failed.')); sys.exit(bool(bad))
