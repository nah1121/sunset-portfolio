/* The walk round: scroll position is where the walker stands. This file holds the
   stations and draws the plan (the small map beside the 3D aircraft, or the whole
   drawing in the lite tier). A torch follows the walker; structure shows where it
   shines and stays faintly drawn once a station has been looked at. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var CX = 0, CY = 7.6, RX = 10.2, RY = 9.3;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function f(n) { return Math.round(n * 1000) / 1000; }
  function poly(pts, close) { return 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join('L') + (close === false ? '' : 'Z'); }
  function mir(pts) { return pts.map(function (p) { return [-p[0], p[1]]; }); }
  function line(x1, y1, x2, y2) { return 'M' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2); }

  // --- planform (right half, metres; y from nose) ---
  var FUS = [[0.1, -0.05], [0.32, 0.1], [0.56, 0.6], [0.72, 1.4], [0.8, 2.4], [0.83, 4.5], [0.85, 6.3], [0.85, 9.3], [0.78, 10.6], [0.62, 12.5], [0.45, 14.2], [0.3, 15.3], [0.16, 15.95], [0, 16.05]];
  var FUS_FULL = FUS.concat(mir(FUS.slice(0, -1)).reverse());
  var WING = [[0.85, 6.3], [2.9, 6.3], [8.55, 6.66], [8.77, 6.88], [8.77, 7.98], [8.55, 8.15], [2.9, 9.35], [0.85, 9.35]];
  var POD = [[2.05, 5.25], [2.2, 4.9], [2.7, 4.9], [2.85, 5.25], [2.85, 8.9], [2.05, 8.9]];
  var NAC = [[0.98, 9.78], [1.06, 9.6], [2.18, 9.6], [2.26, 9.78], [2.26, 12.55], [2.05, 13.15], [1.19, 13.15], [0.98, 12.55]];
  var STAB = [[0.4, 13.75], [2.72, 13.86], [2.95, 14.08], [2.95, 15.15], [0.35, 15.38]];
  var FIN = [[2.9, 13.62], [2.99, 14.2], [2.99, 15.1], [2.92, 15.84], [2.88, 15.84], [2.81, 15.1], [2.81, 14.2]];

  function wingLE(x) { return x <= 2.9 ? 6.3 : 6.3 + (x - 2.9) / (8.55 - 2.9) * 0.36; }
  function wingTE(x) { return x <= 2.9 ? 9.35 : 9.35 - (x - 2.9) / (8.55 - 2.9) * 1.2; }

  // --- structure per zone (right side; mirrored for left zones) ---
  function structure() {
    var Z = {};
    var nose = [];
    nose.push(poly([[-0.12, -0.42], [0.12, -0.42], [0.12, 3.7], [-0.12, 3.7]]));
    nose.push('M-0.55 3.9Q-0.6 3.65 -0.3 3.62L0.3 3.62Q0.6 3.65 0.55 3.9L0.55 5.75Q0.55 5.95 0.3 5.95L-0.3 5.95Q-0.55 5.95 -0.55 5.75Z');
    nose.push(poly([[0.24, 1.0], [0.54, 1.0], [0.54, 2.55], [0.24, 2.55]]));
    nose.push(line(0.39, 1.15, 0.39, 2.4));
    [0.8, 1.6].forEach(function (y) { nose.push(line(-0.66, y, 0.66, y)); });
    Z.nose = nose;
    var cp = [];
    cp.push('M0 2.05C0.5 2.1 0.5 4.3 0 4.45C-0.5 4.3 -0.5 2.1 0 2.05Z');
    cp.push(poly([[-0.64, 2.3], [0.64, 2.3], [0.64, 4.7], [-0.64, 4.7]]));
    [3.1, 3.9, 5.2, 5.8].forEach(function (y) { cp.push(line(-0.8, y, 0.8, y)); });
    Z.cockpit = cp;
    function gear(s) {
      var g = [];
      g.push(poly([[2.25 * s, 5.7], [2.65 * s, 5.7], [2.65 * s, 7.3], [2.25 * s, 7.3]]));
      g.push(line(2.05 * s, 6.5, 2.85 * s, 6.5));
      g.push(line(2.45 * s, 5.0, 2.45 * s, 8.8));
      return g;
    }
    function wing(s) {
      var w = [];
      for (var x = 1.5; x <= 8.5; x += 0.62) w.push(line(x * s, wingLE(x), x * s, wingTE(x)));
      // spars front, middle and rear, then the hinge line
      [[0.18, 0.85], [0.42, 0.85], [0.64, 0.85], [0.8, 2.9]].forEach(function (k) {
        var pts = []; for (var xx = k[1]; xx <= 8.4; xx += 0.25) pts.push([xx * s, wingLE(xx) + (wingTE(xx) - wingLE(xx)) * k[0]]);
        w.push(poly(pts, false));
      });
      w.push(line(5.9 * s, wingLE(5.9) + (wingTE(5.9) - wingLE(5.9)) * 0.8, 5.9 * s, wingTE(5.9)));
      [1.55, 3.45, 4.6, 5.75].forEach(function (x) { var y = wingLE(x) + 0.35; w.push(poly([[x * s - 0.07, y], [x * s + 0.07, y], [x * s + 0.07, y + 1.3], [x * s - 0.07, y + 1.3]])); });
      return w;
    }
    function eng(s) {
      var e = [];
      e.push(line(1.06 * s, 9.95, 2.18 * s, 9.95));
      [10.6, 11.25, 11.9, 12.55].forEach(function (y) { e.push(line(0.98 * s, y, 2.26 * s, y)); });
      e.push(line(1.62 * s, 9.95, 1.62 * s, 13.1));
      e.push(poly([[0.85 * s, 10.5], [0.98 * s, 10.5], [0.98 * s, 12.2], [0.85 * s, 12.2]]));
      return e;
    }
    Z.gearR = gear(1); Z.gearL = gear(-1);
    Z.wingR = wing(1); Z.wingL = wing(-1);
    Z.engR = eng(1); Z.engL = eng(-1);
    var t = [];
    [-2.3, -1.6, -0.9, 0.9, 1.6, 2.3].forEach(function (x) { var ax = Math.abs(x); t.push(line(x, 13.8 + ax * 0.02, x, 15.36 - ax * 0.07)); });
    t.push(line(-2.95, 14.75, 2.95, 14.75));
    [13.2, 13.9, 14.6, 15.3].forEach(function (y) { var hw = y < 14.2 ? 0.5 : 0.36; t.push(line(-hw, y, hw, y)); });
    [-1, 1].forEach(function (s) { t.push(line(2.945 * s, 13.4, 2.945 * s, 15.8)); });
    [7.0, 7.8, 8.6].forEach(function (y) { t.push(line(-0.85, y, 0.85, y)); });
    Z.tail = t;
    return Z;
  }

  /* secondary line work, used only for the skin of the 3D model: stringers, and the panel lines a hand would find */
  function fine() {
    var w = [];
    [0.1, 0.26, 0.34, 0.5, 0.57, 0.72].forEach(function (k) { var pts = []; for (var x = 0.85; x <= 8.3; x += 0.4) pts.push([x, wingLE(x) + (wingTE(x) - wingLE(x)) * k]); w.push(poly(pts, false)); });
    [14.15, 14.4, 15.0].forEach(function (y) { w.push(line(0.4, y, 2.8, y)); });
    [0.22, 0.44].forEach(function (x) { w.push(line(x, 0.8, x, 13)); });
    return w;
  }
  function panels() {
    var w = [], q = function (x, k) { return wingLE(x) + (wingTE(x) - wingLE(x)) * k; };
    w.push(line(2.9, 6.3, 2.9, 9.35), line(5.9, q(5.9, 0.78), 5.9, wingTE(5.9)), line(1.0, 8.55, 2.9, 8.55), line(2.9, q(2.9, 0.78), 5.9, q(5.9, 0.78)), line(5.9, q(5.9, 0.7), 8.3, q(8.3, 0.7)), line(4.4, q(4.4, 0.78), 4.4, wingTE(4.4)));
    [[1.2, 0.22, 1.9, 0.4], [3.4, 0.2, 4.1, 0.38], [4.7, 0.2, 5.3, 0.38], [6.3, 0.22, 6.9, 0.4], [3.3, 0.48, 3.9, 0.62], [5.2, 0.48, 5.7, 0.62], [7.2, 0.24, 7.6, 0.4]].forEach(function (r) { w.push(poly([[r[0], q(r[0], r[1])], [r[2], q(r[2], r[1])], [r[2], q(r[2], r[3])], [r[0], q(r[0], r[3])]])); });
    w.push('M0 1.35H0.16V1.85H0', line(0, 5.9, 0.75, 5.9), line(0, 9.45, 0.75, 9.45), line(0, 12.45, 0.55, 12.45), 'M0.12 6.4H0.46V7.4H0.12Z', 'M0.12 9.8H0.4V10.7H0.12Z');
    w.push(line(0.45, 14.78, 2.8, 14.78), line(1.7, 13.85, 1.7, 14.78), line(0.95, 10.35, 2.4, 10.35), line(0.95, 11.55, 2.4, 11.55), line(0.95, 12.25, 2.3, 12.25));
    return w;
  }

  var STATIONS = [
    { a: -90, z: ['nose'], p: [0, 1.4], r: 2.5, y: 1.5, name: 'Nose', text: 'The 30 mm gun sits slightly left of centre, so the barrel that is firing is on the centreline. The nose gear moves right to make room.' },
    { a: -62, z: ['cockpit'], p: [0, 3.7], r: 2.5, y: 2.3, name: 'Cockpit', text: 'The pilot sits inside about 540 kg of titanium armour, which also shields part of the flight controls.' },
    { a: -38, z: ['gearR'], p: [2.45, 6.7], r: 2.2, y: 0.95, name: 'Right main gear', text: 'The wheels fold forward into pods and stay partly out, which makes a wheels-up landing easier to control.' },
    { a: -8, z: ['wingR'], p: [5.6, 7.5], r: 3.5, y: 1.7, name: 'Right wing', text: 'A wide, straight wing for slow, low flying under heavy loads. Spars run along it, ribs run across it, and the weapons hang beneath.' },
    { a: 22, z: ['engR'], p: [1.75, 11.4], r: 2.5, y: 2.85, name: 'Right engine', text: 'Both engines sit high, away from stones thrown up on rough strips, and can keep running while a crew works underneath.' },
    { a: 90, z: ['tail'], p: [0, 14.4], r: 3.5, y: 2.7, name: 'Tail', text: 'The exhaust leaves over the tailplane, which hides its heat from below. The aircraft is designed to get home with half the tail gone.' },
    { a: 158, z: ['engL'], p: [-1.75, 11.4], r: 2.5, y: 2.85, name: 'Left engine', text: 'Engines, main gear and fins are made to swap sides. The left one still gets its own look.' },
    { a: 202, z: ['wingL', 'gearL'], p: [-4.2, 7.2], r: 3.9, y: 1.5, name: 'Left wing and gear', text: 'Back along the left wing toward the nose. Only when the circle is closed does the work start.' }
  ];

  var KEYS = STATIONS.map(function (s) { return s.a; }).concat(270), Q0 = 0.07, DQ = 0.87 / (KEYS.length - 1);

  function angDelta(a, b) { var d = ((b - a) % 360 + 540) % 360 - 180; return d; }
  function onEllipse(a) { var r = a * Math.PI / 180; return [CX + RX * Math.cos(r), CY + RY * Math.sin(r)]; }

  function init(svg, ui) {
    svg.setAttribute('viewBox', '-11.2 -2.7 22.4 20.6');
    var defs = el('defs', {}, svg);
    var rg = el('radialGradient', { id: 'torchG' }, defs);
    el('stop', { offset: '0', 'stop-color': '#fff' }, rg);
    el('stop', { offset: '.55', 'stop-color': '#fff', 'stop-opacity': '.75' }, rg);
    el('stop', { offset: '1', 'stop-color': '#fff', 'stop-opacity': '0' }, rg);
    var mask = el('mask', { id: 'torchM', maskUnits: 'userSpaceOnUse', x: -12, y: -3, width: 24, height: 22 }, defs);
    var torchC = el('circle', { cx: 0, cy: 1.6, r: 2.7, fill: 'url(#torchG)' }, mask);
    var pool = el('radialGradient', { id: 'poolG' }, defs);
    el('stop', { offset: '0', style: 'stop-color:var(--acc);stop-opacity:.3' }, pool);
    el('stop', { offset: '1', style: 'stop-color:var(--acc);stop-opacity:0' }, pool);

    // the walk path and its stations
    el('ellipse', { cx: CX, cy: CY, rx: RX, ry: RY, class: 'w-path' }, svg);
    var trail = el('path', { class: 'w-trail', d: '' }, svg);
    var marks = STATIONS.map(function (s) { var q = onEllipse(s.a); return el('circle', { cx: f(q[0]), cy: f(q[1]), r: 0.16, class: 'w-mark' }, svg); });
    var beam = el('path', { class: 'w-beam', d: '' }, svg);
    var poolC = el('circle', { cx: 0, cy: 1.6, r: 2.7, fill: 'url(#poolG)' }, svg);

    // silhouette
    var plane = el('g', { class: 'w-plane' }, svg);
    [WING, mir(WING), STAB, mir(STAB), POD, mir(POD), NAC, mir(NAC), FIN, mir(FIN)].forEach(function (pts) { el('path', { d: poly(pts) }, plane); });
    el('path', { d: poly(FUS_FULL) }, plane);
    el('rect', { x: -0.07, y: -0.45, width: 0.14, height: 0.5 }, plane);

    // structure: faint layer by visit, bright layer under the torch
    var Z = structure(), base = el('g', { class: 'w-struct' }, svg), lit = el('g', { class: 'w-lit', mask: 'url(#torchM)' }, svg);
    var zoneEls = {};
    Object.keys(Z).forEach(function (k) {
      zoneEls[k] = el('path', { d: Z[k].join(''), class: 'z' }, base);
      el('path', { d: Z[k].join('') }, lit);
    });

    // navigation lights: port red, starboard green, white tail
    var lights = el('g', { class: 'w-nav' }, svg);
    el('circle', { cx: -8.77, cy: 7.4, r: 0.17, class: 'nav-r' }, lights);
    el('circle', { cx: 8.77, cy: 7.4, r: 0.17, class: 'nav-g' }, lights);
    el('circle', { cx: 0, cy: 16.08, r: 0.15, class: 'nav-w' }, lights);

    var walker = el('g', { class: 'w-walker' }, svg);
    el('circle', { r: 0.62, class: 'w-halo' }, walker);
    el('circle', { r: 0.24, class: 'w-dot' }, walker);

    var a = -90, active = -1, visited = new Array(STATIONS.length).fill(false), done = false;
    var torch = { x: 0, y: 1.6, r: 2.7, h: 1.6 }, seen = new Float32Array(10), seenTo = new Float32Array(10), far = -90, still = 0;
    var ZI = { nose: 1, cockpit: 2, gearR: 3, wingR: 4, engR: 5, tail: 6, engL: 7, wingL: 8, gearL: 9 };

    function setActive(i) {
      if (i === active) return;
      active = i;
      if (i === -2) { ui.name.textContent = 'Back at the nose'; ui.text.textContent = 'Every station has been looked at. Now the work can start.'; return; }
      if (i === -3) { ui.name.textContent = 'Back at the nose'; ui.text.textContent = 'Some stations were passed too quickly. Worth another look before the work starts.'; return; }
      var s = STATIONS[i];
      ui.name.textContent = s.name; ui.text.textContent = s.text;
    }
    function markVisit(i) {
      if (visited[i]) return;
      visited[i] = true;
      marks[i].classList.add('on');
      STATIONS[i].z.forEach(function (z) { zoneEls[z].classList.add('seen'); seenTo[ZI[z]] = 1; });
      var n = visited.filter(Boolean).length;
      ui.count.textContent = n + ' of ' + STATIONS.length + ' stations looked at';
      if (n === STATIONS.length && !done) {
        done = true; svg.classList.add('complete');
      }
    }
    function nearest(ang) {
      var best = 0, bd = 999;
      STATIONS.forEach(function (s, i) { var d = Math.abs(angDelta(ang, s.a)); if (d < bd) { bd = d; best = i; } });
      return { i: best, d: bd };
    }
    /* q: 0..1 through the section. Eases from station to station, so each one gets a look. */
    function angleAt(q) {
      var k = Math.max(0, Math.min(KEYS.length - 1.0001, (q - Q0) / DQ)), i = Math.floor(k), t = k - i;
      return KEYS[i] + (KEYS[i + 1] - KEYS[i]) * (t * 0.25 + 0.75 * t * t * (3 - 2 * t));
    }
    function update(q, dt) {
      var target = angleAt(q);
      still = Math.abs(target - a) < 0.02 ? still + dt : 0;
      if (still > 2400) return; // nothing is moving: leave the drawing alone
      a += (target - a) * (1 - Math.pow(0.88, dt / 16.7));
      var q = onEllipse(a);
      walker.setAttribute('transform', 'translate(' + f(q[0]) + ' ' + f(q[1]) + ')');
      var n = nearest(a);
      if (n.d < 13) markVisit(n.i);
      if (a > 244) setActive(done ? -2 : -3); else setActive(n.i);
      // torch eases to the active station
      var st = STATIONS[active < 0 ? 0 : active], k = 1 - Math.pow(0.88, dt / 16.7);
      torch.x += (st.p[0] - torch.x) * k; torch.y += (st.p[1] - torch.y) * k; torch.r += (st.r - torch.r) * k; torch.h += (st.y - torch.h) * k;
      for (var z = 0; z < 10; z++) seen[z] += (seenTo[z] - seen[z]) * k * 0.5;
      torchC.setAttribute('cx', f(torch.x)); torchC.setAttribute('cy', f(torch.y)); torchC.setAttribute('r', f(torch.r));
      poolC.setAttribute('cx', f(torch.x)); poolC.setAttribute('cy', f(torch.y)); poolC.setAttribute('r', f(torch.r * 1.15));
      var vx = torch.x - q[0], vy = torch.y - q[1], L = Math.hypot(vx, vy) || 1, nx = -vy / L, ny = vx / L, br = torch.r * 0.8;
      beam.setAttribute('d', 'M' + f(q[0] + nx * 0.12) + ' ' + f(q[1] + ny * 0.12) + 'L' + f(torch.x + nx * br) + ' ' + f(torch.y + ny * br) + 'L' + f(torch.x - nx * br) + ' ' + f(torch.y - ny * br) + 'L' + f(q[0] - nx * 0.12) + ' ' + f(q[1] - ny * 0.12) + 'Z');
      // the walked path
      if (a > far) far = a;
      var span = Math.min(360, far + 90), pts = [], N = Math.max(2, Math.ceil(span / 3));
      for (var i = 0; i <= N; i++) pts.push(onEllipse(far - span * i / N));
      trail.setAttribute('d', poly(pts, false));
    }

    function toSvg(e) {
      var m = svg.getScreenCTM(); if (!m) return null;
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(m.inverse());
    }
    function qOf(i) { return Q0 + DQ * Math.max(0, Math.min(KEYS.length - 1, i)); }
    function here() { return a > 244 ? STATIONS.length : nearest(a).i; }
    svg.addEventListener('click', function (e) { // the plan is a map: click where to stand
      var p = toSvg(e); if (!p) return;
      ui.go(qOf(nearest(Math.atan2((p.y - CY) / RY, (p.x - CX) / RX) * 180 / Math.PI).i));
    });
    ui.prev.addEventListener('click', function () { ui.go(qOf(here() - 1)); });
    ui.next.addEventListener('click', function () { ui.go(qOf(here() + 1)); });
    setActive(0);
    ui.count.textContent = '0 of ' + STATIONS.length + ' stations looked at';

    return {
      update: update, torch: torch, seen: seen,
      done: function () { return done && a > 244; }, moving: function () { return still < 2400; },
      angle: function () { return a; }, walked: function () { return far; },
      lamps: STATIONS.map(function (t, i) { var r = t.a * Math.PI / 180; return { x: 10.4 * Math.cos(r), z: CY + 10.4 * Math.sin(r), on: function () { return visited[i]; } }; })
    };
  }
  window.Walkround = { init: init, lines: { zones: structure(), fine: fine(), panels: panels() } };
})();
