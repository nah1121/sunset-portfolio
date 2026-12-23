/* A simplified A-10C in three dimensions, lofted in code from its published overall
   dimensions (16.26 m long, 17.53 m span, 4.47 m high) and parked under the page's sky.
   Metres throughout: x to the right wing, y up from the ground, z aft from the nose.
   Built in small steps so it can be prepared in idle time, long before it is seen. */
(function () {
  'use strict';

  // ---------- geometry ----------
  var ST = 10, V = [], IX = [], IXG = [];   // per vertex: pos, normal, two material numbers, zone, material + 8 * sheet
  var BODY = 0, GLASS = 1, DARK = 2, GROUND = 3, WHEEL = 4, FAN = 5, STEEL = 6, COCKPIT = 7;
  var SIDE = 0, AFT = 8, PLAN = 16, PLAIN = 24;         // which drawing the skin takes its line work from
  var Z = { none: 0, nose: 1, cockpit: 2, gearR: 3, wingR: 4, engR: 5, tail: 6, engL: 7, wingL: 8, gearL: 9 };

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  /* rows of points -> smooth surface */
  function sheet(rows, o) {
    var n = rows.length, m = rows[0].length, base = V.length / ST, i, j, ix = o.mat === GLASS ? IXG : IX;
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) {
      var a = rows[Math.min(n - 1, i + 1)], b = rows[Math.max(0, i - 1)];
      var jn = o.loop && j === m - 1 ? 1 : Math.min(m - 1, j + 1), jp = o.loop && j === 0 ? m - 2 : Math.max(0, j - 1);
      var du = sub(a[j], b[j]), dv = sub(rows[i][jn], rows[i][jp]);
      if (Math.hypot(dv[0], dv[1], dv[2]) < 1e-4) { var alt = rows[i ? i - 1 : 1]; dv = sub(alt[jn], alt[jp]); }
      var N = norm(cross(du, dv)), p = rows[i][j], g = o.grid ? o.grid(i, j, p) : [0, 0];
      V.push(p[0], p[1], p[2], N[0], N[1], N[2], g[0], g[1], typeof o.zone === 'function' ? o.zone(p) : o.zone || 0, (o.mat || 0) + (o.sheet || 0));
      if (i < n - 1 && j < m - 1) { var q = base + i * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    }
  }
  /* smooth interpolation through keyed rows [z, a, b, c ...] */
  function through(K, z) {
    var i = 0; while (i < K.length - 2 && z > K[i + 1][0]) i++;
    var a = K[i], b = K[i + 1], h = b[0] - a[0], t = Math.max(0, Math.min(1, (z - a[0]) / h)), out = [];
    for (var c = 1; c < a.length; c++) {
      var p = K[Math.max(0, i - 1)], q = K[Math.min(K.length - 1, i + 2)];
      var ma = i ? (b[c] - p[c]) / (b[0] - p[0]) * h : (b[c] - a[c]), mb = i < K.length - 2 ? (q[c] - a[c]) / (q[0] - a[0]) * h : (b[c] - a[c]);
      var t2 = t * t, t3 = t2 * t;
      out.push((2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * mb);
    }
    return out;
  }
  function range(a, b, n) { var r = []; for (var i = 0; i <= n; i++) r.push(a + (b - a) * i / n); return r; }
  function pw(v, e) { return Math.sign(v) * Math.pow(Math.abs(v), e); }

  function ring(x, y, K, o) { // body of revolution along z: K = [z, r, dy]
    var N = o.n || 28;
    sheet(K.map(function (k) { return range(0, 1, N).map(function (u) { var t = u * Math.PI * 2; return [x + k[1] * Math.cos(t), y + (k[2] || 0) + k[1] * Math.sin(t), k[0]]; }); }),
      { loop: true, mat: o.mat, zone: o.zone, sheet: o.sheet, grid: o.polar ? function (i, j) { return [K[i][1] / o.polar, j / N]; } : null });
  }
  function box(x0, x1, y0, y1, z0, z1, o) {
    var P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    for (var k = 0; k < 4; k++) sheet([[[P[k][0], P[k][1], z0], [P[k + 1][0], P[k + 1][1], z0]], [[P[k][0], P[k][1], z1], [P[k + 1][0], P[k + 1][1], z1]]], o);
    sheet([[[x0, y0, z0], [x1, y0, z0]], [[x0, y1, z0], [x1, y1, z0]]], o); sheet([[[x0, y0, z1], [x1, y0, z1]], [[x0, y1, z1], [x1, y1, z1]]], o);
  }
  /* a round bar bent along points: struts, frames, axles */
  function bar(pts, r, o) {
    sheet(pts.map(function (p, i) {
      var d = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
      var a = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), rr = Array.isArray(r) ? r[i] : r;
      return range(0, 1, 8).map(function (u) { var t = u * Math.PI * 2, c = Math.cos(t) * rr, s = Math.sin(t) * rr; return [p[0] + a[0] * c + b[0] * s, p[1] + a[1] * c + b[1] * s, p[2] + a[2] * c + b[2] * s]; });
    }), { loop: true, mat: o.mat, zone: o.zone, sheet: o.sheet });
  }
  /* aerofoil outline as [chord fraction, half thickness]: trailing edge, over the top, nose, back underneath */
  function profile(t) {
    return range(0, 1, 32).map(function (u) {
      var up = u < 0.5, k = up ? 1 - u * 2 : u * 2 - 1, c = k * k;
      var y = 5 * t * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c);
      return [c, up ? y : -y];
    });
  }
  function flat(x, y, zle, chord, t, camber, ang) { // a wing section; ang rolls it outboard-down for the drooped tip
    var ca = Math.cos(ang || 0), sa = Math.sin(ang || 0);
    return profile(t).map(function (q) { var h = chord * (camber * 4 * q[0] * (1 - q[0]) + q[1]); return [x + h * sa, y + h * ca, zle + q[0] * chord]; });
  }
  function upright(x, y, zle, chord, t) { return profile(t).map(function (q) { return [x + q[1] * chord, y, zle + q[0] * chord]; }); }
  function wheel(x, y, z, R, w, zone) {
    var K = [[-0.35, 0.02], [-0.35, 0.3], [-0.62, 0.34], [-0.58, 0.56], [-0.9, 0.6], [-1.08, 0.78], [-0.9, 0.94], [-0.45, 1], [0.45, 1], [0.9, 0.94], [1.08, 0.78], [0.9, 0.6], [0.58, 0.56], [0.62, 0.34], [0.35, 0.3], [0.35, 0.02]];
    sheet(K.map(function (k) { return range(0, 1, 30).map(function (u) { var t = u * Math.PI * 2; return [x + k[0] * w, y + k[1] * R * Math.sin(t), z + k[1] * R * Math.cos(t)]; }); }),
      { loop: true, mat: WHEEL, zone: zone, grid: function (i, j) { return [K[i][1], j / 30]; } });
  }

  // half width, top, bottom, squareness
  var F = [[-0.02, 0.04, 1.56, 1.46, 0.98], [0.1, 0.18, 1.7, 1.33, 0.95], [0.4, 0.34, 1.87, 1.18, 0.9], [1.0, 0.48, 2.02, 1.07, 0.82], [1.9, 0.58, 2.14, 0.98, 0.72], [3.0, 0.66, 2.24, 0.95, 0.64], [4.6, 0.7, 2.34, 0.95, 0.6],
    [5.5, 0.72, 2.5, 0.95, 0.6], [6.3, 0.74, 2.54, 0.96, 0.58], [9.2, 0.75, 2.54, 1.0, 0.58], [10.6, 0.71, 2.53, 1.15, 0.62], [12.4, 0.57, 2.5, 1.5, 0.7], [14.2, 0.41, 2.45, 1.82, 0.8], [15.4, 0.26, 2.37, 2.02, 0.9], [15.95, 0.15, 2.3, 2.1, 0.96], [16.1, 0.02, 2.22, 2.17, 1]];
  var CAN = [[2.18, 0.08, 2.2], [2.5, 0.27, 2.44], [2.85, 0.38, 2.75], [3.15, 0.425, 2.94], [3.6, 0.45, 3.07], [4.2, 0.435, 3.05], [4.7, 0.38, 2.93], [5.2, 0.27, 2.74], [5.7, 0.08, 2.52]];
  function canopyAt(z, u) { var s = through(CAN, z), t = u * Math.PI, c = Math.cos(t); return [s[0] * pw(c, 0.72), 2.08 + (s[1] - 2.08) * Math.pow(Math.max(0, Math.sin(t)), 0.72), z]; }

  function both(fn) { fn(1); fn(-1); }
  var STEPS = [
    function fuselage() {
      var zs = [-0.02, 0.03, 0.1, 0.2, 0.32, 0.46, 0.66, 0.9].concat(range(1.2, 15.6, 48), [15.8, 15.95, 16.05, 16.1]);
      sheet(zs.map(function (z) {
        var s = through(F, z), cy = (s[1] + s[2]) / 2 - 0.05;
        return range(0, 1, 40).map(function (u) {
          var t = u * Math.PI * 2, y = Math.sin(t);
          return [s[0] * pw(Math.cos(t), s[3]), cy + (y > 0 ? s[1] - cy : cy - s[2]) * pw(y, Math.min(1, s[3] + 0.06)), z];
        });
      }), { loop: true, sheet: SIDE, zone: function (p) { return p[2] < 1.9 ? Z.nose : p[2] < 5.6 ? Z.cockpit : p[2] > 12.6 ? Z.tail : 0; } });
      // the gun: seven barrels, mounted a little to the left
      for (var b = 0; b < 7; b++) { var a = b / 7 * 6.2832; bar([[-0.06 + 0.075 * Math.cos(a), 1.42 + 0.075 * Math.sin(a), -0.62], [-0.06 + 0.075 * Math.cos(a), 1.42 + 0.075 * Math.sin(a), 0.2]], 0.026, { mat: DARK, zone: Z.nose }); }
      ring(-0.06, 1.42, [[-0.5, 0.05], [-0.5, 0.108], [-0.45, 0.108], [-0.45, 0.05]], { mat: DARK, zone: Z.nose, n: 18 });
      ring(-0.05, 1.42, [[-0.06, 0.03], [-0.06, 0.112], [0.3, 0.13]], { mat: DARK, zone: Z.nose, n: 18 });
    },
    function canopy() {
      sheet(range(4.72, 5.7, 10).map(function (z) { return range(0, 1, 20).map(function (u) { return canopyAt(z, u); }); }), { sheet: SIDE, zone: Z.cockpit });
      var fr = { mat: BODY, sheet: PLAIN, zone: Z.cockpit };
      function lineU(z, lean) { return range(0.02, 0.98, 22).map(function (u) { var p = canopyAt(z - lean * Math.sin(u * Math.PI), u); return p; }); }
      bar(lineU(3.16, -0.1), 0.03, fr); bar(lineU(4.72, 0), 0.026, fr);                        // windscreen bow, rear frame
      [0.36, 0.64].forEach(function (u) { bar(range(2.36, 3.24, 9).map(function (z) { return canopyAt(z, u); }), 0.017, fr); });  // the flat centre panel's posts
      [0.03, 0.97].forEach(function (u) { bar(range(2.25, 4.72, 14).map(function (z) { return canopyAt(z, u); }), 0.03, fr); });
      box(-0.3, 0.3, 2.1, 2.42, 2.72, 3.0, { mat: COCKPIT, zone: Z.cockpit });
      box(-0.21, 0.21, 2.1, 2.66, 3.98, 4.2, { mat: COCKPIT, zone: Z.cockpit });
      box(-0.15, 0.15, 2.68, 2.88, 3.98, 4.14, { mat: COCKPIT, zone: Z.cockpit });
      sheet(range(2.18, 4.74, 22).map(function (z) { return range(0, 1, 22).map(function (u) { return canopyAt(z, u); }); }), { mat: GLASS, zone: Z.cockpit });
      sheet([2.5, 2.62, 2.74, 2.78].map(function (y, i) { return upright(0, y, 5.95 + i * 0.05, 0.36 - i * 0.05, i === 3 ? 0.01 : 0.09); }), { sheet: PLAIN });
    },
    function wings() {
      both(function (s) {
        var zone = s > 0 ? Z.wingR : Z.wingL, rows = [];
        // straight centre section, 7 degrees of dihedral outboard
        [0, 0.8, 1.6, 2.3, 2.75, 2.9, 3.1, 3.6, 4.4, 5.2, 6, 6.8, 7.5, 8.0].forEach(function (x) {
          var o = Math.max(0, x - 2.9) / 5.87;
          rows.push(flat(x * s, 1.42 + Math.max(0, x - 2.9) * 0.123, 6.3 + o * 0.38, 3.05 - o * 1.62, 0.16 - o * 0.03, 0.03, 0));
        });
        // the tip rolls over and down, keeping its thickness, and closes round
        [0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.96, 0.99, 1].forEach(function (t) {
          var a = t * 0.95, R = 0.86, x = 8.0 + R * Math.sin(a), y = 1.42 + 5.1 * 0.123 + 0.06 * t - R * (1 - Math.cos(a));
          var o = (x - 2.9) / 5.87, cut = Math.pow(Math.max(0, (t - 0.35) / 0.65), 3), ch = (3.05 - o * 1.62);
          rows.push(flat(x * s, y, 6.3 + o * 0.38 + cut * 0.3, ch * (1 - cut * 0.34), 0.13 * Math.sqrt(Math.max(0.0004, 1 - Math.pow(Math.max(0, (t - 0.7) / 0.3), 2))), 0.03 * (1 - t), a * s));
        });
        sheet(rows, { zone: zone, sheet: PLAN });
        // pylons
        [[1.5, 1.05], [3.6, 0.95], [4.75, 0.95], [5.9, 0.85]].forEach(function (k) {
          var y = 1.33 + Math.max(0, k[0] - 2.9) * 0.123;
          sheet([y, y - 0.12, y - 0.24, y - 0.25].map(function (yy, i) { return upright(k[0] * s, yy, 6.95 + i * 0.05, k[1] - i * 0.06, i === 3 ? 0.01 : 0.08); }), { zone: zone, sheet: PLAIN });
        });
      });
      bar([[8.62, 1.9, 7.2], [8.62, 1.9, 6.05]], [0.022, 0.012], { mat: STEEL, zone: Z.wingR });
    },
    function gear() {
      both(function (s) {
        var g = s > 0 ? Z.gearR : Z.gearL, S = { mat: STEEL, zone: g };
        ring(2.45 * s, 1.24, [[4.8, 0.01, 0.05], [4.84, 0.09, 0.05], [4.95, 0.18, 0.04], [5.2, 0.3, 0.02], [5.7, 0.39], [6.6, 0.43], [7.6, 0.41], [8.4, 0.29, 0.04], [8.85, 0.12, 0.09], [8.98, 0.02, 0.1]], { zone: g, sheet: PLAN });
        bar([[2.42 * s, 1.1, 6.5], [2.42 * s, 0.76, 6.5]], 0.082, S); bar([[2.42 * s, 0.8, 6.5], [2.42 * s, 0.44, 6.5]], 0.048, S);      // oleo
        bar([[2.36 * s, 0.46, 6.5], [2.7 * s, 0.46, 6.5]], 0.05, S);                                                              // axle
        bar([[2.42 * s, 0.82, 6.58], [2.42 * s, 0.65, 6.8], [2.42 * s, 0.5, 6.56]], 0.026, S);                                      // torque link
        bar([[2.42 * s, 0.8, 6.46], [2.42 * s, 1.08, 5.85]], 0.034, S);                                                            // drag brace
        wheel(2.6 * s, 0.46, 6.5, 0.46, 0.13, g);
        box(2.2 * s - 0.01, 2.2 * s + 0.01, 0.66, 0.98, 6.05, 6.95, { zone: g, sheet: PLAIN });
      });
      var S = { mat: STEEL, zone: Z.nose };   // nose gear, set to the right of the gun
      bar([[0.32, 1.1, 2.2], [0.32, 0.6, 2.13]], 0.06, S); bar([[0.32, 0.64, 2.13], [0.32, 0.56, 2.12]], 0.075, S);
      both(function (s) { bar([[0.32, 0.6, 2.12], [0.32 + 0.12 * s, 0.56, 2.11], [0.32 + 0.12 * s, 0.31, 2.08]], 0.026, S); });
      bar([[0.18, 0.31, 2.08], [0.46, 0.31, 2.08]], 0.03, S);
      bar([[0.32, 0.72, 2.14], [0.32, 1.05, 2.7]], 0.026, S);
      wheel(0.32, 0.31, 2.08, 0.31, 0.085, Z.nose);
      box(0.5, 0.515, 0.7, 1.05, 1.95, 2.75, { zone: Z.nose, sheet: PLAIN });
    },
    function engines() {
      both(function (s) {
        var ze = s > 0 ? Z.engR : Z.engL, x = 1.62 * s, y = 2.98;
        ring(x, y, [[10.04, 0.535], [9.78, 0.55], [9.64, 0.58], [9.59, 0.625], [9.63, 0.67], [9.8, 0.715], [10.2, 0.765], [10.9, 0.78], [11.6, 0.75], [12.2, 0.675], [12.6, 0.59], [12.63, 0.565], [12.4, 0.55]], { zone: ze, sheet: AFT, n: 36 });
        ring(x, y, [[9.74, 0.005], [9.77, 0.06], [9.88, 0.12], [10.03, 0.165]], { mat: STEEL, zone: ze });
        ring(x, y, [[10.03, 0.16], [10.03, 0.3], [10.03, 0.42], [10.03, 0.54]], { mat: FAN, zone: ze, n: 40, polar: 0.54 });
        ring(x, y, [[12.34, 0.56], [12.34, 0.42], [12.6, 0.41], [12.95, 0.35], [13.16, 0.3], [13.17, 0.275], [12.95, 0.265]], { mat: STEEL, zone: ze });
        ring(x, y, [[12.96, 0.27], [12.96, 0.17], [13.15, 0.13], [13.36, 0.02]], { mat: DARK, zone: ze });
        sheet([0.4, 0.75, 1.15].map(function (k) { return flat(k * s, 2.44 + k * 0.3, 10.25, 2.05, 0.14, 0); }), { zone: ze, sheet: PLAIN });
      });
    },
    function tail() {
      both(function (s) {
        sheet([0, 0.6, 1.2, 1.8, 2.4, 2.88].map(function (x) { return flat(x * s, 2.3, 13.72 + x * 0.05, 1.68 - x * 0.1, 0.11, 0); }), { zone: Z.tail, sheet: PLAN });
        // fins with properly rounded corners: a large radius at the front, a small one behind
        var y0 = 1.72, y1 = 4.47, rows = [];
        [0, 0.004, 0.02, 0.05, 0.09, 0.14, 0.2, 0.3, 0.42, 0.55, 0.68, 0.78, 0.85, 0.9, 0.94, 0.97, 0.99, 0.997, 1].forEach(function (k) {
          var y = y0 + (y1 - y0) * k, dt = y1 - y, db = y - y0;
          function cut(d, r) { return d >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d))); }
          var le = 13.6 + 0.26 * Math.pow(k, 1.3) + cut(dt, 0.55) + cut(db, 0.42), te = 15.86 - 0.24 * k - cut(dt, 0.16) - cut(db, 0.5);
          var end = Math.min(1, Math.min(dt, db) / 0.07);
          rows.push(upright(2.9 * s, y, le, te - le, 0.082 * Math.sqrt(1 - Math.pow(1 - end, 2)) + 0.002));
        });
        sheet(rows, { zone: Z.tail, sheet: AFT });
      });
    }
  ];

  // ---------- the drawing on the skin ----------
  /* red: structure, seen only under the torch. green: panel lines and rivets, always faintly there. blue: wear.
     One 2048 square: plan (z along, |x| down) in the top half, fuselage side, then engine and fin side. */
  var TX = { u0: -1, u1: 16.6 };
  function strip(g, k, S) { // paints strip k (0..3) of the atlas, S px wide, S/4 tall
    var h = S / 4, su = S / (TX.u1 - TX.u0), M, sv, P = window.Walkround.lines;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, S, h);
    g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.lineCap = 'round';
    var px = S / 2048;
    if (k < 2) { sv = S / 2 / 8.9; M = new DOMMatrix([0, sv, su, 0, su, -k * h]); }       // (x, z) -> (z, x)
    else if (k === 2) { sv = h / 2.6; M = new DOMMatrix([su, 0, 0, -sv, su, h + 0.8 * sv]); } // (z, y), y upward
    else { sv = h / 3; M = new DOMMatrix([su, 0, 0, -sv, su, h + 1.6 * sv]); }
    function draw(d, col, w, fill) { var p = new Path2D(); p.addPath(new Path2D(d), M); if (fill) { g.fillStyle = col; g.fill(p); } if (w) { g.strokeStyle = col; g.lineWidth = w * px; g.stroke(p); } }
    function L(a, b, c, d) { return 'M' + a + ' ' + b + 'L' + c + ' ' + d; }
    function rr(a, b, c, d) { return 'M' + a + ' ' + b + 'H' + c + 'V' + d + 'H' + a + 'Z'; }
    function rivets(d) { g.setLineDash([1.2 * px, 5 * px]); draw(d, 'rgb(0,150,0)', 1.8); g.setLineDash([]); }
    if (k < 2) {
      Object.keys(P.zones).forEach(function (z) { if (/L$/.test(z)) return; var d = P.zones[z].join(''); draw(d, 'rgb(255,0,0)', 2.2); });
      draw(P.fine.join(''), 'rgb(120,0,0)', 1.3); rivets(P.fine.join('')); draw(P.panels.join(''), 'rgb(0,210,0)', 1.6);
    } else if (k === 2) {
      var d = '', f = '', i;
      for (i = 0; i < 26; i++) { var z = 0.5 + i * 0.6, s = through(F, z); d += L(z, s[2] + 0.02, z, s[1] - 0.02); }
      [0.18, 0.5, 0.82].forEach(function (q) { f += 'M' + range(0.4, 15.6, 40).map(function (z) { var s = through(F, z); return z.toFixed(2) + ' ' + (s[2] + (s[1] - s[2]) * q).toFixed(3); }).join('L'); });
      draw(d, 'rgb(200,0,0)', 2); draw(f, 'rgb(140,0,0)', 1.4); rivets(d); rivets(f);
      // titanium tub, then the gun: barrels, breech and drum
      draw('M2.05 1.02L4.75 1.0L4.75 2.15L4.45 2.2L2.05 2.08Z', 'rgb(255,0,0)', 3.4);
      draw([1.33, 1.38, 1.43, 1.48].map(function (y) { return L(-0.6, y, 1.8, y - 0.03); }).join('') + rr(1.8, 1.22, 2.5, 1.56) + rr(3.7, 1.06, 5.6, 1.86) + [4.0, 4.3, 4.6, 4.9, 5.2].map(function (z) { return L(z, 1.06, z, 1.86); }).join('') + 'M2.5 1.5C3 1.62 3.3 1.72 3.7 1.7M2.5 1.28C3 1.2 3.3 1.2 3.7 1.24', 'rgb(255,0,0)', 2.4);
      draw(rr(6.0, 1.12, 7.5, 2.35) + rr(7.7, 1.12, 9.2, 2.35) + L(6.0, 1.12, 7.5, 2.35) + L(7.7, 2.35, 9.2, 1.12), 'rgb(210,0,0)', 1.8);
      draw(rr(0.7, 1.16, 2.35, 1.62) + rr(0.95, 1.7, 1.75, 1.95) + rr(5.1, 1.3, 5.75, 1.75) + rr(9.6, 1.55, 10.5, 2.05) + rr(11.0, 1.75, 11.7, 2.15) + rr(12.7, 1.95, 13.3, 2.25) + L(2.5, 0.96, 2.5, 2.2) + L(5.9, 0.96, 5.9, 2.5) + L(9.45, 1.0, 9.45, 2.5) + L(12.45, 1.5, 12.45, 2.48), 'rgb(0,220,0)', 1.6);
    } else {
      var y = 2.98, e = '';
      for (i = 0; i < 5; i++) e += L(10.05 + i * 0.05, y - 0.54, 10.12 + i * 0.05, y + 0.54);
      e += 'M10.3 ' + (y - 0.2) + 'L11.3 ' + (y - 0.17) + 'L11.75 ' + (y - 0.3) + 'L12.2 ' + (y - 0.3) + 'L13.1 ' + (y - 0.27) + 'M10.3 ' + (y + 0.2) + 'L11.3 ' + (y + 0.17) + 'L11.75 ' + (y + 0.3) + 'L12.2 ' + (y + 0.3) + 'L13.1 ' + (y + 0.27);
      for (i = 0; i < 9; i++) e += L(10.42 + i * 0.1, y - 0.19, 10.42 + i * 0.1, y + 0.19);
      [11.9, 12.02, 12.14, 12.26].forEach(function (z) { e += L(z, y - 0.3, z, y + 0.3); });
      e += 'M11.4 ' + (y + 0.1) + 'h.3v.14h-.3zM11.4 ' + (y - 0.24) + 'h.3v.14h-.3z' + L(9.9, y, 13.2, y);
      draw(e, 'rgb(255,0,0)', 2.2);
      draw([10.35, 11.55, 12.25].map(function (z) { return L(z, 2.1, z, 3.8); }).join('') + L(10.35, y, 12.25, y) + rr(10.6, 3.15, 11.3, 3.45) + rr(11.7, 2.55, 12.05, 2.75), 'rgb(0,220,0)', 1.6);
      var hz = function (y, q) { var k = (y - 1.72) / 2.75, le = 13.6 + 0.26 * k, te = 15.86 - 0.24 * k; return le + (te - le) * q; }, r = '', sp = '';
      for (y = 1.95; y < 4.4; y += 0.31) r += L(hz(y, 0.06), y, hz(y, 0.62), y) + L(hz(y, 0.67), y, hz(y, 0.97), y);
      [0.16, 0.42, 0.62].forEach(function (q) { sp += L(hz(1.85, q), 1.85, hz(4.36, q), 4.36); });
      draw(r, 'rgb(190,0,0)', 1.8); draw(sp, 'rgb(255,0,0)', 3); rivets(r + sp);
      draw(L(hz(1.75, 0.65), 1.75, hz(4.45, 0.65), 4.45) + rr(hz(2.6, 0.88), 2.55, hz(2.6, 0.995), 3.35) + L(hz(4.1, 0.02), 4.1, hz(4.1, 0.65), 4.1), 'rgb(0,235,0)', 2.2);
    }
    // wear: soft streaks running aft
    for (i = 0; i < 130; i++) { var a = Math.sin(i * 91.7 + k * 13) * 43758.5, b = a - Math.floor(a), c = (a * 7.13) % 1; c = c < 0 ? c + 1 : c; g.strokeStyle = 'rgba(0,0,255,' + (0.05 + 0.1 * c).toFixed(2) + ')'; g.lineWidth = (4 + 26 * c) * px; g.beginPath(); g.moveTo(b * S, c * h); g.lineTo(b * S + (60 + 240 * b) * px, c * h); g.stroke(); }
  }

  // ---------- drawing ----------
  var HEAD = 'uniform vec3 uCam;uniform vec2 uFw;uniform vec4 uPj;uniform vec2 uWH;' + // uFw: forward (x,z); uPj: focal, cx, hy
    'vec3 view(vec3 p){vec3 d=p-uCam;return vec3(-uFw.y*d.x+uFw.x*d.z,d.y,uFw.x*d.x+uFw.y*d.z);}' +
    'vec4 proj(vec3 q){float n=.4,f=90.;return vec4((uPj.x*q.x+(uPj.y-uWH.x*.5)*q.z)*2./uWH.x,(uPj.x*q.y+(uWH.y*.5-uPj.z)*q.z)*2./uWH.y,((f+n)*q.z-2.*f*n)/(f-n),q.z);}';
  var VS = 'attribute vec3 aP,aN;attribute vec4 aG;uniform float uSeen[10];varying vec3 vP,vN,vW,vO;varying vec4 vG;varying float vS;' + HEAD +
    'void main(){vW=aP;vO=aN;vP=view(aP);vN=vec3(-uFw.y*aN.x+uFw.x*aN.z,aN.y,uFw.x*aN.x+uFw.y*aN.z);vG=aG;vS=uSeen[int(aG.z+.5)];gl_Position=proj(vP);}';
  var HUSH = 'float hushed(){return max(smoothstep(uHush.x,uHush.x*1.2,gl_FragCoord.x),smoothstep(uHush.y,uHush.y*1.25,gl_FragCoord.y));}';
  var FS = ['#extension GL_OES_standard_derivatives : enable', 'precision highp float;',
    'varying vec3 vP,vN,vW,vO;varying vec4 vG;varying float vS;uniform sampler2D uTex;uniform vec3 uCam;',
    'uniform vec3 uHz,uZen,uMid,uAcc,uNear,uTorch;uniform float uTr,uSunX,uA,uFade,uAll;uniform vec2 uHush;', HUSH,
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'void main(){',
    ' float w=floor(vG.w+.5),st=floor(w/8.),m=w-st*8.;',
    ' vec3 O=vec3(.35,-.1,0.),D=vP-O,T=uTorch-O;float dl=length(D);vec3 Ld=D/dl;',
    ' float ca=dot(Ld,normalize(T)),an=acos(clamp(ca,-1.,1.)),ar=atan(uTr/length(T));',
    ' float spot=1.-smoothstep(ar*.5,ar*1.2,an);',
    ' vec3 warm=vec3(1.,.87,.68);',
    ' if(m>2.5&&m<3.5){',                               // ground: torch pool, the walked path, contact shade; fades out well before the hills
    '  vec2 q=vec2(vW.x/10.4,(vW.z-7.6)/10.4);float rr=length(q),pd=abs(rr-1.)/max(length(vec2(dFdx(rr),dFdy(rr))),1e-5),a=atan(q.y,q.x);',
    '  float turn=mod(degrees(a)+90.,360.);',
    '  float ring=(1.-smoothstep(.6,1.6,pd))*hushed();',
    '  float dash=step(.5,fract(turn/3.));',
    '  float walked=step(turn,uA+90.);',
    '  float near=smoothstep(60.,8.,vP.z);',
    '  float under=exp(-pow(abs(vW.x)/1.7,2.)-pow((vW.z-8.)/6.5,2.))+.75*exp(-pow(abs(vW.x)/7.,4.)-pow((vW.z-7.8)/1.7,2.))+.5*exp(-pow(abs(vW.x)/3.2,4.)-pow((vW.z-14.4)/1.3,2.));',
    '  float gr=h(floor(vW.xz*26.));',
    '  float sp=spot*(.85+.22*gr)*.2/(1.+dl*.05);',
    '  vec3 c=warm*sp+uAcc*ring*near*mix(.26*dash,.8,walked);',
    '  float dip=uCam.y/length(vP),ap=smoothstep(.022,.13,dip)*.8;',
    '  float sheen=pow(clamp(1.-dip*2.2,0.,1.),3.)*exp(-pow((vP.x/vP.z-uSunX)*1.7,2.));',
    '  c+=(uNear*.5+uHz*sheen*.16)*ap*(1.-.75*min(1.,under));',
    '  float al=max(max(c.r,c.g),c.b);',
    '  gl_FragColor=vec4(c,clamp(max(al,ap)+.6*under*smoothstep(.02,.05,dip),0.,1.))*uFade;return;}',
    ' vec3 N=normalize(vN),E=-normalize(vP);if(dot(N,E)<0.)N=-N;',
    ' vec3 S=normalize(vec3(uSunX,.14,1.));',
    ' float fr=1.-max(dot(N,E),0.),up=N.y*.5+.5,back=max(dot(N,S),0.);',
    ' vec3 amb=mix(uNear*.6,uZen*.8+uMid*.42,pow(up,1.4));',
    ' vec3 R=reflect(-E,N);vec3 sk=mix(uHz,uMid,smoothstep(-.02,.28,R.y));sk=mix(sk,uZen,smoothstep(.2,.8,R.y));sk=mix(uNear*.6,sk,smoothstep(-.16,.02,R.y));',
    ' if(m>.5&&m<1.5){',                                // canopy: the sky goes through it and comes off it
    '  float f=.07+.8*pow(fr,2.6),df=max(dot(N,-Ld),0.);vec3 c=sk*f+uHz*pow(fr,4.)*.35+warm*spot*pow(df,60.)*.9;',
    '  float al=clamp(.26+f*.7,0.,1.);gl_FragColor=vec4(c+uNear*.12,al)*uFade;return;}',
    ' vec3 alb=vec3(.47,.5,.53);float gloss=.55,R0=0.,G0=0.;',
    ' if(m<.5){',
    '  float u=(vW.z+1.)/17.6,wy=smoothstep(.4,.72,abs(normalize(vO).y));',
    '  vec2 pl=vec2(u,abs(vW.x)/8.9*.5),sd=st<.5?vec2(u,.5+clamp((3.4-vW.y)/2.6,.01,.99)*.25):vec2(u,.75+clamp((4.6-vW.y)/3.,.01,.99)*.25);',
    '  vec3 t=st>1.5?texture2D(uTex,pl).rgb:mix(texture2D(uTex,sd).rgb,texture2D(uTex,pl).rgb,wy);',
    '  if(st>2.5)t=vec3(0.,0.,.3);',
    '  R0=t.r;G0=t.g;',
    '  alb*=mix(.8,1.12,smoothstep(-.35,.35,vO.y));',    // two greys, soft between
    '  alb*=1.-.3*t.b;alb*=1.-.42*G0;',
    ' }else if(m<2.5){alb=vec3(.085);gloss=.8;}',
    ' else if(m<4.5){float r=vG.x;alb=r>.58?vec3(.045)*(r>.9?1.6:1.):vec3(.5);gloss=.2;',
    '  if(r<.56&&r>.36){float k=abs(fract(vG.y*8.)-.5);alb*=smoothstep(.12,.17,k+abs(r-.46)*1.2);}}',
    ' else if(m<5.5){float bl=fract(vG.y*28.+vG.x*.9);alb=vec3(.16,.17,.19)*smoothstep(0.,.8,bl)*(.35+.65*vG.x);gloss=.6;}',
    ' else if(m<6.5){alb=vec3(.42,.42,.43);gloss=.8;}',
    ' else {alb=vec3(.07);gloss=.2;}',
    ' vec3 c=alb*(amb*1.2+uHz*(back*.85+.12*fr));',
    ' c+=sk*(.03+.3*pow(fr,3.))*gloss*(.5+.5*up);',
    ' c+=uHz*pow(fr,3.4)*(.15+.85*smoothstep(-.4,.5,dot(N,S)))*gloss*1.1;',
    ' float df=max(dot(N,-Ld),0.),xr=spot*spot*(m<.5?1.:0.);',
    ' vec3 lit=alb*warm*spot*(.14+1.05*df)/(1.+dl*dl*.003);',
    ' c=mix(c,c*.55,xr*.5)+lit*(1.-.35*xr);',             // under the torch the skin gives way a little to what is behind it
    ' c+=warm*spot*pow(max(dot(N,normalize(E-Ld)),0.),24.)*.16*gloss;',
    ' c+=(uAcc*.62+vec3(.34,.3,.24))*R0*(.62*spot+.035*vS+.34*uAll);',
    ' c+=(h(gl_FragCoord.xy)-.5)/180.;',
    ' gl_FragColor=vec4(c,1.)*uFade;}'].join('\n');
  var PV = 'attribute vec3 aP;attribute vec4 aC;varying vec4 vC;' + HEAD + 'void main(){vec3 q=view(aP);gl_Position=proj(q);gl_PointSize=clamp(uPj.x*abs(aC.w)/max(q.z,.5),3.,140.);vC=aC;}';
  var PF = 'precision mediump float;varying vec4 vC;uniform float uFade;uniform vec2 uHush;' + HUSH + 'void main(){float d=length(gl_PointCoord-.5)*2.;float a=(smoothstep(.17,.03,d)+pow(max(0.,1.-d),3.)*.42)*uFade;if(vC.w<0.)a*=hushed();gl_FragColor=vec4(vC.rgb*a,a*.4);}';

  function A10GL(canvas) {
    this.canvas = canvas; this.pts = new Float32Array(7 * 24); this.ready = false; this.lost = false; this.w = 0;
    var me = this;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); me.ready = false; me.lost = true; });
    canvas.addEventListener('webglcontextrestored', function () { me.lost = false; me.i = STEPS.length; me.strips = 0; me.phase = 1; if (me.onrestore) me.onrestore(); });
    this.i = V.length ? STEPS.length : 0; this.phase = 0; this.strips = 0;
  }
  /* Does one small piece of the preparation. Returns true when the aircraft can be drawn. */
  A10GL.prototype.step = function () {
    var gl = this.gl, me = this;
    if (this.ready || this.lost) return this.ready;
    if (this.phase === 0) {
      if (this.i < STEPS.length) { STEPS[this.i++](); return false; }
      this.gl = gl = this.canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no webgl');
      this.phase = 1; return false;
    }
    if (this.phase === 1) { // hand both programs to the driver without waiting for them
      if (!gl.getExtension('OES_standard_derivatives')) throw new Error('no derivatives');
      this.par = gl.getExtension('KHR_parallel_shader_compile');
      this.A = compile(VS, FS); this.B = compile(PV, PF); this.phase = 2; return false;
    }
    if (this.phase === 2) {
      if (this.par && !(gl.getProgramParameter(this.A.p, this.par.COMPLETION_STATUS_KHR) && gl.getProgramParameter(this.B.p, this.par.COMPLETION_STATUS_KHR))) return false;
      [this.A, this.B].forEach(function (q) {
        if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q.p) || gl.getShaderInfoLog(q.f));
        var n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); q.u = {};
        for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(q.p, i).name.replace(/\[0\]$/, ''); q.u[nm] = gl.getUniformLocation(q.p, nm); }
      });
      this.phase = 3; return false;
    }
    if (this.phase === 3) {
      this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
      var g0 = V.length / ST; // the ground, as four extra vertices
      var gv = []; [[-60, -60], [60, -60], [-60, 75], [60, 75]].forEach(function (p) { gv.push(p[0], 0, p[1], 0, 1, 0, 0, 0, 0, GROUND); });
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V.concat(gv)), gl.STATIC_DRAW);
      this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(IX.concat(IXG, [g0, g0 + 1, g0 + 2, g0 + 1, g0 + 3, g0 + 2])), gl.STATIC_DRAW);
      this.nO = IX.length; this.nG = IXG.length; this.pb = gl.createBuffer();
      this.S = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), window.innerWidth > 820 ? 2048 : 1024);
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, this.S, this.S, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
      this.phase = 4; return false;
    }
    if (this.phase === 4) {
      if (!this.sc) { this.sc = document.createElement('canvas'); this.sc.width = this.S; this.sc.height = this.S / 4; this.sg = this.sc.getContext('2d', { willReadFrequently: true }); }
      if (this.strips < 4) {
        strip(this.sg, this.strips, this.S);
        gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.strips * this.S / 4, gl.RGB, gl.UNSIGNED_BYTE, this.sc);
        this.strips++; return false;
      }
      this.sc = this.sg = null;
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(6, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.ready = true;
    }
    return this.ready;
    function compile(vs, fs) {
      var p = gl.createProgram(), f;
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) { var s = f = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s); });
      gl.linkProgram(p); return { p: p, f: f, u: null };
    }
  };
  A10GL.prototype.size = function (w, h, k) {
    var W = Math.round(w * k), H = Math.round(h * k); this.w = w; this.h = h; this.k = k;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
  };
  A10GL.prototype.free = function () { var x = this.gl && this.gl.getExtension('WEBGL_lose_context'); this.ready = false; if (x) x.loseContext(); };
  /* s: cam [x,y,z], look [x,z], f, cx, hy, torch [x,y,z] (metres), tr, seen[10], all, a (deg), sunX, fade, lamps [[x,z,on]], t; p: palette */
  A10GL.prototype.draw = function (s, p) {
    var gl = this.gl, A = this.A, B = this.B, k = this.k;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var fx = s.look[0] - s.cam[0], fz = s.look[1] - s.cam[2], l = Math.hypot(fx, fz); fx /= l; fz /= l;
    function common(q) {
      gl.useProgram(q.p); gl.uniform3fv(q.u.uCam, s.cam); gl.uniform2f(q.u.uFw, fx, fz);
      gl.uniform4f(q.u.uPj, s.f * k, s.cx * k, s.hy * k, 0); gl.uniform2f(q.u.uWH, gl.canvas.width, gl.canvas.height); gl.uniform1f(q.u.uFade, s.fade);
      gl.uniform2f(q.u.uHush, s.hush[0] * k, s.hush[1] * k);
    }
    common(A);
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(A.u.uTex, 0);
    gl.uniform1fv(A.u.uSeen, s.seen); gl.uniform1f(A.u.uAll, s.all);
    gl.uniform3fv(A.u.uHz, p.rim); gl.uniform3fv(A.u.uZen, p.zen); gl.uniform3fv(A.u.uMid, p.mid); gl.uniform3fv(A.u.uAcc, p.acc); gl.uniform3fv(A.u.uNear, p.near);
    var dx = s.torch[0] - s.cam[0], dy = s.torch[1] - s.cam[1], dz = s.torch[2] - s.cam[2];
    gl.uniform3f(A.u.uTorch, -fz * dx + fx * dz, dy, fx * dx + fz * dz);
    gl.uniform1f(A.u.uTr, s.tr); gl.uniform1f(A.u.uSunX, s.sunX); gl.uniform1f(A.u.uA, s.a);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    for (var d = 0; d < 4; d++) gl.disableVertexAttribArray(d);
    [['aP', 3, 0], ['aN', 3, 12], ['aG', 4, 24]].forEach(function (a) { var loc = gl.getAttribLocation(A.p, a[0]); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, a[1], gl.FLOAT, false, ST * 4, a[2]); });
    gl.drawElements(gl.TRIANGLES, this.nO, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(false);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, (this.nO + this.nG) * 2);
    gl.drawElements(gl.TRIANGLES, this.nG, gl.UNSIGNED_SHORT, this.nO * 2);
    // lamps on the path, and the navigation lights
    var P = this.pts, n = 0;
    function pt(x, y, z, r, g, b, w) { P.set([x, y, z, r, g, b, w], n * 7); n++; }
    s.lamps.forEach(function (m) { var b = m[2] ? 1 : 0.32; pt(m[0], 0.05, m[1], p.acc[0] * b, p.acc[1] * b, p.acc[2] * b, m[2] ? -0.5 : -0.3); });
    pt(-8.72, 1.95, 7.45, 1, 0.2, 0.16, 0.75); pt(8.72, 1.95, 7.45, 0.2, 1, 0.45, 0.75);
    var st = (s.t % 1.6) < 0.09 ? 1 : 0.14; pt(0, 2.25, 16.15, st, st, st, 1.2);
    common(B);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
    var a0 = gl.getAttribLocation(B.p, 'aP'), a1 = gl.getAttribLocation(B.p, 'aC');
    for (var i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.enableVertexAttribArray(a0); gl.enableVertexAttribArray(a1);
    gl.vertexAttribPointer(a0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(a1, 4, gl.FLOAT, false, 28, 12);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.depthMask(true);
  };
  window.A10GL = A10GL;
})();
