/*! Hope Design System v2.32.0 (@renanmoura/hope-css) · js/accordion.js */
/* Hope DS: js/accordion.js
   Progressive behavior for css/components/accordion.css. The header is a <button class="accordion__trigger"> with
   aria-expanded and aria-controls; a click, Enter or Space toggles the panel (the native button handles the keys) by setting
   aria-expanded and the hidden attribute. Items open independently. The panel is a region (role="region" plus
   aria-labelledby the trigger) only when the list has 6 items or fewer; with more it loses both, so the landmark list is not
   flooded. Motion (2.31.0): the content is wrapped in .accordion__panel-inner, the hidden attribute is removed and data-open
   ("true" or "false") plus inert drive the open and close animation in css/components/accordion.css (grid row 0fr to 1fr, 250ms). */
(function () {
  'use strict';

  var MAX_REGIONS = 6;

  function init(root) {
    var triggers = Array.prototype.slice.call(root.querySelectorAll('.accordion__trigger'));
    var regions = triggers.length <= MAX_REGIONS;

    triggers.forEach(function (trigger) {
      var panel = document.getElementById(trigger.getAttribute('aria-controls'));
      if (!panel) return;

      if (regions) {
        panel.setAttribute('role', 'region');
        if (trigger.id) panel.setAttribute('aria-labelledby', trigger.id);
      } else {
        panel.removeAttribute('role');
        panel.removeAttribute('aria-labelledby');
      }

      if (!panel.querySelector(':scope > .accordion__panel-inner')) {
        var inner = document.createElement('div');
        inner.className = 'accordion__panel-inner';
        while (panel.firstChild) inner.appendChild(panel.firstChild);
        panel.appendChild(inner);
      }

      function set(open) {
        trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
        panel.setAttribute('data-open', open ? 'true' : 'false');
        panel.inert = !open;
      }

      panel.hidden = false;
      set(trigger.getAttribute('aria-expanded') === 'true');

      trigger.addEventListener('click', function () {
        set(trigger.getAttribute('aria-expanded') !== 'true');
      });
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.accordion'), init);
})();
