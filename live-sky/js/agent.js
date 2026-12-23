/* The little agent on this page. It does what Nahom's agents do, on a very small scale:
   look at the screen, work out what it sees, decide, act, then look again.
   In the full sky it reads real pixels from behind the words. */
(function () {
  'use strict';
  var E = window.Evening, INK = [0.984, 0.953, 0.918], DIM = 0.88, NEED = 4.5;
  function ratio(px, alpha) { return E.contrast(E.lerp(px, INK, alpha), px); }

  /* o: log, items, look(cb) -> cb({px: [[r,g,b]..], src}), shade(): number, setShade(v) */
  function Agent(o) { this.o = o; this.lines = []; this.step = 0; this.awake = false; this.busy = false; this.timer = 0; this.last = null; this.rounds = 0; this.settled = 0; }
  Agent.prototype.wake = function (on) {
    if (on === this.awake) return; this.awake = on; clearTimeout(this.timer);
    if (on) { this.step = 0; this.busy = true; this.next(500); }
  };
  Agent.prototype.next = function (ms) { var me = this; clearTimeout(this.timer); if (this.awake) this.timer = setTimeout(function () { me.run(); }, ms); };
  Agent.prototype.nudge = function () { if (this.awake && !this.busy) this.next(60); }; // something moved: have a look now
  Agent.prototype.say = function (k, v) {
    this.lines.push('<p><span class="lg-k">' + k + '</span> <span class="lg-v">' + v + '</span></p>'); if (this.lines.length > 6) this.lines.shift(); this.o.log.innerHTML = this.lines.join('');
  };
  Agent.prototype.mark = function (i) { [].forEach.call(this.o.items, function (li, j) { li.classList.toggle('on', j === i); }); };
  Agent.prototype.read = function (cb) {
    this.o.look(function (r) {
      if (!r.px.length) return cb(null);
      var s = r.px.map(function (c) { return { c: c, l: E.lum(c) }; }).sort(function (a, b) { return a.l - b.l; }), hot = s[Math.floor((s.length - 1) * 0.92)].c;
      cb({ hot: hot, dim: ratio(hot, DIM), n: r.px.length, src: r.src });
    });
  };
  Agent.prototype.run = function () {
    var me = this, o = this.o;
    if (!this.busy) { // watching: look, and stay quiet unless something is wrong
      this.mark(0);
      return this.read(function (r) {
        if (r && (r.dim < NEED || (o.shade() > 0.03 && r.dim > 8.5))) { me.busy = true; me.step = 0; me.rounds = 0; me.next(60); } else me.next(900);
      });
    }
    var s = this.step;
    if (s === 0 || s === 4) return this.read(function (r) {
      if (!r) { me.busy = false; return me.next(900); }
      me.last = r; me.mark(s);
      if (s === 0) me.say('screenshot', r.src === 'pixels' ? r.n + ' pixels of sky behind this' : 'lighter sky, reading its palette');
      else {
        var bright = r.dim < NEED, spare = me.changed && r.dim > 8.5 && o.shade() > 0.03;
        me.say('look again', 'dimmest text ' + r.dim.toFixed(1) + ':1' + (bright ? ', still too low' : ', good'));
        if (!bright && !spare) { me.changed = me.busy = false; me.settled = performance.now(); return me.next(1200); }
      }
      me.changed = false; me.step = 1;
      me.next(620);
    });
    this.mark(s);
    if (s === 1) this.say('analyze', 'brightest ' + E.toHex(this.last.hot) + ', text ' + this.last.dim.toFixed(1) + ':1');
    else if (s === 2) {
      this.plan = this.last.dim < NEED ? 'down' : o.shade() > 0.03 && this.last.dim > 8.5 ? 'up' : 'leave';
      this.say('decide', this.plan === 'down' ? 'below 4.5, deepen the shade' : this.plan === 'up' ? 'darker than needed, lift it' : 'readable; leave it alone');
    } else if (s === 3) {
      var was = o.shade(), to = was;
      if (this.plan === 'down') to = Math.min(0.94, was + Math.max(0.12, Math.min(0.34, (5.4 - this.last.dim) * 0.15)));
      if (this.plan === 'up') to = Math.max(0, was - 0.3);
      this.changed = to !== was;
      if (this.changed) { o.setShade(to); this.say('act', 'shade ' + was.toFixed(2) + ' to ' + to.toFixed(2)); }
      else this.say('act', 'nothing to do');
    }
    this.step = s + 1; this.next(s === 3 ? 800 : 620);
  };
  window.PageAgent = Agent;
})();
