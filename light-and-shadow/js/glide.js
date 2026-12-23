/* Smooth scrolling that does not depend on Windows or browser settings.
   When animation effects are off in Windows, browsers jump the page a whole
   notch per wheel click, and everything tied to scrolling jumps with it. Here
   the wheel, the keys and the page's own links set a destination, and the page
   eases to it on a critically damped spring: it speeds up, slows down, never
   overshoots. Fingers keep the phone's own scrolling.
   Loaded before the other scripts, and its frame loop never stops, so each
   frame moves the page first and everything else then draws that position. */
(function () {
  'use strict';
  var WHEEL = 0.2, FINE = 0.07, KEYS = 0.24, TRAVEL = 0.42;    // seconds: how softly each one follows
  var pos = 0, vel = 0, goal = 0, soft = WHEEL, going = false, wrote = 0, last = 0;

  function max() { return Math.max(0, document.documentElement.scrollHeight - window.innerHeight); }
  function clamp(y) { return Math.max(0, Math.min(max(), y)); }
  function stop() { going = false; vel = 0; }

  function aim(y, softness) {
    if (!going) { pos = wrote = window.scrollY; vel = 0; }
    goal = clamp(y); soft = softness; going = true;
  }
  // links, Home and End: the further the trip, the gentler the ride
  function travel(y) { aim(y, TRAVEL + Math.min(0.2, Math.abs(clamp(y) - window.scrollY) / window.innerHeight * 0.06)); }
  function push(d, softness) {
    var from = going ? goal : window.scrollY;
    // turning round answers at once instead of finishing the old way first
    if (going && (goal - pos) * d < 0) { from = pos; vel = 0; }
    aim(from + d, softness);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!going || dt <= 0) return;
    // the scrollbar, a finger or a drag on the page moved it: let that win
    if (Math.abs(window.scrollY - wrote) > 2) { stop(); return; }
    var w = 2 / soft, e = Math.exp(-w * dt), off = pos - goal, k = (vel + w * off) * dt;
    pos = goal + (off + k) * e;
    vel = (vel - w * k) * e;
    if (Math.abs(pos - goal) < 0.4 && Math.abs(vel) < 12) { pos = goal; stop(); }
    window.scrollTo({ top: pos, behavior: 'instant' });
    wrote = window.scrollY;
  }
  requestAnimationFrame(function (now) { last = now; requestAnimationFrame(frame); });

  // something under the pointer that scrolls by itself keeps the wheel
  function ownScroll(n, d) {
    for (; n && n.nodeType === 1 && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
      if (d < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
    }
    return false;
  }
  window.addEventListener('wheel', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    var d = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? window.innerHeight * 0.9 : 1);
    if (!d || ownScroll(e.target, d)) return;
    e.preventDefault();
    // touchpads already send many small steps, so they only need a light touch
    push(d, Math.abs(d) < 40 ? FINE : WHEEL);
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === ' ' && t && t.closest && t.closest('button,a,summary,[role="button"]')) return;
    var page = window.innerHeight * 0.86, d = 0;
    if (e.key === 'ArrowDown') d = 90; else if (e.key === 'ArrowUp') d = -90;
    else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) d = page;
    else if (e.key === 'PageUp' || e.key === ' ') d = -page;
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); travel(e.key === 'Home' ? 0 : max()); return; }
    else return;
    e.preventDefault(); push(d, KEYS);
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var id = a.getAttribute('href').slice(1), n = id && document.getElementById(id);
    if (!n && id !== 'top') return;
    e.preventDefault();
    travel(n ? n.getBoundingClientRect().top + window.scrollY : 0);
  });
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('resize', function () { if (going) goal = clamp(goal); });

  window.Glide = { to: travel, stop: stop };
})();
