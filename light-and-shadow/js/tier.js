/* Adaptive performance tier + the one shared frame loop.
   Runs in <head> so data-tier is set before first paint.
   full: WebGL light, volumetric beams, traced shadows.   lite: the same evening in CSS.
   Measured frame time decides, hints only choose where to start. A drop is not for ever: one retry after a calm spell.
   ?tier=lite or ?tier=full forces a tier (no automatic switching then). */
(function () {
  'use strict';
  var root = document.documentElement;
  var forced = /[?&]tier=(full|lite)\b/.exec(location.search);
  var nav = navigator, why = [];
  var cores = nav.hardwareConcurrency || 4, mem = nav.deviceMemory; // Safari reports no memory: unknown is not weak
  var small = Math.min(screen.width, screen.height) <= 480;
  if ((nav.connection || {}).saveData) why.push('save-data');
  if (cores <= 2 && mem !== undefined) why.push('cores');
  if (mem !== undefined && mem <= (small ? 3 : 2)) why.push('memory');
  root.setAttribute('data-tier', forced ? forced[1] : (why.length ? 'lite' : 'full'));

  var LAST = 3; // quality steps inside the full tier: 0 finest .. 3 cheapest
  var tierFns = [], qualityFns = [], tickFns = [];
  var Tier = window.Tier = {
    forced: !!forced, reasons: why, avg: 16.7, fps: 60, retry: 1,
    quality: small ? (cores <= 4 ? 2 : 1) : 1,
    full: function () { return root.getAttribute('data-tier') === 'full'; },
    get: function () { return root.getAttribute('data-tier'); },
    set: function (tier, reason) {
      if (Tier.get() === tier) return;
      why.push(reason); root.setAttribute('data-tier', tier);
      tierFns.forEach(function (f) { f(tier); });
    },
    /* final: WebGL itself is gone, so there is nothing to come back to */
    drop: function (reason, final) {
      if (final) Tier.retry = 0;
      if (!Tier.full() || (Tier.forced && !final)) return;
      Tier.set('lite', reason);
      slow = calm = 0; cool = clock + 1500;
    },
    onChange: function (f) { tierFns.push(f); },
    onQuality: function (f) { qualityFns.push(f); }
  };
  function quality(n) { Tier.quality = n; slow = calm = 0; cool = clock + 1200; qualityFns.forEach(function (f) { f(n); }); }

  /* Shared loop. Everything animated subscribes here so frame time is measured once. */
  var Tick = window.Tick = {
    add: function (f) { if (tickFns.indexOf(f) < 0) tickFns.push(f); },
    remove: function (f) { var i = tickFns.indexOf(f); if (i >= 0) tickFns.splice(i, 1); }
  };

  var last = 0, born = 0, ema = 16.7, slow = 0, calm = 0, cool = 0, clock = 0, ups = 2, best = 100;
  function judge(d) {
    if (ema > 22) { slow += d; calm = 0; } else slow = Math.max(0, slow - d * 0.5);
    // calm: at this screen's own pace (a 60 Hz screen never shows less than 16.7 ms), with no missed frames
    if (d < Math.max(10, best * 1.35) && ema < 18.5) calm += d; else calm = Math.max(0, calm - d * 6);
    if (Tier.full()) {
      if (slow > [700, 900, 1400, 2000][Tier.quality]) {
        if (Tier.quality < LAST) quality(Tier.quality + 1); else Tier.drop('stutter');
      } else if (Tier.quality > 0 && ups > 0 && calm > (ups === 2 && Tier.quality === 1 && !small ? 1800 : 10000)) {
        ups--; quality(Tier.quality - 1); // time to spare: spend it on a sharper picture
      }
    } else if (Tier.retry > 0 && calm > 10000 && why[why.length - 1] === 'stutter') {
      Tier.retry--; ups = 0; Tier.quality = LAST; Tier.set('full', 'retry'); quality(LAST);
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!born) { born = last = now; }
    var dt = now - last; last = now; clock = now;
    var t = (now - born) / 1000;
    // long gaps (tab switch, sleep) are not stutter; slow-but-running frames are, capped so one hitch can't decide
    if (dt > 0 && dt < 1000 && !document.hidden) {
      var d = Math.min(dt, 250);
      ema += (d - ema) * 0.08;
      if (t > 1 && ema < best) best = ema;
      Tier.avg = ema; Tier.fps = 1000 / ema;
      if (!Tier.forced && t > 0.9 && now > cool) judge(d);
    }
    for (var i = 0; i < tickFns.length; i++) tickFns[i](t, Math.min(dt, 64) / 1000);
  }
  requestAnimationFrame(frame);
})();
