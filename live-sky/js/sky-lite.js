/* The light sky: no WebGL. The same cloud recipe as the shader, worked out once at low
   resolution in small slices of idle time, then tinted from the palette whenever the light changes. */
(function () {
  'use strict';
  var N = window.SkyGL.noise, E = window.Evening, sm = E.smooth, DEG = 36;
  function n2(x, y) {
    var i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    var a = (j & 255) << 8, b = ((j + 1) & 255) << 8, i0 = i & 255, i1 = (i + 1) & 255;
    var t = N[a + i0] + (N[a + i1] - N[a + i0]) * f, u = N[b + i0] + (N[b + i1] - N[b + i0]) * f;
    return (t + (u - t) * g) / 255;
  }
  function fbm(x, y, o) { var s = 0, a = 0.5, t; for (var i = 0; i < o; i++) { s += a * n2(x, y); t = 1.6 * x - 1.2 * y + 3.7; y = 1.2 * x + 1.6 * y + 3.7; x = t; a *= 0.5; } return s; }
  function hi(x, y) { var w = fbm(x * 0.55 + 1.3, y * 0.55 + 1.3, 3), v = fbm(x * 0.5 + 9.2, y * 0.35 + 9.2, 3); return fbm(x * 1.25 + w * 1.9, y * 0.5 + v * 1.5, 5); }
  function lw(x, y) { var w = fbm(x * 0.8 + 7.1, y * 0.8 + 7.1, 3) * 1.25; return fbm(x * 1.05 + w, y * 1.35 + w, 5); }

  function SkyLite(base, clouds) { this.a = base; this.b = clouds; this.ga = base.getContext('2d'); this.gb = clouds.getContext('2d'); this.job = 0; this.done = false; }
  SkyLite.prototype.size = function (W, H, hy, px, sunX) {
    this.W = W; this.hy = hy; this.px = px; this.h = Math.round((DEG + 3) * px); this.top = hy - DEG * px;
    this.a.width = Math.round(W / 3); this.a.height = Math.round(this.h / 3);
    var mw = W > 820 ? 400 : 200, mh = Math.round(mw * DEG * px / W);
    this.b.width = mw; this.b.height = mh;
    [[this.a, this.h], [this.b, DEG * px]].forEach(function (c) { c[0].style.top = this.top + 'px'; c[0].style.height = c[1] + 'px'; }, this);
    this.D1 = new Uint8Array(mw * mh); this.S1 = new Uint8Array(mw * mh); this.D2 = new Uint8Array(mw * mh); this.S2 = new Uint8Array(mw * mh);
    this.row = 0; this.done = false; this.sunX = sunX; this.job++;
  };
  /* works out clouds for up to `ms` milliseconds; call again until it returns true */
  SkyLite.prototype.work = function (ms) {
    if (this.done) return true;
    var end = performance.now() + ms, w = this.b.width, h = this.b.height, W = this.W, px = this.px, R = Math.PI / 180;
    var sa = (this.sunX - W / 2) / px * 0.85 * R, sx = Math.sin(sa), sy = Math.cos(sa);
    while (this.row < h) {
      var e = DEG * (1 - (this.row + 0.5) / h), er = (e + 0.9) * R, i = this.row * w;
      for (var x = 0; x < w; x++, i++) {
        var ar = ((x + 0.5) / w - 0.5) * W / px * 0.85 * R, dy = Math.sin(er), X = Math.cos(er) * Math.sin(ar) / dy, Y = Math.cos(er) * Math.cos(ar) / dy;
        var u = sy * X - sx * Y, v = sx * X + sy * Y, qx = u * 0.92 + 4.1, qy = v * 0.92 + 2.6;
        var bank = fbm(qx * 0.34, qy * 0.2 + 5.7, 3), cov = 0.6 - bank * 0.34, n = hi(qx, qy), d1 = sm(cov - 0.02, cov + 0.27, n) * sm(2, 8, e);
        if (d1 > 0.004) { this.D1[i] = d1 * 225; this.S1[i] = 255 * Math.max(0, Math.min(1, 0.52 + (n - hi(qx + 0.05, qy + 0.17)) * 5)); }
        if (e < 25 && e > 1.4) {
          var rx = u + 3.4, ry = v * 0.66 + 7.3, cv = 0.6 - fbm(rx * 0.3 + 2.2, ry * 0.3 + 2.2, 3) * 0.24, m = lw(rx, ry), d2 = sm(cv, cv + 0.17, m) * sm(1.4, 4.2, e) * sm(25, 9, e);
          if (d2 > 0.004) { this.D2[i] = d2 * 230; this.S2[i] = 255 * Math.max(0, Math.min(1, 0.4 + (m - lw(rx + 0.03, ry + 0.2)) * 5.5)); }
        }
      }
      this.row++;
      if (performance.now() > end) break;
    }
    if (this.row >= h) { this.done = true; this.key = null; }
    return this.done;
  };
  SkyLite.prototype.paint = function (p, sunX, sunEl, sunR) {
    var g = this.ga, w = this.a.width, h = this.a.height, k = 1 / 3, px = this.px * k, H = DEG * px, sx = sunX * k, sy = H - sunEl * px, css = E.css;
    var l = g.createLinearGradient(0, 0, 0, H);
    [[36, p.zen], [29, p.zen], [18, E.lerp(p.mid, p.zen, 0.22)], [12, E.lerp(p.lo, p.mid, 0.72)], [6.5, E.lerp(p.lo, p.mid, 0.12)], [3, E.lerp(p.hz, p.lo, 0.55)], [0, p.hz]].forEach(function (s) { l.addColorStop(1 - s[0] / DEG, css(s[1])); });
    g.globalCompositeOperation = 'source-over'; g.fillStyle = l; g.fillRect(0, 0, w, h);
    // away from the sun the horizon cools
    g.save(); g.translate(0, H); g.scale(sx * 0.8, H * 0.42); var c = g.createRadialGradient(0, 0, 0, 0, 0, 1); c.addColorStop(0, css(p.hzA, 0.5)); c.addColorStop(0.5, css(p.hzA, 0.26)); c.addColorStop(1, css(p.hzA, 0));
    g.fillStyle = c; g.fillRect(0, -1, 1, 1.4); g.restore();
    g.globalCompositeOperation = 'screen';
    function halo(rx, ry, a, y) { var r = g.createRadialGradient(0, 0, 0, 0, 0, 1), i; for (i = 0; i <= 8; i++) r.addColorStop(i / 8, css(p.glow, a * Math.pow(1 - i / 8, 2.2))); g.save(); g.translate(sx, y); g.scale(rx, ry); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    halo(34 * px, 26 * px, 0.5 * p.glowA, sy); halo(15 * px, 11 * px, 0.6 * p.glowA, sy); halo(sunR * px * 2.4, sunR * px * 2.2, 0.5 * p.glowA, sy); halo(48 * px, 5.5 * px, 0.5 * p.glowA, H);
    if (!this.done) return;
    var bw = this.b.width, bh = this.b.height, im = this.im && this.im.width === bw && this.im.height === bh ? this.im : (this.im = this.gb.createImageData(bw, bh)), o = im.data, dpx = this.W / this.px / bw, dpy = DEG / bh, i = 0;
    var body1 = E.lerp(E.lerp(p.mid, p.lo, 0.35), p.cs, 0.6), body2 = E.lerp(E.lerp(p.lo, p.mid, 0.4), p.cs, 0.78), gold = E.lerp(p.sun, [1, 0.9, 0.7], 0.4), rose = [p.cl[0] * 0.92, p.cl[1] * 0.66, p.cl[2] * 1.06];
    for (var y = 0; y < bh; y++) for (var x = 0; x < bw; x++, i++) {
      var a = this.D1[i] / 255, b = this.D2[i] / 255, q = i * 4;
      if (a + b < 0.01) { o[q + 3] = 0; continue; }
      var dx = (x + 0.5) * dpx - sunX / this.px, dy = DEG - (y + 0.5) * dpy - sunEl, ds = Math.sqrt(dx * dx + dy * dy * 1.7), fw = 1 / (1 + ds * ds * 0.012), fw2 = 1 / (1 + ds * 0.022);
      var k1 = p.lit1 * (0.26 + 0.74 * this.S1[i] / 255) * (0.66 + 0.34 * fw2), k2 = p.lit2 * this.S2[i] / 255 * (0.5 + 0.5 * fw2) * (1 - 0.35 * b), al = (a + b - a * b) * (0.4 + 0.6 * sm(sunR * 0.7, sunR * 1.7, ds));
      for (var ch = 0; ch < 3; ch++) {
        var far = p.cl[ch] + (rose[ch] - p.cl[ch]) * 0.5 * (1 - fw2), hot = far + (gold[ch] - far) * Math.min(1, fw * 1.1) * p.lit2;
        var v1 = body1[ch] + (hot - body1[ch]) * k1, v2 = body2[ch] + (hot - body2[ch]) * k2;
        o[q + ch] = 255 * (v2 * b + v1 * a * (1 - b)) / al;
      }
      o[q + 3] = 255 * al;
    }
    this.gb.putImageData(im, 0, 0);
  };
  window.SkyLite = SkyLite;
})();
