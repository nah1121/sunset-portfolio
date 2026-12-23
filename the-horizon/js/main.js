/* Orchestration: one rAF loop reads scrollY once per frame, works out where the
   sun and the horizon are, and writes transforms. Layout is read only when the
   size changes. Also: Addis Ababa's clock and sun times, the walk round, and
   the adaptive performance tiers. */
(function () {
  'use strict';
  var HZ = window.HZ, root = document.documentElement;
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // eased interpolation through [y, value] pairs. A pair may carry a third number, the speed to pass it at,
  // so a movement can slow down there without stopping (stopping makes scrolling feel dead)
  function along(A, y) {
    if (y <= A[0][0]) return A[0][1];
    for (var i = 1; i < A.length; i++) if (y <= A[i][0]) {
      var a = A[i - 1], b = A[i], L = b[0] - a[0];
      if (a.length < 3 || b.length < 3) return lerp(a[1], b[1], sstep(a[0], b[0], y));
      var t = (y - a[0]) / L, u = 1 - t;
      return a[1] * (1 + 2 * t) * u * u + a[2] * L * t * u * u + b[1] * t * t * (3 - 2 * t) - b[2] * L * t * t * u;
    }
    return A[A.length - 1][1];
  }

  var S = { rises: [], softs: [], quiet: [], vw: 0, vh: 0 };
  var seaEl = $('sea'), skyCss = $('sky-css'), starsEl = $('stars-css'), sunEl = $('sun'), sunRed = sunEl.querySelector('.red'), lineEl = $('horizon'), flashEl = lineEl.querySelector('.hz-flash'), glint = $('hz-glint'),
    shadowEl = $('shadow-svg'), bloom = $('bloom'), copyEl = $('ground-copy'), grab = $('sun-grab'), topEl = document.querySelector('.top'), stage = $('walk-stage'), planeEl = $('plane'),
    wsName = $('ws-name'), wsText = $('ws-text'), reflBox = $('refl');

  /* ---------- Addis Ababa: local time and the sun ---------- */
  var LAT = 9.03, LON = 38.74, TZ = 3;
  function sunTimes(y, m, d) {                            // NOAA approximation; minutes after local midnight
    var n = Math.round((Date.UTC(y, m, d) - Date.UTC(y, 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var r = Math.PI / 180, ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(LAT * r) * Math.cos(de)) - Math.tan(LAT * r) * Math.tan(de)) / r;
    return { rise: 720 - 4 * (LON + ha) - eq + TZ * 60, set: 720 - 4 * (LON - ha) - eq + TZ * 60 };
  }
  function hm(min) { min = Math.round(min); var h = Math.floor(min / 60) % 24, m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function clock() {
    var now = new Date(Date.now() + TZ * 36e5), y = now.getUTCFullYear(), mo = now.getUTCMonth(), d = now.getUTCDate(), mins = now.getUTCHours() * 60 + now.getUTCMinutes();
    var t = sunTimes(y, mo, d), tm = sunTimes(y, mo, d + 1), g = $('gc-sun'), c = $('close-sun');
    $('clock-time').textContent = hm(mins);
    if (mins < t.rise) {
      g.textContent = 'It is ' + hm(mins) + ' there now. The sun set at ' + hm(sunTimes(y, mo, d - 1).set) + ' last night.';
      c.textContent = 'In Addis Ababa the sun comes up at ' + hm(t.rise) + ' this morning.';
    } else if (mins < t.set) {
      var left = Math.round(t.set - mins);
      g.textContent = 'It is ' + hm(mins) + ' there now. The sun sets at ' + hm(t.set) + (left <= 90 ? ', in ' + left + ' minutes.' : '.');
      c.textContent = 'In Addis Ababa the sun comes up again tomorrow at ' + hm(tm.rise) + '.';
    } else {
      g.textContent = 'It is ' + hm(mins) + ' there now. The sun set at ' + hm(t.set) + ' this evening.';
      c.textContent = 'In Addis Ababa the sun comes up again at ' + hm(tm.rise) + '.';
    }
  }

  /* ---------- layout, read once per size ---------- */
  // elements inside a sticky stage stop moving for a while: vy() gives the scroll offset that applies to them
  function sticky(el) { var st = el.closest('.night-stage, .walk-stage'); if (!st) return null; var p = st.parentNode; return [p.offsetTop, p.offsetTop + p.offsetHeight - S.vh]; }
  function vy(st, y) { return !st ? y : y < st[0] ? y : y < st[1] ? st[0] : y - (st[1] - st[0]); }
  function box(el, y) {                                   // document position, as if every stage were at its start
    var r = el.getBoundingClientRect(), st = sticky(el), o = st ? vy(st, y) : y;
    return { el: el, st: st, left: r.left, top: r.top + o, w: r.width, h: r.height, last: '' };
  }
  function buildMirrors() {
    var props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStretch', 'letterSpacing', 'lineHeight', 'color', 'textAlign', 'paddingLeft', 'textWrap'];
    while (reflBox.firstChild) reflBox.removeChild(reflBox.firstChild);
    S.rises.forEach(function (r) {
      var c = document.createElement('div'), cs = getComputedStyle(r.el);
      c.textContent = r.el.textContent; props.forEach(function (p) { c.style[p] = cs[p]; });
      c.style.width = Math.ceil(r.w + 1) + 'px'; c.style.left = r.left + 'px'; c.style.height = r.h + 'px'; r.ref = c; r.vis = false; reflBox.appendChild(c);
    });
  }
  function measure() {
    var vw = root.clientWidth, vh = window.innerHeight, sy = window.scrollY, phone = vw < 700;
    S.vw = vw; S.vh = vh; S.phone = phone;
    var A = phone ? { hero: 0.60, read: 0.76, walk: 0.60, night: 0.80, end: 0.70 } : { hero: 0.66, read: 0.77, walk: 0.66, night: 0.80, end: 0.72 };
    S.hz0 = Math.round(vh * A.hero); S.skyH = Math.ceil(vh * 0.82); S.seaH = Math.ceil(vh * (1 - Math.min(A.hero, A.walk))) + 140;
    var st = root.style;
    st.setProperty('--vh', vh + 'px'); st.setProperty('--hz', S.hz0 + 'px'); st.setProperty('--skyh', S.skyH + 'px'); st.setProperty('--seah', S.seaH + 'px'); st.setProperty('--hzn', Math.round(A.night * vh) + 'px');
    st.setProperty('--drop', S.hz0 + 'px');

    S.rises.forEach(function (r) { r.el.style.transform = ''; });
    S.softs.forEach(function (r) { r.el.style.maskImage = r.el.style.webkitMaskImage = ''; });

    var n = HZ.nameLayout(vw, vh, S.hz0, phone);
    S.fs = n.fs; S.oX = n.x; S.oY = n.y; S.nameTop = n.top;
    S.eO = (S.hz0 - n.y) / vh;
    S.ob = lerp(0.86, 1, sstep(0, 0.25, S.eO));
    S.sunR = 0.865 * Math.min(n.rx, n.ry / S.ob);         // a full disc, with a sliver of sky all the way round
    S.rV = S.sunR * 0.86 / vh; S.grow = phone ? 1.0 : 0.5;
    sunEl.style.setProperty('--sr', S.sunR.toFixed(1) + 'px');

    var hero = $('hero'), th = $('thesis'), wk = $('walk'), ni = $('night'), cl = $('close');
    var H = S.H = hero.offsetHeight - vh;
    S.walkTop = wk.offsetTop; S.walkLen = wk.offsetHeight - vh; S.walkEnd = S.walkTop + S.walkLen;
    S.nightTop = ni.offsetTop; S.nightLen = ni.offsetHeight - vh; S.nightEnd = S.nightTop + S.nightLen;
    S.closeTop = cl.offsetTop; S.docMax = Math.max(1, root.scrollHeight - vh);
    S.eMax = Math.min(0.78 - (1 - A.hero), S.eO + (phone ? 0.17 : 0.215));
    var d1 = (S.eMax - S.eO) / (H * 0.44), d2 = (S.eO + S.rV + 0.012) / (H * 0.38);      // average fall before and after the "o"
    S.eA = [[0, S.eMax, -d1 * 1.35], [H * 0.44, S.eO, -d2 * 0.42], [H * 0.82, -S.rV - 0.012, -d2 * 0.9], [H * 1.05, -0.09],
      [S.walkTop - vh * 0.4, -0.165], [S.walkTop + S.walkLen * 0.45, -0.225], [S.walkEnd, -0.31], [S.nightTop, -0.45], [S.nightEnd, -0.58], [S.docMax, -0.5]];
    S.hzA = [[H * 0.86, A.hero], [H * 1.0 + vh * 0.25, A.read], [S.walkTop - vh * 0.42, A.read], [S.walkTop - vh * 0.02, A.walk], [S.walkEnd + vh * 0.1, A.walk], [S.nightTop - vh * 0.05, A.night], [S.nightEnd, A.night], [S.docMax - vh * 0.05, A.end]];
    S.dawnX = vw * (phone ? 0.76 : 0.755);

    S.rises = Array.prototype.map.call(document.querySelectorAll('.rise'), function (e) { return box(e, sy); });
    S.softs = Array.prototype.map.call(document.querySelectorAll('.soft'), function (e) { return box(e, sy); });
    S.quiet = Array.prototype.map.call(document.querySelectorAll('.q,.quiet'), function (e) { return box(e, sy); });
    var ag = S.rises.filter(function (r) { return r.el.id === 'again'; })[0]; S.againOff = ag.top + ag.h;   // scroll at which that line has left the top
    buildMirrors();
    HZ.planeResize(vw, vh, S.hz0, phone); HZ.nightResize(vw, vh, Math.round(vh * A.night), phone); HZ.cityResize(vw, vh, phone, S.dawnX);
    lastY = -1; dirty = true; lastWalk = '';
  }

  /* ---------- the walk round ---------- */
  var STOPS = [
    { a: 38, tx: 4.6, tz: 0, z: 1.8, zp: 2.5, name: 'Nose', text: 'The gun runs down the centreline, so the nose gear has to stand to the right of it. One part decides where the next one can go.' },
    { a: -52, tx: 0.4, tz: -2.6, z: 1.45, zp: 1.9, name: 'Wings', text: 'Straight and thick, for flying slow and low. The main gear folds into pods under them, and the wheels stay half out.' },
    { a: -118, tx: -2.6, tz: -0.4, z: 1.8, zp: 2.6, name: 'Engines', text: 'Two TF34 turbofans sit high on the rear fuselage, clear of the stones and grit a rough runway throws up.' },
    { a: -158, tx: -6, tz: 0, z: 1.6, zp: 2.3, name: 'Tail', text: 'Two fins, one at each end of the tailplane. They hide the hot exhaust from below, and if one is damaged the other still steers.' },
    { a: -285, tx: 3.6, tz: 0, z: 1.9, zp: 2.7, name: 'Cockpit', text: 'The pilot sits in a tub of titanium. Every system has to fit round it, and modelling it is how he learns where each one really goes.' }
  ];
  var SEG = STOPS.length, POSES = STOPS.concat([{ a: -322, tx: 0, tz: 0, z: 1.02, zp: 1 }]), W0 = 0.13, W1 = 0.9;
  var dragOff = 0, dragV = 0, held = false, lastWalk = '', activeStop = -9, W = { dock: [0, 0, 0, 0, 0], build: [0, 0, 0, 0, 0], hot: [0, 0, 0, 0, 0] }, lampT = 0;
  function stopScrollY(i) { return S.walkTop + S.walkLen * (W0 + (W1 - W0) * ((i + 0.42) / SEG)); }
  function walkUpdate(y, now, sky) {
    var q = (y - S.walkTop) / S.walkLen, p = clamp(q, 0, 1);
    var show = sstep(S.walkTop - S.vh * 0.5, S.walkTop - S.vh * 0.1, y) * (1 - sstep(S.walkEnd + S.vh * 0.02, S.walkEnd + S.vh * 0.24, y));
    var c0 = Math.max(S.walkTop, S.againOff - S.vh * 0.02);        // the walk's own words wait until the headline has left
    var copy = sstep(c0, c0 + S.vh * 0.14, y) * (1 - sstep(S.walkEnd, S.walkEnd + S.vh * 0.16, y));
    var live = show > 0.02;
    if (live !== S.live) { S.live = live; stage.classList.toggle('live', live); planeEl.style.visibility = live ? '' : 'hidden'; }
    if (!live) { if (S.copyWas !== 0) { S.copyWas = 0; stage.style.setProperty('--copy', 0); } return; }
    planeEl.style.opacity = show.toFixed(3);
    if (copy !== S.copyWas) { S.copyWas = copy; stage.style.setProperty('--copy', copy.toFixed(3)); }
    var x = (p - W0) / (W1 - W0) * SEG, intro = copy * (1 - sstep(0.52, 0.8, x));   // said once, then the sky is left to the aircraft
    if (intro !== S.introWas) { S.introWas = intro; stage.style.setProperty('--intro', intro.toFixed(3)); }
    var i = clamp(Math.floor(x), 0, SEG - 1), u = sstep(0.52, 0.98, x - i), a = POSES[i], b = POSES[i + 1], kz = S.phone ? 'zp' : 'z';
    if (x < 0) { a = { a: 74, tx: 0, tz: 0, z: 1, zp: 1 }; b = POSES[0]; u = sstep(-0.62, -0.02, x); }
    if (x >= SEG) { u = 1; }
    var R = 40 + 92 * Math.pow(1 - sstep(-1.15, -0.1, (y - S.walkTop) / S.walkLen < 0 ? x + (y - S.walkTop) / S.walkLen * 3 : x), 1.6);
    for (var k = 0; k < SEG; k++) {
      W.dock[k] = sstep(k - 0.30, k + 0.12, x); W.build[k] = sstep(k - 0.12, k + 0.42, x);
      W.hot[k] = sstep(k - 0.2, k + 0.05, x) * (1 - sstep(k + 0.55, k + 0.8, x));
    }
    var done = p > W1 + 0.012;
    var lamp = 0;
    if (done) {
      if (!lampT) lampT = now;
      var ph = ((now - lampT) % 1500) / 1500;
      lamp = root.getAttribute('data-tier') === 'full' ? 0.28 + 0.72 * Math.max(Math.exp(-ph * 9), ph > 0.16 ? Math.exp(-(ph - 0.16) * 9) : 0) : 0.8;
      lamp *= sstep(0, 500, now - lampT);
    } else lampT = 0;
    var ang = lerp(a.a, b.a, u) + dragOff;
    var key = [ang.toFixed(2), R.toFixed(1), x.toFixed(3), lamp.toFixed(2), sky.e.toFixed(3), sky.hz].join();
    if (key !== lastWalk) {
      lastWalk = key;
      var ho = (S.phone ? S.vw * 0.92 : Math.min(S.vw * 0.72, S.vh * 1.18)), m = S.phone ? 0.5 : 0.57;
      HZ.planeResize(S.vw, S.vh, sky.hz, S.phone);
      HZ.planeRender({ deg: ang, R: R, tx: lerp(a.tx, b.tx, u), tz: lerp(a.tz, b.tz, u), eye: 1.35, px: ho * lerp(a[kz], b[kz], u) * 40 / R, cx: S.vw * m, dock: W.dock, build: W.build, hot: W.hot,
        keep: S.phone ? [1, intro > 0.02 ? 0.29 : -0.2, 0.74, 0] : [copy > 0.02 ? 0.33 : -1, intro > 0.02 ? 0.36 : -0.2, 0.8, 0], ghost: 0.35 + 0.65 * sstep(-1, 0, x), set: sstep(-0.8, 0.6, x), fog: 0.72 * sstep(46, 120, R), lamp: lamp, pal: sky.pal, light: [0.8, 0.15, -0.58] });
      youEl.setAttribute('transform', 'rotate(' + ang.toFixed(1) + ') translate(0 -10.6)');
      for (k = 0; k < SEG; k++) if ((W.build[k] > 0.6) !== mapParts[k].on) { mapParts[k].on = !mapParts[k].on; mapParts[k].el.classList.toggle('built', mapParts[k].on); }
    }
    var idx = done ? 99 : clamp(Math.floor(x + 0.24), 0, SEG - 1), f = x - idx;
    stage.classList.toggle('between', !done && (f > 0.66 || (p > W1)));
    if (idx !== activeStop) {
      activeStop = idx;
      wsName.textContent = idx === 99 ? 'Walk round done' : STOPS[idx].name;
      wsText.textContent = idx === 99 ? 'Every part is in place and nothing looked wrong. Only now does anyone open a panel.' : STOPS[idx].text;
      dots.forEach(function (d, n) { d.classList.toggle('on', n === idx); if (n === idx) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
      $('ws-prev').disabled = idx === 0; $('ws-next').disabled = idx === 99;
    }
  }
  function goStop(i) { window.Glide.to(i >= SEG ? S.walkTop + S.walkLen * (W1 + 0.05) : stopScrollY(clamp(i, 0, SEG - 1))); }
  $('ws-prev').addEventListener('click', function () { goStop(activeStop === 99 ? SEG - 1 : activeStop - 1); });
  $('ws-next').addEventListener('click', function () { goStop(activeStop + 1); });
  (function () {                                          // take hold of the aircraft
    var x0 = 0, o0 = 0, lx = 0, lt = 0;
    planeEl.addEventListener('pointerdown', function (e) { held = true; dragV = 0; x0 = lx = e.clientX; lt = e.timeStamp; o0 = dragOff; planeEl.setPointerCapture(e.pointerId); stage.classList.add('dragging'); });
    planeEl.addEventListener('pointermove', function (e) {
      if (!held) return; dragOff = o0 - (e.clientX - x0) * 0.34;
      var dt = Math.max(1, e.timeStamp - lt); dragV = lerp(dragV, -(e.clientX - lx) * 0.34 / dt * 16.7, 0.4); dragV = clamp(dragV, -3, 3); lx = e.clientX; lt = e.timeStamp; dirty = true;
    });
    function up() { held = false; stage.classList.remove('dragging'); }
    planeEl.addEventListener('pointerup', up); planeEl.addEventListener('pointercancel', up);
  })();
  function dragTick(dy) {
    if (held) return;
    if (Math.abs(dragV) > 0.02) { dragOff += dragV; dragV *= 0.9; dirty = true; } else dragV = 0;
    if (dy && dragOff) {                                  // walking on brings you back to the path, the short way round
      dragV = 0; if (dragOff > 180) dragOff -= 360; else if (dragOff < -180) dragOff += 360;
      dragOff *= Math.exp(-Math.min(60, Math.abs(dy)) / 190 - 0.03); if (Math.abs(dragOff) < 0.15) dragOff = 0; dirty = true;
    }
  }
  /* the plan view: the aircraft fills in as it is built; the dots are the stops */
  var youEl, mapParts = [], dots = [];
  function mapInit() {
    var m = $('walk-map');
    m.innerHTML = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="m-path" r="10.6"/>' + HZ.PLAN.map(function (d) { return '<path class="m-part" d="' + d + '"/>'; }).join('') + '<g class="m-you"><path d="M0 0L-2.6 4.6L2.6 4.6Z"/><circle r=".75"/></g></svg>';
    youEl = m.querySelector('.m-you'); mapParts = Array.prototype.map.call(m.querySelectorAll('.m-part'), function (e) { return { el: e, on: false }; });
    STOPS.forEach(function (s, i) {
      var b = document.createElement('button'), r = s.a * Math.PI / 180; b.type = 'button'; b.setAttribute('aria-label', 'Go to: ' + s.name);
      b.style.left = (50 + Math.sin(r) * 10.6 / 24 * 100).toFixed(1) + '%'; b.style.top = (50 - Math.cos(r) * 10.6 / 24 * 100).toFixed(1) + '%';
      b.addEventListener('click', function () { goStop(i); }); m.appendChild(b); dots.push(b);
    });
  }

  /* ---------- the sun can be taken hold of ---------- */
  (function () {
    var on = false, off = 0;
    function yFor(e) { var a = 0, b = S.H * 0.84; for (var i = 0; i < 22; i++) { var m = (a + b) / 2; if (along(S.eA, m) > e) a = m; else b = m; } return (a + b) / 2; }
    grab.addEventListener('pointerdown', function (e) { on = true; off = S.sunY - e.clientY; grab.setPointerCapture(e.pointerId); grab.classList.add('held', 'used'); e.preventDefault(); });
    grab.addEventListener('pointermove', function (e) { if (on) window.scrollTo(0, yFor((S.hz0 - (e.clientY + off)) / S.vh)); });
    function up() { on = false; grab.classList.remove('held'); }
    grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up);
  })();

  /* ---------- frame ---------- */
  var lastY = -1, dirty = true, ptr = { x: 0, y: 0, tx: 0, ty: 0 }, t0 = performance.now(), flashT = -1e4, armed = true, Q = new Float32Array(12), solid = false;
  function update(y, now) {
    var vh = S.vh, vw = S.vw, H = S.H, e0 = along(S.eA, y), hz = Math.round(along(S.hzA, y) * vh);
    var dawn = sstep(S.nightEnd + vh * 0.05, S.docMax, y), pal = HZ.palette(e0, dawn), e = lerp(e0, 0.0, dawn);
    var tp = clamp((S.eMax - e0) / (S.eMax - S.eO), 0, 1), open = sstep(0.35, 0.98, tp);
    // the evening sun, and later the first edge of the next one
    var morning = y > S.nightTop, sunX, sunY, sunR, ob, sunA;
    if (!morning) {
      sunX = S.oX + (S.phone ? 0 : (1 - open) * vw * 0.012) - Math.max(0, S.eO - e0) * vh * 0.04; sunY = hz - e0 * vh;
      sunR = S.sunR * (1 + S.grow * sstep(S.eO + 0.01, S.eMax, e0)); ob = lerp(0.86, 1, sstep(0, 0.25, e0)); sunA = 1 - sstep(-0.33, -0.45, e0);
    } else {
      sunX = S.dawnX; sunR = S.sunR * (S.phone ? 2.0 : 1.35); ob = 0.86; sunA = sstep(0.05, 0.6, dawn);
      sunY = hz + sunR * ob * lerp(2.4, 0.12, sstep(0.5, 1, dawn));
    }
    S.sunY = sunY; S.sunX = sunX;

    // the last edge of the sun: one green flash, on its own time
    if (y > 30 && !S.moved) { S.moved = true; grab.classList.add('used'); }
    if (e0 > 0.03) armed = true;
    if (armed && e0 < -S.rV + 0.004) { armed = false; if (y > lastY && e0 > -0.2) { flashT = now; glint.classList.remove('go'); void glint.offsetWidth; glint.classList.add('go'); } }
    var ft = (now - flashT) / 700, flash = ft >= 0 && ft < 1 ? Math.pow(Math.sin(Math.PI * Math.pow(ft, 0.6)), 1.4) : 0;

    if (!solid) {
      HZ.paintCss(e0, dawn);
      skyCss.style.transform = 'scale(1,' + (hz / S.skyH).toFixed(4) + ')';
      var sc = sunR / S.sunR;
      sunEl.style.transform = 'translate3d(' + (sunX - sunR).toFixed(1) + 'px,' + (sunY - sunR * ob).toFixed(1) + 'px,0) scale(' + sc.toFixed(3) + ',' + (sc * ob).toFixed(3) + ')';
      sunEl.style.opacity = (morning ? sunA : e0 < -S.rV - 0.16 ? 0 : 1);
      sunRed.style.opacity = morning ? 0 : sstep(0.09, -0.06, e0).toFixed(3);
      starsEl.style.opacity = (sstep(-0.26, -0.5, e0) * (1 - sstep(0.1, 0.6, dawn))).toFixed(3);
    }
    // the line
    var line = pal.line, fl = flash * 0.7, glow = sstep(-0.62, 0.05, e0);
    seaEl.style.transform = 'translate3d(0,' + hz + 'px,0)'; lineEl.style.transform = 'translate3d(0,' + hz + 'px,0)';
    lineEl.style.setProperty('--lc', HZ.rgb([lerp(line[0], 0.6, fl), lerp(line[1], 1, fl), lerp(line[2], 0.72, fl)]));
    lineEl.style.setProperty('--lx', sunX.toFixed(0) + 'px'); lineEl.style.setProperty('--lg', Math.min(1, 0.3 + 0.7 * glow + flash + dawn).toFixed(3));
    flashEl.style.opacity = flash.toFixed(3);

    // the name
    var hp = y / H, on = hp < 1.02;
    if (on || S.nameOn) {
      S.nameOn = on;
      var o = HZ.nameSet(open);
      if (!morning && tp < 1) sunX = S.sunX = lerp(sunX, o.x, open);
      var near = Math.exp(-Math.pow((e0 - S.eO) / 0.06, 2)), low = sstep(-S.rV * 1.05, S.eO * 0.4, e0), I = Math.min(1, near + 0.34 * low * (1 - near)) * low;
      HZ.nameLight(sunX, sunY, I, [pal.sea[0] * 0.8, pal.sea[1] * 0.75, pal.sea[2] * 0.85]);
      var order = [0, 1, 2, 4, 3];
      HZ.nameGroups.forEach(function (g, i) {
        var s = sstep(0.80 + order[i] * 0.022, 0.90 + order[i] * 0.025, hp);
        g.style.transform = s ? 'translateY(' + (s * S.fs * 0.82).toFixed(1) + 'px)' : ''; g.style.visibility = s >= 1 ? 'hidden' : '';
      });
      bloom.style.transform = 'translate3d(' + sunX.toFixed(1) + 'px,' + sunY.toFixed(1) + 'px,0) scale(' + (S.fs * (0.0125 + 0.006 * near)).toFixed(3) + ')';
      bloom.style.opacity = (I * 0.62).toFixed(3);
      var up = clamp((e0 + S.rV) / (S.eMax + S.rV), 0, 1), so = sstep(0, 0.16, up);
      shadowEl.style.transformOrigin = sunX.toFixed(0) + 'px 100%';
      shadowEl.style.transform = 'perspective(' + Math.round(vh * 1.15) + 'px) rotateX(46deg) scale(1,' + (-(0.62 + 1.5 * Math.pow(1 - up, 1.4))).toFixed(3) + ')';
      shadowEl.style.opacity = (so * 0.66).toFixed(3); shadowEl.style.visibility = so > 0 ? '' : 'hidden';
      copyEl.style.opacity = (1 - sstep(0.12, 0.34, hp)).toFixed(3); copyEl.style.visibility = hp > 0.36 ? 'hidden' : '';
      var gs = Math.max(56, sunR * 2.5); grab.style.width = grab.style.height = gs.toFixed(0) + 'px';
      grab.style.transform = 'translate3d(' + (sunX - gs / 2).toFixed(1) + 'px,' + (sunY - gs / 2).toFixed(1) + 'px,0)'; grab.style.visibility = hp < 0.8 ? '' : 'hidden';
    }

    // headlines: pressed flat near the line, and held in the ground
    for (var k = 0; k < S.rises.length; k++) {
      var r = S.rises[k], b = r.top + r.h - vy(r.st, y), vis = b > -60 && b - r.h < hz + 40;
      if (vis) {
        var sq = Math.round((0.72 + 0.28 * sstep(-0.02, 0.2, (hz - b) / vh)) * 200) / 200;
        if (sq !== r.last) { r.last = sq; r.el.style.transform = 'scale(1,' + sq + ')'; }
        var rb = 0.62 * (hz - b), rh = 0.62 * sq * r.h;
        r.ref.style.transform = 'translate3d(0,' + (rb + rh).toFixed(1) + 'px,0) scale(1,' + (-0.62 * sq).toFixed(3) + ')';
        vis = rb < vh * 0.34 && b - r.h < hz;
      }
      if (vis !== r.vis) { r.vis = vis; r.ref.style.visibility = vis ? 'visible' : 'hidden'; }
    }
    // running text fades out over its last few pixels above the line instead of being cut
    for (k = 0; k < S.softs.length; k++) {
      var t = S.softs[k], tt = t.top - vy(t.st, y), d = hz - tt, m = '';
      if (tt < hz && tt + t.h > hz - 90) m = 'linear-gradient(#000 ' + Math.round(d - 92) + 'px,transparent ' + Math.round(d - 14) + 'px)';
      if (m !== t.last) { t.last = m; t.el.style.webkitMaskImage = m; t.el.style.maskImage = m; }
    }
    // keep bright cloud and stars away from whatever is being read
    var top = [];
    for (k = 0; k < S.quiet.length; k++) {
      var z = S.quiet[k], zt = z.top - vy(z.st, y), v = sstep(0, 90, zt + z.h) * sstep(0, 120, hz - zt);
      if (z.el.classList.contains('walk-copy')) v *= S.introWas || 0;
      if (v > 0.01) top.push([v, z.left + z.w / 2, zt + z.h / 2, (z.w * 0.5 + 110) * v, (z.h * 0.5 + 90) * v]);
    }
    top.sort(function (p, q) { return q[0] - p[0]; });
    for (k = 0; k < 3; k++) for (var j = 0; j < 4; j++) Q[k * 4 + j] = top[k] ? top[k][j + 1] : 0;

    var sky = { e: e0, hz: hz, pal: pal };
    walkUpdate(y, now, sky);
    if (y > S.nightTop - vh && y < S.closeTop) HZ.nightUpdate(clamp((y - S.nightTop + vh * 0.1) / (S.nightLen * 0.97 + vh * 0.1), 0, 1) * 8);
    HZ.cityUpdate(sstep(S.nightEnd + vh * 0.12, S.docMax - vh * 0.12, y), dawn, hz, pal);
    return { vw: vw, vh: vh, hz: hz, skyH: S.skyH, seaH: S.seaH, sunX: sunX, sunY: sunY, sunR: sunR, sunA: sunA, oblate: ob, e: e, flash: flash, fly: y / vh * 0.42, pal: pal, quiet: Q };
  }

  var sky = null, odd = false, prevY = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    perfTick(now);
    var y = window.scrollY, moved = y !== lastY || dirty;
    dragTick(y - prevY); prevY = y;
    if (lastY >= 0 && Math.abs(y - lastY) > 2) topEl.classList.toggle('away', y > lastY && y > S.H * 0.5 && y < S.docMax - 4);
    if (now - flashT < 740) moved = true;
    if (lampT && S.live && root.getAttribute('data-tier') === 'full') moved = moved || odd;
    if (moved || dirty) { dirty = false; sky = update(y, now); lastY = y; }
    odd = !odd;
    if (HZ.glActive() && sky && !leaving && (moved || odd)) {      // at rest the clouds only need half the frames
      ptr.x += (ptr.tx - ptr.x) * 0.05; ptr.y += (ptr.ty - ptr.y) * 0.05;
      sky.t = (now - t0) / 1000; sky.ptrX = ptr.x; sky.ptrY = ptr.y;
      HZ.glRender(sky);
      if (!root.classList.contains('gl-on')) { root.classList.add('gl-on'); setTimeout(function () { if (HZ.glActive() && !leaving) { solid = true; root.classList.add('gl-solid'); } }, 750); }
    }
  }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    ptr.tx = (e.clientX / S.vw) * 2 - 1; ptr.ty = (e.clientY / S.vh) * 2 - 1;
  }, { passive: true });

  /* ---------- adaptive tiers ---------- */
  var P = { last: 0, start: 0, sum: 0, n: 0, judged: false, ema: 16.7, bad: 0 }, why = root.getAttribute('data-tier-why'), locked = why === 'forced' || why === 'chosen', leaving = false;
  function perfTick(now) {
    var dt = P.last ? now - P.last : 16.7; P.last = now;
    if (locked || leaving || root.getAttribute('data-tier') !== 'full' || document.hidden || dt > 2000) return;
    dt = Math.min(dt, 120);                               // one long pause counts, but does not decide on its own
    var el = now - P.start;
    if (el < 700) return;                                 // let the page settle
    if (el < 2700) { P.sum += dt; P.n++; }
    else if (!P.judged) { P.judged = true; if (P.n > 8 && P.sum / P.n > 22) return setTier('lite', 'slow-first-seconds'); }
    P.ema = P.ema * 0.95 + dt * 0.05;
    if (P.ema > 24) P.bad++; else P.bad = Math.max(0, P.bad - 2);
    if (P.bad > 90) setTier('lite', 'stutter');
  }
  function label() { $('tier-toggle').textContent = root.getAttribute('data-tier') === 'lite' ? 'Full sky' : 'Lighter sky'; }
  // switches live, in both directions: the two skies cross-fade, and WebGL stops only once it is out of sight
  function setTier(t, reason) {
    root.setAttribute('data-tier', t); if (reason) root.setAttribute('data-tier-why', reason);
    solid = false; root.classList.remove('gl-solid'); lastWalk = '';
    if (t === 'lite') {
      if (HZ.glActive()) { leaving = true; root.classList.remove('gl-on'); setTimeout(function () { leaving = false; if (root.getAttribute('data-tier') === 'lite') HZ.glStop(); }, 680); }
    } else if (!HZ.glActive() && !HZ.glStart()) { root.setAttribute('data-tier', t = 'lite'); root.setAttribute('data-tier-why', 'no-webgl'); }
    HZ.planeStart(t); dirty = true; label();
  }
  HZ.onGLLost = function () { if (root.getAttribute('data-tier') === 'full' && !leaving) setTier('lite', 'webgl-lost'); };
  $('tier-toggle').addEventListener('click', function () {
    if (leaving) return;
    var next = root.getAttribute('data-tier') === 'lite' ? 'full' : 'lite';
    try { sessionStorage.setItem('hz-tier', next); } catch (e) {}
    locked = true; setTier(next, 'chosen');
  });

  /* ---------- start ---------- */
  function start() {
    HZ.buildCssSky(); HZ.nameInit(); HZ.nightInit(); mapInit();
    clock(); setInterval(clock, 20000);
    measure();
    var t = root.getAttribute('data-tier');
    if (t === 'full' && !HZ.glStart()) { root.setAttribute('data-tier', t = 'lite'); root.setAttribute('data-tier-why', 'no-webgl'); }
    HZ.planeStart(t); label();
    P.start = performance.now();
    requestAnimationFrame(frame);
    requestAnimationFrame(function () { root.classList.add('lit'); });
    var rw = S.vw, rh = S.vh, tm = 0;
    window.addEventListener('resize', function () {
      clearTimeout(tm);
      tm = setTimeout(function () { var w = root.clientWidth, h = window.innerHeight; if (w !== rw || Math.abs(h - rh) > 140) { rw = w; rh = h; measure(); } }, 120);
    });
  }
  function go() {                                         // text blocks are measured, so wait for Archivo
    if (!document.fonts || !document.fonts.load) return start();
    var done = false, once = function () { if (!done) { done = true; start(); } };
    Promise.all([document.fonts.load('600 100px Archivo'), document.fonts.load('380 18px Archivo')]).then(once, once);
    setTimeout(once, 2000);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { if (done) measure(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
