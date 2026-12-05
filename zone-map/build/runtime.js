(function () {
  'use strict';
  var paper = document.getElementById('paper');
  var map = document.getElementById('map');
  if (!paper || !map) return;

  // Layer toggles: each button flips a hide-* class on the paper.
  [['tLabels', 'hide-labels'], ['tGrid', 'hide-grid'], ['tOwners', 'hide-owners']].forEach(function (pair) {
    var btn = document.getElementById(pair[0]);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      paper.classList.toggle(pair[1], !on);
    });
  });

  // Zoom: scales the SVG width inside the scrolling paper. 100% is the default (at least 1000px wide);
  // Fit shrinks or grows the map to exactly the paper's width.
  var MIN_W = 1000, STEPS = [0.5, 0.75, 1, 1.5, 2, 3], zoom = 1, fitted = false;
  var zIn = document.getElementById('zIn'), zOut = document.getElementById('zOut');
  var zFit = document.getElementById('zFit'), zPct = document.getElementById('zPct');

  function innerWidth() {
    var w = paper.clientWidth - 24; // minus padding
    return w > 0 ? w : MIN_W;
  }
  function baseWidth() { return Math.max(MIN_W, innerWidth()); }
  function apply(keepCentre) {
    var oldW = map.getBoundingClientRect().width || baseWidth();
    var cx = (paper.scrollLeft + paper.clientWidth / 2) / oldW;
    var cy = (paper.scrollTop + paper.clientHeight / 2) / oldW;
    var w = fitted ? innerWidth() : Math.round(baseWidth() * zoom);
    map.style.minWidth = '0';
    map.style.width = w + 'px';
    if (keepCentre) {
      paper.scrollLeft = cx * w - paper.clientWidth / 2;
      paper.scrollTop = cy * w - paper.clientHeight / 2;
    }
    if (zPct) zPct.textContent = fitted ? 'Fit' : Math.round(zoom * 100) + '%';
    if (zIn) zIn.disabled = !fitted && zoom >= STEPS[STEPS.length - 1];
    if (zOut) zOut.disabled = !fitted && zoom <= STEPS[0];
  }
  function step(dir) {
    if (fitted) { zoom = innerWidth() / baseWidth(); fitted = false; }
    var i, next = zoom;
    if (dir > 0) { for (i = 0; i < STEPS.length; i++) if (STEPS[i] > zoom + 0.001) { next = STEPS[i]; break; } }
    else { for (i = STEPS.length - 1; i >= 0; i--) if (STEPS[i] < zoom - 0.001) { next = STEPS[i]; break; } }
    zoom = next;
    apply(true);
  }
  if (zIn) zIn.addEventListener('click', function () { step(1); });
  if (zOut) zOut.addEventListener('click', function () { step(-1); });
  if (zFit) zFit.addEventListener('click', function () { fitted = true; apply(false); });
  window.addEventListener('resize', function () { if (fitted || zoom !== 1) apply(false); });
})();
