/* The A-10C as geometry, in metres: x forward, y up from the ground, z to the
   right wing. Every surface is lofted through section curves, the way a surface
   model is built in CATIA, and the sections stay with it as drawing lines.
   Overall 16.3 m long, 17.6 m span, 4.47 m high. Five groups, one per stop:
   0 nose, gun and nose gear  1 wing, main gear and pylons  2 engines
   3 tail  4 cockpit. plane.js draws it. */
(function () {
  'use strict';
  var HZ = window.HZ = window.HZ || {};
  var TAU = Math.PI * 2;
  var SKIN = 0, GLASS = 1, DARK = 2, METAL = 3;

  function pw(v, e) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e); }
  function range(a, b, n) { var r = []; for (var i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; }
  // a smooth curve through keyed rows [x, a, b, ...], x falling
  function thru(K, x) {
    var i = 0; while (i < K.length - 2 && x < K[i + 1][0]) i++;
    var a = K[i], b = K[i + 1], h = b[0] - a[0], t = Math.max(0, Math.min(1, (x - a[0]) / h)), out = [], t2 = t * t, t3 = t2 * t;
    for (var c = 1; c < a.length; c++) {
      var p = K[Math.max(0, i - 1)], q = K[Math.min(K.length - 1, i + 2)], d = (b[c] - a[c]);
      var ma = i ? (b[c] - p[c]) / (b[0] - p[0]) * h : d, mb = i < K.length - 2 ? (q[c] - a[c]) / (q[0] - a[0]) * h : d;
      // keep it from overshooting
      if (ma * d <= 0) ma = 0; else if (Math.abs(ma) > 3 * Math.abs(d)) ma = 3 * d;
      if (mb * d <= 0) mb = 0; else if (Math.abs(mb) > 3 * Math.abs(d)) mb = 3 * d;
      out.push((2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * mb);
    }
    return out;
  }

  // q: 1 for the full model, about 0.5 for the light one
  HZ.buildA10 = function (q) {
    var grids = [], lines = [];
    function N(n, min) { return Math.max(min || 2, Math.round(n * q)); }
    function grid(rows, o) { grids.push({ rows: rows, part: o.part, off: o.off || [0, 0, 0], s: o.s, mat: o.mat || SKIN }); return rows; }
    // kind 0: section curve (shown before the skin arrives)  1: seen through the skin  2: detail on the skin
    function line(pts, o, kind, w, s) { lines.push({ pts: pts, part: o.part, off: o.off || [0, 0, 0], s: s == null ? o.s : s, kind: kind || 0, w: w || 1 }); }
    function loft(rows, o, ring, long) {
      grid(rows, o);
      (ring || []).forEach(function (i) { line(rows[i], o, 0); });
      (long || []).forEach(function (j) { line(rows.map(function (r) { return r[j]; }), o, 0); });
      return rows;
    }
    function every(n, k) { var r = []; for (var i = 0; i < n; i += k) r.push(i); if (r[r.length - 1] !== n - 1) r.push(n - 1); return r; }
    function rev(prof, zc, yc, n, o, fn) {              // a body of revolution along x
      return prof.map(function (p) { return range(0, TAU, n).map(function (a) { var v = [p[0], yc + p[1] * Math.sin(a), zc + p[1] * Math.cos(a) * (o.sq || 1)]; return fn ? fn(v) : v; }); });
    }
    function tube(a, b, r, o) {
      var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]), u = Math.abs(d[1]) > l * 0.7 ? [1, 0, 0] : [0, 1, 0];
      d = d.map(function (v) { return v / l; });
      var e = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(e[0], e[1], e[2]); e = e.map(function (v) { return v / m; });
      var g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
      grid([a, b].map(function (p) { return range(0, TAU, N(12, 6)).map(function (t) { var c = Math.cos(t) * r, s = Math.sin(t) * r; return [p[0] + e[0] * c + g[0] * s, p[1] + e[1] * c + g[1] * s, p[2] + e[2] * c + g[2] * s]; }); }), o);
    }
    function mixin(o, p) { var r = {}, k; for (k in o) r[k] = o[k]; for (k in p) r[k] = p[k]; return r; }

    /* ---- fuselage: half width, top, bottom, squareness ---- */
    var FU = [[8.02, 0.03, 1.74, 1.68, 1], [7.97, 0.15, 1.87, 1.55, 1], [7.82, 0.29, 2.01, 1.42, 1], [7.5, 0.43, 2.15, 1.31, 0.95], [6.9, 0.55, 2.31, 1.22, 0.88], [6.1, 0.64, 2.48, 1.15, 0.8], [5.2, 0.69, 2.62, 1.12, 0.74],
      [4.0, 0.71, 2.71, 1.1, 0.72], [2.6, 0.71, 2.76, 1.1, 0.72], [0.8, 0.71, 2.76, 1.12, 0.72], [-1.0, 0.7, 2.75, 1.18, 0.74], [-2.6, 0.65, 2.74, 1.34, 0.78], [-4.2, 0.55, 2.73, 1.62, 0.84], [-5.6, 0.42, 2.71, 1.95, 0.9], [-6.8, 0.27, 2.69, 2.24, 0.95], [-7.6, 0.13, 2.65, 2.42, 1], [-7.95, 0.02, 2.57, 2.53, 1]];
    function fus(x, a, lift) {
      var s = thru(FU, x), m = (s[1] + s[2]) / 2, hh = (s[1] - s[2]) / 2 + (lift || 0);
      return [x, m + hh * pw(Math.sin(a), s[3] * 1.02), (s[0] + (lift || 0)) * pw(Math.cos(a), s[3])];
    }
    var NA = N(40, 18);
    function barrel(x0, x1, o, extra) {
      var n = N(Math.ceil((x0 - x1) / 0.18), 4), xs = (extra || []).concat(range(x0, x1, n));
      loft(xs.map(function (x) { return range(0, TAU, NA).map(function (a) { return fus(x, a); }); }), o, [], []);
      for (var f = Math.ceil((x1 + 0.05) / 0.62) * 0.62; f < x0; f += 0.62) line(range(0, TAU, N(44, 20)).map(function (a) { return fus(f, a); }), o, 0);
      [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88].forEach(function (u) { line(xs.map(function (x) { return fus(x, u * TAU); }), o, 0); });
    }
    function sx(a, b) { return function (p) { return (a - p[0]) / (a - b); }; }
    var nose = { part: 0, off: [1.5, 0, 0], s: sx(8.4, 1.5) };
    var midS = { part: 1, off: [0, 0, 0], s: function (p) { return Math.abs(1.5 - p[0]) / 3.3 * 0.35; } };
    var rear = { part: 2, off: [-0.5, 0, 0], s: function (p) { return (-1.7 - p[0]) / 4 * 0.45; } };
    var cone = { part: 3, off: [-2, 0, 0], s: function (p) { return (-5.6 - p[0]) / 2.4 * 0.3; } };
    barrel(7.5, 1.5, nose, [8.02, 8.01, 7.99, 7.96, 7.91, 7.84, 7.74, 7.62]);
    barrel(1.5, -1.7, midS); barrel(-1.7, -5.6, rear); barrel(-5.6, -7.95, cone);
    // access panels, the refuelling door on the nose, the avionics bays
    function patch(x0, x1, a0, a1, o) {
      var p = [], L = 0.008; a0 *= TAU; a1 *= TAU;
      range(x0, x1, 5).forEach(function (x) { p.push(fus(x, a0, L)); }); range(a0, a1, 5).forEach(function (a) { p.push(fus(x1, a, L)); });
      range(x1, x0, 5).forEach(function (x) { p.push(fus(x, a1, L)); }); range(a1, a0, 5).forEach(function (a) { p.push(fus(x0, a, L)); });
      line(p, o, 2, 0.8);
    }
    patch(7.15, 6.62, 0.21, 0.29, nose);
    [[6.9, 6.2, -0.03, 0.09], [5.9, 5.1, -0.1, 0.03], [3.6, 2.5, -0.06, 0.08], [2.3, 1.7, -0.02, 0.1]].forEach(function (r) { patch(r[0], r[1], r[2], r[3], nose); patch(r[0], r[1], 0.5 - r[2], 0.5 - r[3], nose); });
    [[-2.2, -3.1, -0.1, 0.02], [-3.6, -4.6, -0.09, 0.05]].forEach(function (r) { patch(r[0], r[1], r[2], r[3], rear); patch(r[0], r[1], 0.5 - r[2], 0.5 - r[3], rear); });

    /* ---- the gun: muzzle outside, the rest of it seen through the skin ---- */
    var gunS = { part: 0, off: [1.5, 0, 0], s: function () { return 0.01; }, mat: METAL };
    grid(rev([[7.2, 0.15], [8.2, 0.145], [8.26, 0.135]], 0, 1.5, N(24, 10), {}), gunS);
    grid(rev([[8.26, 0.135], [8.255, 0]], 0, 1.5, N(24, 10), {}), mixin(gunS, { mat: DARK }));
    for (var b = 0; b < 7; b++) { var ba = b / 7 * TAU; tube([8.1, 1.5 + Math.sin(ba) * 0.085, Math.cos(ba) * 0.085], [8.36, 1.5 + Math.sin(ba) * 0.085, Math.cos(ba) * 0.085], 0.03, gunS); line([[8.3, 1.5 + Math.sin(ba) * 0.085, Math.cos(ba) * 0.085], [5.9, 1.5 + Math.sin(ba) * 0.085, Math.cos(ba) * 0.085]], gunS, 1); }
    function xr(prof, y, o, longs) { rev(prof, 0, y, 28, {}).forEach(function (r, i, all) { line(r, o, 1); if (!i) for (var k = 0; k < longs; k++) line(all.map(function (w) { return w[Math.round(k * 28 / longs)]; }), o, 1); }); }
    xr([[8.2, 0.13], [7.4, 0.13], [6.6, 0.13], [5.95, 0.14]], 1.5, gunS, 0);
    xr([[5.9, 0.2], [5.5, 0.23], [4.9, 0.23], [4.6, 0.16]], 1.5, gunS, 6);
    xr([[4.3, 0.44], [3.7, 0.44], [3.1, 0.44], [2.5, 0.44]], 1.72, gunS, 12);
    line([[4.6, 1.56, 0.16], [4.5, 1.7, 0.4], [4.3, 1.86, 0.42]], gunS, 1); line([[4.6, 1.46, 0.16], [4.45, 1.5, 0.42], [4.3, 1.6, 0.43]], gunS, 1);

    /* ---- wheels, struts and doors ---- */
    function wheel(x, y, z, r, w, o) {
      var pr = [[-0.42, 0.5], [-0.5, 0.62], [-0.5, 0.84], [-0.34, 0.97], [0, 1], [0.34, 0.97], [0.5, 0.84], [0.5, 0.62], [0.42, 0.5]];
      function ring(p, n) { return range(0, TAU, n).map(function (a) { return [x + r * p[1] * Math.cos(a), y + r * p[1] * Math.sin(a), z + w * p[0]]; }); }
      grid(pr.map(function (p) { return ring(p, N(32, 14)); }), mixin(o, { mat: DARK }));
      [-1, 1].forEach(function (sd) {
        grid([[0.42 * sd, 0.5], [0.3 * sd, 0.44], [0.34 * sd, 0.16], [0.44 * sd, 0]].map(function (p) { return ring(p, N(20, 10)); }), mixin(o, { mat: METAL }));
        line(ring([0.5 * sd, 0.64], 32), o, 2); line(ring([0.5 * sd, 0.9], 32), o, 2, 0.7); line(ring([0.36 * sd, 0.18], 16), o, 2, 0.7);
      });
      line(ring([0, 1.0], 32), o, 0);
    }
    function plate(p, o) { grid([[p[0], p[1]], [p[3], p[2]]], o); line(p.concat([p[0]]), o, 2); }
    var ng = { part: 0, off: [1.5, -0.55, 0], s: function (p) { return 0.25 + (1.2 - p[1]) * 0.25; } }, ngm = mixin(ng, { mat: METAL });
    wheel(6.05, 0.33, 0.33, 0.33, 0.2, ng);
    tube([5.98, 1.35, 0.33], [6.05, 0.72, 0.33], 0.062, ngm); tube([6.05, 0.75, 0.33], [6.05, 0.62, 0.33], 0.085, ngm);
    [-0.13, 0.13].forEach(function (d) { tube([6.05, 0.68, 0.33 + d], [6.05, 0.33, 0.33 + d], 0.026, ngm); });
    tube([6.05, 0.68, 0.18], [6.05, 0.68, 0.48], 0.035, ngm); tube([5.98, 1.15, 0.33], [5.35, 1.2, 0.33], 0.03, ngm);
    plate([[6.3, 1.2, 0.53], [5.72, 1.18, 0.55], [5.78, 0.84, 0.59], [6.24, 0.86, 0.58]], ng);

    /* ---- wings, tailplane, fins: aerofoil sections along a span ---- */
    var M = N(14, 6), US = range(0, 1, M).map(function (t) { return 0.5 * (1 - Math.cos(t * Math.PI)); });
    function th(u, t) { return 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u); }
    function foil(o) {                                  // o.st: [span, height or side, leading edge, trailing edge, thickness]
      var st = o.st, cam = o.cam || 0;
      function at(sp) {
        var i = 0; while (i < st.length - 2 && sp > st[i + 1][0]) i++;
        var a = st[i], b = st[i + 1], t = Math.max(0, Math.min(1, (sp - a[0]) / (b[0] - a[0])));
        return a.map(function (v, k) { return v + (b[k] - v) * t; });
      }
      function pt(sp, u, side, lift) {
        var s = at(sp), c = s[2] - s[3], y = cam * 4 * u * (1 - u) * c + side * (th(u, s[4]) * c + (lift || 0)), x = s[2] - u * c;
        return o.up ? [x, s[0], s[1] + y] : [x, s[1] + y, o.sd * s[0]];
      }
      var spans = []; st.forEach(function (a, i) { if (i) { var n = Math.max(1, N((a[0] - st[i - 1][0]) / (o.step || 0.5), 1)); range(st[i - 1][0], a[0], n).forEach(function (v, k) { if (k || i === 1) spans.push(v); }); } });
      var a0 = st[0][0], a1 = st[st.length - 1][0];
      var opt = { part: o.part, off: o.off, s: o.s || function (p) { return (Math.abs(o.up ? p[1] : p[2]) - a0) / (a1 - a0); } };
      grid(spans.map(function (sp) { return US.slice().reverse().map(function (u) { return pt(sp, u, 1); }).concat(US.slice(1).map(function (u) { return pt(sp, u, -1); })); }), opt);
      // closing faces at both ends
      [a0, a1].forEach(function (sp) { grid([US.map(function (u) { return pt(sp, u, 1); }), US.map(function (u) { return pt(sp, u, -1); })], opt); });
      function rib(sp, u0, u1, kind, w) { [1, -1].forEach(function (sd) { line(range(u0, u1, 14).map(function (t) { var u = u0 || u1 < 1 ? t : 0.5 * (1 - Math.cos(t * Math.PI)); return pt(sp, u, sd, 0.004); }), opt, kind, w); }); }
      function spar(u, s0, s1, kind, w) { [1, -1].forEach(function (sd) { line(range(s0, s1, 12).map(function (sp) { return pt(sp, u, sd, 0.004); }), opt, kind, w); }); }
      return { pt: pt, rib: rib, spar: spar, opt: opt, edge: function () { line(spans.map(function (sp) { return pt(sp, 0, 1); }), opt, 0); line(spans.map(function (sp) { return pt(sp, 1, 1); }), opt, 0); } };
    }

    [-1, 1].forEach(function (sd) {
      /* wing: straight and thick, flat to the gear pods, then seven degrees up, tips turned down */
      var W = foil({ part: 1, sd: sd, off: [0, 0, sd * 1.5], cam: 0.05, step: 0.45,
        s: function (p) { return 0.1 + (Math.abs(p[2]) - 0.6) / 8.2 * 0.9; },
        st: [[0.55, 1.6, 1.52, -1.52, 0.155], [2.62, 1.6, 1.52, -1.52, 0.155], [5.4, 1.94, 1.38, -1.14, 0.145], [8.2, 2.285, 1.22, -0.76, 0.13], [8.5, 2.31, 1.17, -0.72, 0.12], [8.68, 2.28, 1.04, -0.7, 0.1], [8.78, 2.2, 0.8, -0.66, 0.07], [8.82, 2.1, 0.5, -0.6, 0.03]] });
      W.edge();
      [0.75, 1.5, 2.2, 2.62, 3.3, 4.0, 4.7, 5.3, 6.0, 6.7, 7.4, 8.1].forEach(function (z) { W.rib(z, 0, 1, 0); });
      W.spar(0.16, 0.7, 8.2, 0); W.spar(0.42, 0.7, 8.2, 0);
      W.spar(0.71, 0.75, 8.1, 2, 1.5);                  // hinge line: two flaps, then the aileron
      [0.78, 2.5, 2.76, 5.26, 5.34, 8.1].forEach(function (z) { W.rib(z, 0.71, 1, 2, 1.5); });
      W.spar(0.84, 5.34, 8.1, 2);                       // the aileron splits into brakes
      /* gear pod, wheel, strut, doors */
      var POD = [[2.85, 0.02], [2.78, 0.12], [2.6, 0.21], [2.2, 0.31], [1.5, 0.37], [0.4, 0.375], [-0.5, 0.32], [-1.2, 0.2], [-1.75, 0.06], [-1.85, 0.01]];
      var po = { part: 1, off: [0, -0.7, sd * 0.9], s: function (p) { return 0.3 + (2.9 - p[0]) / 4.8 * 0.4; }, sq: 0.92 };
      var xs = [2.85, 2.83, 2.78, 2.7, 2.6].concat(range(2.4, -1.6, N(20, 7)), [-1.75, -1.85]);
      var pr = rev(xs.map(function (x) { return [x, thru(POD, x)[0]]; }), sd * 2.62, 1.36, N(24, 12), po); grid(pr, po);
      [2.6, 2.2, 1.6, 1.0, 0.4, -0.2, -0.8, -1.4].forEach(function (x) { line(rev([[x, thru(POD, x)[0]]], sd * 2.62, 1.36, 28, po)[0], po, 0); });
      [0, 0.25, 0.5, 0.75].forEach(function (u) { line(rev(xs.map(function (x) { return [x, thru(POD, x)[0] + 0.004]; }), sd * 2.62, 1.36, 24, po).map(function (r) { return r[u * 24]; }), po, 0); });
      var mg = { part: 1, off: [0, -0.9, sd * 0.9], s: function (p) { return 0.45 + (1.4 - p[1]) * 0.25; } }, mm = mixin(mg, { mat: METAL });
      wheel(0.72, 0.46, sd * 2.62, 0.46, 0.32, mg);
      tube([0.8, 1.3, sd * 2.86], [0.72, 0.46, sd * 2.86], 0.07, mm); tube([0.72, 0.46, sd * 2.9], [0.72, 0.46, sd * 2.62], 0.06, mm);
      tube([0.76, 0.95, sd * 2.86], [1.55, 1.25, sd * 2.8], 0.035, mm);
      plate([[1.05, 1.2, sd * 2.97], [0.5, 1.2, sd * 2.97], [0.56, 0.78, sd * 2.99], [0.98, 0.78, sd * 2.99]], mg);
      /* pylons, four to a wing */
      [[1.65, 1.6], [3.75, 1.74], [4.75, 1.86], [6.1, 2.03]].forEach(function (p) {
        var y = p[1] - 0.06, P = foil({ part: 1, up: true, off: [0, -0.6, sd * 1.5], step: 0.5, s: function () { return 0.12 + p[0] / 8.8 * 0.8; },
          st: [[y - 0.32, sd * p[0], 0.62, -0.42, 0.06], [y - 0.27, sd * p[0], 0.8, -0.58, 0.06], [y, sd * p[0], 0.98, -0.8, 0.07]] });
        P.rib(y - 0.32, 0, 1, 0); P.rib(y - 0.2, 0.05, 1, 2, 0.8); P.edge();
      });

      /* TF34: intake lip, duct, fan, cowl, core and plug, canted four degrees */
      var EY = 3.36, EZ = sd * 1.5, ca = Math.cos(0.07), sa = Math.sin(0.07);
      function tilt(v) { var dx = v[0] + 3.4, dy = v[1] - EY; return [-3.4 + dx * ca + dy * sa, EY - dx * sa + dy * ca, v[2]]; }
      var en = { part: 2, off: [-0.4, 1.25, sd * 0.9], s: function (p) { return 0.3 + (-1.9 - p[0]) / 4.1 * 0.7; } };
      function er(prof, n, mat) { var r = rev(prof, EZ, EY, n, {}, tilt); if (mat != null) grid(r, mixin(en, { mat: mat })); return r; }
      var COWL = [[-1.92, 0.615], [-1.95, 0.645], [-2.05, 0.675], [-2.4, 0.715], [-2.9, 0.735], [-3.5, 0.725], [-4.1, 0.675], [-4.6, 0.6], [-4.8, 0.565]];
      var cx = [-1.92, -1.935, -1.96, -2.0, -2.07, -2.2].concat(range(-2.4, -4.8, N(14, 6)));
      function cr(x) { return thru(COWL, x)[0]; }
      er(cx.map(function (x) { return [x, cr(x)]; }), N(48, 20), SKIN);
      er([[-2.0, 0.565], [-1.95, 0.58], [-1.925, 0.597], [-1.92, 0.615]], N(48, 20), SKIN);      // the rolled lip
      er([[-2.0, 0.565], [-2.2, 0.545], [-2.52, 0.55]], N(40, 18), DARK);
      er([[-2.52, 0.55], [-2.5, 0.16]], N(40, 18), DARK);                                        // the fan
      er([[-2.5, 0.16], [-2.36, 0.145], [-2.18, 0.08], [-2.1, 0]], N(24, 10), METAL);
      er([[-4.8, 0.565], [-4.76, 0.55], [-4.5, 0.55]], N(40, 18), DARK); er([[-4.5, 0.55], [-4.5, 0.43]], N(40, 18), DARK);
      er([[-4.5, 0.44], [-4.9, 0.42], [-5.3, 0.36], [-5.46, 0.33]], N(32, 14), METAL); er([[-5.46, 0.33], [-5.4, 0.31], [-5.2, 0.31], [-5.2, 0.2]], N(32, 14), DARK);
      er([[-5.2, 0.2], [-5.5, 0.15], [-5.85, 0.02]], N(20, 10), METAL);
      [-1.92, -2.4, -3.0, -3.6, -4.2, -4.8].forEach(function (x) { line(er([[x, cr(x) + 0.004]], 48)[0], en, 0, x === -1.92 || x === -4.8 ? 1.5 : 1); });
      line(er([[-1.95, 0.578]], 48)[0], en, 2, 1.2); line(er([[-5.46, 0.33]], 36)[0], en, 0);
      [0.125, 0.375, 0.625, 0.875].forEach(function (u) { line(er(cx.map(function (x) { return [x, cr(x) + 0.004]; }), 48).map(function (r) { return r[u * 48]; }), en, 0); });
      for (var k = 0; k < 28; k++) {                                                              // fan blades, swept
        var fa = k / 28 * TAU; line(range(0, 1, 5).map(function (t) { var r = 0.165 + 0.375 * t, a = fa + 0.34 * t * t; return tilt([-2.485, EY + r * Math.sin(a), EZ + r * Math.cos(a)]); }), en, 2, 0.8);
      }
      [[-2.75, -3.9, 0.06, 0.2], [-2.75, -3.9, 0.32, 0.46]].forEach(function (r) { var p = [], f = function (x, u) { var c = cr(x) + 0.006, a = u * TAU; p.push(tilt([x, EY + c * Math.sin(a), EZ + c * Math.cos(a)])); };
        range(r[0], r[1], 6).forEach(function (x) { f(x, r[2]); }); range(r[2], r[3], 6).forEach(function (u) { f(r[1], u); }); range(r[1], r[0], 6).forEach(function (x) { f(x, r[3]); }); range(r[3], r[2], 6).forEach(function (u) { f(r[0], u); }); line(p, en, 2, 0.8); });
      var EP = foil({ part: 2, sd: sd, off: [-0.4, 0.7, sd * 0.4], step: 0.2, s: function (p) { return 0.2 + (Math.abs(p[2]) - 0.4) * 0.3; }, st: [[0.38, 2.52, -2.45, -4.95, 0.12], [0.7, 2.74, -2.55, -4.85, 0.115], [1.12, 2.92, -2.65, -4.7, 0.11]] });
      EP.edge(); EP.rib(0.72, 0, 1, 0);

      /* tailplane and fin */
      var T = foil({ part: 3, sd: sd, off: [-2, 0, 0], step: 0.6, s: function (p) { return 0.2 + Math.abs(p[2]) / 2.9 * 0.35; }, st: [[0.12, 2.56, -5.95, -7.86, 0.12], [2.87, 2.56, -5.95, -7.86, 0.11]] });
      T.edge(); [0.6, 1.2, 1.8, 2.4].forEach(function (z) { T.rib(z, 0, 1, 0); }); T.spar(0.3, 0.3, 2.8, 0); T.spar(0.64, 0.34, 2.8, 2, 1.5); T.rib(0.34, 0.64, 1, 2, 1.5);
      var Fv = foil({ part: 3, up: true, off: [-2, 0, sd * 0.9], step: 0.28, s: function (p) { return 0.5 + (p[1] - 1.86) / 2.62 * 0.5; },
        st: [[1.86, sd * 2.87, -6.5, -7.7, 0.05], [1.93, sd * 2.87, -6.2, -7.98, 0.085], [2.1, sd * 2.87, -6.0, -8.12, 0.1], [2.5, sd * 2.87, -5.92, -8.2, 0.1], [3.7, sd * 2.87, -6.16, -8.24, 0.095], [4.12, sd * 2.87, -6.3, -8.2, 0.09], [4.33, sd * 2.87, -6.46, -8.1, 0.08], [4.43, sd * 2.87, -6.66, -7.96, 0.06], [4.47, sd * 2.87, -6.95, -7.75, 0.03]] });
      Fv.edge(); [2.1, 2.55, 3.0, 3.45, 3.9, 4.3].forEach(function (y) { Fv.rib(y, 0, 1, 0); }); Fv.spar(0.28, 1.95, 4.4, 0); Fv.spar(0.62, 2.0, 4.3, 2, 1.5); Fv.rib(2.02, 0.62, 1, 2, 1.5); Fv.rib(4.28, 0.62, 1, 2, 1.5);
      Fv.spar(0.8, 2.2, 3.0, 2, 0.8);
    });

    /* ---- cockpit: glass, its frames, and the titanium tub inside ---- */
    var CN = [[6.02, 0.1, 2.52, 2.46], [5.75, 0.36, 2.78, 2.42], [5.3, 0.47, 3.12, 2.42], [4.8, 0.5, 3.36, 2.44], [4.2, 0.5, 3.43, 2.46], [3.6, 0.49, 3.36, 2.48], [2.95, 0.45, 3.17, 2.5], [2.0, 0.32, 2.93, 2.54], [1.0, 0.12, 2.77, 2.6], [0.8, 0.04, 2.74, 2.64]];
    function can(x, a, lift) { var s = thru(CN, x); return [x, s[2] + (s[1] - s[2] + (lift || 0)) * pw(Math.sin(a), 0.86), (s[0] + (lift || 0)) * pw(Math.cos(a), 0.8)]; }
    function hood(x0, x1, n, o) { grid(range(x0, x1, N(n, 5)).map(function (x) { return range(0, Math.PI, N(24, 10)).map(function (a) { return can(x, a); }); }), o); }
    var co = { part: 4, off: [-0.3, 1.1, 0], s: sx(6.05, 2.9) }, fr = { part: 0, off: [1.5, 0, 0], s: nose.s };
    hood(6.02, 2.95, 22, mixin(co, { mat: GLASS })); hood(2.95, 0.8, 10, fr);
    function arch(x, w, o, kind) { line(range(0, Math.PI, 24).map(function (a) { return can(x, a, 0.006); }), o, kind || 0, w); }
    arch(5.28, 2.6, co); arch(5.18, 1.2, co); arch(2.97, 2.6, co); arch(3.35, 1.2, co); arch(2.4, 1, fr); arch(1.7, 1, fr);
    [0.035, Math.PI - 0.035].forEach(function (a) { line(range(6.02, 2.95, 20).map(function (x) { return can(x, a, 0.006); }), co, 0, 2.2); });
    [1.12, Math.PI - 1.12].forEach(function (a) { line(range(6.0, 5.28, 8).map(function (x) { return can(x, a, 0.006); }), co, 0, 2); });
    line(range(2.95, 0.85, 12).map(function (x) { return can(x, Math.PI / 2, 0.005); }), fr, 0);
    var tub = { part: 4, off: [0, 0, 0], s: function () { return 0; } };
    function tr(x, w, y0, y1) { return [[x, y1, -w], [x, y0 + 0.16, -w], [x, y0, -w + 0.14], [x, y0, w - 0.14], [x, y0 + 0.16, w], [x, y1, w]]; }
    var TB = [tr(6.0, 0.36, 1.5, 2.2), tr(5.4, 0.46, 1.34, 2.42), tr(4.7, 0.5, 1.3, 2.5), tr(4.0, 0.5, 1.3, 2.52), tr(3.3, 0.48, 1.34, 2.52)];
    TB.forEach(function (r) { line(r, tub, 1, 1.3); }); for (var j = 0; j < 6; j++) line(TB.map(function (r) { return r[j]; }), tub, 1, 1.3);
    line([[3.55, 1.6, 0], [3.5, 2.9, 0]], tub, 1, 2); line([[3.55, 1.72, 0], [4.25, 1.66, 0]], tub, 1, 2); line([[5.2, 1.5, 0.12], [5.25, 2.1, 0.02]], tub, 1, 1.4);
    // blade aerial on the spine
    plate([[0.2, 2.74, 0], [-0.25, 2.74, 0], [-0.22, 3.0, 0], [-0.02, 3.0, 0]], midS);
    return { grids: grids, lines: lines,
      blobs: [[0.2, 0, 7.4, 1.5, 0.42], [0.1, 0, 2.2, 8.6, 0.4], [-6.6, 0, 1.9, 3.4, 0.3], [0.72, 2.7, 0.9, 0.5, 0.8], [0.72, -2.7, 0.9, 0.5, 0.8], [6.05, 0.33, 0.7, 0.36, 0.8]],
      lamps: [[0.7, 2.24, -8.86, 1, 0.16, 0.1], [0.7, 2.24, 8.86, 0.2, 1, 0.5], [-8.26, 2.56, 0, 1, 0.95, 0.85]] };
  };

  /* ---- plan view, for the map: one shape per group ---- */
  HZ.PLAN = (function () {
    function P(a) { return 'M' + a.map(function (p) { return (Math.round(p[1] * 100) / 100) + ' ' + (Math.round(-p[0] * 100) / 100); }).join('L') + 'Z'; }
    function two(a) { return P(a) + P(a.map(function (p) { return [p[0], -p[1]]; })); }
    return [
      P([[8.3, 0], [7.8, 0.3], [6.8, 0.56], [5.2, 0.7], [1.5, 0.72], [1.5, -0.72], [5.2, -0.7], [6.8, -0.56], [7.8, -0.3]]),
      P([[1.5, 0.72], [1.52, 2.62], [1.2, 8.3], [0.6, 8.82], [-0.6, 8.8], [-0.76, 8.2], [-1.52, 2.62], [-1.7, 0.72], [-1.7, -0.72], [-1.52, -2.62], [-0.76, -8.2], [-0.6, -8.8], [0.6, -8.82], [1.2, -8.3], [1.52, -2.62], [1.5, -0.72]]) + two([[2.8, 2.5], [2.8, 2.74], [2, 2.95], [1.5, 2.95], [1.5, 2.25], [2, 2.25]]),
      P([[-1.8, 0.66], [-5.6, 0.4], [-5.6, -0.4], [-1.8, -0.66]]) + two([[-1.95, 0.9], [-1.95, 2.1], [-3, 2.22], [-4.8, 2.05], [-5.7, 1.6], [-5.7, 1.4], [-4.8, 0.95], [-3, 0.8]]),
      P([[-5.7, 0.38], [-5.95, 0.38], [-5.95, 2.75], [-5.95, 2.98], [-8.2, 2.98], [-8.2, 2.76], [-7.86, 2.75], [-7.86, 0.12], [-7.86, -0.12], [-7.86, -2.75], [-8.2, -2.76], [-8.2, -2.98], [-5.95, -2.98], [-5.95, -0.38], [-5.7, -0.38]]),
      P([[6, 0.1], [5.3, 0.47], [4.2, 0.5], [2.95, 0.45], [2.95, -0.45], [4.2, -0.5], [5.3, -0.47], [6, -0.1]])
    ];
  })();
})();
