/* The night and the morning after. Orion from its real positions (degrees),
   the way it lies when it rises in the east over Addis Ababa on a wide screen,
   upright on a phone; it forms star by star as the page moves. Then the city:
   the Entoto ridge and a few towers people there would know, in the light of
   the sky behind them, with windows that go out as the morning comes. */
(function () {
  'use strict';
  var HZ = window.HZ = window.HZ || {};
  var NS = 'http://www.w3.org/2000/svg';
  // right ascension in degrees, declination, size, colour
  var STARS = [['Rigel', 78.63, -8.2, 1.25, '#cfe0ff'], ['Saiph', 86.94, -9.67, 0.85, '#d9e6ff'], ['Alnitak', 85.19, -1.94, 0.9, '#dbe7ff'], ['Alnilam', 84.05, -1.2, 0.95, '#dbe7ff'],
    ['Mintaka', 83.0, -0.3, 0.85, '#dbe7ff'], ['Bellatrix', 81.28, 6.35, 0.95, '#d6e3ff'], ['Betelgeuse', 88.79, 7.41, 1.3, '#ffb27a']];
  var FAINT = [[83.78, 9.93, 2.1], [83.82, -5.39, 1.8], [83.86, -5.91, 1.5], [83.76, -4.84, 1.2], [72.46, 6.96, 1.7], [72.8, 5.6, 1.5], [73.56, 2.44, 1.4], [72.65, 8.9, 1.3], [73.72, 10.15, 1.2], [74.64, 1.71, 1.1], [90.6, 9.65, 1.3], [91.89, 14.77, 1.2], [81.12, -2.4, 1.1], [84.69, -2.6, 1.2]];
  // each line appears with the later of its two stars
  var LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6], [6, 2]];
  var box, svg, btns = [], lines = [], items, W = 1, pinned = -1, shownIdx = -2, lastX = -1;

  HZ.nightInit = function () {
    box = document.getElementById('orion'); items = document.querySelectorAll('#facts li');
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); box.appendChild(svg);
    LINKS.forEach(function () { var l = document.createElementNS(NS, 'line'); l.setAttribute('pathLength', 1); svg.appendChild(l); lines.push(l); });
    FAINT.forEach(function (f) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', f[2] * 0.62); svg.appendChild(c); });
    STARS.forEach(function (s, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'star';
      b.setAttribute('aria-label', s[0] + ': ' + items[i].textContent.replace(/\s+/g, ' ').trim());
      b.style.setProperty('--c', s[4]); b.style.setProperty('--k', s[3]); b.innerHTML = '<i></i>';
      function on() { pinned = i; mark(); } function off() { pinned = -1; mark(); }
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') on(); }); b.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') off(); });
      b.addEventListener('focus', on); b.addEventListener('blur', off); b.addEventListener('click', on);
      box.appendChild(b); btns.push(b);
      var n = document.createElement('i'); n.className = 'star-name'; n.textContent = s[0]; items[i].insertBefore(n, items[i].firstChild);
    });
  };
  HZ.nightResize = function (vw, vh, hz, phone) {
    W = vw;
    var k = phone ? Math.min(vw * 0.86 / 13.5, vh * 0.315 / 17.2) : Math.min(vw * 0.5 / 18, (hz - vh * 0.2) / 11.5), cx = phone ? vw * 0.5 : vw * 0.66, cy = phone ? vh * 0.448 : hz * 0.44;
    function at(ra, de) { return phone ? [cx - (ra - 83.4) * k, cy - (de + 1.1) * k] : [cx - (de + 1.1) * k, cy + (ra - 83.4) * k]; }
    svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
    var P = STARS.map(function (s, i) { var p = at(s[1], s[2]); btns[i].style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)'; return p; });
    LINKS.forEach(function (l, i) {
      var a = P[Math.min(l[0], l[1])], b = P[Math.max(l[0], l[1])], d = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.min(13, d * 0.2) / d;
      [['x1', a[0] + (b[0] - a[0]) * g], ['y1', a[1] + (b[1] - a[1]) * g], ['x2', b[0] - (b[0] - a[0]) * g], ['y2', b[1] - (b[1] - a[1]) * g]].forEach(function (q) { lines[i].setAttribute(q[0], q[1].toFixed(1)); });
    });
    svg.querySelectorAll('circle').forEach(function (c, i) { var p = at(FAINT[i][0], FAINT[i][1]); c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)); c.style.display = phone && p[1] < vh * 0.28 ? 'none' : ''; });
    lastX = -1;
  };
  var cur = 0;
  function mark() {
    var i = pinned >= 0 ? pinned : cur;
    if (i === shownIdx) return; shownIdx = i;
    items.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    btns.forEach(function (b, k) { b.classList.toggle('on', k === i); });
    LINKS.forEach(function (l, k) { lines[k].classList.toggle('on', l[0] === i || l[1] === i); });
  }
  // x: 0..8, one unit per star
  HZ.nightUpdate = function (x) {
    x = Math.round(x * 100) / 100; if (x === lastX) return; lastX = x;
    btns.forEach(function (b, i) { b.style.setProperty('--on', Math.min(1, Math.max(0, (x - i + 0.12) * 4)).toFixed(2)); });
    LINKS.forEach(function (l, i) { var t = Math.min(1, Math.max(0, (x - Math.max(l[0], l[1]) + 0.1) * 2)); lines[i].style.strokeDashoffset = (1 - t).toFixed(3); lines[i].style.visibility = t > 0 ? 'visible' : 'hidden'; });
    svg.classList.toggle('whole', x > 6.7);
    cur = Math.max(0, Math.min(7, Math.floor(x + 0.12))); mark();
  };

  /* ---------- the city ---------- */
  var sk, mir, H = 1, lastRise = -1, seed = 1, lastKey = '';
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function f(v) { return Math.round(v * 10) / 10; }
  HZ.cityResize = function (w, vh, phone, gapX) {
    sk = document.getElementById('skyline'); mir = document.getElementById('skyline-mirror');
    H = Math.round(phone ? vh * 0.2 : Math.min(vh * 0.27, w * 0.24)); seed = 4711;
    function gap(x, r) { return 1 - Math.exp(-Math.pow((x - gapX) / (w * r), 2)); }
    function ridge(base, amp, waves, r, deep) {
      var d = 'M0 ' + H;
      for (var i = 0; i <= 120; i++) {
        var u = i / 120, y = base; waves.forEach(function (q) { y += q[0] * Math.sin(u * q[1] + q[2]); });
        d += 'L' + f(u * w) + ' ' + f(H - Math.max(0.015, y * amp * (1 - deep * (1 - gap(u * w, r)))) * H);
      }
      return d + 'L' + w + ' ' + H + 'Z';
    }
    // Entoto: one long, even ridge with eucalyptus along the top, and lower hills in front
    var far = ridge(0.5, 1, [[0.11, 4.1, 0.6], [0.05, 9.7, 2], [0.018, 31, 1], [0.008, 83, 0], [0.006, 171, 0]], 0.12, 0.9);
    var near = ridge(0.25, 1, [[0.07, 5.3, 2.4], [0.035, 13, 1], [0.012, 47, 0], [0.008, 139, 0]], 0.1, 0.85);
    var back = '', front = '', lit = ['', '', '', ''], x;
    function win(X, Y, W, Ht, p) {
      var cw = phone ? 4.6 : 6.4, ch = phone ? 6 : 8;
      for (var b = Y + 5; b < H - 5; b += ch) for (var a = X + 3; a < X + W - 4; a += cw) if (rnd() < p) { var n = Math.floor(rnd() * 4); lit[n] += 'M' + f(a) + ' ' + f(b) + 'h' + (phone ? 1.6 : 2.4) + 'v' + (phone ? 2.2 : 3) + 'h-' + (phone ? 1.6 : 2.4) + 'z'; }
      void Ht;
    }
    function box(X, Y, W) { edge(X, Y, W); return 'M' + f(X) + ' ' + H + 'V' + f(Y) + 'h' + f(W) + 'V' + H + 'z'; }
    var s = phone ? 0.62 : 1, rims = ['', '', '', ''], clear = w * (phone ? 0.085 : 0.05);
    // the side of each building that faces the coming sun catches it, less with distance
    function edge(X, Y, W) { if (!rims) return; var fx = X + W < gapX ? X + W - 0.6 : X > gapX ? X + 0.6 : null; if (fx === null) return; var n = Math.floor(Math.abs(fx - gapX) / w * 9); if (n < 4) rims[n] += 'M' + f(fx) + ' ' + f(Y) + 'V' + H + 'M' + f(X) + ' ' + f(Y + 0.5) + 'h' + f(W); }
    for (x = -10; x < w; x += 0) {                      // the haze-blue middle distance
      var bw = (14 + rnd() * 30) * s, cl = Math.exp(-Math.pow((x / w - 0.56) * 4, 2)) + 0.6 * Math.exp(-Math.pow((x / w - 0.93) * 7, 2)) + 0.12;
      var bh = H * (0.05 + 0.34 * cl * rnd()); if (x + bw < gapX - clear || x > gapX + clear) { var keepR = rims; rims = null; back += box(x, H - bh - 4, bw); if (bh > H * 0.16 && rnd() > 0.5) back += box(x + bw * 0.22, H - bh - 4 - H * 0.03, bw * 0.5); rims = keepR; } x += bw + rnd() * 16 * s;
    }
    for (x = -6; x < w; x += 0) {                       // the near city: low, uneven, a water tank here and there
      var nw = (18 + rnd() * 44) * s, c2 = 0.35 * Math.exp(-Math.pow((x / w - 0.55) * 5, 2)) + 0.25 * Math.exp(-Math.pow((x / w - 0.95) * 8, 2)), hh = H * (0.045 + (0.07 + c2) * rnd()) * (0.35 + 0.65 * gap(x, 0.06));
      if ((x + nw < gapX - clear || x > gapX + clear) && (x + nw < w * (phone ? 0.5 : 0.565) - 2 || x > w * (phone ? 0.5 : 0.565) + H * 0.12)) {
        front += box(x, H - hh, nw); var top = rnd();
        if (top > 0.72) front += box(x + nw * 0.3, H - hh - 6 * s, 6 * s); else if (top < 0.3 && hh > H * 0.09) front += box(x + nw * 0.18, H - hh - H * 0.028, nw * 0.6);
        win(x, H - hh, nw, hh, 0.13);
      } x += nw + (rnd() < 0.3 ? rnd() * 22 * s : 1);
    }
    // the bank headquarters: the tallest tower in the country, a tapering blade with a slanted crown
    var tx = w * (phone ? 0.5 : 0.565), tw = H * 0.125, ty = H * 0.05;
    front += 'M' + f(tx) + ' ' + H + 'C' + f(tx + 1) + ' ' + f(H * 0.6) + ' ' + f(tx + tw * 0.1) + ' ' + f(H * 0.3) + ' ' + f(tx + tw * 0.2) + ' ' + f(ty + H * 0.1) + 'L' + f(tx + tw * 0.72) + ' ' + f(ty) + 'C' + f(tx + tw * 0.86) + ' ' + f(H * 0.3) + ' ' + f(tx + tw) + ' ' + f(H * 0.6) + ' ' + f(tx + tw) + ' ' + H + 'z';
    front += 'M' + f(tx + tw * 1.15) + ' ' + H + 'v' + f(-H * 0.09) + 'q' + f(tw * 0.55) + ' ' + f(-H * 0.075) + ' ' + f(tw * 1.1) + ' 0v' + f(H * 0.09) + 'z';
    win(tx + tw * 0.2, H * 0.2, tw * 0.62, 0, 0.26);
    // the African Union: a slim curved slab beside the low dome of the hall
    var ax = w * (phone ? 0.86 : 0.885), aw = H * 0.1;
    front += 'M' + f(ax) + ' ' + H + 'V' + f(H * 0.5) + 'q' + f(aw * 0.45) + ' ' + f(-H * 0.045) + ' ' + f(aw) + ' ' + f(-H * 0.01) + 'V' + H + 'z';
    if (!phone) front += 'M' + f(ax - aw * 2.5) + ' ' + H + 'v' + f(-H * 0.05) + 'c' + f(aw * 0.3) + ' ' + f(-H * 0.14) + ' ' + f(aw * 1.9) + ' ' + f(-H * 0.14) + ' ' + f(aw * 2.2) + ' 0v' + f(H * 0.05) + 'z';
    win(ax, H * 0.52, aw, 0, 0.26);
    // the Tiglachin column with its star
    var ox = w * (phone ? 0.3 : 0.455), oy = H * 0.56;
    front += 'M' + f(ox) + ' ' + H + 'L' + f(ox + 1.6) + ' ' + f(oy) + 'h2.6L' + f(ox + 5.8) + ' ' + H + 'z';
    for (var q = 0, st = ''; q < 10; q++) { var r = q % 2 ? 2 : 4.8, an = -Math.PI / 2 + q * Math.PI / 5; st += (q ? 'L' : 'M') + f(ox + 2.9 + Math.cos(an) * r) + ' ' + f(oy - 4.6 + Math.sin(an) * r); }
    front += st + 'z';

    function lg(id, a, b, o) { return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="' + f(H * o) + '" x2="0" y2="' + H + '"><stop offset="0" style="stop-color:var(' + a + ')"/><stop offset="1" style="stop-color:var(' + b + ')"/></linearGradient>'; }
    sk.setAttribute('viewBox', '0 0 ' + w + ' ' + H); sk.style.height = H + 'px';
    sk.innerHTML = '<defs>' + lg('sk0', '--k0', '--k0b', 0.25) + lg('sk1', '--k1', '--k1b', 0.5) + lg('sk2', '--k2', '--k2b', 0.45) + lg('sk3', '--k3', '--k3b', 0.1) + '<radialGradient id="skg" gradientUnits="userSpaceOnUse" cx="' + f(gapX) + '" cy="' + H + '" r="' + f(w * (phone ? 0.6 : 0.34)) + '"><stop offset="0" stop-color="#ffdf9c" stop-opacity=".95"/><stop offset=".22" stop-color="#ffb469" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a55" stop-opacity="0"/></radialGradient></defs><g id="sk-all"><path fill="url(#sk0)" d="' + far + '"/><path fill="url(#sk1)" d="' + near + '"/><path fill="url(#sk2)" d="' + back + '"/><path fill="url(#sk3)" d="' + front + '"/>' + rims.map(function (d, i) { return '<path class="re" stroke-opacity="' + [0.95, 0.6, 0.36, 0.18][i] + '" d="' + d + '"/>'; }).join('') + '<path class="sg" fill="url(#skg)" d="' + near + front + back + '"/>' +
      lit.map(function (d, i) { return '<path class="wl" fill="' + ['#ffd28a', '#ffc077', '#ffe0ac', '#ffb56b'][i] + '" d="' + d + '"/>'; }).join('') + '</g>';
    mir.setAttribute('viewBox', '0 0 ' + w + ' ' + H); mir.style.height = Math.round(H * 0.72) + 'px';
    mir.innerHTML = '<use href="#sk-all" transform="translate(0 ' + H + ') scale(1 -1)"/>';
    HZ.cityH = H; lastRise = -1; lastKey = '';
  };
  function mx(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  HZ.cityUpdate = function (rise, dawn, hz, pal) {
    var show = rise > 0.002;
    sk.style.visibility = mir.style.visibility = show ? 'visible' : 'hidden';
    if (!show) return;
    sk.style.transform = 'translate3d(0,' + (hz - H + (1 - rise) * H).toFixed(1) + 'px,0)';
    if (rise !== lastRise) { lastRise = rise; sk.style.clipPath = 'inset(0 0 ' + ((1 - rise) * H).toFixed(1) + 'px 0)'; mir.style.transform = 'translate3d(0,' + (-(1 - rise) * H * 0.72).toFixed(1) + 'px,0)'; }
    var key = dawn.toFixed(2) + pal.hz[0].toFixed(2); if (key === lastKey) return; lastKey = key;
    // distance: the farther a layer, the more of the sky it takes on; the foot of each one sits in haze
    var ink = mx(pal.sea, [0.02, 0.03, 0.06], 0.5);
    [[0.50, 0.70, pal.up], [0.34, 0.50, pal.zen], [0.22, 0.42, pal.zen], [0.02, 0.20, pal.zen]].forEach(function (l, i) {
      sk.style.setProperty('--k' + i, HZ.rgb(mx(ink, l[2], l[0]))); sk.style.setProperty('--k' + i + 'b', HZ.rgb(mx(ink, mx(pal.hz, pal.low, 0.4), l[1])));
    });
    var gl = Math.min(1, Math.max(0, (dawn - 0.35) / 0.6)); sk.style.setProperty('--sg', gl.toFixed(2));
    sk.querySelectorAll('.wl').forEach(function (p, i) { p.style.opacity = (0.85 * Math.min(1, Math.max(0, (0.42 + i * 0.13 - dawn) * 6))).toFixed(2); });
  };
})();
