/* Cinema: a big curved screen in your dimmed room, for your own video files and free films.
   Netflix and other paid services protect their video, so those open in the browser instead. */
(() => {
'use strict';
if (!window.APPS) return;
const { VIEW, hub, go, note, stopAct } = window.APPS;
ICON.Cinema = x => { x.rect(2.5, 4, 19, 12); x.moveTo(10, 7.5); x.lineTo(14.5, 10); x.lineTo(10, 12.5); x.closePath(); x.moveTo(6, 20); x.lineTo(18, 20); };
const FREE = [['Big Buck Bunny', 'Big Buck Bunny 4K.webm', 'Funny cartoon'], ['Sintel', 'Sintel movie 4K.webm', 'Fantasy, some fighting'], ['Tears of Steel', 'Tears of Steel in 4k - Official Blender Foundation release.webm', 'Robots, some fighting']];
/* only these addresses can ever be opened */
const WEB = { Netflix: ['https://www.netflix.com/', q => 'https://www.netflix.com/search?q=' + q], 'Disney+': ['https://www.disneyplus.com/'], 'Prime Video': ['https://www.primevideo.com/'], 'BBC iPlayer': ['https://www.bbc.co.uk/iplayer', q => 'https://www.bbc.co.uk/iplayer/search?q=' + q], ITVX: ['https://www.itv.com/'], 'Channel 4': ['https://www.channel4.com/'], 'Apple TV': ['https://tv.apple.com/'] };
const C = { v: null, t: null, name: '', mine: [], vol: .8, dark: 0, fresh: false, size: 0, saw: 0, core: false, busy: false };
const clock = s => { s = Math.max(0, Math.floor(s || 0)); return (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- the screen ---------- */
const PV = prog('in vec3 a;in vec2 b;uniform mat4 m;out vec2 t;void main(){t=b;gl_Position=m*vec4(a,1.);}', 'in vec2 t;uniform sampler2D s;uniform float k;out vec4 o;void main(){vec2 e=smoothstep(vec2(0.),vec2(.004,.006),t)*smoothstep(vec2(0.),vec2(.004,.006),1.-t);o=vec4(texture(s,t).rgb*k,1.)*e.x*e.y;}');
const WIDE = 2.6, BEND = .26; let sheet1 = null, asp = 0;
const screen = new Thing({ off: true, film: true, bend: BEND, box: [[-WIDE / 2, -.73, -.03], [WIDE / 2, .73, .03]], make(o) {} });
function shapeUp(a) { if (Math.abs(a - asp) < .002) return; asp = a; const R = 1 / BEND, h = WIDE / a; if (sheet1) gl.deleteVertexArray(sheet1.o); sheet1 = grid(40, 1, (u, v) => { const g = (u - .5) * WIDE / R; return [Math.sin(g) * R, (.5 - v) * h, R - Math.cos(g) * R, u, v]; }); screen.box = [[-WIDE / 2, -h / 2, -.03], [WIDE / 2, h / 2, .03]]; }
screen.paintMore = () => { if (!C.t || !C.size || !sheet1) return; gl.useProgram(PV.p); gl.uniformMatrix4fv(PV.u.m, false, screen.m); gl.uniform1f(PV.u.k, 1); gl.bindTexture(gl.TEXTURE_2D, C.t); gl.bindVertexArray(sheet1.o); gl.drawElements(gl.TRIANGLES, sheet1.n, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); };
/* turn the real room down, like cinema lights */
const box1 = new Mesh(); { const r = 9, P = (x, y, z) => [x * r, y * r, z * r], K = [0, 0, 0, 1]; for (const s of [-1, 1]) { box1.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), K); box1.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), K); box1.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), K); } box1.up(); }
ADD.under = (vp, eye) => { if (C.dark < .01) return; gl.useProgram(PC.p); tone(false); gl.uniform4f(PC.u.c, 0, 0, 0, C.dark); gl.uniformMatrix4fv(PC.u.m, false, shift(vp, eye)); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); box1.draw(); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.uniform4f(PC.u.c, 1, 1, 1, 1); };

