/*! Hope Design System v2.34.0 (@renanmoura/hope-css) · js/action-bar.js */
/* Hope DS: js/action-bar.js
   Progressive behavior for css/components/action-bar.css. For each [data-action-bar] that is fixed, it publishes the space the
   bar takes at the bottom of the viewport as --action-bar-height on <html> (height plus its distance from the edge), so
   .action-bar-space can reserve it. A group with .action-bar__actions--scroll starts at its end, where the main action is.
   Without this script the bar still works; only the reserved space is missing. */
(function () {
  'use strict';

  var bar = document.querySelector('[data-action-bar]:not(.action-bar--static)');
  Array.prototype.forEach.call(document.querySelectorAll('[data-action-bar] .action-bar__actions--scroll'), function (group) {
    group.scrollLeft = group.scrollWidth;
  });
  if (!bar) return;

  function publish() {
    var bottom = parseFloat(getComputedStyle(bar).bottom) || 0;
    document.documentElement.style.setProperty('--action-bar-height', (bar.offsetHeight + bottom) + 'px');
  }

  publish();
  if (window.ResizeObserver) new ResizeObserver(publish).observe(bar);
  window.addEventListener('resize', publish);
})();
