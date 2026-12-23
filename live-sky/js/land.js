/* The hills west of the city, painted on one canvas and repainted as the light changes:
   haze in the valleys that catches the glow, warm edges on ridges and tree crowns near the
   sun, a sheen on the near ground that dies after sunset. The camera only slides this layer. */
(function () {
  'use strict';
  var E = window.Evening;
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function vnoise(x) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return hash(i) * (1 - f) + hash(i + 1) * f; }
  function fbm1(x) { return vnoise(x) * 0.55 + vnoise(x * 2.1 + 7) * 0.28 + vnoise(x * 4.3 + 3) * 0.12 + vnoise(x * 9.1 + 1) * 0.05; }

  function Land(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.lights = []; this.stars = []; }

  Land.prototype.build = function (W, H, hy, px, sunX0) {
    var me = this, dpr = Math.min(W > 820 ? 1.5 : 2, window.devicePixelRatio || 1);
    this.W = W; this.H = H; this.hy = hy; this.px = px; this.k = dpr;
    this.top = Math.round(hy - px * 8.6); this.h = Math.round(H - this.top + H * 0.06);
    this.c.width = Math.round(W * dpr); this.c.height = Math.round(this.h * dpr);
    this.c.style.top = this.top + 'px'; this.c.style.height = this.h + 'px';
    var far = function (x) { var d = (x - (sunX0 + W * 0.09)) / (W * 0.15); return hy - px * (0.22 + 0.5 * fbm1(x / 260 + 2)) - px * 0.7 * Math.exp(-d * d); };
    var mid = function (x) { var k = 1.35 - 0.95 * x / W; return hy + px * 0.62 - px * k * (0.3 + 1.6 * fbm1(x / 330 + 11)); };
    var near = function (x) { return hy + px * 1.95 - px * (0.2 + 1.1 * fbm1(x / 380 + 23)) - px * 0.06 * vnoise(x / 7); };
    var far2 = function (x) { return hy - px * (0.85 + 1.05 * fbm1(x / 190 + 41)) + px * 0.85 * Math.exp(-Math.pow((x - sunX0) / (W * 0.12), 2)); };
    // two folds of field in front, so the ground has shape when the light rakes it
    var f1 = function (x) { return near(x) + px * (1.05 + 0.85 * fbm1(x / 520 + 61)); };
    var f2 = function (x) { return near(x) + px * (2.7 + 1.5 * fbm1(x / 700 + 83)); };
    this.R = [far2, far, mid, near, f1, f2].map(function (fn) {
      var edge = new Path2D(), body = new Path2D(), x, y;
      for (x = -4; x <= W + 4; x += 4) { y = fn(x) - me.top; if (x < 0) { edge.moveTo(x, y); body.moveTo(x, y); } else { edge.lineTo(x, y); body.lineTo(x, y); } }
      body.lineTo(W + 4, me.h + 4); body.lineTo(-4, me.h + 4); body.closePath();
      return { edge: edge, body: body };
    });
    this.ridgeAt = function (x) { return Math.max(hy - far2(x), hy - far(x), hy - mid(x), hy - near(x)) / px; };

    // eucalyptus, drawn once as a mask: slim leaning trunks, crowns of small hanging leaves
    var th = Math.round((near(0) > 0 ? hy + px * 2.4 : hy) - this.top), m = this.mask = document.createElement('canvas'), t = this.tint = document.createElement('canvas');
    m.width = t.width = this.c.width; m.height = t.height = Math.round(th * dpr); this.th = th;
    var g = m.getContext('2d'); g.scale(dpr, dpr); g.translate(0, -this.top); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
    var s = Math.max(0.74, Math.min(1.25, W / 1440)), groups = W > 820
      ? [[0.012, 7, 0.05, 1.3], [0.115, 4, 0.03, 0.8], [0.435, 4, 0.03, 0.62], [0.57, 3, 0.014, 0.95], [0.855, 6, 0.045, 0.95], [0.97, 7, 0.05, 1.5]]
      : [[0.02, 3, 0.05, 0.9], [0.47, 2, 0.03, 0.55], [0.9, 6, 0.09, 1.15]];
    var leaves = new Path2D();
    groups.forEach(function (q, gi) {
      for (var i = 0; i < q[1]; i++) {
        var sd = gi * 53.7 + i * 7.13, x = (q[0] + (hash(sd) - 0.5) * 2 * q[2]) * W, y = near(x) + 3, h = (52 + 46 * hash(sd + 1)) * s * q[3], lean = (hash(sd + 2) - 0.45) * h * 0.16;
        var bx = function (t) { return x + lean * t * t; }, by = function (t) { return y - h * t; };
        for (var j = 0; j < 6; j++) { g.lineWidth = Math.max(0.6, h * 0.024 * (1 - j / 7)); g.beginPath(); g.moveTo(bx(j / 6), by(j / 6)); g.lineTo(bx((j + 1) / 6), by((j + 1) / 6)); g.stroke(); }
        var nb = 8 + Math.floor(hash(sd + 3) * 5);
        for (var b = 0; b < nb; b++) {
          var t0 = 0.42 + 0.55 * (b + hash(sd + b)) / nb, side = b % 2 ? 1 : -1, len = h * (0.2 - 0.13 * (t0 - 0.42)) * (0.55 + 0.75 * hash(sd + b * 3.1)), ex = bx(t0) + side * len * 0.75, ey = by(t0) - len * 0.62;
          g.lineWidth = Math.max(0.45, h * 0.008); g.beginPath(); g.moveTo(bx(t0), by(t0)); g.quadraticCurveTo(bx(t0) + side * len * 0.3, by(t0) - len * 0.4, ex, ey); g.stroke();
          var nl = 26 + Math.floor(22 * hash(sd + b * 1.7));
          for (var l = 0; l < nl; l++) { // a loose cloud of leaves round the end of each branch
            var a = hash(sd * 3.3 + b * 11.1 + l) * 6.283, r = Math.pow(hash(sd + b * 5.7 + l * 2.3), 0.6) * h * 0.085, cx = ex + Math.cos(a) * r * 1.25, cy = ey + Math.sin(a) * r * 0.72 + r * 0.12, ll = h * (0.013 + 0.012 * hash(l + sd)), an = 1.2 + (hash(l * 1.9 + b) - 0.5) * 1.5;
            leaves.moveTo(cx + Math.cos(an) * ll, cy + Math.sin(an) * ll); leaves.ellipse(cx, cy, ll, ll * 0.42, an, 0, 6.283);
          }
        }
      }
    });
    g.fill(leaves);

    // city lights: thresholds so they come on one by one as it gets dark
    var LIGHTS = this.lights = [], u = W / 1440, count = Math.round(Math.min(460, 110 + W * 0.22)), C = [], i, k;
    for (i = 0; i < 11; i++) C.push([hash(i * 4.7 + 1) * W, 0.1 + hash(i * 8.3 + 2) * 0.85, 30 + hash(i * 2.2) * 160 * Math.max(0.6, u)]);
    function light(x, y, i, rr) {
      var depth = (y - hy) / Math.max(1, H - hy), hue = hash(i * 9.2);
      LIGHTS.push({ x: x, y: y, r: (rr + hash(i * 1.3) * 0.5 + depth * 0.8) * Math.max(0.75, u), c: hue < 0.66 ? '255,178,87' : hue < 0.94 ? '255,227,184' : '210,226,255', t: 0.06 + 0.88 * hash(i * 5.3), tw: hash(i * 2.9) < 0.2 ? 1.2 + hash(i) * 2 : 0, ph: hash(i) * 6.28 });
    }
    for (i = 0; i < count; i++) {
      var cl = C[i % C.length], x = cl[0] + (hash(i * 3.1) + hash(i * 6.9) + hash(i * 1.7) - 1.5) * cl[2] * 1.3, tp = near(x) + 4, y = tp + cl[1] * (H - tp - 6) + (hash(i * 7.7) - 0.5) * cl[2] * 0.35 * (0.3 + cl[1]);
      if (x >= 0 && x <= W && y >= tp && y <= H - 2) light(x, y, i, 0.35);
    }
    for (var rd = 0; rd < 3; rd++) { // roads: strings of lights toward the hills
      var x0 = hash(rd * 31.1) * W, x1 = x0 + (hash(rd * 17.3) - 0.5) * W * 0.5;
      for (k = 0; k < 26; k++) { var tt = k / 26, xx = x0 + (x1 - x0) * tt + Math.sin(tt * 5 + rd) * 30 * u; light(xx, H - 2 - tt * (H - near(xx) - 8), 900 + rd * 40 + k, 0.3); }
    }
    for (i = 0; i < 46; i++) { var vx = hash(i * 13.7 + 2) * W; LIGHTS.push({ x: vx, y: mid(vx) + 3 + hash(i * 4.1) * px * 1.1, r: 0.75 * Math.max(0.8, u), c: '255,196,122', t: 0.35 + 0.6 * hash(i * 3.3), tw: 0, ph: 0 }); } // villages on the hills
    // stars for the light sky (the shader draws its own); the brightest appear first
    var ST = this.stars = [], dpx, across;
    for (i = 0; i < 90 + W * H / 3400; i++) {
      var br = Math.pow(hash(i * 4.13 + 0.7), 3), sx = hash(i * 7.31 + 0.2) * W, se = 1.5 + 34 * hash(i * 2.77 + 0.9);
      if (i % 2) { across = (hash(i * 1.37) + hash(i * 3.91) - 1) * 6; dpx = (sx - W / 2) / px + (W > 820 ? 0 : 10); se = (dpx * 0.854 - 1.2 - across) / 0.52; if (se < 2 || se > 35) continue; br *= 0.4; } // half of them gather along the Milky Way
      ST.push({ x: sx, y: hy - se * px, r: 0.42 + br * 1.1, t: 0.92 - br * 0.85 });
    }
  };

  /* g0: how strong the direct light is (0..1), sunX in px */
  Land.prototype.paint = function (p, el, sunX) {
    var g = this.g, W = this.W, px = this.px, h = this.h, hy = this.hy - this.top, css = E.css, L = E.lerp;
    var direct = E.smooth(-1.4, 1.2, el), after = E.smooth(-6.5, -0.5, el), warm = p.glow, hot = L(p.glow, p.sun, 0.6);
    g.setTransform(this.k, 0, 0, this.k, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, h);
    var far2 = L(p.far, p.haze, 0.42), nearT = L(L(p.near, p.midL, 0.34), warm, 0.1 * after), near2 = L(p.near, [0.01, 0.012, 0.03], 0.45);
    //            top colour, foot colour, gradient span, haze glow, edge light
    var spec = [[far2, p.haze, -2.2, 0.3, 0.62, 0.55], [p.far, p.haze, -1.8, 1.0, 0.55, 0.8], [p.midL, L(p.far, p.haze, 0.25), -1.4, 1.9, 0.42, 0.9],
      [nearT, near2, 0.6, 5.2, 0.3, 1], [L(nearT, near2, 0.45), near2, 2.4, 6.5, 0.17, 0.5], [L(nearT, near2, 0.7), near2, 4, 8.5, 0.1, 0.32]];
    var spread = W > 820 ? W : W * 1.7;
    for (var i = 0; i < 6; i++) {
      var s = spec[i], R = this.R[i], q = g.createLinearGradient(0, hy + s[2] * px, 0, hy + s[3] * px);
      q.addColorStop(0, css(s[0])); q.addColorStop(1, css(s[1])); g.fillStyle = q; g.fill(R.body);
      if (i === 3) this.trees(g, p, sunX, direct, after, nearT, near2, hot, spread);
      if (after > 0.01) {
        // glow lying on the slope, widest in the far haze
        g.save(); g.clip(R.body); g.translate(sunX, hy + (i < 3 ? 0.2 : 1.2 + (i - 3) * 1.5) * px); g.scale(spread * (0.4 - i * 0.02), px * (i < 3 ? 2.6 : 2.6 + (i - 3) * 1.6));
        var r = g.createRadialGradient(0, 0, 0, 0, 0, 1), a = s[4] * (0.3 * after + 0.7 * direct); for (var j = 0; j <= 6; j++) r.addColorStop(j / 6, css(warm, a * Math.pow(1 - j / 6, 1.8)));
        g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
        // the lit edge
        var e = g.createLinearGradient(sunX - spread * 0.34, 0, sunX + spread * 0.34, 0), ea = s[5] * (0.28 * after + 0.72 * direct);
        [[0, 0], [0.2, 0.1], [0.38, 0.42], [0.5, 1], [0.62, 0.42], [0.8, 0.1], [1, 0]].forEach(function (k) { e.addColorStop(k[0], css(hot, k[1] * ea)); });
        g.strokeStyle = e; g.lineWidth = i < 3 ? 1.3 : 1.9; g.stroke(R.edge);
      }
    }
  };
  Land.prototype.trees = function (g, p, sunX, direct, after, nearT, near2, hot, spread) {
    var m = this.mask, t = this.tint, c = t.getContext('2d'), W = this.W, k = this.k, L = E.lerp, css = E.css, th = this.th;
    function tint(stops) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'copy'; c.drawImage(m, 0, 0); c.globalCompositeOperation = 'source-in';
      var q = c.createLinearGradient((sunX - spread * 0.36) * k, 0, (sunX + spread * 0.36) * k, 0); stops.forEach(function (s) { q.addColorStop(s[0], s[1]); }); c.fillStyle = q; c.fillRect(0, 0, t.width, t.height);
    }
    if (after > 0.02) { // light first, then the dark tree pushed a pixel away from the sun, so a thin warm edge is left
      var a = 0.25 * after + 0.75 * direct;
      tint([[0, css(hot, 0)], [0.22, css(hot, 0.3 * a)], [0.42, css(hot, 0.95 * a)], [0.58, css(hot, 0.95 * a)], [0.78, css(hot, 0.3 * a)], [1, css(hot, 0)]]);
      g.save(); g.beginPath(); g.rect(0, 0, sunX, th); g.clip(); g.drawImage(t, 0.9, -0.5, W, th); g.restore();
      g.save(); g.beginPath(); g.rect(sunX, 0, W - sunX, th); g.clip(); g.drawImage(t, -0.9, -0.5, W, th); g.restore();
    }
    var dark = L(nearT, near2, 0.35), near = L(dark, hot, 0.2 * direct + 0.05 * after); // crowns right by the sun let some light through
    tint([[0, css(dark)], [0.34, css(L(dark, near, 0.3))], [0.5, css(near)], [0.66, css(L(dark, near, 0.3))], [1, css(dark)]]);
    g.drawImage(t, 0, 0, W, th);
  };
  Land.vnoise = vnoise;
  window.Land = Land;
})();
