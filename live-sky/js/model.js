/* The evening model: where the real sun is over Addis Ababa, and what the sky
   looks like for a given sun elevation. Shared by the WebGL and the CSS sky. */
(function () {
  'use strict';
  var RAD = Math.PI / 180, LAT = 9.03, LNG = 38.74, TZ = 3 * 3600e3;

  /* Low-precision solar position (about 0.01 deg), true (geometric) elevation. */
  function sunTrue(ms) {
    var n = ms / 86400000 + 2440587.5 - 2451545.0;
    var L = (280.460 + 0.9856474 * n) % 360;
    var g = ((357.528 + 0.9856003 * n) % 360) * RAD;
    var lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
    var eps = (23.439 - 0.0000004 * n) * RAD;
    var ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var gmst = ((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24;
    var ha = (gmst * 15 + LNG) * RAD - ra, lat = LAT * RAD;
    var el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
    var az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha));
    return { el: el / RAD, az: (az / RAD + 360) % 360 };
  }
  /* Atmospheric refraction lifts the sun near the horizon (Saemundsson). */
  function refraction(h) {
    var hh = Math.max(h, -1);
    var r = 1.02 / Math.tan((hh + 10.3 / (hh + 5.11)) * RAD) / 60;
    if (h < -1) r *= Math.max(0, (h + 3) / 2);
    return r;
  }
  function sunAt(ms) { var s = sunTrue(ms); s.trueEl = s.el; s.el = s.el + refraction(s.el); return s; }

  /* The evening we tell: today's in Addis, or yesterday's before 05:00. */
  function eveningNoon(ms) {
    var a = new Date(ms + TZ), day = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
    if (a.getUTCHours() < 5) day -= 86400e3;
    return day + 9 * 3600e3; // 12:00 Addis
  }
  /* First moment after noon when the (apparent or true) elevation drops to el. */
  function timeForEl(noon, el, useTrue) {
    var f = function (t) { var s = sunAt(t); return useTrue ? s.trueEl : s.el; };
    var t = noon, step = 60e3;
    for (var i = 0; i < 720; i++, t += step) if (f(t + step) <= el) break;
    var lo = t, hi = t + step;
    for (var k = 0; k < 24; k++) { var mid = (lo + hi) / 2; if (f(mid) > el) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function clock(ms) {
    var a = new Date(ms + TZ), h = a.getUTCHours(), m = a.getUTCMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* Palette keyframes by apparent sun elevation (deg). Display-referred sRGB. */
  var K = [
    [90,  '#1d5cab', '#4a8bcd', '#8ab9e2', '#c7dbea', '#b8d1e6', '#fff6e0', '#fffaf0', '#ffffff', '#b9c6d6', '#fff6e0', 0.45],
    [16,  '#2860a6', '#5b93ca', '#9cc0dd', '#e8dcc4', '#c0d2e0', '#fff0cc', '#fff7e6', '#fff3e0', '#93a0b8', '#fff0cc', 0.6],
    [8,   '#2a5594', '#5c82b6', '#bfae96', '#ffc068', '#c4ac9e', '#ffc865', '#fff0c4', '#ffdc9c', '#6c7496', '#ffd08a', 0.95],
    [4.6, '#264984', '#6878a8', '#d9966c', '#ff9a45', '#b4949a', '#ff9e3c', '#ffd890', '#ffb064', '#625f8a', '#ffd9a4', 1.1],
    [2.3, '#213d78', '#74699a', '#e28860', '#ff8232', '#a98390', '#ff7e26', '#ffb95e', '#ff9450', '#585182', '#ffd3a0', 1.14],
    [0.2, '#20396f', '#7b6596', '#e67a66', '#ff7236', '#987a96', '#ff6a2c', '#ffa050', '#ff8054', '#534c7c', '#ffd2b0', 1.1],
    [-1.5,'#1f3a70', '#795f94', '#e2706e', '#ff6a3c', '#8a7096', '#ff6234', '#ff9a50', '#ff7766', '#4f4a7a', '#ffd8c4', 1.0],
    [-3.5,'#1a3065', '#62558e', '#cc5c7c', '#f05c42', '#6c5e8c', '#f05238', '#ff7a40', '#ff5e86', '#433f6e', '#ffc6cf', 0.75],
    [-6,  '#13254f', '#3e4178', '#86508a', '#c84c4c', '#4a4a78', '#c8443e', '#c84e40', '#b0508e', '#2f355e', '#e6a2d8', 0.48],
    [-8.5,'#0d1a3d', '#24305e', '#463f6e', '#743c54', '#303962', '#8a3a44', '#883c44', '#5c3c72', '#20284a', '#bab4f0', 0.26],
    [-12, '#070f27', '#101b3f', '#1c254f', '#2d2948', '#1c2347', '#48293a', '#48293a', '#262a4c', '#141a36', '#aab8ee', 0.1],
    [-18, '#040815', '#070d24', '#0b132f', '#121834', '#0f152d', '#1a1a30', '#1a1a30', '#121a32', '#0d1228', '#b8c4f0', 0.0],
    [-90, '#03060f', '#060b1e', '#0a1029', '#10152e', '#0d1228', '#151526', '#151526', '#101629', '#0b1024', '#b8c4f0', 0.0]
  ];
  var NAMES = ['zen', 'mid', 'lo', 'hz', 'hzA', 'glow', 'sun', 'cl', 'cs', 'acc'];
  function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
  var KF = K.map(function (r) { var o = { el: r[0], glowA: r[11] }; NAMES.forEach(function (n, i) { o[n] = hex(r[i + 1]); }); return o; });
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function palette(el) {
    var i = 0;
    while (i < KF.length - 2 && el < KF[i + 1].el) i++;
    var A = KF[i], B = KF[i + 1], t = Math.min(1, Math.max(0, (A.el - el) / (A.el - B.el)));
    t = t * t * (3 - 2 * t);
    var p = { glowA: A.glowA + (B.glowA - A.glowA) * t };
    NAMES.forEach(function (n) { p[n] = lerp(A[n], B[n], t); });
    p.stars = smooth(-5.5, -14.5, el);
    p.lit1 = smooth(-7.5, -1.2, el);      // high cloud keeps the sun longer
    p.lit2 = smooth(-6.2, -0.3, el);     // low cloud loses it first
    p.dark = smooth(-0.5, -10.5, el);   // city lights come on
    // land: aerial perspective from far (hazy) to near (silhouette)
    var near = [p.zen[0] * 0.28, p.zen[1] * 0.28, p.zen[2] * 0.3];
    var far = lerp(lerp(p.hzA, p.lo, 0.35), p.zen, 0.38).map(function (v) { return v * 0.8; });
    p.far = far; p.midL = lerp(far, near, 0.55); p.near = near;
    p.haze = lerp(p.hzA, p.hz, 0.4);
    p.shade = lerp(p.zen, [0.03, 0.035, 0.1], 0.6);   // what the sky deepens to behind words
    return p;
  }
  function css(c, a) {
    var r = Math.round(c[0] * 255), g = Math.round(c[1] * 255), b = Math.round(c[2] * 255);
    return a == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function lum(c) {
    var f = function (v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function toHex(c) { return '#' + c.map(function (v) { var s = Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }

  window.Evening = {
    LAT: LAT, LNG: LNG, sunAt: sunAt, eveningNoon: eveningNoon, timeForEl: timeForEl, clock: clock,
    palette: palette, css: css, lerp: lerp, smooth: smooth, contrast: contrast, lum: lum, toHex: toHex
  };
})();
