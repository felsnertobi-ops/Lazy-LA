/* Playing together without any account: the browsers talk to each other directly (WebRTC). A free meeting point (PeerJS) only brings them together.
   Everybody with the same game code meets in one room. The first one in holds the room and passes messages on; if he leaves, somebody else takes over by himself. */
(function () {
'use strict';
const uid = Math.random().toString(36).slice(2, 10), opt = () => Object.assign({ debug: 0 }, window.PEEROPT || {});
const loadPeer = () => window.Peer ? Promise.resolve(true) : new Promise(r => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = () => r(!!window.Peer); s.onerror = () => r(false); document.head.append(s); });
function room(name) {
  const id0 = 'lazyla-1-' + name, H = {}, pc = []; let me = {}, dead = false, peer = null, host = false, up = null, links = new Map(), all = new Map(), state = 'start', tries = 0, tm = null;
  const list = () => { const l = [{ peer: uid, sameTab: true, presence: me }]; for (const [k, p] of all) if (k !== uid) l.push({ peer: k, sameTab: false, presence: p }); return { peers: l }; };
  const tell = () => { const c = list(); for (const f of pc) try { f(c); } catch (e) { console.warn(e); } };
  const hear = (from, t, d) => { for (const f of H[t] || []) f({ peer: from, sameTab: false, data: d }); };
  const set = s => { if (state !== s) { state = s; if (R.onstate) R.onstate(s); } };
  /* the holder: keeps the list and hands everything on */
  const cast = (m, but) => { for (const [k, c] of links) if (k !== but && c.open) try { c.send(m); } catch (e) {} };
  const castList = () => { const o = {}; o[uid] = me; for (const [k, p] of all) o[k] = p; cast({ k: 'l', o }); tell(); };
  const again = ms => { if (dead) return; clearTimeout(tm); tm = setTimeout(start, ms); };
  function close() { clearTimeout(tm); for (const c of links.values()) try { c.close(); } catch (e) {} links.clear(); up = null; all.clear(); if (peer) { const p = peer; peer = null; try { p.destroy(); } catch (e) {} } host = false; }
  /* first try to hold the room. If the name is taken, somebody else holds it: join him */
  function start() { if (dead) return; close(); const p = peer = new window.Peer(id0, opt()); let done = false;
    p.on('open', () => { if (peer !== p) return; done = true; host = true; tries = 0; set('host'); tell(); });
    p.on('connection', c => { let k = null, last = Date.now(); c.on('data', m => { last = Date.now(); if (!m || typeof m !== 'object') return; if (m.k === 'hi') { k = String(m.u).slice(0, 20); links.set(k, c); all.set(k, m.p || {}); return castList(); } if (!k) return; if (m.k === 'p') { all.set(k, m.p || {}); castList(); } else if (m.k === 'e') { hear(k, m.t, m.d); cast({ k: 'e', f: k, t: m.t, d: m.d }, k); } else if (m.k === 'ping') c.send({ k: 'pong' }); }); const off = () => { clearInterval(iv); if (k && links.get(k) === c) { links.delete(k); all.delete(k); castList(); } }, iv = setInterval(() => { if (Date.now() - last > 14000) { off(); try { c.close(); } catch (e) {} } }, 3000); c.on('close', off); c.on('error', off); });
    p.on('disconnected', () => { if (peer === p && host && !dead) try { p.reconnect(); } catch (e) {} });
    p.on('error', e => { if (peer !== p) return; if (e.type === 'unavailable-id' && !done) return join(); if (host && links.size) return; if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' || e.type === 'socket-closed') { set('offline'); again(Math.min(15000, 2000 * ++tries)); } }); }
  function join() { close(); const p = peer = new window.Peer(opt()); let ok = false; const fail = why => { if (peer !== p) return; if (why === 'blocked') set('blocked'); peer = null; try { p.destroy(); } catch (e) {} all.clear(); tell(); again(1200 + Math.random() * 1800); };
    p.on('open', () => { const c = up = p.connect(id0, { reliable: true }), t0 = setTimeout(() => { if (!ok) fail('blocked'); }, 14000); let last = Date.now(), iv = 0; c.on('open', () => { ok = true; clearTimeout(t0); tries = 0; set('guest'); c.send({ k: 'hi', u: uid, p: me }); iv = setInterval(() => { if (Date.now() - last > 14000) { clearInterval(iv); return fail(); } try { c.send({ k: 'ping' }); } catch (e) {} }, 3000); }); c.on('data', m => { last = Date.now(); if (!m || typeof m !== 'object') return; if (m.k === 'l') { all.clear(); for (const k in m.o) if (k !== uid) all.set(k, m.o[k] || {}); tell(); } else if (m.k === 'e') hear(String(m.f), m.t, m.d); else if (m.k === 'e0') hear(String(m.f), m.t, m.d); }); c.on('close', () => { clearInterval(iv); fail(); }); });
    p.on('error', e => { if (e.type === 'peer-unavailable') { if (peer === p) { peer = null; try { p.destroy(); } catch (x) {} again(150 + Math.random() * 500); } } else if (!ok) fail(); }); }
  const send = m => { if (host) cast(m); else if (up && up.open) up.send(m); };
  const R = { state: () => state, emit: async (t, d) => { send(host ? { k: 'e', f: uid, t, d } : { k: 'e', t, d }); }, on: (t, f) => { (H[t] = H[t] || []).push(f); return () => { H[t] = H[t].filter(q => q !== f); }; }, presence: async o => { me = Object.assign({}, me, o); if (host) castList(); else { send({ k: 'p', p: me }); tell(); } }, onPeers: f => { pc.push(f); f(list()); return () => { const i = pc.indexOf(f); if (i >= 0) pc.splice(i, 1); }; }, leave: () => { dead = true; close(); } };
  addEventListener('pagehide', () => { dead = true; close(); }); start(); return R; }
window.P2P = { use: async () => window.RTCPeerConnection && await loadPeer() ? { join: async n => { const r = room(n); await new Promise(ok => { const t = setTimeout(ok, 9000), i = setInterval(() => { if (/host|guest|blocked|offline/.test(r.state())) { clearInterval(i); clearTimeout(t); ok(); } }, 100); }); return r; } } : null, code: () => { const w = ['LAZY', 'KIBEL', 'BYK', 'ELF', 'DRAGON', 'TAMARA', 'STONKA', 'SIODEMKA', 'PULT', 'SEMAFOR']; return w[Math.random() * w.length | 0] + '-' + (100 + Math.random() * 900 | 0); } };
})();
