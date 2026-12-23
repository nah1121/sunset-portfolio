/* Walk round. The sun is down; an A-10C planform rests on the apron.
   The visitor holds the torch. Light shows the CAD construction lines under the skin
   and, held still on a component, logs it as inspected. Every part logged lets a little
   morning in from the east; the last one brings it. The aircraft throws a real
   point-light shadow away from the torch. Canvas 2D, cheap enough for both tiers. */
(function () {
  'use strict';
  var stage = document.getElementById('walk-stage');
  if (!stage) return;
  var cv = stage.querySelector('canvas');
  var ctx = cv.getContext('2d');
  var parts = [].slice.call(document.querySelectorAll('#walk-parts li'));
  var count = document.getElementById('walk-count');
  var done = document.getElementById('walk-done');
  var note = document.getElementById('walk-note'), hint = document.getElementById('walk-hint');
  document.documentElement.classList.add('walk-live');

  /* ---------- the aircraft, in metres. x to starboard, y aft from the nose. Nose up. ---------- */
  var SPAN = 17.53, LEN = 16.26, CY = 8.1;
  function mirror(pts) { var r = pts.slice(); for (var i = pts.length - 1; i >= 0; i--) r.push([-pts[i][0], pts[i][1]]); return r; }
  // slim body: blunt nose, parallel sides, long taper to the tail cone
  function spine(keys, n) { // smooth half-width along the length
    var r = [];
    for (var i = 0; i <= n; i++) {
      var y = keys[0][1] + (keys[keys.length - 1][1] - keys[0][1]) * i / n, k = 0;
      while (k < keys.length - 2 && y > keys[k + 1][1]) k++;
      var a = keys[k], b = keys[k + 1], t = (y - a[1]) / (b[1] - a[1]); t = t * t * (3 - 2 * t);
      r.push([a[0] + (b[0] - a[0]) * t, y]);
    }
    return r;
  }
  var nose = []; for (var ni = 0; ni <= 10; ni++) { var na = ni / 10 * Math.PI / 2; nose.push([0.56 * Math.sin(na), 0.42 + 0.95 * (1 - Math.cos(na))]); }
  var fuselage = mirror(nose.concat(spine([[0.56, 1.37], [0.72, 3.0], [0.74, 6.0], [0.74, 9.4], [0.62, 12.2], [0.42, 14.6], [0.2, 16.0]], 34).slice(1), [[0.1, 16.22]]));
  var wingR = [[0.6, 6.2], [3.0, 6.2], [8.2, 6.52], [8.55, 6.62], [8.74, 6.86], [8.77, 7.25], [8.7, 8.1], [8.5, 8.3], [3.0, 9.1], [0.6, 9.22]];
  var wingL = wingR.map(function (p) { return [-p[0], p[1]]; });
  var tailplane = [[0.2, 14.1], [2.87, 14.1], [2.87, 15.72], [0.2, 15.9], [-0.2, 15.9], [-2.87, 15.72], [-2.87, 14.1], [-0.2, 14.1]];
  function rr(cx, y0, w, y1) { return { cx: cx, y0: y0, w: w, y1: y1 }; }
  // gear pods: short, blunt in front, drawn out to a point behind the spar
  function podShape(cx) { var r = [], i, a; for (i = 0; i <= 12; i++) { a = Math.PI + i / 12 * Math.PI; r.push([cx + 0.36 * Math.cos(a), 5.72 + 0.42 * Math.sin(a)]); } r.push([cx + 0.36, 7.0], [cx + 0.26, 7.75], [cx, 8.25], [cx - 0.26, 7.75], [cx - 0.36, 7.0]); return r; }
  var pods = [podShape(2.62), podShape(-2.62)];
  // TF34 nacelles sit close against the fuselage on short mounts, wide lip in front, core nozzle behind
  function nacShape(cx) { return [[cx - 0.62, 9.2], [cx - 0.56, 9.1], [cx + 0.56, 9.1], [cx + 0.62, 9.2], [cx + 0.7, 9.8], [cx + 0.7, 10.7], [cx + 0.58, 11.7], [cx + 0.47, 12.1], [cx + 0.27, 12.18], [cx + 0.2, 12.7], [cx - 0.2, 12.7], [cx - 0.27, 12.18], [cx - 0.47, 12.1], [cx - 0.58, 11.7], [cx - 0.7, 10.7], [cx - 0.7, 9.8]]; }
  var NX = 1.58, nacelles = [nacShape(NX), nacShape(-NX)], nx = [NX, -NX];
  var fins = [rr(2.87, 13.8, 0.2, 16.05), rr(-2.87, 13.8, 0.2, 16.05)];
  function gun(g, col, hi) { // seven barrels, clamped near the muzzle
    g.fillStyle = col; g.fillRect(-0.15, -0.12, 0.3, 0.75); g.fillRect(-0.18, 0.0, 0.36, 0.09);
    if (hi) { g.fillStyle = hi; [-0.1, -0.02, 0.06].forEach(function (x) { g.fillRect(x, -0.12, 0.035, 0.7); }); }
  }

  /* components to inspect: anchor in metres */
  var C = parts.map(function (li) {
    return { el: li, x: +li.dataset.x, y: +li.dataset.y, lx: +li.dataset.lx, ly: +li.dataset.ly, hold: 0, done: false, lit: 0, a: 0 };
  });

  /* ---------- sizing ---------- */
  var W = 0, H = 0, dpr = 1, scale = 1, rot = 0, ox = 0, oy = 0, R = 200;
  var base, lit, mask, shadow, tmp, tmp2;
  function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
  function toScreen(x, y) {
    var dx = x * scale, dy = (y - CY) * scale;
    var c = Math.cos(rot), s = Math.sin(rot);
    return [ox + dx * c - dy * s, oy + dx * s + dy * c];
  }
  function toPlane(sx, sy) {
    var dx = sx - ox, dy = sy - oy, c = Math.cos(-rot), s = Math.sin(-rot);
    return [(dx * c - dy * s) / scale, (dx * s + dy * c) / scale + CY];
  }
  function setT(g) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(ox, oy); g.rotate(rot); g.scale(scale, scale); g.translate(0, -CY); }
  function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
  function pill(g, r) {
    var x = r.cx - r.w / 2, rad = r.w / 2;
    g.beginPath(); g.moveTo(x, r.y0 + rad); g.arc(r.cx, r.y0 + rad, rad, Math.PI, 0); g.lineTo(x + r.w, r.y1 - rad); g.arc(r.cx, r.y1 - rad, rad, 0, Math.PI); g.closePath();
  }
  function body(g, fill) {
    g.fillStyle = fill;
    poly(g, wingR); g.fill(); poly(g, wingL); g.fill();
    poly(g, tailplane); g.fill();
    pods.forEach(function (p) { poly(g, p); g.fill(); });
    g.fillRect(-1.1, 9.9, 2.2, 1.7); // engine mounts
    nacelles.forEach(function (p) { poly(g, p); g.fill(); });
    fins.forEach(function (p) { pill(g, p); g.fill(); });
    gun(g, fill);
    poly(g, fuselage); g.fill();
  }
  /* the same shapes as rounded metal: each part shaded across its own width */
  function metal(g, hi, mid, lo, glass) {
    var across = function (x0, x1) { var q = g.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, lo); q.addColorStop(0.3, mid); q.addColorStop(0.52, hi); q.addColorStop(0.75, mid); q.addColorStop(1, lo); return q; };
    var along = function (y0, y1) { var q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, hi); q.addColorStop(0.3, mid); q.addColorStop(1, lo); return q; };
    var drop = function (on) { g.shadowColor = on ? 'rgba(20,6,12,.65)' : 'transparent'; g.shadowBlur = on ? 0.35 * scale * dpr : 0; };
    g.fillStyle = along(6.2, 9.4); poly(g, wingR); g.fill(); poly(g, wingL); g.fill();
    g.fillStyle = along(14.1, 16.1); poly(g, tailplane); g.fill();
    drop(true);
    pods.forEach(function (p, i) { var c = i ? -2.62 : 2.62; g.fillStyle = across(c - 0.38, c + 0.38); poly(g, p); g.fill(); });
    g.fillStyle = mid; g.fillRect(-1.1, 9.9, 2.2, 1.7);
    nacelles.forEach(function (p, i) { g.fillStyle = across(nx[i] - 0.7, nx[i] + 0.7); poly(g, p); g.fill(); });
    fins.forEach(function (p) { g.fillStyle = across(p.cx - p.w / 2, p.cx + p.w / 2); pill(g, p); g.fill(); });
    gun(g, lo, hi);
    g.fillStyle = across(-0.76, 0.76); poly(g, fuselage); g.fill();
    drop(false);
    // a line of light where each wing meets the body
    g.fillStyle = 'rgba(20,6,12,.28)'; g.fillRect(0.74, 6.25, 0.16, 2.9); g.fillRect(-0.9, 6.25, 0.16, 2.9);
    // intakes and the canopy glass
    nx.forEach(function (c) { g.fillStyle = 'rgba(20,8,14,.85)'; g.beginPath(); g.ellipse(c, 9.2, 0.5, 0.1, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(c, 12.7, 0.17, 0.06, 0, 0, 7); g.fill(); });
    var gl = g.createLinearGradient(-0.4, 2.3, 0.4, 4.6); gl.addColorStop(0, glass || '#f6c58e'); gl.addColorStop(0.35, '#4b2a33'); gl.addColorStop(1, '#1c0f1a');
    g.fillStyle = gl; g.beginPath(); g.ellipse(0, 3.6, 0.42, 1.3, 0, 0, 7); g.fill();
    g.strokeStyle = mid; g.lineWidth = 0.06; g.beginPath(); g.moveTo(-0.38, 3.0); g.quadraticCurveTo(0, 2.86, 0.38, 3.0); g.stroke();
  }
  /* concrete: slab joints, tyre marks, stains */
  function concrete(g, joint, stain) {
    var s = 7;
    g.strokeStyle = joint; g.lineWidth = 1.4 / scale;
    for (var i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(i * s + 3.4, -40); g.lineTo(i * s + 3.4, 60); g.moveTo(-60, i * s + 5.2); g.lineTo(60, i * s + 5.2); g.stroke(); }
    var rnd = 7; var rand = function () { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
    for (var k = 0; k < 60; k++) {
      var x = (rand() - 0.5) * 44, y = (rand() - 0.3) * 40, q = 0.5 + rand() * 2.6;
      var rg = g.createRadialGradient(x, y, 0, x, y, q); rg.addColorStop(0, stain); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - q, y - q, q * 2, q * 2);
    }
  }
  function lines(g, col, w) {
    g.strokeStyle = col; g.lineWidth = w / scale; g.lineCap = 'round';
    var L = function (a, b, c, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
    // outlines
    [wingR, wingL, tailplane, fuselage].forEach(function (p) { poly(g, p); g.stroke(); });
    pods.concat(nacelles).forEach(function (p) { poly(g, p); g.stroke(); }); fins.forEach(function (p) { pill(g, p); g.stroke(); });
    // wing spars and ribs
    [1, -1].forEach(function (sx) {
      L(0.88 * sx, 7.05, 8.4 * sx, 6.98); // front spar
      L(0.88 * sx, 8.55, 8.2 * sx, 8.0);  // rear spar
      for (var x = 1.4; x < 8.5; x += 0.62) {
        var le = x < 3.1 ? 6.3 : 6.3 + (x - 3.1) / 5.15 * 0.25;
        var te = x < 3.1 ? 9.3 - (x - 0.7) / 2.4 * 0.18 : 9.12 - (x - 3.1) / 5.52 * 0.8;
        L(x * sx, le + 0.05, x * sx, te - 0.05);
      }
      // flaps and decelerons
      L(1.0 * sx, 8.72, 5.0 * sx, 8.58); L(5.0 * sx, 8.58, 8.35 * sx, 8.08);
      L(5.0 * sx, 8.58, 5.0 * sx, 8.98);
      L(6.6 * sx, 8.36, 6.6 * sx, 8.69);
      // hardpoints
      [3.35, 4.35, 5.35, 6.35].forEach(function (hx) { g.strokeRect(hx * sx - 0.08, 6.65, 0.16, 1.05); });
      // tailplane ribs, elevator line
      for (var tx = 0.9; tx < 2.8; tx += 0.5) L(tx * sx, 14.15, tx * sx, 15.75);
      L(0.3 * sx, 15.25, 2.8 * sx, 15.2);
      // nacelle rings, intake
      var c = NX * sx;
      for (var ny = 9.8; ny < 11.8; ny += 0.5) L(c - 0.66, ny, c + 0.66, ny);
    });
    // fuselage frames and stringers
    for (var y = 1.0; y < 15.6; y += 0.7) {
      var hw = y < 3 ? 0.5 + (y - 1) * 0.1 : (y < 9.4 ? 0.7 : 0.7 - (y - 9.4) / 6.6 * 0.46);
      L(-hw, y, hw, y);
    }
    L(0.36, 1.2, 0.3, 14.6); L(-0.36, 1.2, -0.3, 14.6);
    // canopy
    g.beginPath(); g.ellipse(0, 3.6, 0.42, 1.3, 0, 0, Math.PI * 2); g.stroke();
    // the gun: barrel cluster and drum, nose gear offset to starboard to make room
    g.setLineDash([0.22, 0.14]); L(0, 0.6, 0, 3.6); g.strokeRect(-0.42, 3.9, 0.84, 1.9); g.setLineDash([]);
    g.strokeRect(0.22, 1.55, 0.32, 1.0);
    // dimension lines, CAD style
    var dl = function (a, b, c, d) { L(a, b, c, d); };
    g.globalAlpha *= 0.8;
    dl(-SPAN / 2, 4.6, SPAN / 2, 4.6); dl(-SPAN / 2, 4.3, -SPAN / 2, 6.4); dl(SPAN / 2, 4.3, SPAN / 2, 6.4);
    dl(9.9, 0, 9.9, LEN); dl(8.9, 0, 10.15, 0); dl(8.9, LEN, 10.15, LEN);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  function labelsOnDims(g, col) {
    g.fillStyle = col;
    g.font = '500 ' + Math.round(13 * dpr) + 'px Archivo, system-ui, sans-serif';
    g.textAlign = 'center';
    var a = toScreen(-5.6, 4.42); g.fillText('17.53 m', a[0] * dpr, a[1] * dpr);
    var b = toScreen(9.72, 12.6);
    g.save(); g.translate(b[0] * dpr, b[1] * dpr); g.rotate(rot - Math.PI / 2); g.fillText('16.26 m', 0, 0); g.restore();
  }
  function apron(g, alpha) {
    // the yellow taxi line and a parking stop bar, faint
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = '#d9a441'; g.lineWidth = Math.max(2, 0.14 * scale) * dpr;
    var a = toScreen(0, -30), b = toScreen(0, 40);
    g.beginPath(); g.moveTo(a[0] * dpr, a[1] * dpr); g.lineTo(b[0] * dpr, b[1] * dpr); g.stroke();
    g.restore();
  }
  function grain(g, w, h, a) {
    var n = mk(128, 128), nx = n.getContext('2d'), im = nx.createImageData(128, 128);
    for (var i = 0; i < im.data.length; i += 4) { var v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    nx.putImageData(im, 0, 0);
    g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
  }

  function layout() {
    var r = stage.getBoundingClientRect();
    var lite = !Tier.full();
    dpr = Math.min(devicePixelRatio || 1, lite ? 1 : 1.5);
    W = r.width; H = r.height;
    var narrow = W < 700;
    rot = narrow ? 0 : -0.16;
    scale = Math.min(W * (narrow ? 0.86 : 0.62) / SPAN, H * (narrow ? 0.66 : 0.8) / (LEN + 1.2));
    ox = W * (narrow ? 0.5 : 0.56); oy = H * (narrow ? 0.42 : 0.5);
    R = Math.max(110, Math.min(W, H) * (narrow ? 0.36 : 0.31));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var w = cv.width, h = cv.height;

    // dark apron, a last rose wash from where the sun went down
    base = mk(w, h); var g = base.getContext('2d');
    g.fillStyle = '#120a13'; g.fillRect(0, 0, w, h);
    var gr = g.createRadialGradient(w * 0.8, -h * 0.25, 0, w * 0.8, -h * 0.25, h * 1.3);
    gr.addColorStop(0, 'rgba(150,58,72,.36)'); gr.addColorStop(0.5, 'rgba(70,28,52,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    grain(g, w, h, 0.05);
    setT(g); concrete(g, 'rgba(0,0,0,.35)', 'rgba(0,0,0,.10)'); g.setTransform(1, 0, 0, 1, 0, 0);
    apron(g, 0.14);
    // the aircraft at rest: afterglow on its rounded backs
    setT(g); metal(g, '#4a2c3c', '#2f1c2a', '#1a0f19', '#8a4c58');
    g.setTransform(1, 0, 0, 1, 0, 0);
    var tmpc = mk(w, h), t2 = tmpc.getContext('2d');
    setT(t2); body(t2, '#c86a72'); t2.setTransform(1, 0, 0, 1, 0, 0);
    t2.globalCompositeOperation = 'destination-out';
    t2.translate(-0.6 * dpr, 1.4 * dpr); setT2(t2); body(t2, '#000');
    g.globalAlpha = 0.55; g.drawImage(tmpc, 0, 0); g.globalAlpha = 1;
    setT(g); lines(g, 'rgba(255,214,170,.05)', 1); g.setTransform(1, 0, 0, 1, 0, 0);

    // what the torch shows
    lit = mk(w, h); g = lit.getContext('2d');
    g.fillStyle = '#8a5a3a'; g.fillRect(0, 0, w, h);
    grain(g, w, h, 0.13);
    setT(g); concrete(g, 'rgba(40,16,14,.75)', 'rgba(50,20,16,.22)'); g.setTransform(1, 0, 0, 1, 0, 0);
    apron(g, 0.9);
    mask = mk(w, h); var mg = mask.getContext('2d'); setT(mg); body(mg, '#000'); mg.setTransform(1, 0, 0, 1, 0, 0);
    // shadow: soft, half resolution
    shadow = mk(Math.round(w / 2), Math.round(h / 2)); var sg = shadow.getContext('2d');
    sg.filter = 'blur(' + Math.round(3 * dpr) + 'px)';
    sg.scale(0.5, 0.5); sg.drawImage(mask, 0, 0); sg.filter = 'none';
    // the metal itself, lit
    setT(g); metal(g, '#e9cdb2', '#a98a7c', '#59434a'); g.setTransform(1, 0, 0, 1, 0, 0);
    var sheen = g.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,220,190,.10)'); sheen.addColorStop(1, 'rgba(40,20,30,.18)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = sheen; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    setT(g); lines(g, 'rgba(255,240,214,.8)', 0.9); g.setTransform(1, 0, 0, 1, 0, 0);
    labelsOnDims(g, 'rgba(255,230,200,.85)');

    dawn = null; if (complete) buildDawn();

    var size = Math.ceil(R * 2.2 * dpr);
    tmp = mk(size, size); tmp2 = mk(size, size);

    // the notes stand on clear ground, joined to their part by a leader line
    C.forEach(function (c) {
      var p = toScreen(c.x, c.y), l = toScreen(c.lx, c.ly);
      c.sx = p[0]; c.sy = p[1]; c.nx = Math.max(250, Math.min(W - 260, l[0])); c.ny = l[1];
      c.el._x = c.sx; c.el._y = c.sy;
      c.right = c.lx >= 0;
      c.el.style.setProperty('--x', Math.round(c.nx) + 'px');
      c.el.style.setProperty('--y', Math.round(c.ny) + 'px');
      c.el.classList.toggle('to-left', !c.right);
    });
    dirty = true;
  }
  /* the reward for looking at everything: morning. A low sun off the nose, one long shadow across the apron */
  var dawn = null, dawnA = 0, complete = false;
  function buildDawn() {
    var w = cv.width, h = cv.height;
    dawn = mk(w, h); var g = dawn.getContext('2d');
    var sky = g.createLinearGradient(w * 0.95, 0, w * 0.1, h);
    sky.addColorStop(0, '#ffc27c'); sky.addColorStop(0.32, '#e07c4c'); sky.addColorStop(0.68, '#a1463c'); sky.addColorStop(1, '#5a2434');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    grain(g, w, h, 0.10);
    setT(g); concrete(g, 'rgba(70,20,22,.5)', 'rgba(80,24,20,.16)'); g.setTransform(1, 0, 0, 1, 0, 0);
    apron(g, W < 700 ? 0.3 : 0.85);
    // the aircraft stands clear of the ground, so its shadow lies apart from it, still aircraft-shaped
    var q = 0.5, sw = mk(w * q, h * q), sg = sw.getContext('2d');
    var ux = -0.80, uy = 0.60, reach = 6.2 * scale * dpr, st = Math.max(24, Math.round(reach * q / 2));
    for (var i = Math.round(st * 0.8); i <= st; i++) sg.drawImage(mask, ux * reach * i / st * q, uy * reach * i / st * q, w * q, h * q);
    sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#3a1226'; sg.fillRect(0, 0, w, h);
    g.save(); g.filter = 'blur(' + 2.5 * dpr + 'px)'; g.globalAlpha = 0.78; g.drawImage(sw, 0, 0, w, h); g.restore();
    setT(g); metal(g, '#ffe3bd', '#d79a78', '#6d3b45'); lines(g, 'rgba(90,34,36,.5)', 0.9);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // a hot edge on the sun side
    var e = mk(w, h), eg = e.getContext('2d'); eg.drawImage(mask, 0, 0);
    eg.globalCompositeOperation = 'source-in'; eg.fillStyle = '#fff2d6'; eg.fillRect(0, 0, w, h);
    eg.globalCompositeOperation = 'destination-out'; eg.drawImage(mask, -1.6 * dpr, 1.6 * dpr);
    g.drawImage(e, 0, 0);
  }
  // helper used for the rim offset copy (keeps the translate applied before setT)
  function setT2(g) { g.transform(dpr, 0, 0, dpr, 0, 0); g.translate(ox, oy); g.rotate(rot); g.scale(scale, scale); g.translate(0, -CY); }

  /* ---------- torch ---------- */
  var tx = 0, ty = 0, gx = 0, gy = 0, manualUntil = -1, now = 0, inView = false, dirty = true, walkT = 0, started = false;
  var mouseIn = false, finger = null; // a mouse holds the torch for as long as it is over the apron
  function aim(e) {
    var r = stage.getBoundingClientRect();
    gx = e.clientX - r.left; gy = e.clientY - r.top; dirty = true;
  }
  function near(x, y, reach) { // the closest part to a point on screen
    var a = toPlane(x, y), best = null, bd = reach;
    C.forEach(function (c) { var d = Math.hypot(a[0] - c.x, a[1] - c.y); if (d < bd) { bd = d; best = c; } });
    return best;
  }
  stage.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { mouseIn = true; aim(e); } });
  stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { mouseIn = false; manualUntil = -1; } });
  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse') { mouseIn = true; aim(e); return; }
    if (!finger) return;
    if (!finger.drag && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 10) finger.drag = true;
    if (finger.drag) aim(e); // a sideways drag carries the light; an up or down one scrolls, and the browser cancels it
  });
  stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') finger = { x: e.clientX, y: e.clientY, drag: false }; });
  stage.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'mouse' || !finger) return;
    if (!finger.drag) { // a tap, not a scroll
      aim(e); tx = gx; ty = gy;
      var c = near(gx, gy, Math.max(2.1, 30 / scale));
      if (c) { inspect(c); gx = c.sx; gy = c.sy; }
      manualUntil = now + 5;
    } else manualUntil = now + 2;
    finger = null;
  });
  stage.addEventListener('pointercancel', function () { finger = null; manualUntil = -1; });
  var keyed = false;
  stage.addEventListener('blur', function () { keyed = false; });
  stage.addEventListener('keydown', function (e) {
    // keyboard: arrow keys move the torch, and let go of the page's scroll only while there is apron left
    var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!k) return;
    if (!keyed && !mouseIn) { gx = tx; gy = ty; }
    keyed = true;
    var x = Math.max(0, Math.min(W, gx + k[0] * 26)), y = Math.max(0, Math.min(H, gy + k[1] * 26));
    if (x === gx && y === gy) return;
    e.preventDefault(); gx = x; gy = y; manualUntil = now + 20; dirty = true;
  });

  var found = 0, warm = 0;
  function inspect(c) {
    if (c.done) return;
    c.done = true; found++; dirty = true;
    c.el.classList.add('done');
    count.textContent = found;
    var left = C.length - found;
    hint.textContent = left === 0 ? '' : left === 1 ? 'One more.' : found === 1 ? 'A little light in the east.' : found < 4 ? 'The east is getting lighter.' : 'Nearly morning.';
    if (!left) {
      complete = true; buildDawn(); Sun.finish();
      done.hidden = false; stage.classList.add('complete');
    }
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) dirty = true; }, { threshold: 0 }).observe(stage);
  } else inView = true;

  function frame(t, dt) {
    now = t;
    if (!inView || !base) return;
    var manual = mouseIn || (finger && finger.drag) || t < manualUntil;
    var logging = mouseIn || (finger && finger.drag) || (keyed && t < manualUntil);
    if (!manual) {
      // an unhurried walk round, clockwise from the nose
      walkT += dt * 0.055;
      var a = -Math.PI / 2 + walkT * Math.PI * 2;
      var p = toScreen(Math.cos(a) * SPAN * 0.42, CY + Math.sin(a) * LEN * 0.5);
      gx = p[0]; gy = p[1];
      if (!started) { tx = gx; ty = gy; started = true; }
    }
    var k = 1 - Math.pow(manual ? 0.0005 : 0.02, dt);
    var nx = tx + (gx - tx) * k, ny = ty + (gy - ty) * k;
    var moved = Math.abs(nx - tx) + Math.abs(ny - ty) > 0.05;
    tx = nx; ty = ny;

    // inspection: only the visitor's own hand counts
    var ap = toPlane(tx, ty), anyLit = false;
    C.forEach(function (c) {
      var d = Math.hypot(ap[0] - c.x, ap[1] - c.y);
      var near = d < 1.5;
      if (logging && near && !c.done) { c.hold += dt; if (c.hold > 0.55) inspect(c); }
      else if (!near) c.hold = 0;
      var want = near ? 1 : 0;
      if (want !== c.lit) { c.lit = want; c.el.classList.toggle('lit', !!want); }
      if (near) anyLit = c;
    });
    if (note) {
      var txt = anyLit ? anyLit.el.querySelector('p').textContent : '';
      var head = anyLit ? anyLit.el.querySelector('b').textContent : '';
      if (note.dataset.k !== head) { note.dataset.k = head; note.innerHTML = head ? '<b></b> <span></span>' : ''; if (head) { note.firstChild.textContent = head; note.lastChild.textContent = txt; } }
    }
    if (dawn && dawnA < 1) { dawnA = Math.min(1, dawnA + dt / 3.2); dirty = true; }
    else if (dawn && dawnA >= 1 && !dirty) return;
    var wl = complete ? 1 : found / C.length; warm += (wl - warm) * (1 - Math.pow(0.25, dt));
    C.forEach(function (c) { var w = c.lit ? 1 : c.done ? 0.62 : 0; c.a += (w - c.a) * (1 - Math.pow(0.002, dt)); });
    dirty = false;
    draw(t);
  }

  function draw(t) {
    var w = cv.width, h = cv.height;
    var flick = 1 + Math.sin(t * 13) * 0.006 + Math.sin(t * 5.3) * 0.01;
    var r = R * dpr * flick;
    var cx = tx * dpr, cy = ty * dpr;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(base, 0, 0);

    // light layer, composed in a small square around the torch
    var size = tmp.width, x0 = Math.round(cx - size / 2), y0 = Math.round(cy - size / 2);
    var g = tmp.getContext('2d');
    g.globalCompositeOperation = 'copy';
    g.drawImage(lit, -x0, -y0);
    g.globalCompositeOperation = 'source-over';
    // the aircraft sits ~1.6 m up on its gear: a point light throws its outline outward
    var g2 = tmp2.getContext('2d');
    g2.globalCompositeOperation = 'copy';
    var k = 1.12;
    g2.setTransform(k * 2, 0, 0, k * 2, (1 - k) * cx - x0, (1 - k) * cy - y0);
    g2.drawImage(shadow, 0, 0);
    g2.setTransform(1, 0, 0, 1, 0, 0);
    g2.globalCompositeOperation = 'destination-out';
    g2.drawImage(mask, -x0, -y0);
    g.globalAlpha = 0.82; g.drawImage(tmp2, 0, 0); g.globalAlpha = 1;
    // falloff of the beam
    g.globalCompositeOperation = 'destination-in';
    var rg = g.createRadialGradient(cx - x0, cy - y0, 0, cx - x0, cy - y0, r);
    rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.35, 'rgba(0,0,0,.85)'); rg.addColorStop(0.7, 'rgba(0,0,0,.32)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(tmp, x0, y0);
    // warm air around the beam
    var halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.25);
    halo.addColorStop(0, 'rgba(255,184,110,.22)'); halo.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = halo; ctx.fillRect(cx - r * 1.3, cy - r * 1.3, r * 2.6, r * 2.6);
    ctx.globalCompositeOperation = 'source-over';

    if (dawn && dawnA > 0) {
      ctx.globalAlpha = dawnA * dawnA * (3 - 2 * dawnA); ctx.drawImage(dawn, 0, 0); ctx.globalAlpha = 1;
      if (dawnA > 0.5) return;
    }

    // morning, arriving part by part from the side the sun will rise on
    if (warm > 0.005) {
      ctx.globalCompositeOperation = 'lighter';
      var e = ctx.createRadialGradient(w * 1.02, h * -0.05, 0, w * 1.02, h * -0.05, Math.max(w, h) * (0.35 + 0.75 * warm));
      e.addColorStop(0, 'rgba(255,150,84,' + 0.62 * warm + ')'); e.addColorStop(0.4, 'rgba(190,74,72,' + 0.34 * warm + ')'); e.addColorStop(1, 'rgba(90,30,70,0)');
      ctx.fillStyle = e; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    // rings that can be seen in the dark; the nearest one still to do breathes
    var next = null, nd = 1e9, narrow = W < 700;
    C.forEach(function (c) { var d = Math.hypot(c.sx - tx, c.sy - ty); if (!c.done && d < nd) { nd = d; next = c; } });
    C.forEach(function (c) {
      var X = c.sx * dpr, Y = c.sy * dpr, d = Math.hypot(X - cx, Y - cy) / r, vis = Math.max(0.62, 1 - d * 0.4);
      if (!narrow && c.a > 0.02) { // leader: out from the part, then level to the note, like a dimension line
        var s = c.right ? 1 : -1, ax = (c.nx - 10 * s) * dpr, ay = c.ny * dpr, kx = ax - 22 * s * dpr;
        var an = Math.atan2(ay - Y, kx - X);
        ctx.strokeStyle = 'rgba(255,232,204,' + 0.9 * c.a + ')'; ctx.lineWidth = dpr;
        ctx.beginPath(); ctx.moveTo(X + Math.cos(an) * 9 * dpr, Y + Math.sin(an) * 9 * dpr); ctx.lineTo(kx, ay); ctx.lineTo(ax, ay); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(X, Y, (c.done ? 4 : 7) * dpr, 0, Math.PI * 2);
      if (c.done) { ctx.fillStyle = 'rgba(255,200,126,.95)'; ctx.fill(); }
      else {
        ctx.fillStyle = 'rgba(20,8,14,.35)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,190,' + vis + ')'; ctx.lineWidth = 1.6 * dpr; ctx.stroke();
        if (c === next) {
          var pu = (t * 0.7) % 1;
          ctx.beginPath(); ctx.arc(X, Y, (7 + 15 * pu) * dpr, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,206,140,' + 0.75 * (1 - pu) + ')'; ctx.lineWidth = 1.4 * dpr; ctx.stroke();
        }
      }
      if (!c.done && c.hold > 0) {
        ctx.beginPath(); ctx.arc(X, Y, 12 * dpr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, c.hold / 0.55));
        ctx.strokeStyle = 'rgba(255,200,130,1)'; ctx.lineWidth = 2.4 * dpr; ctx.stroke();
      }
    });
  }

  var rt;
  function relayout() { clearTimeout(rt); rt = setTimeout(layout, 120); }
  function init() {
    layout();
    var a = toScreen(0, -1); tx = gx = a[0]; ty = gy = a[1];
    addEventListener('resize', relayout);
    Tier.onChange(relayout);
    Tick.add(frame);
  }
  var f = document.fonts && document.fonts.load ? document.fonts.load('500 11px Archivo') : Promise.resolve();
  Promise.race([f, new Promise(function (r) { setTimeout(r, 1000); })]).then(init, init);
})();
