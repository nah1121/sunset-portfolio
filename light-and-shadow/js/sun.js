/* The sun: one light source for the whole page.
   Scroll sets the time of evening, the pointer (or phone tilt, or a slow idle drift) sets where the sun stands.
   Publishes window.Sun.state for the WebGL scene, and the same colours as CSS variables for the lite tier. */
(function () {
  'use strict';
  var D = Math.PI / 180;
  var S = window.Sun = {
    state: { az: 0, el: 11 * D, dusk: 0, riseL: 1, riseC: 0, city: 0, line: 0, lit: 0, pal: new Float32Array(27) },
    portrait: false,
    complete: false // the walk round has been finished: the page ends in the morning instead of at dusk
  };

  /* ---------- Addis Ababa, the real sun ---------- */
  var LAT = 9.03, LON = 38.74, TZ = 3;
  function sunTimes(d) {
    var y = d.getUTCFullYear();
    var doy = (Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(y, 0, 0)) / 864e5;
    var g = 2 * Math.PI / 365 * (doy - 1);
    var eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var lat = LAT * D;
    var ha = Math.acos(Math.cos(90.833 * D) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / D;
    var noon = 720 - 4 * LON - eqt + TZ * 60;
    return { rise: noon - 4 * ha, set: noon + 4 * ha };
  }
  function hm(min) {
    min = ((Math.round(min) % 1440) + 1440) % 1440;
    var h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }
  function put(sel, txt) { [].forEach.call(document.querySelectorAll(sel), function (e) { if (e.textContent !== txt) e.textContent = txt; }); }
  function clock() {
    var now = new Date();
    var local = (now.getUTCHours() * 60 + now.getUTCMinutes() + TZ * 60) % 1440;
    var st = sunTimes(new Date(now.getTime() + TZ * 3600e3)), line;
    if (local < st.rise) line = 'The sun rises at ' + hm(st.rise) + '.';
    else if (local < st.set) {
      var left = Math.round(st.set - local);
      line = 'The sun sets at ' + hm(st.set) + (left < 90 ? ', in ' + left + (left === 1 ? ' minute.' : ' minutes.') : '.');
    } else line = 'The sun went down at ' + hm(st.set) + '.';
    put('[data-clock-time]', hm(local));
    put('[data-clock-in]', 'In Addis Ababa it is ' + hm(local) + '.');
    put('[data-clock-line]', line);
  }

  /* ---------- the colours of one evening ----------
     Scene-linear, before tone mapping: sky top, sky middle, horizon, cloud near the sun, cloud away from it,
     cloud shade, sunlight, ground, ambient. Every moment has its own set, both tiers read from here. */
  var PAL = {
    noon:  [.20, .27, .50, .74, .58, .60, 1.40, 1.00, .62, 1.9, 1.35, .85, 1.25, .84, .74, .62, .46, .56, 1.0, .80, .56, .62, .49, .42, .12, .10, .20],
    gold:  [.13, .13, .36, .74, .33, .44, 1.40, .78, .32, 2.0, 1.02, .44, 1.20, .48, .46, .40, .22, .40, 1.0, .66, .36, .58, .40, .33, .10, .072, .19],
    ember: [.10, .06, .25, .72, .23, .27, 1.40, .50, .15, 1.9, .68, .28, 1.05, .30, .34, .30, .12, .28, 1.0, .50, .25, .55, .35, .30, .11, .065, .20],
    rose:  [.075, .055, .25, .50, .14, .38, 1.15, .36, .26, 1.6, .48, .36, .85, .24, .42, .22, .09, .27, 1.0, .42, .27, .52, .34, .32, .10, .07, .22],
    last:  [.040, .040, .17, .27, .085, .29, 1.00, .25, .16, 1.15, .28, .26, .46, .13, .30, .12, .055, .18, 1.0, .33, .20, .48, .32, .32, .08, .065, .19],
    dusk:  [.016, .026, .085, .080, .060, .19, .95, .34, .24, .62, .19, .22, .17, .09, .21, .035, .035, .095, 1.0, .33, .20, .42, .32, .36, .055, .055, .13],
    dawn:  [.17, .23, .44, .66, .46, .52, 1.55, .96, .48, 2.1, 1.30, .72, 1.25, .74, .66, .46, .34, .48, 1.0, .74, .46, .58, .44, .38, .13, .11, .22]
  };

  /* ---------- layout cache (read once per resize, never per frame) ---------- */
  var L = { vh: 800, thesis: 800, bench: 2400, walk: 3600, close: 5000, end: 6000 };
  function measure() {
    var top = function (id) { var e = document.getElementById(id); return e ? e.getBoundingClientRect().top + scrollY : 0; };
    L.vh = innerHeight;
    L.thesis = top('thesis'); L.bench = top('bench'); L.walk = top('walk'); L.close = top('close');
    L.end = document.documentElement.scrollHeight - innerHeight;
    S.portrait = innerWidth / innerHeight < 0.9;
  }

  /* evening timeline, keyed to scroll position. az: where the sun rests when nobody moves it */
  function keys() {
    var v = L.vh;
    var k = [
      { y: 0,                   p: 'gold',  el: 4.9, az: 0.10, dusk: 0.00, rl: 1, rc: 0, city: 0, ln: 0 },
      { y: L.thesis - v * 0.55, p: 'gold',  el: 4.9, az: 0.08, dusk: 0.00, rl: 1, rc: 0, city: 0, ln: 0 },
      { y: L.thesis - v * 0.05, p: 'ember', el: 5.2, az: 0.02, dusk: 0.03, rl: 0, rc: 0.45, city: 0, ln: 0 },
      { y: L.thesis + v * 0.35, p: 'ember', el: 5.0, az: 0.02, dusk: 0.05, rl: 0, rc: 1, city: 0, ln: 0 },
      { y: L.bench - v * 0.95,  p: 'ember', el: 4.2, az: 0.02, dusk: 0.08, rl: 0, rc: 1, city: 0, ln: 0 },
      { y: L.bench - v * 0.25,  p: 'rose',  el: 3.6, az: 0.05, dusk: 0.15, rl: 0, rc: 0, city: 0, ln: 1 },
      { y: L.bench + v * 0.9,   p: 'rose',  el: 3.0, az: 0.05, dusk: 0.24, rl: 0, rc: 0, city: 0, ln: 1 },
      { y: L.walk - v * 1.0,    p: 'last',  el: 1.7, az: 0.12, dusk: 0.42, rl: 0, rc: 0, city: 0.05, ln: 1 },
      { y: L.walk - v * 0.3,    p: 'last',  el: 0.2, az: 0.12, dusk: 0.55, rl: 0, rc: 0, city: 0.25, ln: 1 },
      { y: L.walk + v * 0.2,    p: 'dusk',  el: -1.6, az: 0.12, dusk: 0.80, rl: 0, rc: 0, city: 0.6, ln: 1 }
    ];
    if (S.complete) k.push(
      { y: L.walk + v * 0.5,    p: 'dawn',  el: 3.4, az: 0.17, dusk: 0, rl: 0, rc: 0, city: 0, ln: 1 },
      { y: L.close,             p: 'dawn',  el: 4.0, az: 0.17, dusk: 0, rl: 0, rc: 0, city: 0, ln: 1 },
      { y: L.end + 1,           p: 'dawn',  el: 4.8, az: 0.17, dusk: 0, rl: 0, rc: 0, city: 0, ln: 1 });
    else k.push(
      { y: L.close,             p: 'dusk',  el: -3.4, az: 0.12, dusk: 0.92, rl: 0, rc: 0, city: 1, ln: 1 },
      { y: L.end + 1,           p: 'dusk',  el: -4.2, az: 0.12, dusk: 1.00, rl: 0, rc: 0, city: 1, ln: 1 });
    return k;
  }
  var K = keys(), out = { el: 0, az: 0, dusk: 0, rl: 0, rc: 0, city: 0, ln: 0 };
  function ease(x) { return x * x * (3 - 2 * x); }
  function sample(y) {
    var i = 0;
    while (i < K.length - 2 && y > K[i + 1].y) i++;
    var a = K[i], b = K[i + 1], t = ease(Math.min(1, Math.max(0, (y - a.y) / Math.max(1, b.y - a.y))));
    for (var k in out) out[k] = a[k] + (b[k] - a[k]) * t;
    var A = PAL[a.p], B = PAL[b.p], P = S.state.pal;
    for (var j = 0; j < 27; j++) P[j] = A[j] + (B[j] - A[j]) * t;
    return out;
  }

  /* ---------- input ---------- */
  var px = 0.5, py = 0.5, lastInput = -10, tilt = null, tilt0 = null, now = 0;
  addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    px = e.clientX / innerWidth; py = e.clientY / innerHeight; lastInput = now;
  }, { passive: true });
  addEventListener('touchmove', function (e) {
    var t = e.touches[0]; if (!t || tilt) return;
    px = t.clientX / innerWidth; py = 0.5; lastInput = now;
  }, { passive: true });

  /* Phones: tilting moves the sun. iOS asks for permission, and only inside a tap. */
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var tiltHint;
  function hint(txt) { if (tiltHint) { tiltHint.textContent = txt; tiltHint.hidden = !txt; } }
  function onTilt(e) {
    if (e.gamma == null || e.beta == null) return;
    if (!tilt) { tilt = { x: 0, y: 0 }; tilt0 = e.beta; hint('Tilt the phone to move the sun.'); }
    tilt.x = Math.max(-1, Math.min(1, e.gamma / 32));
    tilt0 += (e.beta - tilt0) * 0.004; // however it is held becomes level again
    tilt.y = Math.max(-1, Math.min(1, (e.beta - tilt0) / 28));
  }
  function initTilt() {
    tiltHint = document.getElementById('hero-tilt');
    if (!coarse || !window.DeviceOrientationEvent) return;
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') { addEventListener('deviceorientation', onTilt, { passive: true }); return; }
    hint('Tap here, then tilt the phone to move the sun.');
    var hero = document.querySelector('.hero');
    hero.addEventListener('click', function ask() {
      hero.removeEventListener('click', ask);
      DeviceOrientationEvent.requestPermission().then(function (r) {
        if (r === 'granted') addEventListener('deviceorientation', onTilt, { passive: true }); else hint('');
      }, function () { hint(''); });
    });
  }

  /* ---------- lite tier colours: the shader's tone curve, applied to a few stops ---------- */
  var stage, lastPal = '';
  function css(r, g, b, m) {
    var o = [r, g, b].map(function (c) { return Math.round(255 * Math.pow(1 - Math.exp(-Math.max(0, c * (m || 1)) * 1.3), 0.92)); });
    return 'rgb(' + o + ')';
  }
  function mix3(P, i, j, t, m) { return css(P[i] + (P[j] - P[i]) * t, P[i + 1] + (P[j + 1] - P[i + 1]) * t, P[i + 2] + (P[j + 2] - P[i + 2]) * t, m); }
  function paintStage(P, day) {
    var key = '';
    for (var i = 0; i < 27; i += 4) key += (P[i] * 60 | 0) + ',';
    if (key === lastPal) return; lastPal = key;
    var st = stage.style;
    st.setProperty('--k0', mix3(P, 0, 3, 0)); st.setProperty('--k1', mix3(P, 0, 3, .45)); st.setProperty('--k2', mix3(P, 3, 6, 0));
    st.setProperty('--k3', mix3(P, 3, 6, .55)); st.setProperty('--k4', mix3(P, 6, 6, 0, 1.05));
    st.setProperty('--hl', mix3(P, 15, 6, .22)); st.setProperty('--hl2', mix3(P, 15, 6, .5));
    var g = function (f, a) { return css(P[21] * (P[18] * f + P[24] * a), P[22] * (P[19] * f + P[25] * a), P[23] * (P[20] * f + P[26] * a)); };
    st.setProperty('--g0', mix3(P, 6, 15, .3, .8)); st.setProperty('--g1', g(day * .95, 1.8 + 1.6 * (1 - day)));
    st.setProperty('--g05', css(P[21] * (P[18] * day * .95 + P[24] * 1.8) + (1 - day) * P[6] * .16, P[22] * (P[19] * day * .95 + P[25] * 1.8) + (1 - day) * P[7] * .16, P[23] * (P[20] * day * .95 + P[26] * 1.8) + (1 - day) * P[8] * .16)); st.setProperty('--g2', g(day * .62, 1.8 + .9 * (1 - day))); st.setProperty('--g3', g(day * .26, 1.5));
    st.setProperty('--gs', css(P[24] * .55, P[25] * .5, P[26] * .62));
  }

  /* ---------- per frame ---------- */
  var az = 0, elOff = 0, ie0 = 0, last = { dusk: 9, rl: 9, rc: 9, day: 9, foot: 9 }, t0 = -1, foot, next, liteLast = null;
  S.begin = function (skip) { if (t0 < 0) t0 = skip ? -100 : now; }; // the scene is on screen: let the evening start
  function set(k, v) { if (v !== last[k]) { last[k] = v; stage.style.setProperty('--' + k, v); } }
  function tick(t, dt) {
    now = t;
    if (t0 < 0 && t0 !== -100 && (!Tier.full() || t > 4)) S.begin();
    var k = sample(scrollY), P = S.portrait;
    var idle = t - lastInput > 2.6, tAz, tOff = 0;
    if (tilt) { tAz = tilt.x * 0.42; tOff = -tilt.y * 3; }
    else if (!idle) { tAz = (px - 0.5) * (P ? 0.7 : 0.95); tOff = (0.5 - py) * 4.4; }
    else tAz = k.az * (P ? 0.4 : 1) + (Math.sin(t * 0.13) * 0.13 + Math.sin(t * 0.057) * 0.08) * (P ? 0.5 : 1);
    if (idle && !tilt) tAz *= ie0; // straight behind the name while it is being read
    var f = 1 - Math.pow(0.04, dt);
    az += (tAz - az) * f; elOff += (tOff - elOff) * f;

    // opening: a high bright sun first, so NAHOM can be read on the ground. It holds, then sinks, and the shadows reach for the visitor
    var since = t0 === -100 ? 99 : t0 < 0 ? 0 : t - t0;
    var ie = Math.min(1, Math.max(0, (since - 2.1) / 5.6)); ie = ie * ie * ie * (ie * (ie * 6 - 15) + 10);
    if (scrollY > L.vh * 0.6) ie = 1;
    ie0 = ie;
    var el = k.el + (k.el > 0 ? elOff * Math.min(1, k.el / 3) * ie : 0);
    el = Math.max(el, k.el > 1 ? 1.6 : -6) + (1 - ie) * (P ? 5.4 : 4.2);
    var s = S.state;
    if (ie < 1) { var N = PAL.noon, m = (1 - ie) * 0.85; for (var j = 0; j < 27; j++) s.pal[j] += (N[j] - s.pal[j]) * m; }
    s.az = az; s.el = el * D; s.dusk = k.dusk; s.riseL = k.rl; s.riseC = k.rc < 0.03 ? 0 : k.rc; s.city = k.city; s.line = k.ln;
    s.lit = Math.min(1, since / 0.9);

    // the hero's words leave before the ground moves under them
    var fo = Math.round(Math.max(0, 1 - scrollY / (L.vh * 0.22)) * 50) / 50;
    if (fo !== last.foot) { last.foot = fo; foot.style.opacity = fo; foot.style.visibility = fo ? '' : 'hidden'; }

    // the last thought appears when the sky it points at is there
    var no = Math.round(Math.min(1, Math.max(0, (scrollY - L.end) / (L.vh * 0.3) + 1.15)) * 50) / 50;
    if (no !== last.next) { last.next = no; next.style.opacity = no; }

    if (Tier.full() && liteLast === null) return; // everything below only feeds the CSS evening
    liteLast = 1;
    var r2 = function (x) { return Math.round(x * 100) / 100; };
    var day = Math.min(1, Math.max(0, (el + 0.6) / 1.6));
    set('dusk', r2(k.dusk)); set('rl', r2(k.rl)); set('rc', r2(k.rc)); set('day', r2(day));
    set('ax', Math.round(az * 200) / 200); // where it stands, in radians from straight ahead
    set('sy', r2(el / 5)); // height of the sun over the horizon, 1 at the resting evening
    paintStage(s.pal, day);
  }

  /* reading light: paragraphs warm up as the light reaches them */
  function lightText() {
    var els = [].slice.call(document.querySelectorAll('[data-light]'));
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('lit'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var t = e.target;
        if (t.hasAttribute('data-light-group')) t.querySelectorAll('[data-light]').forEach(function (c) { c.classList.add('lit'); });
        else t.classList.add('lit');
        io.unobserve(t);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    var seen = [];
    els.forEach(function (e) { var g = e.closest('[data-light-group]') || e; if (seen.indexOf(g) < 0) { seen.push(g); io.observe(g); } });
  }

  function init() {
    stage = document.querySelector('.stage'); foot = document.getElementById('hero-foot'); next = document.querySelector('.close-next');
    S.measure(); clock(); lightText(); initTilt();
    // paint the CSS evening once whatever the tier, so nothing flashes before WebGL is ready
    sample(scrollY); paintStage(S.state.pal, 1);
    setInterval(clock, 20000);
    addEventListener('resize', S.measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(S.measure);
    addEventListener('load', S.measure);
    if (Tier.full()) Tier.onChange(function (tier) { if (tier === 'lite') { liteLast = 1; lastPal = ''; } });
    Tick.add(tick);
  }
  S.measure = function () { measure(); K = keys(); };
  S.finish = function () { S.complete = true; document.documentElement.classList.add('morning'); S.measure(); };
  S.layout = L;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
