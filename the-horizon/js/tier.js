/* Decides the starting tier before the first paint. Everyone starts on "full";
   only clear device hints start on "lite". main.js keeps watching frame times
   and can still drop to lite later. ?tier=lite|full forces a tier. */
(function () {
  var d = document.documentElement, tier = 'full', why = 'default';
  var m = /[?&]tier=(full|lite)\b/.exec(location.search);
  var stored = null;
  try { stored = sessionStorage.getItem('hz-tier'); } catch (e) {}
  if (m) { tier = m[1]; why = 'forced'; }
  else if (stored === 'lite' || stored === 'full') { tier = stored; why = 'chosen'; }
  else {
    var n = navigator, c = n.connection || {};
    var cores = n.hardwareConcurrency || 4, mem = n.deviceMemory || 4;
    var small = Math.min(screen.width, screen.height) <= 480;
    if (c.saveData) { tier = 'lite'; why = 'save-data'; }
    else if (mem <= 2 || cores <= 2) { tier = 'lite'; why = 'weak-device'; }
    else if (small && (cores <= 4 || mem <= 3)) { tier = 'lite'; why = 'small-weak-device'; }
  }
  d.setAttribute('data-tier', tier);
  d.setAttribute('data-tier-why', why);
  d.className += ' js';
})();
