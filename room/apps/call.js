/* Calling your suit: hold out your hand and the pieces fly across the room and snap on.
   Each piece homes in on the real arm, so it still lands if you move. */
(() => {
'use strict';
const PART = { hand: 'glove', palm: 'glove', finger: 'glove', fore: 'fore', elbow: 'upper', upper: 'upper', shoulder: 'shoulder', chest: 'chest', thigh: 'thigh', shin: 'shin', boot: 'boot' };
const ARM = ['glove', 'fore', 'upper', 'shoulder'], BODY = ['boot', 'shin', 'thigh', 'chest'], FLY = .95, GAP = .3;
const ask2 = { what: null, side: null, t: 0 }, hold = { left: 0, right: 0 }, rest2 = { left: 0, right: 0 };
const glow = n => sc(SUITS[n].g.slice(0, 3), 1 / 2.6), fav = () => { const n = get('csuit'); return SUITS[n] ? n : get('suit') ? 'My suit' : 'Graphite suit'; };
/* a dull clang, then a latch */
function clang(big) { if (!ac) return; try { const t = ac.currentTime; for (const [f, v, d] of [[big ? 92 : 140, .22, .22], [417, .07, .16], [1130, .045, .11], [2630, .025, .07]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = f > 300 ? 'square' : 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); } setTimeout(() => beep(1500, .04), 120); } catch (e) {} }
/* where a piece comes from: a suit standing in the room, or the far side of it */
function from(n, i) { const t = things.find(x => x.toy && !x.off && x.name === n); if (t) return add(t.p, [gauss() * .05, .1 - i * .05, gauss() * .05]); const e = mp(head), f = norm([-head[8], 0, -head[10]]), r = [-f[2], 0, f[0]]; return add(add(e, sc(f, 3.3)), add(sc(r, (i % 2 ? 1 : -1) * (.7 + .35 * Math.random())), [0, -.55 + .5 * Math.random(), 0])); }
/* one of these sits on each arm (or the body) until every piece is home */
function squad(n, where, list, more) {
  const st = { n, where, more, want: list.slice(), on: {}, air: {}, gap: 0, i: 0, seen: 0 };
  const f = (k, M, piv) => { const g = PART[k]; st.seen = performance.now(); if (st.on[g]) return M; const q = st.air[g]; const c = g === 'glove' && piv ? piv : [0, 1, 2].map(i => M[12 + i] + M[i] * .5); if (!q) return null; q.goal = c; if (!q.S) q.S = from(n, st.i++);
    const u = Math.min(1, q.u), e = Math.pow(u, 2.1), R = axis(q.ax, (1 - e) * 8.5), up = [0, Math.sin(Math.PI * Math.min(1, e * 1.05)) * .22 * (1 - e), 0], p = add(add(add(q.S, sc(sub(c, q.S), e)), up), sc(q.side, Math.sin(Math.PI * e) * .3)); q.p = p; const o = new Float32Array(16); for (let j = 0; j < 3; j++) { const v = pt(R, [M[j * 4], M[j * 4 + 1], M[j * 4 + 2]], 0); o[j * 4] = v[0]; o[j * 4 + 1] = v[1]; o[j * 4 + 2] = v[2]; } const a = add(p, pt(R, sub([M[12], M[13], M[14]], c), 0)); o[12] = a[0]; o[13] = a[1]; o[14] = a[2]; o[15] = 1; return o; };
  f.st = st; return f;
}
function launch(st) { const g = st.want.shift(); if (!g) return; const f = norm([-head[8], 0, -head[10]]); st.air[g] = { u: 0, ax: norm([gauss(), gauss() + .6, gauss()]), side: sc([-f[2], 0, f[0]], gauss() * .8), S: null, p: null, goal: null }; whoosh(.45); }
function landed(st, g, q) { st.on[g] = true; delete st.air[g]; st.gap = GAP; clang(g === 'chest' || g === 'boot'); const c = glow(st.n), p = q.goal; for (let i = 0; i < 24; i++) puffs.push({ p, v: [gauss() * 1.1, gauss() * 1.1, gauss() * 1.1], t: performance.now(), life: 300 + Math.random() * 300, col: i % 3 ? c : [1, .8, .5], z: .013 }); }
function begin(side, n, list, more) { const old = CALL[side]; if (worn[side] === n && old) { old.st.want = ARM.filter(g => !old.st.on[g] && !old.st.air[g] && (list.includes(g) || more)); old.st.more = more; return; } for (const t of [...things]) if (t.worn === side) { if (t.band) t.band.free(); t.gone(); } worn[side] = n; if (worn[side === 'left' ? 'right' : 'left'] !== n) worn.all = null; worn.t = -1e9; worn.only = null; put('csuit', n); CALL[side] = squad(n, side, more === 'hold' ? ARM : list, more); }
const seen = s => { const H = body[s]; return H && performance.now() - H.at < 250 ? H : null; };
/* arm stretched out in front with an open hand */
function out(H) { const P = palmOf(H); if (!P || !P.open) return null; const h = mp(head), d = sub(P.c, h); return Math.hypot(d[0], d[2]) > .36 && d[1] > -.62 && d[1] < .35 ? P : null; }
const busyHand = s => [...src.values()].some(x => x.key && x.key.handedness === s && x.g), full = s => worn[s] && !CALL[s];
function call(a) {
  if (!session) return 'Put Jarvis in your room first, sir.'; const t = String(a || '').toLowerCase(), n = Object.keys(SUITS).find(k => t.includes(k.toLowerCase()) || k !== 'My suit' && t.includes(k.split(' ')[0].toLowerCase())) || fav(), what = /glove|gauntlet|hand/.test(t) ? 'glove' : /sleeve|arm\b/.test(t) ? 'sleeve' : /suit|all|everything/.test(t) ? 'suit' : 'glove', side = /left/.test(t) ? 'left' : /right/.test(t) ? 'right' : null;
  Object.assign(ask2, { what, side, n, t: performance.now() }); return what === 'suit' ? 'Incoming, sir. Hold your arms out.' : 'On its way, sir. Hold out your ' + (side ? side + ' ' : '') + 'hand.';
}
function deliver(s) { const { what, n } = ask2; ask2.what = null; if (what === 'suit') { for (const k of ['left', 'right']) { if (worn[k] !== n || !full(k)) { if (worn[k] !== n) CALL[k] = null; begin(k, n, ARM, 'auto'); } } worn.all = n; CALL.body = squad(n, 'body', BODY, 'auto'); CALL.body.st.hadAt = performance.now(); } else { if (worn[s] === n && full(s)) { say('You’re already wearing it, sir.'); return; } begin(s, n, what === 'glove' ? ['glove'] : ARM, what === 'glove' ? 'hold' : 'auto'); } }
let last9 = 0;
ADD.each.push(ms => {
  const dt = Math.min(.05, Math.max(0, (ms - last9) / 1000)), now9 = performance.now(); last9 = ms; if (!session) { CALL.left = CALL.right = CALL.body = null; ask2.what = null; return; } if (!placed) return;
  /* asked for out loud: wait for a hand to be held out */
  if (ask2.what) { const S2 = ask2.side ? [ask2.side] : ['right', 'left'], s = S2.find(k => seen(k) && out(seen(k))) || (ask2.what === 'suit' && S2.find(seen)); if (s) deliver(s); else if (now9 - ask2.t > 15e3) { ask2.what = null; say('I didn’t see your hand, sir. Ask me again when you’re ready.'); } }
  for (const s of ['left', 'right']) {
    const H = seen(s), P = H && out(H), C = CALL[s]; if (C && !worn[s]) CALL[s] = null; if (!worn[s] && hold[s + 'w']) rest2[s] = now9 + 2500; hold[s + 'w'] = !!worn[s];
    /* or just hold your hand out, palm up, for a moment */
    const may = P && P.n[1] > .7 && !ADD.busy() && !busyHand(s) && !close(P.c, .1) && now9 > rest2[s] && (!worn[s] || C && !C.st.want.length && !Object.keys(C.st.air).length && !full(s) && Object.keys(C.st.on).length < 4);
    hold[s] = Math.min(1, Math.max(0, hold[s] + (may ? dt / 1.2 : -dt * 3))); if (may && hold[s] > .12) { const c = glow(fav()), u = [1, 0, 0], w = [0, 0, 1]; for (let i = 0; i < 28; i++) if (i / 28 < hold[s]) { const a = i * .2244; fx.v.push(...add(P.c, add(sc(u, Math.cos(a) * .085), sc(w, Math.sin(a) * .085))), ...c, .012); } }
    if (hold[s] >= 1) { hold[s] = 0; begin(s, worn[s] || fav(), ARM, 'hold'); say('Incoming, sir.'); }
  }
  for (const w of ['left', 'right', 'body']) { const C = CALL[w]; if (!C) continue; const st = C.st, up1 = now9 - st.seen < 200, H = w === 'body' ? null : seen(w), flying = Object.keys(st.air);
    if (w === 'body') { if (worn.all !== st.n) { CALL.body = null; continue; } if (!(body.b && body.b.hips) && now9 - st.hadAt > 6000) { CALL.body = null; say('I can’t see your body, sir, so I’ve sent the sleeves.'); continue; } } 
    st.gap -= dt; if (st.want.length && st.gap <= 0 && (w === 'body' ? body.b && body.b.hips && body.b['left-arm-upper'] && body.b['right-arm-upper'] : H)) { const first = !Object.keys(st.on).length && !flying.length; if (st.more === 'auto' ? true : first ? true : !flying.length && out(H)) { launch(st); st.gap = st.more === 'auto' ? .38 : GAP; } }
    /* put your hand down and the rest stays away */
    if (st.more === 'hold' && !flying.length && st.on.glove && H && !out(H)) { st.low = (st.low || 0) + dt; if (st.low > .6) st.want = []; } else st.low = 0;
    for (const g of flying) { const q = st.air[g]; if (q.goal && up1) q.u += dt / FLY; if (q.p) { const c = glow(st.n), v = q.was ? sub(q.p, q.was) : [0, 0, 0]; for (let i = 0; i < 9; i++) fx.v.push(...sub(q.p, sc(v, i * .8)), ...sc(c, (.55 - i * .055) * (1 - .85 * Math.min(1, q.u))), (.07 - i * .006) * (1 - .7 * Math.min(1, q.u))); q.was = q.p; } if (q.u >= 1 && q.goal) landed(st, g, q); }
    if (!st.want.length && !Object.keys(st.air).length && Object.keys(st.on).length >= 4) { CALL[w] = null; if (!CALL.left && !CALL.right && !CALL.body) say('A perfect fit, sir.'); } }
});
DO.call = a => call(a);
ADD.rules.push(() => 'call (arg: glove, sleeve or suit, then left or right if they say which, and a suit name if given; the pieces fly across the room onto them. Use for call my glove, call my suit, suit to me).');
window.SUITCALL = { call, squad, hold, ask2, out };
})();
