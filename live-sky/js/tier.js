/* Runs in <head> before first paint: decides the starting tier.
   full = WebGL sky; lite = CSS sky driven by the same time model.
   ?tier=lite forces lite, ?tier=full forces full and disables auto-downgrade. */
(function () {
  var d = document.documentElement, n = navigator, c = n.connection || {};
  var m = /[?&]tier=(full|lite)\b/.exec(location.search);
  var tier = 'full', why = 'default';
  if (m) { tier = m[1]; why = 'forced'; }
  else {
    var cores = n.hardwareConcurrency || 4, mem = n.deviceMemory || 4;
    var small = Math.min(screen.width, screen.height) < 500;
    if (cores <= 2 || mem <= 2 || c.saveData || /(^|-)2g/.test(c.effectiveType || '') || (small && cores <= 4 && mem <= 3)) {
      tier = 'lite'; why = 'device';
    }
  }
  d.setAttribute('data-tier', tier);
  d.setAttribute('data-tier-why', why);
  d.classList.add('js');
})();
