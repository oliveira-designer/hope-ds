/*! Hope Design System v2.30.1 (@renanmoura/hope-css) · js/sidebar.js */
/* Hope DS: js/sidebar.js
   Progressive behavior for css/components/sidebar.css. Without this file the sidebar still works as plain navigation: every
   submenu stays as the markup sets it, and the links go where they point.
   - Submenu: a .menu__item button with aria-expanded and aria-controls inside [data-sidebar] opens and closes its group
     (the hidden attribute on the group, aria-expanded on the button). A group that holds the aria-current="page" item opens
     on load, so the active path is always visible.
   - Navbar (below 1024px): [data-sidebar-toggle] opens and closes the navigation (.sidebar--open on [data-sidebar]). Escape
     closes and returns the focus to the button, a click outside or on a link closes.
   - Hide and show (from 1024px): [data-sidebar-collapse] and [data-sidebar-show] toggle .sidebar-layout--hidden on the
     .sidebar-layout, keep aria-expanded in step on both buttons and move the focus to the other one. The choice is kept in
     localStorage when the sidebar has data-sidebar-storage="key". */
(function () {
  'use strict';

  var DESKTOP = '(min-width: 1024px)';

  function setGroup(button, open) {
    var group = document.getElementById(button.getAttribute('aria-controls'));
    if (!group) return;
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) group.removeAttribute('hidden'); else group.setAttribute('hidden', '');
  }

  function initSubmenus(sidebar) {
    var buttons = sidebar.querySelectorAll('button.menu__item[aria-controls]');
    Array.prototype.forEach.call(buttons, function (button) {
      var group = document.getElementById(button.getAttribute('aria-controls'));
      if (!group) return;
      var open = button.getAttribute('aria-expanded') === 'true' || !!group.querySelector('[aria-current="page"]');
      setGroup(button, open);
      button.addEventListener('click', function () {
        if (button.getAttribute('aria-disabled') === 'true') return;
        setGroup(button, button.getAttribute('aria-expanded') !== 'true');
      });
    });
  }

  function initNavbar(sidebar) {
    var toggle = sidebar.querySelector('[data-sidebar-toggle]');
    if (!toggle) return;
    var openLabel = toggle.getAttribute('aria-label') || 'Open menu';
    var closeLabel = toggle.getAttribute('data-label-close') || 'Close menu';

    function isOpen() { return sidebar.classList.contains('sidebar--open'); }

    function set(open, returnFocus) {
      sidebar.classList.toggle('sidebar--open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? closeLabel : openLabel);
      if (!open && returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', function () { set(!isOpen(), false); });

    sidebar.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { e.preventDefault(); set(false, true); }
    });

    document.addEventListener('click', function (e) {
      if (isOpen() && !sidebar.contains(e.target)) set(false, false);
    });

    sidebar.addEventListener('click', function (e) {
      if (isOpen() && e.target.closest && e.target.closest('a[href]')) set(false, false);
    });

    // Back to the desktop width: the dropdown state no longer applies.
    if (window.matchMedia) {
      var mq = window.matchMedia(DESKTOP);
      var onChange = function () { if (mq.matches && isOpen()) set(false, false); };
      if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
    }
  }

  function initHide(sidebar) {
    var layout = sidebar.closest('.sidebar-layout');
    var collapse = sidebar.querySelector('[data-sidebar-collapse]');
    var show = layout && layout.querySelector('[data-sidebar-show]');
    if (!layout || !collapse || !show) return;
    var key = sidebar.getAttribute('data-sidebar-storage');

    function set(hidden, moveFocus) {
      layout.classList.toggle('sidebar-layout--hidden', hidden);
      collapse.setAttribute('aria-expanded', hidden ? 'false' : 'true');
      show.setAttribute('aria-expanded', hidden ? 'false' : 'true');
      if (key) { try { localStorage.setItem(key, hidden ? 'hidden' : 'visible'); } catch (err) { /* storage off */ } }
      if (moveFocus) {
        var target = hidden ? show : collapse;
        // The target was visibility: hidden a moment ago; reading its size applies the new styles before the focus moves.
        void target.offsetWidth;
        target.focus();
      }
    }

    var saved = null;
    if (key) { try { saved = localStorage.getItem(key); } catch (err) { /* storage off */ } }
    set(saved === 'hidden' || (saved === null && layout.classList.contains('sidebar-layout--hidden')), false);

    collapse.addEventListener('click', function () { set(true, true); });
    show.addEventListener('click', function () { set(false, true); });
  }

  function init(sidebar) {
    initSubmenus(sidebar);
    initNavbar(sidebar);
    initHide(sidebar);
  }

  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-sidebar]'), init);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