/* ---------- the controls: they fade away while you watch ---------- */
const bar1 = new Thing({ off: true, tilt: -.25, make(o) {
  o.frame(.66, .17); const v = C.v; if (!v) return; o.boards.push(paint([0, .045, .003], .62, .06, (x, w, h) => { x.textBaseline = 'middle'; const d = v.duration || 0, k = d && isFinite(d) ? v.currentTime / d : 0; F(x, C.name, 6, h * .32, 36, '#effcff', 'left', 600, w * .6); F(x, C.msg || clock(v.currentTime) + (d && isFinite(d) ? ' / ' + clock(d) : ''), w - 6, h * .32, 32, '#ffcf7a', 'right'); x.fillStyle = 'rgba(120,225,255,.25)'; x.fillRect(6, h * .78, w - 12, 8); x.fillStyle = '#35e0ff'; x.fillRect(6, h * .78, (w - 12) * k, 8); }));
  [['Back 10', () => skip(-10)], [v.paused ? 'Play' : 'Pause', () => toggle()], ['Forward 10', () => skip(10)], ['Quieter', () => loud1(-.15)], ['Louder', () => loud1(.15)], ['Smaller', () => size1(.85)], ['Bigger', () => size1(1.18)], ['Stop', () => stop()]].forEach(([n, f], i) => o.boards.push(button(n, [-.2765 + i * .079, -.03, .004], .074, .05, f, n === 'Play')));
  for (const b of o.boards) b.soft = true;
} });
bar1.tick = ms => { const t = performance.now(); if (!C.v) return; bar1.calm = !C.v.paused && !C.msg && t - (bar1.seen || 0) > 2500; if (!bar1.calm && t - (C.drawn || 0) > 1000) { C.drawn = t; bar1.build(); } };
const wake9 = () => { bar1.seen = performance.now(); C.drawn = 0; };
function toggle(on) { const v = C.v; if (!v) return; if (on === undefined ? v.paused : on) v.play().catch(() => { C.msg = 'Touch Play'; wake9(); }); else v.pause(); C.msg = ''; wake9(); }
function skip(s) { const v = C.v; if (!v) return; const d = isFinite(v.duration) ? v.duration : 1e9; v.currentTime = clamp(v.currentTime + s, 0, Math.max(0, d - .2)); wake9(); }
function loud1(k) { C.vol = clamp(C.vol + k, 0, 1); wake9(); }
function size1(k) { screen.s = clamp(screen.s * k, .3, 2.4); wake9(); }

