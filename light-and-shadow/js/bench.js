/* The line-up: things from his life standing on the plain, the camera walking past them.
   One geometry for both tiers. Full: the shader draws them and traces their shadows. Lite: the same SVGs, in the DOM.
   Scroll sets `pan` (world units); captions are moved with one transform each. */
(function () {
  'use strict';
  var D = Math.PI / 180;
  var B = window.Bench = { pan: 0, geo: null, closing: false };
  var sec = document.getElementById('bench'), stage = document.querySelector('.stage');
  var items = [].slice.call(document.querySelectorAll('.obj'));
  var N = items.length - 1; // the last one is the aircraft

  B.cam = function () { // eye height, tan(fovY/2), pitch
    return Sun.portrait ? [0.40, Math.tan(30 * D), -5 * D] : [0.42, Math.tan(19 * D), -1.5 * D];
  };
  function project(X, Y, Z) { // world (relative to pan) to CSS px
    var c = B.cam(), s = Math.sin(c[2]), k = Math.cos(c[2]), dy = Y - c[0];
    var zc = dy * s + Z * k, yc = dy * k - Z * s, f = innerHeight / (2 * c[1]);
    return [innerWidth / 2 + X / zc * f, innerHeight / 2 - yc / zc * f, f / zc];
  }
  B.project = project;

  function layout() {
    var P = Sun.portrait, z = P ? 4.5 : 7, c = B.cam();
    var vis = 2 * c[1] * (innerWidth / innerHeight) * z;
    var ow = P ? 1.42 : 1.5, slot = P ? Math.max(1.75, vis * 0.8) : Math.max(1.8, Math.min(2.2, vis / 3.7));
    var pw = Math.min(5, vis * (P ? 0.9 : 0.72));
    var planeX = (N - 1) * slot + slot * 0.5 + pw * 0.5 + (P ? 0.35 : 0.5);
    var left = -slot * 0.6, right = planeX + pw * 0.5 + 0.3;
    var h = Math.max(ow * 200 / 220, pw * 460 / 1640) * 1.09;
    B.geo = { z: z, vis: vis, ow: ow, oh: ow * 200 / 220, slot: slot, pw: pw, ph: pw * 460 / 1640, planeX: planeX, left: left, w: right - left, h: h };
    var p = project(0, 0, z);
    sec.style.setProperty('--by', p[1].toFixed(1) + 'px');
    sec.style.setProperty('--ow', (ow * p[2]).toFixed(1) + 'px');
    sec.style.setProperty('--pw', (pw * p[2]).toFixed(1) + 'px');
    B.ppu = p[2];
  }
  B.x = function (i) { return i < N ? i * B.geo.slot : B.geo.planeX; };

  function target() {
    var L = Sun.layout, g = B.geo, v = L.vh;
    var y0 = L.bench + v * (Sun.portrait ? 0.05 : -0.45), // the headline has the plain to itself first
         y1 = L.walk - v * 1.08;
    var u = Math.min(1, Math.max(0, (scrollY - y0) / (y1 - y0))) * (N + 1) - 1;
    var i = Math.min(N - 1, Math.floor(u)), f = u - i;
    var sm = f * f * (3 - 2 * f); f += (sm - f) * 0.75; // the walk lingers at each object
    var a = i < 0 ? -(g.vis * 0.5 + g.ow) : B.x(i);
    return a + (B.x(i + 1) - a) * f;
  }
  var list = document.querySelector('.objects'), shown = null, lastCap = -1;
  var lastX = [], lastAx = 9, head = document.getElementById('bench-h'), lastH = 1;
  function tick(t, dt) {
    if (!B.geo || !Sun.layout) return;
    var L = Sun.layout;
    var cl = scrollY > L.walk + L.vh * 0.42;
    if (cl !== B.closing) { B.closing = cl; stage.classList.toggle('closing', cl); }
    var want = target();
    if (Math.abs(want - B.pan) > B.geo.vis * 1.5) B.pan = want;
    B.pan += (want - B.pan) * (1 - Math.pow(0.0015, dt));
    var on = scrollY > L.bench - L.vh * 0.85 && scrollY < L.walk + L.vh * 0.5;
    if (on !== shown) { shown = on; list.style.visibility = on ? 'visible' : 'hidden'; }
    if (!on) return;
    // captions wait until the previous words have left, and leave as the next section climbs over them
    var cap = Math.min(1, Math.max(0, (scrollY - L.bench + L.vh * (Sun.portrait ? 0 : 0.3)) / (L.vh * 0.2)), Math.max(0, 1 - (scrollY - L.walk + L.vh) / (L.vh * 0.3)));
    cap = Math.round(cap * 50) / 50;
    if (cap !== lastCap) { lastCap = cap; list.style.setProperty('--cap', cap); }
    // the headline is said once, then the things speak for themselves
    var u = B.pan / B.geo.slot, P = Sun.portrait, ho = Math.round(Math.max(0, Math.min(1, P ? -0.15 - u * 3 : 1.4 - u * 1.4)) * 50) / 50;
    if (ho !== lastH) { head.style.opacity = lastH = ho; }
    if (!Tier.full()) { // lite: the drawn shadows swing with the same sun
      var ax = Math.round(Sun.state.az * 200) / 200;
      if (ax !== lastAx) {
        // a shadow may fall on its neighbour's ground, never on its neighbour's words
        if ((ax > 0) !== (lastAx > 0) || lastAx === 9) items.forEach(function (li, n) { li.style.zIndex = ax > 0 ? N - n : n; });
        lastAx = ax; list.style.setProperty('--ax', ax);
      }
    }
    for (var i = 0; i < items.length; i++) {
      var x = Math.round((B.x(i) - B.pan) * B.ppu * 4) / 4;
      if (x === lastX[i]) continue;
      lastX[i] = x;
      var half = i < N ? B.geo.slot / 2 : B.geo.pw / 2;
      var d = Math.abs(x) / B.ppu / half; // 0 centred, 1 at its own edge
      var lo = Sun.portrait ? 0 : 0.86;
      var o = Sun.portrait ? Math.max(0, Math.min(1, (0.95 - d) / 0.3)) : Math.max(lo, Math.min(1, 1 - (d - 0.5) / 0.75 * (1 - lo)));
      if (Sun.portrait) items[i].lastElementChild.style.left = Math.round(24 - innerWidth / 2 - x) + 'px'; // words keep still, things pass
      items[i].style.transform = 'translate3d(' + (innerWidth / 2 + x) + 'px,0,0)';
      items[i].style.setProperty('--o', o.toFixed(2));
      if (!Tier.full()) items[i].style.setProperty('--px', -x + 'px');
    }
  }

  /* the strip texture for the shader: dark shapes, colour where something glows or the sky lights its back */
  function paint(x, f) {
    var m = /^url\(#(.+)\)$/.exec(f); if (!m) return f;
    var e = document.getElementById(m[1]), g = x.createLinearGradient(+e.getAttribute('x1'), +e.getAttribute('y1'), +e.getAttribute('x2'), +e.getAttribute('y2'));
    [].forEach.call(e.children, function (s) { g.addColorStop(+s.getAttribute('offset'), s.getAttribute('stop-color')); });
    return g;
  }
  B.draw = function (maxW) {
    var g = B.geo, W = Math.min(4096, maxW), k = W / g.w;
    var c = document.createElement('canvas'); c.width = W; c.height = Math.ceil(g.h * k);
    var x = c.getContext('2d');
    items.forEach(function (li, i) {
      var pl = i === N, vw = pl ? 1640 : 220, vh = pl ? 460 : 200, w = pl ? g.pw : g.ow, s = w * k / vw;
      x.setTransform(s, 0, 0, s, (B.x(i) - w / 2 - g.left) * k, c.height - vh * s);
      var sym = document.querySelector(li.querySelector('.obj-me use').getAttribute('href'));
      [].forEach.call(sym.querySelectorAll('path,circle'), function (e) {
        var p, f = e.getAttribute('fill'), st = e.getAttribute('stroke');
        if (e.tagName === 'circle') { p = new Path2D(); p.arc(+e.getAttribute('cx'), +e.getAttribute('cy'), +e.getAttribute('r'), 0, 7); }
        else p = new Path2D(e.getAttribute('d'));
        if (f !== 'none') {
          x.globalAlpha = +(e.getAttribute('fill-opacity') || 1); x.fillStyle = f ? paint(x, f) : '#000';
          x.fill(p, e.getAttribute('fill-rule') || 'nonzero');
        }
        if (st) { x.globalAlpha = +(e.getAttribute('stroke-opacity') || 1); x.strokeStyle = st; x.lineWidth = +e.getAttribute('stroke-width'); x.stroke(p); }
        x.globalAlpha = 1;
      });
      [].forEach.call(li.querySelectorAll('.glow > *'), function (e) {
        x.fillStyle = getComputedStyle(e).fill;
        if (e.tagName === 'rect') { x.fillRect(+e.getAttribute('x'), +e.getAttribute('y'), +e.getAttribute('width'), +e.getAttribute('height')); return; }
        var cs = getComputedStyle(e);
        x.font = cs.fontWeight + ' ' + parseFloat(cs.fontSize) + 'px ' + cs.fontFamily;
        x.textAlign = cs.textAnchor === 'middle' ? 'center' : 'left';
        x.fillText(e.textContent, +e.getAttribute('x'), +e.getAttribute('y'));
      });
    });
    return c;
  };

  function init() {
    layout(); addEventListener('resize', function () { lastX = []; items.forEach(function (li) { li.lastElementChild.style.left = ''; }); layout(); });
    Tier.onChange(function () { lastX = []; });
    Tick.add(tick);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
