/* Watches frame times and decides, slowly, what this device can carry.
   Judged on the median and on the share of slow frames, never the mean, so one long
   stall counts as one frame. Steps: full resolution, two lower resolutions, then the light sky. */
(function () {
  'use strict';
  var WIN = 60, STEPS = [1, 0.72, 0.52];
  function Perf(o) { // o.scale(k), o.lite(), o.full(), o.blocked() -> true while the tier must not change
    this.o = o; this.buf = []; this.level = 0; this.lite = false; this.bad = 0; this.good = 0; this.until = 0; this.retries = { res: 1, lite: 1 }; this.on = true; this.log = []; this.pending = null; this.capped = false;
  }
  Perf.prototype.hold = function (now, ms) { this.until = Math.max(this.until, now + ms); this.buf.length = 0; };
  Perf.prototype.note = function (s) { this.log.push(Math.round(performance.now()) + ' ' + s); if (this.log.length > 30) this.log.shift(); document.documentElement.setAttribute('data-perf', s); };
  Perf.prototype.tick = function (dt, now) {
    if (!this.on || document.hidden) return;
    if (this.pending && !this.o.blocked()) { var f = this.pending; this.pending = null; f.call(this); this.hold(now, 1500); return; }
    if (now < this.until || dt > 400) return;
    this.buf.push(dt);
    if (this.buf.length < WIN) return;
    var b = this.buf.slice().sort(function (x, y) { return x - y; }), med = b[WIN >> 1], slow = 0, steady = 0, i, span = 0;
    for (i = 0; i < WIN; i++) { span += b[i]; if (b[i] > 28) slow++; if (Math.abs(b[i] - med) < 3) steady++; }
    this.buf.length = 0; this.median = med;
    var isBad = med > 22 || slow / WIN > 0.35;
    if (isBad && this.capped && med < 36 && steady / WIN > 0.85) isBad = false;
    if (!isBad) { this.bad = 0; this.good += span; if (this.good > 10000 && (this.lite ? this.retries.lite : this.level && this.retries.res)) this.raise(); return; }
    this.good = 0; this.bad++;
    if (this.lite) return;
    if (this.level < STEPS.length - 1) {
      if (this.bad >= 2) { this.level = med > 60 ? STEPS.length - 1 : this.level + 1; this.bad = 0; this.o.scale(STEPS[this.level]); this.note('resolution ' + STEPS[this.level] + ', median ' + med.toFixed(1)); this.hold(now, 900); }
    } else if (this.bad >= 3) {
      // a steady 30 a second that ignores resolution is a capped display (battery saver), not a struggling one
      if (med > 31 && med < 36 && steady / WIN > 0.85) { this.capped = true; this.bad = 0; this.note('display capped near 30'); return; }
      this.bad = 0; this.pending = function () { this.lite = true; this.note('light sky, median ' + med.toFixed(1)); this.o.lite(); };
    }
  };
  Perf.prototype.raise = function () {
    this.good = 0; this.retries[this.lite ? 'lite' : 'res']--;
    if (this.lite) this.pending = function () { this.lite = false; this.level = 1; this.o.full(STEPS[1]); this.note('trying the full sky again'); };
    else { this.level = 0; this.o.scale(1); this.note('back to full resolution'); }
  };
  Perf.prototype.reset = function (lite) { this.lite = lite; this.level = 0; this.bad = this.good = 0; this.pending = null; };
  window.Perf = Perf;
})();
