/* The clouds of the lite tier: the same broken field as the shader, painted once on a small canvas and then only moved.
   Two copies in different light, cross-faded by the time of evening. */
(function () {
  'use strict';
  var box = document.querySelector('.st-clouds'), built = false;
  var N = new Float32Array(65536), r = 20231;
  for (var i = 0; i < 65536; i++) { r = (r * 16807) % 2147483647; N[i] = (r >> 9 & 255) / 255; }
  function vn(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = iy & 255, b = (iy + 1) & 255, c = ix & 255, d = (ix + 1) & 255; a <<= 8; b <<= 8;
    var p = N[a + c] + (N[a + d] - N[a + c]) * fx, q = N[b + c] + (N[b + d] - N[b + c]) * fx;
    return p + (q - p) * fy;
  }
  function fbm(x, y, n) {
    var s = 0, a = 0.5;
    for (var i = 0; i < n; i++) { s += a * vn(x, y); var t = 1.6 * x - 1.2 * y + 1.7; y = 1.2 * x + 1.6 * y + 9.2; x = t; a *= 0.51; }
    return s * 1.03;
  }
  function ss(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  // lit near the sun, lit away from it, shade
  var SETS = [[[255, 214, 138], [246, 142, 116], [122, 74, 110]], [[226, 92, 96], [122, 58, 110], [42, 30, 66]]];
  function build() {
    if (built || !box) return; built = true;
    var W = 460, H = 190, rows = 0, cvs = SETS.map(function (_, k) { var c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'c' + k; return c; });
    var ctx = cvs.map(function (c) { return c.getContext('2d'); }), im = ctx.map(function (x) { return x.createImageData(W, H); });
    function row(y) {
      var h = (1 - (y + 0.5) / H) * 0.36, k = 1 / (h + 0.115);
      for (var x = 0; x < W; x++) {
        var az = ((x + 0.5) / W - 0.5) * 1.75, px = az * k, py = k;
        var qx = px * 0.66 + 4.2, qy = py * 0.92 + 1.4;
        qx += (fbm(qx * 1.2 + 3.1, qy * 1.2 + 3.1, 3) - 0.5) * 0.62; qy += (fbm(qx * 1.2 + 17.7, qy * 1.2 + 17.7, 3) - 0.5) * 0.62;
        var m = (vn(qx * 0.62 + 5, qy * 0.62 + 5) - 0.5) * 0.42, d = fbm(qx * 1.45, qy * 1.45, 6) + m;
        var a = ss(0.475, 0.64, d) * ss(0.02, 0.085, h);
        var tx = -az, ty = 1 / 0.2 - py, tl = Math.hypot(tx, ty) || 1;
        var lit = Math.min(1, Math.max(0, 0.42 + (d - fbm((qx + tx / tl * 0.2) * 1.45, (qy + ty / tl * 0.2) * 1.45, 4) - m) * 3.4)), edge = 1 - ss(0.52, 0.74, d);
        lit = Math.min(1, Math.max(0, lit * 0.6 + edge * 0.6 - 0.08));
        var g = Math.exp(-az * az * 7), o = (y * W + x) * 4;
        for (var s = 0; s < 2; s++) {
          var S = SETS[s], D = im[s].data;
          for (var c = 0; c < 3; c++) { var l = S[1][c] + (S[0][c] - S[1][c]) * g; D[o + c] = S[2][c] + (l - S[2][c]) * lit; }
          D[o + 3] = a * 235;
        }
      }
    }
    (function some() { // a few rows at a time: never one long task
      var end = performance.now() + 6;
      while (rows < H && performance.now() < end) row(rows++);
      if (rows < H) { setTimeout(some, 0); return; }
      cvs.forEach(function (c, k) { ctx[k].putImageData(im[k], 0, 0); box.appendChild(c); });
      box.classList.add('on');
    })();
  }
  if (!Tier.full()) build();
  Tier.onChange(function (t) { if (t === 'lite') build(); });
})();