/* ---------- starting and stopping ---------- */
function place1() { const e = mp(head), f = norm([-head[8], 0, -head[10]]); screen.s = 1.25; screen.p = add(e, add(sc(f, 2.9), [0, .1, 0])); screen.face(); screen.moved = true; show(bar1, 0, -.38, .6); }
function open1(url, name, cross) {
  stop(true); stopAct(); if (window.LAB && LAB.S.open) LAB.open(false); if (!uni.off) uni.off = ctl.off = true; if (!world.off) worldShow(false); for (const p of POPS()) p.off = true; C.chart = !chart.off && !chart.moved; if (C.chart) chart.off = true;
  const v = document.createElement('video'); if (cross) v.crossOrigin = 'anonymous'; v.playsInline = true; v.loop = false; v.preload = 'auto'; v.src = url; v.volume = C.vol; C.v = v; C.name = name; C.size = 0; C.msg = 'Loading…'; C.busy = true; C.fresh = false;
  v.onplaying = () => { if (C.v === v) { C.msg = ''; wake9(); } }; v.onwaiting = () => { if (C.v === v) { C.msg = 'Loading…'; wake9(); } }; v.onended = () => { if (C.v === v) { stop(); say('The end. Lights up, sir.'); } };
  v.onerror = () => { if (C.v !== v) return; stop(); const m = cross ? 'That film wouldn’t load. Check your internet and try again.' : 'Your headset can’t play that file. MP4 files usually work best.'; go('Cinema', m); say(m); };
  if (v.requestVideoFrameCallback) { const f = () => { if (C.v !== v) return; C.fresh = true; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); } else C.fresh = null;
  place1(); screen.off = bar1.off = false; menu.off = true; menu.build(); deskSync(); wake9(); bar1.build(); v.play().catch(e => { if (C.v === v && e && e.name === 'NotAllowedError') { C.msg = 'Touch Play'; wake9(); } });
}
function stop(quiet) { const v = C.v; if (!v) return; C.v = null; C.busy = false; v.pause(); v.onerror = v.onended = v.onwaiting = v.onplaying = null; v.removeAttribute('src'); v.load(); if (C.t) { gl.deleteTexture(C.t); C.t = null; } C.size = 0; screen.off = bar1.off = true; menu.off = false; core.off = false; if (C.chart) { chart.off = false; C.chart = false; } menu.build(); deskSync(); if (!quiet) beep(420, .1); }
/* ask Wikimedia for a 1080p version: about as sharp as the headset can show at this size */
async function free(f) { go('Cinema', 'Finding ' + f[0] + '…'); try { const r = await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', prop: 'videoinfo', viprop: 'url|derivatives', titles: 'File:' + f[1] })), q = Object.values((await r.json()).query.pages)[0], I = q && q.videoinfo && q.videoinfo[0]; if (!I) throw 0; const D = (I.derivatives || []).filter(d => /webm/.test(d.type || '') && /^https:/.test(d.src || '') && d.height).sort((a, b) => Math.abs(a.height - 1080) - Math.abs(b.height - 1080)), u = new URL(D.length ? D[0].src : I.url); if (!/(^|\.)wikimedia\.org$/.test(u.hostname)) throw 0; open1(u.href, f[0], true); return 'Dimming the lights, sir. Enjoy ' + f[0] + '.'; } catch (e) { const m = 'I couldn’t reach the free films. Check your internet and try again.'; go('Cinema', m); return m; } }
function online(a) { const [n, ...q] = String(a).split('|').map(x => x.trim()), k = Object.keys(WEB).find(x => x.toLowerCase().replace(/\W/g, '') === n.toLowerCase().replace(/\W/g, '')) || Object.keys(WEB).find(x => n && (x.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(x.toLowerCase().split(' ')[0].replace('+', '')))); if (!k) return 'I can open ' + Object.keys(WEB).join(', ') + ', sir.'; const t = q.join(' ').trim(), W = WEB[k], url = t && W[1] ? W[1](encodeURIComponent(t)) : W[0]; stop(true); setTimeout(() => { const gone = () => setTimeout(() => window.CINEMA.leave(url), 350); if (session) { session.addEventListener('end', gone, { once: true }); session.end(); } else gone(); }, 2600); return 'Taking you to ' + k + ', sir. Press Back when you want me again.'; }

/* ---------- every frame ---------- */
ADD.each.push(ms => {
  const v = C.v; if (!session && v && C.inRoom) { stop(true); } C.inRoom = !!session; const want1 = C.v && !C.v.paused ? .84 : C.v ? .45 : 0; C.dark += (want1 - C.dark) * .05; if (C.dark < .005) C.dark = 0; ADD.norays = !!C.v && !C.v.paused && !!bar1.calm; if (!C.v) return; if (window.LAB && LAB.S.open || APPS.A.act || !uni.off || !world.off) { stop(true); return; }
  const quiet = rec || busy || talk > .012; v.volume = clamp(v.volume + (C.vol * (quiet ? .18 : 1) - v.volume) * .12, 0, 1); core.off = !rec && !busy && talk < .012; menu.off = true;
  if (v.readyState >= 2 && v.videoWidth && (C.fresh || C.fresh === null && v.currentTime !== C.saw || !C.size)) { C.fresh = C.fresh === null ? null : false; C.saw = v.currentTime; const w = v.videoWidth, h = v.videoHeight, z = w * 1e5 + h; try { if (!C.t) { C.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, C.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); } else gl.bindTexture(gl.TEXTURE_2D, C.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (z !== C.size) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); C.size = z; shapeUp(w / h); } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, v); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); } catch (e) { stop(); go('Cinema', 'That video can’t be shown on a hologram.'); } }
});
const B9 = ADD.busy, C9 = ADD.close, P9 = ADD.place; ADD.busy = () => B9() || C.busy; ADD.close = () => { C9(); stop(true); }; ADD.place = () => { P9(); if (C.v) place1(); };

