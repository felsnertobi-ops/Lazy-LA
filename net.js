/* Two boxes, two players. Everybody runs their own station; only what goes through the block wires and the telephone travels.
   Messages can get lost on the way, so each one carries a number, is sent again until it is confirmed, and is used only once and in order. */
(function () {
'use strict';
const N = window.NET = { room: null, me: null, people: [], mate: null, name: 'Player', group: 'main', st: '', since: 0, seed: 0, on: () => {} };
const clean = (s, n) => String(s == null ? '' : s).slice(0, n); let base = null, off = [], out = [], sn = 0, got = 0, hold = new Map(), sid = Math.random().toString(36).slice(2, 9), clock = null;
N.use = async () => { if (N.asked) return N.asked; return N.asked = (async () => { try { base = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { base = null; } if (!base && window.P2P && !window.claude) try { base = await window.P2P.use(); N.direct = !!base; } catch (e) { base = null; } return !!base; })(); };
const pres = o => { if (N.room) N.room.presence(o).catch(() => {}); };
N.tell = o => pres(o);
/* a group has its own room. Without a place yet you only look who is there */
N.enter = async group => { if (!base) return false; for (const f of off) try { f(); } catch (e) {} off = []; if (N.room && N.room.leave) try { N.room.leave(); } catch (e) {} N.people = []; drop(); N.group = group || 'main'; try { N.room = await base.join('lazy-' + N.group.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)); } catch (e) { N.room = base; }
  if (N.room && N.room.state) { N.room.onstate = () => N.on('people'); }
  const lis = (t, f) => off.push(N.room.on(t, m => { if (m.sameTab) return; try { f(m, m.data && typeof m.data === 'object' ? m.data : {}); } catch (e) { console.warn(e); } }));
  lis('a', (m, d) => { if (N.mate && m.peer === N.mate.id && d.s === sid) out = out.filter(q => q.i > d.i); });
  lis('m', (m, d) => { if (!N.mate || m.peer !== N.mate.id || d.to !== N.me || !Array.isArray(d.l)) return; if (N.mate.sid !== d.s) { N.mate.sid = d.s; got = 0; hold.clear(); } for (const q of d.l.slice(0, 40)) if (q && +q.i > got) hold.set(+q.i, q.d); while (hold.has(got + 1)) { const x = hold.get(++got); hold.delete(got); if (x && typeof x === 'object') N.on('msg', x); } N.room.emit('a', { s: d.s, i: got }).catch(() => {}); });
  lis('c', (m, d) => { if (N.mate && m.peer === N.mate.id && Number.isFinite(+d.t)) { clock = { t: +d.t, v: Math.max(0, Math.min(5, +d.v || 1)), at: performance.now() }; N.on('clock', clock); } });
  off.push(N.room.onPeers(c => { N.people = c.peers.filter(p => p.kind !== 'agent').map(p => { const q = p.presence || {}; return { id: p.peer, me: !!p.sameTab, name: clean(q.name || 'Somebody', 20), st: q.st === 'LA' || q.st === 'ZW' ? q.st : '', since: +q.since || 0, seed: +q.seed || 1, t: +q.t || 0 }; }); const me = N.people.find(p => p.me); if (me) N.me = me.id; pair(); N.on('people'); }));
  pres({ name: N.name, st: N.st, since: N.since, seed: N.seed }); return true; };
/* who sits in the other box: the one who has been there longest. The same for him, so both must agree on each other */
const first = st => N.people.filter(p => p.st === st).sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1))[0];
function pair() { const o = N.st && first(N.st === 'LA' ? 'ZW' : 'LA'), mine = N.st && first(N.st), m = o && mine && mine.me ? o : null; N.taken = !!(mine && !mine.me); if (m && N.mate && m.id === N.mate.id) { Object.assign(N.mate, { name: m.name }); return; } if (!m && !N.mate) return; const old = N.mate; if (old) { drop(); N.on('left', old); } if (m) { N.mate = Object.assign({}, m); N.on('mate', N.mate); } }
function drop() { N.mate = null; out = []; sn = 0; got = 0; hold.clear(); clock = null; sid = Math.random().toString(36).slice(2, 9); }
N.sit = (st, seed) => { N.st = st; N.since = Date.now(); N.seed = seed; pres({ name: N.name, st, since: N.since, seed }); pair(); };
N.older = () => N.mate && (N.since < N.mate.since || N.since === N.mate.since && N.me < N.mate.id);
let sent = 0; const flush = () => { if (!N.mate || !out.length) return; sent = performance.now(); const l = []; let n = 0; for (const q of out) { n += JSON.stringify(q).length; if (n > 3200 && l.length) break; l.push(q); } N.room.emit('m', { to: N.mate.id, s: sid, l }).catch(e => { if (e && e.code === 'not_permitted') N.denied = 1; }); };
N.send = d => { if (!N.mate) return; out.push({ i: ++sn, d }); flush(); };
setInterval(() => { if (out.length && performance.now() - sent > 900) flush(); }, 300);
N.clock = (t, v) => { if (N.mate) N.room.emit('c', { t: Math.round(t * 10) / 10, v }).catch(() => {}); };
})();
