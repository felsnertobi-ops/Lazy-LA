/* Two boxes, two players. The host sets up the whole game and sends a link; whoever opens it is the guest and gets the other box with the same settings.
   Everybody runs their own station. Only what goes through the block wires, the telephone and the clock travels.
   What must not get lost (block, trains, telephone) carries a number, is sent again until it is confirmed, and is used only once and in order. */
(function () {
'use strict';
const V = 3, N = window.NET = { role: '', state: '', name: '', code: '', cfg: null, mate: null, on: () => {} }, clean = (s, n) => String(s == null ? '' : s).slice(0, n), rid = () => Math.random().toString(36).slice(2, 10);
const uid = rid(); let gid = ''; try { gid = localStorage.getItem('lazy.gid') || ''; if (!gid) localStorage.setItem('lazy.gid', gid = rid() + rid()); } catch (e) { gid = rid(); }
let wire = null, line = false, mine = { uid, name: '', ready: false, sd: 0 }, his = null, cutT = 0, seatG = '', out = [], sn = 0, got = 0, hold = new Map(), sent = 0;
/* only on its own website: on claude.ai the browsers may not talk to each other */
N.web = !window.claude && !!window.P2P && /^https?:$/.test(location.protocol);
N.link = () => location.origin + location.pathname + '?join=' + encodeURIComponent(N.code);
const setS = s => { if (N.state === s) return; N.state = s; N.on('state', s); }, me = () => Object.assign({ k: 'p' }, mine, N.role === 'host' ? { cfg: N.cfg } : {});
const wipe = () => { out = []; sn = 0; got = 0; hold.clear(); };
function drop(why) { clearTimeout(cutT); cutT = 0; const old = N.mate; N.mate = null; wipe(); if (old) N.on('left', old, why); }
/* both sit at their desks in the same shift: coupled */
function pair() { const ok = line && his && his.ready && mine.ready && his.sd === mine.sd; if (N.mate && (!his || his.uid !== N.mate.uid || his.sd !== N.mate.sd || mine.sd !== N.mate.sd || !his.ready)) drop(his && his.uid === N.mate.uid ? 'shift' : 'new'); if (ok && !N.mate) { wipe(); N.mate = { uid: his.uid, sd: his.sd, name: his.name }; N.on('mate', N.mate); } }
function data(m) { if (m.k === 'p') { his = { uid: clean(m.uid, 20), name: clean(m.name, 20) || N.fr || 'Your friend', ready: !!m.ready, sd: +m.sd || 0 }; if (N.role === 'guest' && m.cfg && typeof m.cfg === 'object') { /* another shift: its clock counts from now on */ if (Number.isFinite(+m.cfg.t) && (!N.time || !N.cfg || N.cfg.sd !== m.cfg.sd)) N.time = { t: +m.cfg.t, v: Math.max(0, Math.min(5, +m.cfg.v || 1)), at: performance.now() }; N.cfg = m.cfg; N.on('cfg', m.cfg); } pair(); N.on('state', N.state); return; }
  if (m.k === 'c') { if (N.role === 'guest' && Number.isFinite(+m.t)) { N.time = { t: +m.t, v: Math.max(0, Math.min(5, +m.v || 1)), at: performance.now() }; N.on('clock', N.time); } return; }
  if (!N.mate) return; if (m.k === 'a') { if (m.sd === N.mate.sd) out = out.filter(q => q.i > +m.i); return; }
  if (m.k === 'm' && m.sd === N.mate.sd && Array.isArray(m.l)) { for (const q of m.l.slice(0, 60)) if (q && +q.i > got) hold.set(+q.i, q.d); while (hold.has(got + 1)) { const x = hold.get(++got); hold.delete(got); if (x && typeof x === 'object') N.on('msg', x); } wire.send({ k: 'a', sd: N.mate.sd, i: got }); } }
/* a short break in the line is no reason to send anybody home: the computer takes over only after a while */
const up = () => { line = true; clearTimeout(cutT); cutT = 0; wire.send(me()); setS('on'); pair(); flush(); }, down = () => { line = false; if (N.mate && !cutT) cutT = setTimeout(() => { cutT = 0; his = null; drop('gone'); }, 12000); if (!N.mate) his = null; setS(N.role === 'host' ? 'open' : 'calling'); };
N.host = async (code, name, cfg) => { if (wire) return true; if (!P2P.can() || !await P2P.ready()) { setS('no'); return false; } N.role = 'host'; N.code = code; mine.name = name; N.cfg = cfg; setS('start'); wire = P2P.host(code, { hello: m => { if (+m.v !== V) return 'old'; if (line && seatG && m.gid !== seatG) return 'full'; seatG = clean(m.gid, 40); return true; }, up, down, data, state: s => { if (!line) setS(s); } }); return true; };
N.join = async (code, name) => { if (wire) return true; if (!P2P.can() || !await P2P.ready()) { setS('no'); return false; } N.role = 'guest'; N.code = code; mine.name = name; setS('calling'); wire = P2P.join(code, { hi: () => ({ k: 'hi', v: V, gid }), up, down, data, state: s => { if (!line) setS(s); } }); return true; };
const tell = () => { if (wire && line) wire.send(me()); };
N.tell = cfg => { N.cfg = cfg; tell(); }; N.rename = n => { mine.name = n; tell(); };
/* at the desk, in the shift with this number */
N.sit = sd => { mine.ready = true; mine.sd = sd; tell(); pair(); };
N.first = () => N.role === 'host';
/* the host's clock, as it stands now */
N.now = () => { const q = N.time; return q ? q.t + (performance.now() - q.at) / 1000 * q.v : N.cfg ? N.cfg.t : 0; };
function flush() { if (!N.mate || !line || !out.length) return; sent = performance.now(); wire.send({ k: 'm', sd: N.mate.sd, l: out.slice(0, 40) }); }
N.send = d => { if (!N.mate) return; out.push({ i: ++sn, d }); flush(); }; setInterval(() => { if (out.length && performance.now() - sent > 900) flush(); }, 300);
N.clock = (t, v) => { if (line && N.role === 'host') wire.send({ k: 'c', t: Math.round(t * 10) / 10, v }); };
addEventListener('pagehide', () => { if (wire) wire.close(); });
/* back out of the browser's memory: the old line is gone for good */
addEventListener('pageshow', e => { if (e.persisted && wire) location.reload(); });
})();