/* ---------- the app, and voice ---------- */
VIEW.Cinema = (o, btn, txt) => {
  const head3 = (t, y) => o.boards.push(paint([0, y, .003], .56, .028, (x, w, h) => { x.textBaseline = 'middle'; F(x, t, 4, h / 2, 31, '#7fe9ff'); }));
  head3('Your videos', .208); if (C.mine.length) C.mine.slice(0, 3).forEach((f, i) => btn(f.name.replace(/\.\w+$/, '').slice(0, 26), -.19 + i * .19, .165, .182, .05, () => { open1(f.url, f.name.replace(/\.\w+$/, '').slice(0, 40)); }, false, 'mine' + i)); else txt(.165, .05, ['Pick some in Settings before you come in.'], 31);
  head3('Free films', .108); FREE.forEach((f, i) => { btn(f[0], -.19 + i * .19, .065, .182, .05, async () => APPS.tell(await free(f)), true); o.boards.push(paint([-.19 + i * .19, .029, .003], .182, .02, (x, w, h) => { x.textBaseline = 'middle'; F(x, f[2], w / 2, h / 2, 23, '#9fd4e4', 'center', 500, w - 6); })); });
  head3('These leave the room and open in your browser', -.022); Object.keys(WEB).forEach((k, i) => btn(k, (i < 4 ? -.2115 : -.141) + (i % 4) * .141, i < 4 ? -.065 : -.12, .133, .046, () => APPS.tell(online(k))));
  txt(-.2, .07, ['Paid services lock their films, so they can’t play on a hologram. In the browser, touch More options, then Focus, for a cinema feel.'], 28);
};
const named = a => FREE.find(f => a.includes(f[0].toLowerCase())) || (/bunny/.test(a) ? FREE[0] : /steel/.test(a) ? FREE[2] : null);
DO.cinema = async a => { a = String(a || '').toLowerCase(); const n = +(a.match(/\d+/) || [0])[0], f = named(a); if (f) return free(f); if (C.v) { if (/pause|wait|hold/.test(a)) { toggle(false); return 'Paused, sir.'; } if (/stop|close|off|end/.test(a)) { stop(); return 'Lights up, sir.'; } if (/back|rewind/.test(a)) { skip(-(n || 10)); return; } if (/forward|skip/.test(a)) { skip(n || 10); return; } if (/big/.test(a)) { size1(1.3); return; } if (/small/.test(a)) { size1(.75); return; } if (/loud|up/.test(a)) { loud1(.2); return; } if (/quiet|down/.test(a)) { loud1(-.2); return; } if (/play|resume|continue/.test(a)) { toggle(true); return; } } const m = C.mine.find(x => a && x.name.toLowerCase().includes(a)) || (/my (video|film)/.test(a) && C.mine[0]); if (m) { open1(m.url, m.name.replace(/\.\w+$/, '')); return 'Dimming the lights, sir.'; } go('Cinema'); return 'What shall we watch, sir?'; };
DO.stream = a => online(a);
STEP_ADD();
function STEP_ADD() { ADD.rules.push(() => `cinema (arg: ${FREE.map(f => f[0]).join(', ')}, my video, or empty to open the cinema; while a film is on: pause, play, stop, back 10, forward 10, bigger, smaller, louder or quieter); stream (arg: one of ${Object.keys(WEB).join(', ')}, then | and a title if they gave one; leaves the room and opens that site in the browser, because paid services can’t play inside the room).`); ADD.facts.push(() => C.v ? ` Cinema: ${C.name} is ${C.v.paused ? 'paused' : 'playing'} at ${clock(C.v.currentTime)}.` : ''); }
const vf = $('vf'); if (vf) vf.onchange = () => { for (const m of C.mine) URL.revokeObjectURL(m.url); C.mine = [...vf.files].slice(0, 3).map(f => ({ name: f.name, url: URL.createObjectURL(f) })); $('vfr').textContent = C.mine.length ? C.mine.length + (C.mine.length > 1 ? ' videos' : ' video') + ' ready. In the room, touch Apps, then Cinema.' : ''; if (!hub.off) hub.build(); };
window.CINEMA = { C, screen, bar1, open1, stop, free, online, toggle, leave: u => location.assign(u) };
hub.build();
})();
