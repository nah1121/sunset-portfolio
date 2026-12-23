/* One evening over Addis Ababa. Scroll moves time; everything is lit by it. */
(function () {
  'use strict';
  var E = window.Evening, Land = window.Land, root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var idle = window.requestIdleCallback ? function (f) { requestIdleCallback(f, { timeout: 500 }); } : function (f) { setTimeout(f, 40); };
  /* drawn sun radius in degrees: larger than life near the hills, which is how everyone remembers it */
  function sunR(el) { return 1 + 1.4 * E.smooth(9, 2.5, el); }

  // ---------- the evening ----------
  var realNow = Date.now();
  var noon = E.eveningNoon(realNow);
  var sunsetT = E.timeForEl(noon, -0.833, true);
  var azRef = E.sunAt(sunsetT).az;
  var GOLD = 2.35, NIGHT = -15.5;
  var T4 = E.timeForEl(noon, -4.4), evStart = E.timeForEl(noon, GOLD), evEnd = E.timeForEl(noon, NIGHT), liftT = E.timeForEl(noon, 0.55);
  var liveEvening = realNow >= evStart - 40 * 60e3 && realNow <= evEnd;

  /* anchors: when this point of a section is mid-screen, the sun is at el */
  var ANCH = [
    { sel: '#open', at: 'top', el: GOLD },
    { sel: '#thesis', at: 0.2, el: 1.75 },
    { sel: '#thesis', at: 0.5, el: 0.35 },
    { sel: '#thesis', at: 0.62, el: -0.9 },
    { sel: '#thesis', at: 0.85, el: -2.2 },
    { sel: '.made-a', at: 0.4, el: -3.0 },
    { sel: '.made-b', at: 0.4, el: -4.3 },
    { sel: '#walk-run', at: 0.12, el: -5.3 },
    { sel: '#walk-run', at: 0.9, el: -7.6 },
    { sel: '#agents', at: 0.5, el: -10 },
    { sel: '#close', at: 'bottom', el: NIGHT }
  ];
  ANCH.forEach(function (a) { a.t = E.timeForEl(noon, a.el); });
  /* the camera: how far down the screen the horizon sits. up for the afterglow, down for the
     aircraft, then up into the stars. lite looks further down, at the plan on the ground */
  var CAM = [
    { sel: '#open', at: 'top', v: 0 }, { sel: '#thesis', at: 0.24, v: 0 }, { sel: '#thesis', at: 0.8, v: 0.115 }, { sel: '.made-b', at: 0.5, v: 0.09 },
    { sel: '.walk-intro', at: 0.45, v: 0.05 }, { sel: '#walk-run', at: 0.1, v: -0.015, l: -0.37 }, { sel: '#walk-run', at: 0.9, v: -0.015, l: -0.37 },
    { sel: '#agents', at: 0.45, v: 0.13 }, { sel: '#close', at: 0.2, v: 0.14 }, { sel: '#close', at: 'bottom', v: 0.19 }
  ];
  var S = [], T = [], CS = [], maxScroll = 1, VH = innerHeight, thTop = 0, thH = 1;

  function place(list) {
    var out = [];
    list.forEach(function (a) {
      var n = $(a.sel), r = n.getBoundingClientRect(), s;
      if (a.at === 'top') s = 0; else if (a.at === 'bottom') s = maxScroll;
      else s = r.top + scrollY + r.height * a.at - VH / 2;
      out.push(Math.max(out.length ? out[out.length - 1] + 1 : 0, Math.min(maxScroll, s)));
    });
    return out;
  }
  function measure() {
    VH = innerHeight; maxScroll = Math.max(1, root.scrollHeight - VH);
    S = place(ANCH); T = ANCH.map(function (a) { return a.t; }); CS = place(CAM);
    var r = thesis.getBoundingClientRect(); thTop = r.top + scrollY; thH = Math.max(1, r.height - VH);
    r = run.getBoundingClientRect(); runTop = r.top + scrollY; runH = Math.max(1, r.height - stage.clientHeight);
    $$('[data-lt]').forEach(function (n) { var q = n.parentNode.parentNode.getBoundingClientRect(); n.textContent = E.clock(timeAt(clamp(q.top + scrollY + q.height / 2 - VH / 2, 0, maxScroll))) + '.'; });
    quietAt = -1;
  }
  function timeAt(s) {
    if (s <= S[0]) return T[0];
    for (var i = 1; i < S.length; i++) if (s <= S[i]) return T[i - 1] + (T[i] - T[i - 1]) * (s - S[i - 1]) / (S[i] - S[i - 1]);
    return T[T.length - 1];
  }
  function scrollFor(t) {
    if (t <= T[0]) return S[0];
    for (var i = 1; i < T.length; i++) if (t <= T[i]) return S[i - 1] + (S[i] - S[i - 1]) * (t - T[i - 1]) / (T[i] - T[i - 1]);
    return S[S.length - 1];
  }
  function camAt(s, lite) {
    var v = function (a) { return lite && a.l != null ? a.l : a.v; };
    for (var i = 1; i < CS.length; i++) if (s <= CS[i]) return v(CAM[i - 1]) + (v(CAM[i]) - v(CAM[i - 1])) * E.smooth(CS[i - 1], CS[i], s);
    return v(CAM[CAM.length - 1]);
  }

  // ---------- stage geometry ----------
  var skyBox = $('.sky'), W = 0, H = 0, hy = 0, pxDeg = 1, sxFrac = 0.68, sunLift = 1.2;
  var land = new Land($('#land-c')), landBox = $('#land'), liteBox = $('#sky-lite'), lsky = new window.SkyLite($('#lite-base'), $('#lite-clouds')), sunLite = $('.sun-lite');
  function geometry() {
    W = skyBox.clientWidth; H = skyBox.clientHeight;
    var wide = W > 820;
    hy = Math.round(H * (wide ? 0.77 : 0.67)); pxDeg = hy / (wide ? 27 : 24.5); sxFrac = wide ? 0.7 : 0.62;
    root.style.setProperty('--hy', hy + 'px');
    land.build(W, H, hy, pxDeg, W * sxFrac);
    lsky.size(W, H, hy, pxDeg, W * sxFrac); $('#lite-clouds').classList.remove('in');
    /* the drawn sun is oversized, so it is let down a little faster near the horizon: its last
       sliver leaves the hills at the real minute of sunset */
    sunLift = -0.27 + sunR(-0.27) - land.ridgeAt(W * sxFrac);
  }
  function drawnEl(el) { return el - sunLift * E.smooth(2.6, -0.27, el); }

  // ---------- city lights, a passing aircraft and its contrail, a rare meteor (one small 2D canvas) ----------
  var fx = $('#fx'), fxc = fx.getContext('2d'), fxLast = 0, fxKey = '';
  function sizeFx() { var k = Math.min(2, window.devicePixelRatio || 1); fx.width = Math.round(W * k); fx.height = Math.round(H * k); fx.k = k; fxKey = ''; }
  /* the climb-out: enters low by the sun, leaves overhead. k = 0..1 */
  function planeAt(k) { return [W * (W > 820 ? 0.93 - 0.42 * k : 0.96 - 0.13 * k), hy - pxDeg * (9.6 + 11 * k + 8.5 * k * k)]; }
  function dot(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
  function drawFx(now, p, el, lite) {
    var k = (disp - evStart) / (T4 - evStart) + 0.1, seenPlane = k > -0.12 && k < 1.6, LIGHTS = land.lights, STARS = land.stars, cy = camY;
    if (!lite) k += Math.sin(now / 9000) * 0.004;
    var busy = seenPlane || p.dark > 0.04 || (lite && p.stars > 0), key = busy ? el.toFixed(lite ? 2 : 3) + '|' + Math.round(sy / 4) + '|' + Math.round(cy) : 'off';
    if (key === fxKey && (!busy || lite)) return;
    if (!lite && now - fxLast < 30) return;
    fxLast = now; fxKey = key;
    var c = fxc; c.setTransform(fx.k, 0, 0, fx.k, 0, 0); c.clearRect(0, 0, W, H);
    if (!busy) return;
    c.translate(0, cy);
    if (seenPlane) {
      var fade = E.smooth(-0.12, 0, k) * (1 - E.smooth(1.15, 1.6, k)), n = 46, len = 0.5;
      var hot = E.lerp(p.cl, [1, 0.96, 0.88], 0.55), cold = E.lerp(p.mid, [1, 1, 1], 0.16), col = E.lerp(cold, hot, p.lit1);
      var rgb = col.map(function (v) { return Math.round(v * 255); }).join(',');
      var wob = function (a) { return (Land.vnoise(a * 9 + k * 2) - 0.5) * a * pxDeg * 0.42; };
      c.lineCap = 'butt';
      for (var i = n - 1; i >= 0; i--) { // trail: tight behind the aircraft, spreading and thinning with age
        var a0 = i / n, a1 = (i + 1.12) / n, A = planeAt(k - a0 * len), B = planeAt(k - a1 * len), wd = 0.7 + a0 * pxDeg * 0.27, al = fade * (0.95 - 0.82 * Math.pow(a0, 0.6)) * (1 - a0) * (0.55 + 0.45 * p.lit1) * (0.2 + 0.8 * hush(A[0], A[1] + cy));
        c.strokeStyle = 'rgba(' + rgb + ',' + (al * 0.34).toFixed(3) + ')'; c.lineWidth = wd * 2.1;
        c.beginPath(); c.moveTo(A[0], A[1] + wob(a0)); c.lineTo(B[0], B[1] + wob(a1)); c.stroke();
        c.strokeStyle = 'rgba(' + rgb + ',' + al.toFixed(3) + ')'; c.lineWidth = wd * 0.72;
        c.beginPath(); c.moveTo(A[0], A[1] + wob(a0)); c.lineTo(B[0], B[1] + wob(a1)); c.stroke();
      }
      var P = planeAt(k + 0.004), Q = planeAt(k + 0.02), s = pxDeg / 26;
      c.save(); c.translate(P[0], P[1]); c.rotate(Math.atan2(Q[1] - P[1], Q[0] - P[0])); c.scale(s, s); c.fillStyle = 'rgba(' + rgb + ',' + fade.toFixed(2) + ')';
      c.fill(PLANE); c.restore();
    }
    if (lite && p.stars > 0.02) for (var m = 0; m < STARS.length; m++) {
      var t = STARS[m], so = Math.min(0.95, (p.stars - t.t) * 5) * hush(t.x, t.y + cy); if (so < 0.03 || t.y + cy < -4) continue;
      c.fillStyle = 'rgba(255,246,234,' + so.toFixed(2) + ')'; dot(c, t.x, t.y, t.r);
    }
    if (p.dark > 0.02) for (var j = 0; j < LIGHTS.length; j++) {
      var L = LIGHTS[j], o = Math.min(1, (p.dark - L.t) * 9); if (o <= 0 || L.y + cy > H + 6) continue;
      if (L.tw && !lite) o *= 0.72 + 0.28 * Math.sin(now / 1000 * L.tw + L.ph);
      o *= hush(L.x, L.y + cy) * (1 - 0.95 * nearA10 * E.smooth(hy + pxDeg * 1.5, hy + pxDeg * 3, L.y)); if (o < 0.02) continue;
      c.fillStyle = 'rgba(' + L.c + ',' + o.toFixed(2) + ')'; dot(c, L.x, L.y, L.r);
      if (L.r > 1.05) { c.fillStyle = 'rgba(' + L.c + ',' + (o * 0.13).toFixed(3) + ')'; dot(c, L.x, L.y, L.r * 3.6); }
    }
    if (!lite && p.stars > 0.55) { // later, someone else is flying home: only the lights
      var f = (now / 52000) % 1, fxx = W * (-0.05 + 1.1 * f), fy = hy * (0.42 - 0.2 * f), on = E.smooth(0.55, 0.8, p.stars) * hush(fxx, fy + cy);
      c.fillStyle = 'rgba(255,90,70,' + (0.75 * on).toFixed(2) + ')'; dot(c, fxx, fy, 1.1);
      if ((now % 1250) < 70) { c.fillStyle = 'rgba(255,255,255,' + on.toFixed(2) + ')'; dot(c, fxx - 3, fy, 1.7); c.fillStyle = 'rgba(255,255,255,' + (on * 0.16).toFixed(2) + ')'; dot(c, fxx - 3, fy, 7); }
      var mt = (now / 1000) % 17, mi = Math.floor(now / 17000), mq = clamp((mt - 3) / 0.9, 0, 1); // a meteor, now and then
      if (p.stars > 0.9 && mq > 0 && mq < 1) {
        var h1 = Math.abs(Math.sin(mi * 12.9898) * 43758.5) % 1, mx = W * (0.55 + 0.35 * h1), my = -cy + H * (0.08 + 0.2 * ((h1 * 7) % 1)), ln = W > 820 ? 210 : 110, x1 = mx - ln * mq, y1 = my + ln * 0.42 * mq, tl = 0.4 * Math.min(1, mq * 3), g = c.createLinearGradient(x1, y1, x1 + ln * tl, y1 - ln * 0.42 * tl), ma = Math.sin(mq * Math.PI) * 0.9;
        g.addColorStop(0, 'rgba(255,250,240,' + ma.toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,250,240,0)'); c.strokeStyle = g; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 + ln * tl, y1 - ln * 0.42 * tl); c.stroke();
      }
    }
  }
  var PLANE = new Path2D('M7 0L5 -.8L1.6 -.9L-1.6 -5.4L-2.7 -5.4L-.8 -.8L-4 -.6L-5.4 -2.2L-6.2 -2.2L-5.4 0L-6.2 2.2L-5.4 2.2L-4 .6L-.8 .8L-2.7 5.4L-1.6 5.4L1.6 .9L5 .8Z');

  // ---------- words: stars and city lights dim round them, and the sky behind them deepens ----------
  var quietEls = $$('[data-quiet]').map(function (n) { return { n: n, k: +n.getAttribute('data-quiet'), agent: n.hasAttribute('data-agent'), pin: n.hasAttribute('data-pin'), q: n.hasAttribute('data-q') ? +n.getAttribute('data-q') : -1 }; });
  var QUIET = new Float32Array(16), QS = new Float32Array(4), QE = [], quietAt = -1, needShade = 0, agentShade = 0, agentTo = 0, pinEase = 0, thQ = 0, agentRect = null;
  function readQuiet() {
    if (Math.abs(sy - quietAt) < 1) return; quietAt = sy;
    QUIET.fill(-9999); QE.length = 0; agentRect = null;
    for (var i = 0; i < quietEls.length && QE.length < 4; i++) {
      var q = quietEls[i], r = q.n.getBoundingClientRect(), n = QE.length;
      if (r.bottom < -20 || r.top > H + 20 || r.width === 0 || (q.pin && !pinned)) continue;
      if (q.q >= 0 && thQ < q.q) continue;
      QUIET[n * 4] = r.left - 6; QUIET[n * 4 + 1] = r.top; QUIET[n * 4 + 2] = r.right + 6; QUIET[n * 4 + 3] = r.bottom; QE.push(q);
      if (q.agent) agentRect = { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
    }
  }
  function strengths() {
    for (var i = 0; i < 4; i++) { var q = QE[i]; QS[i] = !q ? 0 : q.agent ? agentShade : needShade * q.k * (q.pin ? pinEase : 1) * (q.q >= 0 ? clamp((thQ - q.q) * 7, 0, 1) * (0.4 + 0.6 * clamp((thQ - 0.6) * 6, 0, 1)) : 1); }
  }
  /* how deep the shade must go for the smaller text to stay clearly readable on this sky */
  var INK = [0.984, 0.953, 0.918];
  function shadeFor(p) {
    var bg = E.lerp(E.lerp(p.mid, p.lo, 0.45), p.cl, 0.62 * p.lit1);
    for (var a = 0; a < 0.9; a += 0.03) { var c = E.lerp(bg, p.shade, a); if (E.contrast(E.lerp(c, INK, 0.92), c) >= 7) break; }
    return a;
  }
  function hush(x, y) {
    var v = 1;
    for (var i = 0; i < 16; i += 4) {
      if (QUIET[i] < -9000) continue;
      var d = Math.max(QUIET[i] - x, x - QUIET[i + 2], QUIET[i + 1] - y, y - QUIET[i + 3], 0);
      v = Math.min(v, 0.05 + 0.95 * Math.min(1, d / 26));
    }
    return v;
  }

  // ---------- the two skies ----------
  var sky = null, skyCv = null, tier = root.getAttribute('data-tier'), forced = root.getAttribute('data-tier-why') === 'forced';
  var scale = 1, resK = 1, liteOn = true, fadeEnd = 0, lostAt = 0, skyTries = 0, stateEl = $('#tier-state'), tierBtn = $('#tier-btn');
  function baseScale() {
    var dpr = Math.min(1.5, window.devicePixelRatio || 1), px = W * H * dpr * dpr;
    return dpr * clamp(Math.sqrt(820000 / px), 0.4, 1);
  }
  function setRes(k) { resK = k; scale = Math.max(0.36, baseScale() * k); if (sky) sky.size(W, H, scale); sizeStage(); if (tier === 'full') root.setAttribute('data-tier-why', k < 1 ? 'reduced' : 'default'); }
  function openSky() {
    try {
      skyCv = document.createElement('canvas'); $('#gl-slot').appendChild(skyCv);
      sky = new window.SkyGL(skyCv); sky.size(W, H, scale); skyLast = 0;
      sky.onlost = function () { lostAt = performance.now(); skyCv.classList.add('cut'); skyCv.classList.remove('in'); showLite(true); };
    } catch (e) { closeSky(); setTier('lite', 'no-webgl'); }
  }
  function closeSky() { if (sky) sky.free(); if (skyCv) skyCv.remove(); sky = skyCv = null; }
  function showLite(on) { if (on === liteOn) return; liteOn = on; liteBox.classList.toggle('off', !on); dirty = true; }
  function setTier(t, why) {
    var now = performance.now();
    tier = t; root.setAttribute('data-tier', t); if (why) root.setAttribute('data-tier-why', why);
    showLite(true); dirty = true; fxKey = ''; quietAt = -1; fadeEnd = 0;
    if (t === 'full') { if (!sky) { setRes(resK); openSky(); } else skyCv.classList.add('in'); }
    else { if (skyCv) { skyCv.classList.remove('cut', 'in'); fadeEnd = now + 1650; } dropA10(); }
    tierBtn.textContent = t === 'full' ? 'Lighter sky' : 'Full sky';
    stateEl.textContent = t === 'full' ? 'rendered live in WebGL' : why === 'stutter' ? 'drawn the light way, because this device was struggling' : 'drawn the light way, on a small canvas';
    noteEl.textContent = t === 'full' ? 'It reads the actual pixels of the sky behind this block, and tests the faintest text here against the brightest part.' : 'In this lighter version there are no sky pixels to read, so it works from the sky’s palette.';
    perf.hold(now, 1600);
  }
  var perf = new window.Perf({
    scale: setRes, lite: function () { setTier('lite', 'stutter'); }, full: function (k) { resK = k; setTier('full', 'retry'); },
    blocked: function () { return onWalk; }
  });

  // ---------- rail: the evening as a scrollbar ----------
  var rail = $('#rail'), railSun = $('#rail-sun'), TICKS = [], tickOn = -1;
  function buildRail() {
    var h = '';
    [{ t: T[0], l: 'golden hour' }, { t: sunsetT, l: 'sunset' }, { t: E.timeForEl(noon, -3.5), l: 'afterglow' }, { t: E.timeForEl(noon, -6), l: 'blue hour' }, { t: E.timeForEl(noon, -12), l: 'first stars' }].forEach(function (k) {
      var s = scrollFor(k.t);
      h += '<a class="tick" href="#" data-s="' + Math.round(s) + '" style="--f:' + (s / maxScroll).toFixed(4) + '"><span class="tk-l">' + k.l + '</span> <time>' + E.clock(k.t) + '</time></a>';
    });
    $('#rail-ticks').innerHTML = h; tickOn = -1;
    TICKS = $$('.tick').map(function (n) { return { n: n, s: +n.getAttribute('data-s') }; });
  }
  rail.addEventListener('click', function (e) {
    var a = e.target.closest('.tick'); if (!a) return;
    e.preventDefault(); scrollTo({ top: +a.getAttribute('data-s'), behavior: 'smooth' });
  });

  // ---------- frame loop ----------
  var disp = realNow, phase = 'now', t0 = performance.now(), lapseFrom = realNow, lapseDur = 0, sy = 0, lastSy = -1, movedAt = 0, liveAt = 0;
  var lastFrame = 0, dirty = true, lastEl = 999, lastSX = -1, landEl = 999, landSX = -1, landAt = 0, liteEl = 999, liteSX = -1, liteAt = 0, lastClock = '', lastElTxt = '', flashHold = 0, flashSeen = 0, flashOn = false, lastTheme = 999, skyLast = 0;
  var camV = 0, camY = 0, camDrawn = 999, pastOpen = null, sunDown = null, railF = -1, openF = 1;
  var state = { p: null, el: 0 };
  var nowLine = $('#now-line'), clockEl = $('#clock'), elEl = $('#sunel'), thesis = $('#thesis'), flashEl = $('#flash'), bloom = $('#bloom'), openFoot = $('.open-foot'), themeMeta = $('meta[name=theme-color]'), noteEl = $('#agent-note');
  var ease = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  var vars = {};
  function setVar(n, v) { if (vars[n] !== v) { vars[n] = v; root.style.setProperty(n, v); } }
  function angDiff(a, b) { return ((a - b) % 360 + 540) % 360 - 180; }

  function setNowLine() {
    if (phase === 'now') nowLine.textContent = 'Where the sun is over Addis Ababa, right now.';
    else if (phase === 'lapse') nowLine.textContent = 'Now, ' + E.clock(realNow) + (disp > evStart ? '. Back to this evening.' : '. On to this evening.');
    else nowLine.textContent = (liveEvening ? 'It is evening in Addis Ababa right now. ' : 'This evening in Addis Ababa. ') + 'Sunset at ' + E.clock(sunsetT) + '.';
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = lastFrame ? now - lastFrame : 16.7; lastFrame = now;
    // read everything first
    sy = Math.max(0, scrollY); if (sy !== lastSy) { lastSy = sy; movedAt = now; }
    readQuiet();
    perf.tick(dt, now);
    var lite = tier === 'lite', dk = Math.min(dt, 60) / 16.7;
    var target = timeAt(sy), top = runTop - sy;
    if (lift > 0) target += (liftT - target) * lift;
    if (phase === 'now' && now - t0 > 1300) { phase = 'lapse'; lapseFrom = disp; lapseDur = Math.min(4400, 1900 + Math.abs(target - disp) / 3600e3 * 300); t0 = now; setNowLine(); }
    if (phase === 'lapse') {
      var k = Math.min(1, (now - t0) / lapseDur);
      disp = lapseFrom + (target - lapseFrom) * ease(k);
      if (k >= 1) { phase = 'live'; liveAt = now; setNowLine(); }
    } else if (phase === 'live') { var d = target - disp; disp += Math.abs(d) < 800 ? d : d * (1 - Math.pow(0.86, dk)); }
    var moving = phase !== 'live' || now - movedAt < 260 || Math.abs(target - disp) > 1500;
    // camera
    var ct = camAt(sy, lite || a10bad); camV += (ct - camV) * (1 - Math.pow(0.9, dk)); if (Math.abs(ct - camV) < 0.0004) camV = ct; else moving = true;
    camY = Math.round(camV * H * 4) / 4;
    var hyN = hy + camY;
    var sun = E.sunAt(disp), el = sun.el, de = drawnEl(el), R = sunR(el), p = E.palette(el);
    var sunX = W * sxFrac + angDiff(sun.az, azRef) * pxDeg, sunY = hyN - de * pxDeg;
    // the green flash: only the last sliver above the ridge
    var flash = 0, ridgeDeg = 0;
    if (sunX > 0 && sunX < W) {
      ridgeDeg = land.ridgeAt(sunX); var over = de + R - ridgeDeg;
      if (over > -0.03 && over < 0.38) flash = E.smooth(-0.03, 0.05, over) * (1 - E.smooth(0.2, 0.38, over));
    }
    if (flash > 0.35 && phase === 'live') { flashSeen += dt; if (flashSeen > 280) flashHold = now + 3200; } else if (flash === 0) flashSeen = 0;
    state.p = p; state.el = el;
    // thesis and walk progress come from cached positions: no layout reads here
    var q = clamp((sy - thTop) / thH, 0, 1); if (Math.abs(q - thQ) > 0.0005 || (q !== thQ && (q === 0 || q === 1))) { thQ = q; quietAt = -1; thesis.style.setProperty('--q', q.toFixed(4)); }
    agentShade += (agentTo - agentShade) * (1 - Math.pow(0.93, dk)); if (Math.abs(agentTo - agentShade) < 0.003) agentShade = agentTo; else moving = true;

    if (camY !== camDrawn) { camDrawn = camY; var tr = 'translate3d(0,' + camY + 'px,0)'; landBox.style.transform = tr; liteBox.style.transform = tr; }
    if (dirty || Math.abs(el - lastEl) > 0.03 || Math.abs(sunX - lastSX) > 1.5) {
      lastEl = el; lastSX = sunX; needShade = shadeFor(p);
      setVar('--zen', E.css(p.zen)); setVar('--acc', E.css(p.acc)); setVar('--glow1', E.css(p.glow, 0.1)); setVar('--glow3', E.css(p.glow, 0.32)); setVar('--glow6', E.css(p.glow, 0.7)); setVar('--glow', E.css(p.glow));
      setVar('--sunc', E.css(E.lerp(p.sun, [1, 0.985, 0.94], 0.3))); setVar('--near2', E.css(E.lerp(p.near, [0.01, 0.012, 0.03], 0.45)));
      if (sy < VH) setVar('--sx', sunX.toFixed(0) + 'px');
      if (lite) { setVar('--sh', needShade.toFixed(2)); }
      if (themeMeta && Math.abs(el - lastTheme) > 0.5) { lastTheme = el; themeMeta.setAttribute('content', E.toHex(p.zen)); }
    }
    if (dirty || ((Math.abs(el - landEl) > 0.05 || Math.abs(sunX - landSX) > 2) && now - landAt > 32)) { landEl = el; landSX = sunX; landAt = now; land.paint(p, el, sunX); }
    var bl = E.smooth(-1.6, 1.6, el) * 0.5 * Math.min(1, p.glowA) * (1 - E.smooth(6, 14, el)) ;
    bloom.style.opacity = bl.toFixed(3); if (bl > 0.002) bloom.style.transform = 'translate3d(' + sunX.toFixed(1) + 'px,' + (sunY + pxDeg).toFixed(1) + 'px,0) scale(' + (Math.max(W * 0.95, H * 0.9) / 256 * 1.15).toFixed(2) + ',' + (H * 0.92 / 256).toFixed(2) + ')';

    strengths();
    if (liteOn) {
      if (!lsky.done && (lite || now - liveAt > 2500)) { if (lsky.work(lite ? 9 : 4)) { liteEl = 999; } }
      if (dirty || Math.abs(el - liteEl) > (phase === 'lapse' ? 0.6 : 0.06) && now - liteAt > 60 || Math.abs(sunX - liteSX) > 3 && now - liteAt > 60) { liteEl = el; liteSX = sunX; liteAt = now; lsky.paint(p, sunX, de, R); if (lsky.done) $('#lite-clouds').classList.add('in'); }
      sunLite.style.transform = 'translate3d(' + (sunX - R * pxDeg).toFixed(1) + 'px,' + (hy - (de + R * 0.94) * pxDeg).toFixed(1) + 'px,0) scale(' + (R * pxDeg / 100).toFixed(4) + ',' + (R * pxDeg / 100 * 0.94).toFixed(4) + ')';
      sunLite.style.opacity = de < -R - 1 ? 0 : 1; sunLite.classList.toggle('flash', flash > 0.3);
      if (lite) { setVar('--ash', agentShade.toFixed(2)); if (fadeEnd && now > fadeEnd) { closeSky(); fadeEnd = 0; } }
    } else if (!lsky.done && !moving && now - liveAt > 2500 && now - movedAt > 1200) lsky.work(3); // have the light sky ready before it is ever needed
    if (sky && sky.ready() && (moving || flash > 0 || wantLook || now - skyLast > 31 || dirty)) {
      skyLast = now;
      sky.draw({ hy: hyN, pxDeg: pxDeg, sunX: sunX, sunY: sunY, sunEl: de, sunR: R, quiet: QUIET, qs: QS, flash: flash, ridge: ridgeDeg, t: (now / 1000) % 3600, c: (disp - evStart) / 60e3 * 0.021 + now / 1000 * 0.0032, mw: W > 820 ? 0 : 10 }, p);
      if (wantLook && !lite && agentRect) { var ar = agentRect, cb = wantLook; wantLook = null; cb({ src: 'pixels', px: sky.sample(ar.x0, Math.max(ar.y0, 0), Math.min(ar.x1, W), Math.min(ar.y1, hyN - pxDeg * 1.6, H), 7) }); }
      if (!lite && !skyCv.classList.contains('in')) { skyCv.classList.add('in'); perf.hold(now, 1000); fadeEnd = now + 1700; }
      if (!lite && fadeEnd && now > fadeEnd) { fadeEnd = 0; skyCv.classList.remove('cut'); showLite(false); }
    }
    if (sky && sky.failed) { closeSky(); setTier('lite', 'no-webgl'); }
    if (sky && sky.lost && !lite && now - lostAt > 2500 && !document.hidden) { closeSky(); if (skyTries++ < 2) openSky(); else setTier('lite', 'context-lost'); }
    if (wantLook && (lite || !sky || !agentRect)) { var cb2 = wantLook; wantLook = null; cb2({ src: 'palette', px: agentRect ? [E.lerp(E.lerp(E.lerp(p.mid, p.lo, 0.4), p.cl, 0.5 * p.lit1), [0.047, 0.063, 0.165], agentShade)] : [] }); }
    dirty = false;
    drawFx(now, p, el, lite);
    walkFrame(now, dt, top, p, lite, sunX, hyN, moving);
    // clock, rail, header: written only when they change
    var c = E.clock(disp), et = (el >= 0 ? '+' : '\u2212') + Math.abs(el).toFixed(1) + '\u00b0', rf = Math.round(sy / maxScroll * 2000) / 2000;
    if (c !== lastClock) { lastClock = c; clockEl.textContent = c; clockEl.setAttribute('datetime', new Date(disp).toISOString()); }
    if (et !== lastElTxt) { lastElTxt = et; elEl.textContent = et; }
    if (rf !== railF) { railF = rf; railSun.style.transform = 'translateY(calc(var(--rail-h) * ' + rf + '))'; }
    if (el < -0.83 !== sunDown) { sunDown = el < -0.83; railSun.classList.toggle('down', sunDown); }
    var bi = 0; for (var ti = 0; ti < TICKS.length; ti++) if (sy >= TICKS[ti].s - 40) bi = ti;
    if (bi !== tickOn && TICKS.length) { tickOn = bi; TICKS.forEach(function (k, i) { k.n.classList.toggle('on', i === bi); }); }
    if (sy > VH * 0.92 !== pastOpen) { pastOpen = sy > VH * 0.92; root.classList.toggle('past-open', pastOpen); }
    var of = Math.round((1 - E.smooth(VH * 0.1, VH * 0.36, sy)) * 100) / 100; if (of !== openF) { openF = of; openFoot.style.opacity = of; } // the name leaves before it climbs into the bright sky
    if (now < flashHold !== flashOn) { flashOn = now < flashHold; if (flashOn) flashEl.style.transform = 'translate(' + clamp(sunX, 150, W - 150).toFixed(0) + 'px,' + (hyN + pxDeg * 2.6).toFixed(0) + 'px) translateX(-50%)'; flashEl.classList.toggle('on', flashOn); }
  }

  // ---------- the walk round the aircraft ----------
  var run = $('#walk-run'), stage = $('#walk-stage'), a10 = null, a10cv = null, a10bad = false, a10in = 0, a10shown = false, a10Last = 0, a10quiet = 0, allV = 0, walk = null, runTop = 0, runH = 1, look = [0, 7.6], onWalk = false, pinned = false, nearA10 = 0, prepping = false;
  function sizeStage() { if (a10 && a10.ready) a10.size(W, H, Math.min(1.5, window.devicePixelRatio || 1) * (resK < 1 ? (W > 820 ? 0.75 : 0.85) : 1)); }
  function dropA10() { if (a10) a10.free(); if (a10cv) a10cv.remove(); a10 = a10cv = null; a10in = 0; a10shown = false; prepping = false; }
  function noA10() { dropA10(); a10bad = true; root.classList.add('no-a10'); }
  /* everything the aircraft needs is made ahead of time, one small piece per idle moment, ending with one unseen frame */
  function prepare() {
    if (prepping || a10bad || tier !== 'full') return;
    prepping = true;
    a10cv = document.createElement('canvas'); a10cv.id = 'a10-gl'; $('#a10-slot').appendChild(a10cv); a10 = new window.A10GL(a10cv);
    a10.onrestore = function () { a10in = 0; piece(); };
    piece();
  }
  function piece() {
    var me = a10;
    idle(function () {
      if (!me || me !== a10) return;
      perf.hold(performance.now(), 400);
      try { if (me.step()) { sizeStage(); me.draw(scene(performance.now(), 0, E.palette(-6), W * 0.7, hy), rim(E.palette(-6))); perf.hold(performance.now(), 700); return; } } catch (e) { if (window.console) console.warn(e); noA10(); return; }
      piece();
    });
  }
  function rim(p) { return { rim: E.lerp(p.hz, p.glow, 0.5), zen: p.zen, mid: p.mid, acc: p.acc, near: p.near }; }
  function scene(now, fade, p, sunX, hyN, top) {
    var a = walk.angle() * Math.PI / 180, wide = W > 820, t = walk.torch;
    // the walker starts on a rise, comes down to crouch at the nose, and stands up again for the engines
    var eye = 0.82 + 3 * (1 - E.smooth(H * 0.45, -runH * 0.06, top)) + 3.4 * (1 - E.smooth(-runH - H * 0.6, -runH, top)) + 0.95 * E.smooth(2.2, 2.8, t.h) * (1 - E.smooth(12.6, 14, t.y));
    var back = 1 + 0.05 * E.smooth(12.6, 14.2, t.y); // a step back for the fins
    var f = wide ? Math.min(W * 0.52, H * 0.9) : W * 1.04, cx = W * (wide ? 0.63 : 0.52);
    return {
      cam: [13.2 * back * Math.cos(a), eye, 7.8 + 14 * back * Math.sin(a)], look: look, f: f, cx: cx, hy: hyN, hush: wide ? [W * 0.36, H * 0.2] : [W * 0.9, H * 0.17],
      torch: [t.x, t.h, t.y], tr: t.r * 0.8, seen: walk.seen, all: allV, a: walk.walked(), sunX: (sunX - cx) / f, fade: fade,
      lamps: walk.lamps.map(function (l) { return [l.x, l.z, l.on()]; }), t: now / 1000
    };
  }
  function goWalk(q) { scrollTo({ top: runTop + runH * q, behavior: 'smooth' }); }
  function walkFrame(now, dt, top, p, lite, sunX, hyN, moving) {
    nearA10 = E.smooth(H * 0.9, H * 0.45, top) * E.smooth(-runH - H * 0.9, -runH - H * 0.5, top); // the lights in the near ground go out where the aircraft will stand
    var here = top < H * 0.72 && top + runH > -H * 0.8, pin = top <= 3 && top >= -runH - H * 0.06;
    if (pin !== pinned) { pinned = pin; stage.classList.toggle('pinned', pin); quietAt = -1; }
    pinEase += ((pin ? 1 : 0) - pinEase) * (1 - Math.pow(0.92, dt / 16.7));
    if (here !== onWalk) onWalk = here;
    if (!prepping && phase === 'live' && now - liveAt > 1500 && (sy > VH * 0.5 || now - liveAt > 6000)) prepare();
    var show = here && !lite && a10 && a10.ready;
    var near = !lite && a10 && a10.ready && top < H * 2.4 && top + runH > -H * 0.8; // on the page, still empty, a little before it is needed
    if (near !== a10shown && a10cv) { a10shown = near; a10cv.classList.toggle('in', !!near); }
    if (!walk || !here) return;
    walk.update(clamp(-top / runH, 0, 1), Math.min(60, dt));
    allV += ((walk.done() ? 1 : 0) - allV) * (1 - Math.pow(0.97, dt / 16.7));
    if (!show) return;
    if (a10in < 1) a10in = Math.min(1, a10in + dt / 700);
    var t = walk.torch; look[0] += (t.x * 0.22 - look[0]) * 0.06; look[1] += (7.6 + (t.y - 7.6) * 0.26 - look[1]) * 0.06;
    if (moving || walk.moving() || a10in < 1) a10quiet = now;
    if (now - a10quiet > 1500 && now - a10Last < 31) return;
    a10Last = now;
    a10.draw(scene(now, E.smooth(H * 0.46, H * 0.14, top) * E.smooth(-runH - H * 0.6, -runH - H * 0.04, top) * a10in, p, sunX, hyN, top), rim(p));
  }

  // ---------- the little agent, and the sun you can drag back up behind its words ----------
  var lift = 0, liftWant = 0, liftTouched = 0, wantLook = null, slider = $('#lift');
  var agent = new window.PageAgent({ log: $('#log'), items: $$('#loop li'), look: function (cb) { wantLook = cb; }, shade: function () { return agentTo; }, setShade: function (v) { agentTo = v; } });
  slider.addEventListener('input', function () { liftWant = +slider.value / 100; liftTouched = performance.now(); agent.nudge(); liftTick(); });
  ['pointerdown', 'pointerup'].forEach(function (n) { slider.addEventListener(n, function () { liftTouched = performance.now(); slider.held = n === 'pointerdown'; }); });
  addEventListener('pointerup', function () { slider.held = false; });
  var liftRaf = 0, liftPrev = 0;
  function liftTick() { if (!liftRaf) { liftPrev = performance.now(); liftRaf = requestAnimationFrame(liftStep); } }
  function liftStep(now) {
    var dt = Math.min(60, now - liftPrev); liftPrev = now; liftRaf = 0;
    // once the agent is satisfied and the visitor has let go, the sun goes down again by itself
    if (!slider.held && liftWant > 0 && now - liftTouched > 4200 && ((!agent.busy && now - agent.settled > 2600) || !agent.awake)) { liftWant = Math.max(0, liftWant - dt / (agent.awake ? 6500 : 700)); slider.value = Math.round(liftWant * 100); }
    lift += (liftWant - lift) * (1 - Math.pow(0.88, dt / 16.7)); if (Math.abs(liftWant - lift) < 0.002) lift = liftWant;
    if (lift > 0 || liftWant > 0) liftRaf = requestAnimationFrame(liftStep);
  }

  // ---------- the countdown to the real sunset ----------
  var dayEl = $('#next-day'), atEl = $('#tomorrow'), inEl = $('#next-in'), nextT = 0, tickT = 0;
  function countdown() {
    var now = Date.now();
    if (now >= nextT) { // before today's sunset, or after it
      var n = E.eveningNoon(now), s = E.timeForEl(n, -0.833, true); if (now >= s) s = E.timeForEl(n + 86400e3, -0.833, true); nextT = s;
      dayEl.textContent = new Date(s + 3 * 3600e3).getUTCDate() === new Date(now + 3 * 3600e3).getUTCDate() ? 'today' : 'again tomorrow';
      atEl.textContent = E.clock(s); atEl.setAttribute('datetime', new Date(s).toISOString());
    }
    var r = Math.floor((nextT - now) / 1000), h = Math.floor(r / 3600), m = Math.floor(r / 60) % 60, two = function (v) { return (v < 10 ? '0' : '') + v; };
    inEl.textContent = (h ? h + (h === 1 ? ' hour ' : ' hours ') : '') + (h ? two(m) : m) + (m === 1 && !h ? ' minute ' : ' minutes ') + two(r % 60) + ' seconds.';
  }

  // ---------- boot ----------
  function layout() { geometry(); sizeFx(); measure(); setRes(resK); buildRail(); liteEl = 999; dirty = true; perf.hold(performance.now(), 1000); }
  walk = window.Walkround.init($('#a10'), { name: $('#st-name'), text: $('#st-text'), count: $('#st-count'), prev: $('#st-prev'), next: $('#st-next'), go: goWalk });
  layout();
  setTier(tier, null);
  perf.on = !forced; if (tier === 'lite' && !forced) { perf.lite = true; perf.retries.lite = 0; } // chosen from what the device says about itself: leave it
  perf.hold(performance.now(), 1200);
  setNowLine(); countdown();
  requestAnimationFrame(frame);
  var lw = W, lh = H, rt;
  addEventListener('resize', function () {
    clearTimeout(rt); perf.hold(performance.now(), 1200);
    rt = setTimeout(function () { var w = skyBox.clientWidth, h = skyBox.clientHeight; if (w !== lw || Math.abs(h - lh) > 120) { lw = w; lh = h; layout(); } else measure(); }, 150);
  });
  document.addEventListener('visibilitychange', function () { perf.hold(performance.now(), 1200); lastFrame = 0; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); buildRail(); });
  tierBtn.addEventListener('click', function () { perf.on = false; resK = 1; setTier(tier === 'full' ? 'lite' : 'full', 'chosen'); });

  if ('IntersectionObserver' in window) {
    // the watched area is everything above the bar's lower edge: any part of a line up there, and the line goes
    var fade = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('gone', e.isIntersecting); }); }, { rootMargin: '99999px 0px -92% 0px' });
    $$('[data-fade]').forEach(function (n) { fade.observe(n); });
    new IntersectionObserver(function (es) { agent.wake(es[es.length - 1].isIntersecting); if (!agent.awake) agentTo = 0; }, { threshold: 0 }).observe($('.agents-in'));
    new IntersectionObserver(function (es) { clearInterval(tickT); if (es[es.length - 1].isIntersecting) { countdown(); tickT = setInterval(countdown, 1000); } }).observe($('#close'));
  } else { agent.wake(true); setInterval(countdown, 1000); }

  // dragging sideways walks too: it moves the page, so there is only ever one position
  var drag = null;
  stage.addEventListener('pointerdown', function (e) { if (e.target.closest('button,svg') || e.button) return; drag = e.clientX; stage.classList.add('drag'); });
  addEventListener('pointermove', function (e) { if (drag === null) return; var d = e.clientX - drag; drag = e.clientX; scrollBy({ top: d * runH / (W * 1.3), behavior: 'instant' }); });
  ['pointerup', 'pointercancel'].forEach(function (n) { addEventListener(n, function () { drag = null; stage.classList.remove('drag'); }); });
  window.__evening = { state: state, perf: perf, info: function () { return { tier: tier, scale: scale, res: resK, a10: !!(a10 && a10.ready), cam: camV, need: needShade, agent: agentShade, lift: lift, sky: !!sky, lost: sky && sky.lost }; }, gl: function () { return [skyCv, a10cv]; } };
})();
