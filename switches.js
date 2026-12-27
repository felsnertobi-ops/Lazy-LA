/* The switches as they exist: a small catalogue of ready-made models. The stations are laid from nothing else.
   u = metres along the straight track from the toe, v = metres to the side of the branch. Every leg is a list of [length, bend] pieces.
   R190 1:9 (40 km/h), R300 1:9 (50 km/h), R190P = R190 1:9 whose branch comes back and ends parallel, 4.5 m beside the straight track,
   R1200 1:18.5 (100 km/h, only the four in Zawiercie), RKPD = double slip R190 1:9, and the crossing for two crossovers that lie in an X */
(function () {
'use strict';
const A9 = Math.atan(1 / 9), A18 = Math.atan(1 / 18.5), S9 = (4.5 - 380 * (1 - Math.cos(A9))) / Math.sin(A9);
const T = {
  R190: { name: 'Rz 60E1-190-1:9', r: 190, tan: 9, v: 40, legs: [[[27.138, 0]], [[190 * A9, 1 / 190], [6.092, 0]]] },
  R300: { name: 'Rz 60E1-300-1:9', r: 300, tan: 9, v: 50, legs: [[[33.23, 0]], [[300 * A9, 1 / 300]]] },
  R190P: { name: 'Rz 60E1-190-1:9, branch parallel at 4.5 m', r: 190, tan: 9, v: 40, legs: [[[27.138, 0]], [[190 * A9, 1 / 190], [S9, 0], [190 * A9, -1 / 190]]] },
  R1200: { name: 'Rz 60E1-1200-1:18.5', r: 1200, tan: 18.5, v: 100, legs: [[[64.818, 0]], [[1200 * A18, 1 / 1200]]] },
  RKPD: { name: 'Rkpd 60E1-190-1:9', r: 190, tan: 9, v: 40, arm: 16.615, legs: [[[16.615, 0]], [[16.615, 0]]] } };
/* where the pieces end: u, v, angle */
const ends = seg => { const o = [[0, 0, 0]]; for (const [L, k] of seg) { const [u, v, p] = o[o.length - 1], q = p + k * L; o.push(k ? [u + (Math.sin(q) - Math.sin(p)) / k, v + (Math.cos(p) - Math.cos(q)) / k, q] : [u + L * Math.cos(p), v + L * Math.sin(p), p]); } return o; };
for (const k in T) { const t = T[k]; t.id = k; t.ends = t.legs.map(ends); t.len = t.legs.map((l, i) => t.ends[i][l.length][0]); }
/* side offset and angle of a leg, u metres from the toe. Behind the end it runs straight on */
const at = (t, leg, u) => { const e = t.ends[leg], s = t.legs[leg]; let i = 0; while (i < s.length && u > e[i + 1][0]) i++; const [u0, v0, p] = e[i], k = i < s.length ? s[i][1] : 0; if (!k) return [v0 + Math.tan(p) * (u - u0), p]; const q = Math.asin(Math.sin(p) + k * (u - u0)); return [v0 + (Math.cos(p) - Math.cos(q)) / k, q]; };
/* a point of the model in the station. w = toe [x, z, slope], d = 1 when it opens to the right, h = 1 when it branches to +z */
const place = (w, d, h) => { const t = Math.atan(w[2]), c = Math.cos(t), s = Math.sin(t); return (u, v) => [w[0] + c * u * d - s * v * h, w[1] + s * u * d + c * v * h]; };
(typeof window !== 'undefined' ? window : globalThis).SWITCHES = { T, A9, at, place, ends };

})();
/* which pieces of track carry which switch: for every switch its toe and, for both legs, [step, from x, to x] */
(function () { const G = typeof window !== 'undefined' ? window : globalThis, Q = G.SWITCHES, T = Q.T;
Q.resolve = P => { const N = P.nodes, S = P.steps, o = []; if (!P.turn) return o;
  const run = (s, x, d, len) => { const l = []; let left = len; for (let g = 0; s && g < 40; g++) { const e = d > 0 ? s.x1 : s.x0, a = Math.abs(e - x); l.push([s, Math.min(x, d > 0 ? Math.min(e, x + left) : Math.max(e, x - left)), Math.max(x, d > 0 ? Math.min(e, x + left) : Math.max(e, x - left))]); left -= a; if (left <= 1e-6) break; const n = N.get(d > 0 ? s.b : s.a)[d > 0 ? 'R' : 'L']; s = n.find(q => q.line === s.line) || n[0]; x = e; } return l; };
  const on = (l, x) => { for (const [s] of l) if (x >= s.x0 - 1e-6 && x <= s.x1 + 1e-6) return s.z(Math.max(s.x0, Math.min(s.x1, x))); return null; };
  for (const t of P.turn) { const n = N.get(t.k), w = [n.w[0], n.w[1], n.s], m = T[t.t], pl = Q.place(w, t.d, t.h), own = n[t.d > 0 ? 'R' : 'L'], c = [...own]; if (t.n.startsWith('j:')) for (const s of S) if (s.x0 < w[0] && s.x1 > w[0] && s.ps && s.ps.some(q => Math.abs(q[0] - w[0]) < .002 && Math.abs(q[1] - w[1]) < .002)) c.push(s);
    const legs = [0, 1].map(leg => { let b = null; for (const s of c) { const len = Math.abs(pl(m.len[leg], Q.at(m, leg, m.len[leg])[0])[0] - w[0]), l = run(s, w[0], t.d, len); let e = 0; for (const u of [.4, .7, 1]) { const p = pl(m.len[leg] * u, Q.at(m, leg, m.len[leg] * u)[0]), z = on(l, p[0]); e += z === null ? 9 : Math.abs(z - p[1]); } if (!b || e < b.e) b = { e, l, s }; } return b; }); o.push({ n: t.n, t: t.t, m, w, d: t.d, h: t.h, k: t.k, pl, legs, n0: c.length }); }
  return o; };
/* double slips: the middle, the slope of the first track (the second lies 1:9 lower), and the pieces left and right of the middle */
Q.slips = P => (P.slip || []).map(k => { const n = P.nodes.get(k), low = (s, e) => P.slip2.has(s.a + '>' + s.b + '>' + s.line + '|' + e); return { k, w: [n.w[0], n.w[1], n.s], A: [n.L.find(s => !low(s, 'b')), n.R.find(s => !low(s, 'a'))], B: [n.L.find(s => low(s, 'b')), n.R.find(s => low(s, 'a'))], ids: Object.keys(P.pts).filter(q => P.pts[q].k === k) }; }); })();
if (typeof module !== 'undefined') module.exports = globalThis.SWITCHES;
