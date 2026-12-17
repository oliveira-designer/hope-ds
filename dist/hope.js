/*! Hope Design System v2.33.1 (@renanmoura/hope-css) · hope.js */
/* ===== js/position.js ===== */
/* Hope DS: js/position.js
   One small positioner shared by the Menu, the Popover, the Breadcrumb Ellipsis panel and (in the docs demos) the Tooltip. It places an
   absolutely positioned panel next to its trigger, flips it to the opposite side when the preferred side does not fit in the viewport,
   and keeps it inside the viewport on the cross axis. It does not use CSS anchor positioning or the Popover API: the panel stays in the
   normal layering, so the --z-* scale holds (a panel never covers a Toast). It adds no animation.

   API (window.HopePosition):
     HopePosition.compute(panelSize, triggerRect, opts, bounds)    pure: { left, top, placement, align } in viewport coordinates;
                                                                  bounds is { left, top, width, height } (left and top default to 0)
     HopePosition.place(panel, trigger, defaults)                  measures and sets left and top once; returns the placement used
     HopePosition.watch(panel, trigger, defaults)                  place() now, again on resize and on a scroll of any ancestor; returns stop()
   The placement comes from the panel: data-placement="top|bottom|left|right" and data-align="start|center|end" (the names of the Figma
   Tooltip placements). "defaults" ({ placement, align }) fills in what the panel does not say: Popover, Menu and the Breadcrumb panel
   use bottom + start; the Tooltip uses top + center. The Tooltip classes tooltip--top|bottom|left|right follow the side in use, so
   the arrow keeps pointing at the trigger after a flip, and the custom property --tooltip-arrow-offset moves it along the bubble so
   it keeps pointing at the center of the trigger after a shift (clamped clear of the rounded corners).

   Clipping container (option clip: true in "defaults", passed by the Tooltip only): the bounds are the viewport intersected with the
   padding box of every ancestor that clips the panel (computed overflow, overflow-x or overflow-y other than visible), so the flip and
   the shift keep the bubble inside the nearest container that would cut it, attached to its trigger. The ancestors that clip are the
   ones in the containing block chain of the panel: from the panel, an absolutely positioned element goes to its offset parent, any
   other one to its parent, a fixed one stops the walk; <body> and <html> are left to the viewport. The same margin is kept from the
   edge of that container. Menu, Popover and the Breadcrumb panel do not pass the option and keep the viewport as their only bounds.

   Rules (the same on every component):
     - the offset between trigger and panel is --space-2 and the margin kept from the bounds is --space-4 (read from the tokens);
     - if the preferred side does not fit and the opposite side does, flip; if neither fits, keep the side with more room;
     - on the cross axis the alignment flips (start to end) when that makes it fit, otherwise the panel is shifted to stay inside;
     - the panel is placed relative to its offset parent, so it scrolls with the page like any in-flow panel;
     - the focus is never moved here.
   The panel needs position: absolute (or fixed) in CSS and must not be hidden when place() runs. Declarative use: a visible panel with
   data-anchor="<trigger id>" and data-placement is placed and watched on load (the Tooltip demos). */
(function () {
  'use strict';

  var OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  var SIDES = ['top', 'bottom', 'left', 'right'];
  var ALIGNS = ['start', 'center', 'end'];

  function token(name) {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
    return isNaN(v) ? 0 : v;
  }

  // The main-axis side and the cross-axis alignment, without touching the DOM.
  function compute(size, t, opts, vp) {
    var w = size.width;
    var h = size.height;
    var offset = opts.offset;
    var margin = opts.margin;
    var side = opts.placement;

    // Free room beyond the trigger on a side, after the offset and the viewport margin.
    var vl = vp.left || 0;
    var vt = vp.top || 0;
    function room(s) {
      if (s === 'bottom') return vt + vp.height - t.bottom - margin - offset;
      if (s === 'top') return t.top - vt - margin - offset;
      if (s === 'right') return vl + vp.width - t.right - margin - offset;
      return t.left - vl - margin - offset;
    }
    function need(s) { return s === 'top' || s === 'bottom' ? h : w; }
    function fits(s) { return room(s) >= need(s); }

    if (!fits(side)) {
      var opp = OPPOSITE[side];
      if (fits(opp) || room(opp) > room(side)) side = opp;
    }

    var left;
    var top;
    var vertical = side === 'top' || side === 'bottom';
    // Cross axis: x for top and bottom, y for left and right.
    var size2 = vertical ? w : h;
    var a0 = vertical ? t.left : t.top;
    var a1 = vertical ? t.right : t.bottom;
    var min = (vertical ? vl : vt) + margin;
    var max = (vertical ? vl + vp.width : vt + vp.height) - margin;
    function pos(al) {
      if (al === 'end') return a1 - size2;
      if (al === 'center') return a0 + (a1 - a0 - size2) / 2;
      return a0;
    }
    function inside(p) { return p >= min && p + size2 <= max; }
    var align = opts.align;
    var p = pos(align);
    if (!inside(p)) {
      var other = align === 'start' ? 'end' : align === 'end' ? 'start' : null;
      if (other && inside(pos(other))) { align = other; p = pos(align); }
      else p = Math.max(min, Math.min(p, max - size2));
    }
    if (vertical) {
      left = p;
      top = side === 'bottom' ? t.bottom + offset : t.top - offset - h;
    } else {
      top = p;
      left = side === 'right' ? t.right + offset : t.left - offset - w;
    }
    return { left: left, top: top, placement: side, align: align };
  }

  // Where the offset parent's padding box starts, in viewport coordinates (the panel's left and top are relative to it).
  function originOf(panel) {
    if (getComputedStyle(panel).position === 'fixed') return { x: 0, y: 0 };
    var op = panel.offsetParent;
    if (!op || op === document.documentElement || (op === document.body && getComputedStyle(op).position === 'static')) {
      return { x: -window.pageXOffset, y: -window.pageYOffset };
    }
    var r = op.getBoundingClientRect();
    return { x: r.left + op.clientLeft - op.scrollLeft, y: r.top + op.clientTop - op.scrollTop };
  }

  function clips(cs) {
    return cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
  }

  // The bounds for the flip and the shift: the viewport, or with clip: true the viewport intersected with the padding box of each
  // ancestor that clips the panel (see the header). Returns { left, top, width, height } in viewport coordinates.
  function boundsOf(panel, clip) {
    var l = 0;
    var t = 0;
    var r = document.documentElement.clientWidth;
    var b = document.documentElement.clientHeight;
    if (clip) {
      var cur = panel;
      while (cur) {
        var pos = getComputedStyle(cur).position;
        var next = pos === 'fixed' ? null : pos === 'absolute' ? cur.offsetParent : cur.parentElement;
        if (!next || next === document.body || next === document.documentElement) break;
        if (clips(getComputedStyle(next))) {
          var nr = next.getBoundingClientRect();
          l = Math.max(l, nr.left + next.clientLeft);
          t = Math.max(t, nr.top + next.clientTop);
          r = Math.min(r, nr.left + next.clientLeft + next.clientWidth);
          b = Math.min(b, nr.top + next.clientTop + next.clientHeight);
        }
        cur = next;
      }
    }
    return { left: l, top: t, width: Math.max(0, r - l), height: Math.max(0, b - t) };
  }

  function pick(value, list, fallback) {
    return list.indexOf(value) >= 0 ? value : fallback;
  }

  function place(panel, trigger, defaults) {
    defaults = defaults || {};
    var placement = pick(panel.getAttribute('data-placement'), SIDES, pick(defaults.placement, SIDES, 'bottom'));
    var align = pick(panel.getAttribute('data-align'), ALIGNS, pick(defaults.align, ALIGNS, 'start'));
    // Measure at the corner of the offset parent so the width does not depend on the room left to the right of the old position.
    panel.style.left = '0px';
    panel.style.top = '0px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    var pr = panel.getBoundingClientRect();
    var res = compute(
      { width: pr.width, height: pr.height },
      trigger.getBoundingClientRect(),
      { placement: placement, align: align, offset: token('--space-2'), margin: token('--space-4') },
      boundsOf(panel, defaults.clip)
    );
    var o = originOf(panel);
    panel.style.left = (res.left - o.x) + 'px';
    panel.style.top = (res.top - o.y) + 'px';
    panel.setAttribute('data-placement-actual', res.placement);
    if (panel.classList.contains('tooltip')) {
      SIDES.forEach(function (s) { panel.classList.toggle('tooltip--' + s, s === res.placement); });
      arrowOffset(panel, trigger.getBoundingClientRect(), res, pr);
    }
    return res;
  }

  // Tooltip arrow: when the bubble was shifted to fit, the arrow keeps pointing at the center of the trigger. The offset (from the
  // center of the bubble, along the cross axis) goes to the CSS custom property --tooltip-arrow-offset, which css/components/tooltip.css
  // turns into a translate of the arrow. It is clamped so the arrow stays clear of the rounded corners of the bubble: half the bubble
  // minus its radius minus half the arrow. data-arrow-clamped="true" marks the case where the trigger center is out of that range.
  function arrowOffset(panel, t, res, pr) {
    var bubble = panel.querySelector('.tooltip__bubble');
    var arrow = panel.querySelector('.tooltip__arrow');
    if (!bubble || !arrow) return;
    var vertical = res.placement === 'top' || res.placement === 'bottom';
    var panelCenter = vertical ? res.left + pr.width / 2 : res.top + pr.height / 2;
    var triggerCenter = vertical ? (t.left + t.right) / 2 : (t.top + t.bottom) / 2;
    var br = bubble.getBoundingClientRect();
    var ar = arrow.getBoundingClientRect();
    var radius = parseFloat(getComputedStyle(bubble).borderTopLeftRadius) || 0;
    var limit = Math.max(0, (vertical ? br.width : br.height) / 2 - radius - (vertical ? ar.width : ar.height) / 2);
    var off = triggerCenter - panelCenter;
    var clamped = Math.abs(off) > limit + 0.01;
    if (clamped) off = off < 0 ? -limit : limit;
    panel.style.setProperty('--tooltip-arrow-offset', off + 'px');
    if (clamped) panel.setAttribute('data-arrow-clamped', 'true');
    else panel.removeAttribute('data-arrow-clamped');
  }

  function watch(panel, trigger, defaults) {
    var frame = 0;
    function again() {
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = 0;
        if (!panel.hasAttribute('hidden')) place(panel, trigger, defaults);
      });
    }
    place(panel, trigger, defaults);
    window.addEventListener('resize', again);
    window.addEventListener('scroll', again, true);  // capture: a scroll of any ancestor, not only of the window
    return function stop() {
      window.removeEventListener('resize', again);
      window.removeEventListener('scroll', again, true);
      if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
      panel.style.left = '';
      panel.style.top = '';
      panel.style.right = '';
      panel.style.bottom = '';
      panel.removeAttribute('data-placement-actual');
      panel.style.removeProperty('--tooltip-arrow-offset');
      panel.removeAttribute('data-arrow-clamped');
    };
  }

  window.HopePosition = { compute: compute, place: place, watch: watch };

  // Declarative panels that are always visible (the Tooltip demos): data-anchor names the trigger.
  var TOOLTIP_DEFAULTS = { placement: 'top', align: 'center', clip: true };
  function anchored(fn) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-anchor][data-placement]'), function (panel) {
      var trigger = document.getElementById(panel.getAttribute('data-anchor'));
      if (trigger && !panel.hasAttribute('hidden')) fn(panel, trigger);
    });
  }
  anchored(function (panel, trigger) { watch(panel, trigger, TOOLTIP_DEFAULTS); });
  // The fonts change the size of the trigger and of the panel: measure once more when they are ready (watch() already listens to resize).
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { anchored(function (panel, trigger) { place(panel, trigger, TOOLTIP_DEFAULTS); }); });
  }
})();

/* ===== js/overlay.js ===== */
/* Hope DS: js/overlay.js
   Shared by js/modal.js and js/lightbox.js (load it BEFORE them: a plain script, no bundler). It owns what every blocking
   overlay needs, so the two components behave the same:
     - the page behind is inert while the overlay is open, and restored after;
     - the page scroll is locked while it is open, and restored after;
     - the focus is trapped (Tab and Shift+Tab loop inside), and a safety net brings it back if it lands outside;
     - Escape calls the overlay's own close function (and is ignored when another handler already used the key, so a Popover or
       Menu inside the overlay closes first);
     - the focus returns to the element that opened it.
   The component keeps its own open and close markup (the hidden attribute, classes, transitions) and its own initial focus.

   API (window.HopeOverlay):
     HopeOverlay.activate(container, { trigger, onEscape })   returns true, or false if an overlay is already active
     HopeOverlay.deactivate({ restoreFocus = true })           returns the element that had the focus before
     HopeOverlay.focusables(container)                         visible focusable elements inside the container
     HopeOverlay.isActive()

   What becomes inert: the walk starts at <body>. A child is made inert as a whole, EXCEPT when it is the overlay itself, when it
   is a keep element, or when it contains one. Keep elements are ".toast", "[data-overlay-keep]" and "[data-modal-keep]" (the
   name used in v2.13.0). A child that contains the overlay or a keep element is not made inert: the walk goes inside it and
   makes inert its other children, so a Toast nested in <main> or in a wrapper stays reachable and above the overlay (z-index 500
   against 200). */
(function () {
  'use strict';

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var KEEP = '.toast, [data-overlay-keep], [data-modal-keep]';

  var active = null;       // the container of the open overlay
  var onEscape = null;
  var prevFocus = null;
  var prevOverflow = '';
  var inerted = [];

  function focusables(container) {
    return Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), function (el) {
      return el.getClientRects().length > 0;
    });
  }

  // Makes inert every node of the tree under "root" that neither is nor contains the container or a keep element.
  function inertAround(root, container) {
    Array.prototype.forEach.call(root.children, function (el) {
      if (el === container || el.tagName === 'SCRIPT' || el.inert) return;
      if (el.matches(KEEP)) return;
      if (el.contains(container) || el.querySelector(KEEP)) { inertAround(el, container); return; }
      el.inert = true;
      inerted.push(el);
    });
  }

  function onKeydown(e) {
    if (!active) return;
    if (e.key === 'Escape') {
      if (!e.defaultPrevented && onEscape) { e.preventDefault(); onEscape(); }
      return;
    }
    if (e.key !== 'Tab') return;
    var list = focusables(active);
    if (!list.length) { e.preventDefault(); active.focus(); return; }
    var first = list[0];
    var last = list[list.length - 1];
    var current = document.activeElement;
    if (!active.contains(current)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (current === first || current === active)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && current === last) { e.preventDefault(); first.focus(); }
  }

  // Safety net: if the focus lands outside (a script, a screen reader), bring it back in.
  function onFocusin(e) {
    if (active && !active.contains(e.target)) {
      var list = focusables(active);
      (list[0] || active).focus();
    }
  }

  function activate(container, opts) {
    if (active || !container) return false;
    opts = opts || {};
    active = container;
    onEscape = opts.onEscape || null;
    prevFocus = opts.trigger || document.activeElement;
    inertAround(document.body, container);
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('focusin', onFocusin);
    return true;
  }

  function deactivate(opts) {
    if (!active) return null;
    var restore = !opts || opts.restoreFocus !== false;
    var back = prevFocus;
    active = null;
    onEscape = null;
    prevFocus = null;
    inerted.forEach(function (el) { el.inert = false; });
    inerted = [];
    document.body.style.overflow = prevOverflow;
    document.removeEventListener('keydown', onKeydown);
    document.removeEventListener('focusin', onFocusin);
    if (restore && back && typeof back.focus === 'function') back.focus();
    return back;
  }

  window.HopeOverlay = {
    activate: activate,
    deactivate: deactivate,
    focusables: focusables,
    isActive: function () { return !!active; }
  };
})();

/* ===== js/accordion.js ===== */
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

/* ===== js/bottom-sheet.js ===== */
/* Hope DS: js/bottom-sheet.js
   Progressive behavior for css/components/bottom-sheet.css. Load js/overlay.js first: it holds what the Bottom Sheet shares with the
   Modal and the Lightbox (inert page, scroll lock, focus trap, Escape, focus return). This file owns only what is specific to the sheet:
   the open and close wiring, the initial focus and the swipe down.

   A trigger with data-bottom-sheet-open="<id>" opens the dialog with that id (class "bottom-sheet", role="dialog", aria-modal="true").
   Elements with data-bottom-sheet-close close it. The hidden attribute shows and hides it. The focus moves in on open (to the element
   with data-bottom-sheet-initial-focus, else the first focusable) and returns to the trigger on close. A click on the scrim does NOT
   close it (a sheet is for decisions). The dialog is moved to the end of <body> at start, so making the other children of <body> inert
   does not make the dialog inert. When the body of the dialog scrolls it gets tabindex="0" so a keyboard user can scroll it.

   Swipe down (a reinforcement of the Cancel button, never the only way to close): pointer events with setPointerCapture on the grabber
   row and the title, never on the scrollable body. While dragging, the panel follows the pointer down (never above its resting place).
   On release it closes when it moved more than CLOSE_RATIO of its height, or when the release speed passed FLICK_SPEED with the panel
   moved at least MIN_FLICK px; otherwise it goes back to rest at once. pointercancel also returns it to rest. Closing by gesture runs the
   same close path as the Cancel button and Escape. */
(function () {
  'use strict';

  var overlay = window.HopeOverlay;
  if (!overlay) { if (window.console) console.error('js/bottom-sheet.js needs js/overlay.js loaded before it.'); return; }

  var CLOSE_RATIO = 0.3;   // close when dragged past 30% of the panel height
  var FLICK_SPEED = 0.5;   // px per ms (500 px/s) measured over the last 100 ms
  var MIN_FLICK = 24;      // px: a flick needs at least this much travel, so a twitch does not close it
  var SAMPLE_MS = 100;

  var scrim = null;
  var current = null;

  function getScrim() {
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.className = 'modal-scrim';  // the same scrim as the Modal (css/components/modal.css)
      scrim.setAttribute('aria-hidden', 'true');
      scrim.setAttribute('data-overlay-keep', '');  // not made inert (it is part of the overlay)
      scrim.hidden = true;
      document.body.appendChild(scrim);
    }
    return scrim;
  }

  function syncScroll() {
    if (!current) return;
    var body = current.querySelector('.bottom-sheet__body');
    if (!body) return;
    if (body.scrollHeight > body.clientHeight + 1) body.setAttribute('tabindex', '0');
    else body.removeAttribute('tabindex');
  }

  function open(dialog, trigger) {
    if (!dialog || !overlay.activate(dialog, { trigger: trigger, onEscape: close })) return;
    current = dialog;
    dialog.style.transform = '';
    getScrim().hidden = false;
    dialog.hidden = false;
    syncScroll();
    var target = dialog.querySelector('[data-bottom-sheet-initial-focus]') || overlay.focusables(dialog)[0];
    if (!target) {
      dialog.setAttribute('tabindex', '-1');
      target = dialog;
    }
    target.focus();
  }

  function close() {
    if (!current) return;
    current.hidden = true;
    current.style.transform = '';
    getScrim().hidden = true;
    current = null;
    overlay.deactivate();
  }

  /* ---- swipe down ---- */
  function wireDrag(dialog) {
    var regions = dialog.querySelectorAll('.bottom-sheet__handle, .bottom-sheet__header');
    var drag = null;

    function rest() {
      dialog.style.transform = '';
      drag = null;
    }

    function onDown(e) {
      if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = { id: e.pointerId, startY: e.clientY, height: dialog.getBoundingClientRect().height, dy: 0, samples: [[e.timeStamp, 0]], region: e.currentTarget };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* not capturable: the events still arrive while it is over the region */ }
    }

    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dy = Math.max(0, e.clientY - drag.startY);  // never above the resting place
      drag.dy = dy;
      drag.samples.push([e.timeStamp, dy]);
      while (drag.samples.length > 2 && e.timeStamp - drag.samples[0][0] > SAMPLE_MS) drag.samples.shift();
      dialog.style.transform = 'translateY(' + dy + 'px)';
    }

    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var s = drag.samples;
      var span = s[s.length - 1][0] - s[0][0];
      var speed = span > 0 ? (s[s.length - 1][1] - s[0][1]) / span : 0;
      var shouldClose = drag.dy > drag.height * CLOSE_RATIO || (speed > FLICK_SPEED && drag.dy >= MIN_FLICK);
      try { drag.region.releasePointerCapture(drag.id); } catch (x) { /* already released */ }
      if (shouldClose) { drag = null; close(); } else rest();
    }

    function onCancel(e) {
      if (!drag || e.pointerId !== drag.id) return;
      rest();
    }

    Array.prototype.forEach.call(regions, function (region) {
      region.addEventListener('pointerdown', onDown);
      region.addEventListener('pointermove', onMove);
      region.addEventListener('pointerup', onUp);
      region.addEventListener('pointercancel', onCancel);
    });
  }

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-bottom-sheet-open]');
    if (opener) {
      e.preventDefault();
      open(document.getElementById(opener.getAttribute('data-bottom-sheet-open')), opener);
      return;
    }
    if (current && e.target.closest('[data-bottom-sheet-close]') && current.contains(e.target)) close();
  });

  window.addEventListener('resize', syncScroll);

  Array.prototype.forEach.call(document.querySelectorAll('.bottom-sheet[role="dialog"]'), function (dialog) {
    dialog.hidden = true;
    document.body.appendChild(dialog);
    wireDrag(dialog);
  });

  window.HopeBottomSheet = { open: open, close: close };
})();

/* ===== js/menu.js ===== */
/* Hope DS: js/menu.js
   Progressive behavior for css/components/menu.css. A trigger with aria-haspopup="menu" and aria-controls points at a
   panel with role="menu". Up and Down move the focus (skipping aria-disabled items), Home and End jump, Escape closes
   and returns the focus to the trigger, Tab closes, a click outside closes. A menuitemradio or menuitemcheckbox updates
   aria-checked. Typeahead is out of scope.
   Positioning is opt-in: a panel with data-placement (and optionally data-align) is placed against the trigger by js/position.js (load it
   before this file): below and start-aligned by default, flipped near the viewport edge, recalculated on resize and on scroll while open.
   A panel without data-placement stays where the CSS puts it (in flow, or the Breadcrumb panel's own rule). Positioning never moves the
   focus: the panel is placed first, then the focus goes to the first item. */
(function () {
  'use strict';

  function init(trigger) {
    var panel = document.getElementById(trigger.getAttribute('aria-controls'));
    if (!panel) return;

    function items() {
      return Array.prototype.slice.call(panel.querySelectorAll('[role^="menuitem"]')).filter(function (el) {
        return el.getAttribute('aria-disabled') !== 'true';
      });
    }

    var stop = null;
    var positioned = panel.hasAttribute('data-placement');

    function isOpen() { return !panel.hasAttribute('hidden'); }

    function open(focusIndex) {
      if (stop) { stop(); stop = null; }
      panel.removeAttribute('hidden');
      trigger.setAttribute('aria-expanded', 'true');
      if (positioned && window.HopePosition) stop = window.HopePosition.watch(panel, trigger, { placement: 'bottom', align: 'start' });
      var list = items();
      if (list.length) (focusIndex === 'last' ? list[list.length - 1] : list[0]).focus();
    }

    function close(returnFocus) {
      if (stop) { stop(); stop = null; }
      panel.setAttribute('hidden', '');
      trigger.setAttribute('aria-expanded', 'false');
      if (returnFocus) trigger.focus();
    }

    trigger.addEventListener('click', function () { if (isOpen()) close(false); else open('first'); });

    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); open('first'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); open('last'); }
    });

    panel.addEventListener('keydown', function (e) {
      var list = items();
      var i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') { close(false); }
    });

    panel.addEventListener('click', function (e) {
      var item = e.target.closest('[role^="menuitem"]');
      if (!item || item.getAttribute('aria-disabled') === 'true') return;
      var role = item.getAttribute('role');
      if (role === 'menuitemradio') {
        var group = item.closest('[role="group"]') || panel;
        Array.prototype.forEach.call(group.querySelectorAll('[role="menuitemradio"]'), function (r) { r.setAttribute('aria-checked', r === item ? 'true' : 'false'); });
      } else if (role === 'menuitemcheckbox') {
        item.setAttribute('aria-checked', item.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
      }
      close(true);
    });

    document.addEventListener('click', function (e) {
      if (isOpen() && !panel.contains(e.target) && !trigger.contains(e.target)) close(false);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[aria-haspopup="menu"][aria-controls]'), init);
})();

/* ===== js/modal.js ===== */
/* Hope DS: js/modal.js
   Progressive behavior for css/components/modal.css. Load js/overlay.js first: it holds what the Modal shares with the
   Lightbox (inert page, scroll lock, focus trap, Escape, focus return).
   A trigger with data-modal-open="<id>" opens the dialog with that id (class "modal", role="dialog", aria-modal="true",
   aria-labelledby, aria-describedby). The hidden attribute shows and hides it. The focus moves in on open (to the element with
   data-modal-initial-focus, else the first focusable) and returns to the trigger on close. A click on the scrim does NOT close
   it (a Modal is for decisions). Elements with data-modal-close close it. The dialog is moved to the end of <body> at start, so
   making the other children of <body> inert does not make the dialog inert. When the body of the dialog scrolls (narrow
   screens), it gets tabindex="0" so a keyboard user can scroll it. */
(function () {
  'use strict';

  var overlay = window.HopeOverlay;
  if (!overlay) { if (window.console) console.error('js/modal.js needs js/overlay.js loaded before it.'); return; }

  var scrim = null;
  var current = null;

  function getScrim() {
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.className = 'modal-scrim';
      scrim.setAttribute('aria-hidden', 'true');
      scrim.setAttribute('data-overlay-keep', '');  // not made inert (it is part of the overlay)
      scrim.hidden = true;
      document.body.appendChild(scrim);
    }
    return scrim;
  }

  function syncScroll() {
    if (!current) return;
    var body = current.querySelector('.modal__body');
    if (!body) return;
    if (body.scrollHeight > body.clientHeight + 1) body.setAttribute('tabindex', '0');
    else body.removeAttribute('tabindex');
  }

  function open(dialog, trigger) {
    if (!dialog || !overlay.activate(dialog, { trigger: trigger, onEscape: close })) return;
    current = dialog;
    getScrim().hidden = false;
    dialog.hidden = false;
    syncScroll();
    var target = dialog.querySelector('[data-modal-initial-focus]') || overlay.focusables(dialog)[0];
    if (!target) {
      dialog.setAttribute('tabindex', '-1');
      target = dialog;
    }
    target.focus();
  }

  function close() {
    if (!current) return;
    current.hidden = true;
    getScrim().hidden = true;
    current = null;
    overlay.deactivate();
  }

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-modal-open]');
    if (opener) {
      e.preventDefault();
      open(document.getElementById(opener.getAttribute('data-modal-open')), opener);
      return;
    }
    if (current && e.target.closest('[data-modal-close]') && current.contains(e.target)) close();
  });

  window.addEventListener('resize', syncScroll);

  Array.prototype.forEach.call(document.querySelectorAll('.modal[role="dialog"]'), function (dialog) {
    dialog.hidden = true;
    document.body.appendChild(dialog);
  });

  window.HopeModal = { open: open, close: close };
})();

/* ===== js/popover.js ===== */
/* Hope DS: js/popover.js
   Progressive behavior for css/components/popover.css. A trigger with data-popover-trigger, aria-expanded and aria-controls
   points at the panel. A click toggles it, Escape closes it and returns the focus to the trigger, a click outside closes it
   without moving the focus, and the focus leaving the panel for somewhere else closes it. It does not block the page and does
   not trap the focus (the Modal does). The panel sits right after the trigger in the DOM, so Tab goes into it.
   Placement is js/position.js (load it before this file): below the trigger, aligned to its start, --space-2 away, flipped above
   when it does not fit, kept inside the viewport on the cross axis, recalculated on resize and on scroll while open. The panel
   may say otherwise with data-placement and data-align. Without position.js the CSS default (below, start, 8px) applies.
   Escape calls preventDefault, so a Modal that contains the Popover stays open. */
(function () {
  'use strict';

  function init(trigger) {
    var panel = document.getElementById(trigger.getAttribute('aria-controls'));
    if (!panel) return;

    function isOpen() { return !panel.hasAttribute('hidden'); }

    var stop = null;

    function open() {
      panel.removeAttribute('hidden');
      trigger.setAttribute('aria-expanded', 'true');
      if (window.HopePosition) stop = window.HopePosition.watch(panel, trigger, { placement: 'bottom', align: 'start' });
    }

    function close(returnFocus) {
      if (stop) { stop(); stop = null; }
      panel.setAttribute('hidden', '');
      trigger.setAttribute('aria-expanded', 'false');
      if (returnFocus) trigger.focus();
    }

    trigger.addEventListener('click', function () { if (isOpen()) close(false); else open(); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) {
        e.preventDefault();
        close(panel.contains(document.activeElement) || document.activeElement === trigger);
      }
    }, true);

    document.addEventListener('click', function (e) {
      if (isOpen() && !panel.contains(e.target) && !trigger.contains(e.target)) close(false);
    });

    panel.addEventListener('focusout', function (e) {
      if (isOpen() && e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== trigger) close(false);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-popover-trigger][aria-controls]'), init);
})();

/* ===== js/multiselect.js ===== */
/* Hope DS: js/multiselect.js
   Progressive behavior for css/components/multiselect.css. It sits on top of js/popover.js: the trigger carries data-popover-trigger and
   aria-controls, so popover.js opens and closes the panel (click, Escape, click outside, focus leaving the panel) and places it with
   js/position.js (below, 8px, flipped above near the bottom of the viewport). Load popover.js and position.js before this file.
   Nothing of that is duplicated here. This file adds what a Popover does not have:

     - the summary text in the trigger (.multiselect__value) and the data-empty attribute on the trigger;
     - "Select all" and "Clear" (data-multiselect-action="all|clear");
     - ArrowDown on the trigger: opens the panel and moves the focus to the first option;
     - the bubbling event hope:multiselect-change;
     - optional search (input[data-multiselect-search]): filters by every typed word, ignoring case and accents. While there
       is text, the two actions act on the results only ("Select results", "Clear results"); Enter picks the only result;
       ArrowDown goes to the first one. Opening the panel clears the search and focuses it.

   Root attributes (all optional, English defaults):
     data-placeholder   text when nothing is chosen                         default "Select options"
     data-all-label     text when every option is chosen                    default "All selected"
     data-many-label    text for two or more chosen, {n} is the count       default "{n} selected"
     data-all-results-label     first action while searching                default "Select results"
     data-clear-results-label   second action while searching               default "Clear results"
   One chosen option shows its own label. The options are real <input type="checkbox" name value>, so a form submits them natively.

   Event: hope:multiselect-change, dispatched on the root after a change (a click on an option, Select all, Clear), it bubbles.
     event.detail.values   array of the value of every checked option, in DOM order.
   Select all and Clear set the checkboxes from script and do not fire the native change event on each one (that would be one event per
   option): listen to hope:multiselect-change. Disabled options are skipped by both actions. A script that checks an option itself should call
   input.dispatchEvent(new Event('change', { bubbles: true })) on that checkbox, which refreshes the summary and fires the event. */
(function () {
  'use strict';

  function init(root) {
    var trigger = root.querySelector('.multiselect__trigger');
    var valueEl = root.querySelector('.multiselect__value');
    var panel = root.querySelector('.multiselect__panel');
    if (!trigger || !valueEl || !panel) return;

    var placeholder = root.getAttribute('data-placeholder') || 'Select options';
    var allLabel = root.getAttribute('data-all-label') || 'All selected';
    var manyLabel = root.getAttribute('data-many-label') || '{n} selected';

    function inputs() {
      return Array.prototype.slice.call(panel.querySelectorAll('input[type="checkbox"]'));
    }

    function labelOf(input) {
      var label = input.id ? panel.querySelector('label[for="' + input.id + '"]') : null;
      return label ? label.textContent.replace(/\s+/g, ' ').trim() : input.value;
    }

    function checkedInputs() {
      return inputs().filter(function (input) { return input.checked; });
    }

    var search = panel.querySelector('[data-multiselect-search]');
    var list = panel.querySelector('.multiselect__list');
    var empty = panel.querySelector('.multiselect__empty');
    var actions = Array.prototype.slice.call(panel.querySelectorAll('[data-multiselect-action]'));
    var actionText = actions.map(function (button) { return button.textContent; });

    function plain(text) {
      return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }

    function optionOf(input) {
      return input.closest('.multiselect__option') || input.parentNode;
    }

    function visibleInputs() {
      return inputs().filter(function (input) { return !optionOf(input).hidden; });
    }

    function filter() {
      var words = plain(search.value).split(/\s+/).filter(Boolean);
      inputs().forEach(function (input) {
        var text = plain(labelOf(input));
        optionOf(input).hidden = !words.every(function (word) { return text.indexOf(word) !== -1; });
      });
      var none = visibleInputs().length === 0;
      if (list) list.hidden = none;
      if (empty) empty.hidden = !none;
      actions.forEach(function (button, i) {
        var all = button.getAttribute('data-multiselect-action') === 'all';
        var label = all ? root.getAttribute('data-all-results-label') || 'Select results'
                        : root.getAttribute('data-clear-results-label') || 'Clear results';
        button.textContent = words.length ? label : actionText[i];
        button.disabled = none;
      });
    }

    // Writes the summary and data-empty from the checkboxes. It is the only place the text is built.
    function update() {
      var all = inputs();
      var checked = checkedInputs();
      var text;
      if (checked.length === 0) text = placeholder;
      else if (checked.length === 1) text = labelOf(checked[0]);
      else if (checked.length === all.length) text = allLabel;
      else text = manyLabel.replace('{n}', String(checked.length));
      valueEl.textContent = text;
      if (checked.length === 0) trigger.setAttribute('data-empty', '');
      else trigger.removeAttribute('data-empty');
    }

    function announce() {
      update();
      root.dispatchEvent(new CustomEvent('hope:multiselect-change', {
        bubbles: true,
        detail: { values: checkedInputs().map(function (input) { return input.value; }) }
      }));
    }

    // A click on an option (or Space on it) fires the native change event, which bubbles up to the panel.
    panel.addEventListener('change', function (e) {
      if (e.target && e.target.type === 'checkbox') announce();
    });

    panel.addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('[data-multiselect-action]') : null;
      if (!button || !panel.contains(button)) return;
      var checked = button.getAttribute('data-multiselect-action') === 'all';
      var changed = false;
      (search ? visibleInputs() : inputs()).forEach(function (input) {
        if (input.disabled || input.checked === checked) return;
        input.checked = checked;
        changed = true;
      });
      if (changed) announce();
    });

    // ArrowDown on the trigger: open (through popover.js, with a click) and focus the first option.
    trigger.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' || trigger.disabled) return;
      e.preventDefault();
      if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
      var first = search || inputs().filter(function (input) { return !input.disabled; })[0];
      if (first && trigger.getAttribute('aria-expanded') === 'true') first.focus();
    });

    if (search) {
      search.addEventListener('input', filter);
      search.addEventListener('keydown', function (e) {
        var found = visibleInputs().filter(function (input) { return !input.disabled; });
        if (e.key === 'ArrowDown' && found[0]) {
          e.preventDefault();
          found[0].focus();
        } else if (e.key === 'Enter') {
          e.preventDefault();  // never submit the surrounding form from the search box
          if (found.length === 1) found[0].click();
        }
      });
      // popover.js toggles the panel on the trigger click, before this listener runs.
      trigger.addEventListener('click', function () {
        if (trigger.getAttribute('aria-expanded') !== 'true') return;
        search.value = '';
        filter();
        search.focus();
      });
    }

    update();
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-multiselect]'), init);
})();

/* ===== js/sidebar.js ===== */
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

/* ===== js/tabs.js ===== */
/* Hope DS: js/tabs.js
   Progressive behavior for css/components/tabs.css. The markup already carries the no-JavaScript state (first tab
   selected, first panel visible, the others hidden); this script adds selection by click, roving tabindex, arrow keys
   (automatic activation), Home and End, and skips disabled tabs (aria-disabled="true"). */
(function () {
  'use strict';

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function init(root) {
    var list = root.querySelector('[role="tablist"]');
    if (!list) return;
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;

    function panelOf(tab) {
      var id = tab.getAttribute('aria-controls');
      return id ? document.getElementById(id) : null;
    }

    function enabled() {
      return tabs.filter(function (t) { return t.getAttribute('aria-disabled') !== 'true'; });
    }

    // The panel is a tab stop only when it has no focusable content of its own.
    function updatePanelTabindex(panel) {
      if (!panel) return;
      if (panel.querySelector(FOCUSABLE)) panel.removeAttribute('tabindex');
      else panel.setAttribute('tabindex', '0');
    }

    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
        var p = panelOf(t);
        if (p) {
          if (on) { p.removeAttribute('hidden'); updatePanelTabindex(p); }
          else p.setAttribute('hidden', '');
        }
      });
      if (focus) tab.focus();
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        if (tab.getAttribute('aria-disabled') === 'true') return;
        select(tab, false);
      });
      tab.addEventListener('keydown', function (e) {
        var list = enabled();
        var i = list.indexOf(tab);
        var next = null;
        if (e.key === 'ArrowRight') next = list[(i + 1) % list.length];
        else if (e.key === 'ArrowLeft') next = list[(i - 1 + list.length) % list.length];
        else if (e.key === 'Home') next = list[0];
        else if (e.key === 'End') next = list[list.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });

    var current = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || enabled()[0];
    if (current) select(current, false);
  }

  Array.prototype.forEach.call(document.querySelectorAll('.tabs'), init);
})();

/* ===== js/tag.js ===== */
/* Hope DS: js/tag.js
   Progressive behavior for css/components/tag.css. A Tag with data-tag-removable is removed by a click or, when it has the
   focus, by Delete or Backspace. Before it leaves the page it fires a cancelable "hope:tag-remove" event (bubbles, detail.tag),
   so the application can drop the value from its own state or call preventDefault to keep the Tag. The focus then goes to the
   next removable Tag, else the previous one, else the parent element (which gets tabindex="-1"), so it is never lost. */
(function () {
  'use strict';

  function remove(tag) {
    var evt = new CustomEvent('hope:tag-remove', { bubbles: true, cancelable: true, detail: { tag: tag } });
    if (!tag.dispatchEvent(evt)) return;
    var parent = tag.parentElement;
    var target = [tag.nextElementSibling, tag.previousElementSibling].filter(function (el) {
      return el && el.matches('[data-tag-removable]:not(:disabled)');
    })[0];
    if (!target && parent) {
      if (!parent.hasAttribute('tabindex')) parent.setAttribute('tabindex', '-1');
      target = parent;
    }
    tag.remove();
    if (target) target.focus();
  }

  document.addEventListener('click', function (e) {
    var tag = e.target.closest('[data-tag-removable]');
    if (tag && !tag.disabled) remove(tag);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    var tag = e.target.closest && e.target.closest('[data-tag-removable]');
    if (tag && !tag.disabled) { e.preventDefault(); remove(tag); }
  });
})();

/* ===== js/tooltip.js ===== */
/* Hope DS: js/tooltip.js
   Trigger behavior for css/components/tooltip.css. Load js/position.js before this file. A trigger with data-tooltip-trigger and
   aria-describedby points at its tooltip (role="tooltip"). The tooltip is hidden with the hidden attribute until it is shown.

   Markup:
     <button type="button" class="btn btn--secondary" data-tooltip-trigger aria-describedby="tip-save">Save</button>
     <div class="tooltip tooltip--top" role="tooltip" id="tip-save" data-placement="top" hidden>
       <span class="tooltip__bubble">Save the draft</span>
       <span class="tooltip__arrow" aria-hidden="true"></span>
     </div>

   Behavior (WCAG 1.4.13, hover and keyboard focus only; there is no touch behavior and no Toggletip):
     - Show: after SHOW_DELAY_MS of mouse or pen hover on the trigger, or of keyboard focus (:focus-visible) on it.
     - Hide: at once (HIDE_DELAY_MS) when neither the trigger nor the tooltip has hover or focus. There is no timeout while either keeps it.
     - Hoverable: the pointer can go from the trigger onto the bubble. The 8px gap between them is covered by a pseudo-element of the
       tooltip (css/components/tooltip.css), so the close can stay immediate.
     - Dismissible: Escape hides it without moving the focus. The key is consumed (preventDefault in the capture phase, as in
       js/popover.js), so a Modal or a Bottom Sheet that contains the trigger stays open: the first Escape closes the tooltip, the
       second closes the dialog. After Escape the tooltip stays hidden until hover and focus have both left the trigger and returned.
     - Touch: a tap shows nothing. Pointer events are filtered by pointerType (only "mouse" and "pen" count), and the focus a tap gives
       a button is ignored because it does not match :focus-visible. Where :focus-visible cannot be asked, the focus counts only when the
       last input was not a touch. Nothing essential may live in a tooltip, because it never appears on touch.
     - The placement is js/position.js (data-placement on the tooltip, default top, centered, flipped and shifted to stay in the
       viewport, the arrow following the trigger). No animation is added.
   SHOW_DELAY_MS and HIDE_DELAY_MS are product decisions of the Hope DS, not values from a standard. */
(function () {
  'use strict';

  var SHOW_DELAY_MS = 300;
  var HIDE_DELAY_MS = 0;   // 0: the close is not delayed on purpose, it only waits one task (see update())
  var DEFAULTS = { placement: 'top', align: 'center', clip: true };  // clip: the flip measures against the nearest clipping container (js/position.js)

  var lastWasTouch = false;
  document.addEventListener('pointerdown', function (e) { lastWasTouch = e.pointerType === 'touch'; }, true);
  document.addEventListener('keydown', function () { lastWasTouch = false; }, true);

  function keyboardFocus(trigger) {
    try { return trigger.matches(':focus-visible'); } catch (x) { return !lastWasTouch; }
  }

  function init(trigger) {
    var tip = document.getElementById((trigger.getAttribute('aria-describedby') || '').split(/\s+/)[0]);
    if (!tip) return;
    if (!tip.hasAttribute('data-placement')) tip.setAttribute('data-placement', DEFAULTS.placement);
    tip.hidden = true;

    var hoverTrigger = false;
    var hoverTip = false;
    var focused = false;
    var dismissed = false;   // Escape was pressed: stay hidden until hover and focus have both left
    var showTimer = 0;
    var hideTimer = 0;
    var stop = null;

    function wanted() { return hoverTrigger || hoverTip || focused; }
    function shown() { return !tip.hasAttribute('hidden'); }

    function onEscape(e) {
      if (e.key !== 'Escape' || !shown()) return;
      e.preventDefault();  // consumed here: js/overlay.js ignores a key that is already handled
      dismissed = true;
      hide();
    }

    function show() {
      showTimer = 0;
      if (shown() || dismissed || !wanted()) return;
      tip.removeAttribute('hidden');
      if (window.HopePosition) stop = window.HopePosition.watch(tip, trigger, DEFAULTS);
      document.addEventListener('keydown', onEscape, true);
    }

    function hide() {
      if (showTimer) { window.clearTimeout(showTimer); showTimer = 0; }
      if (hideTimer) { window.clearTimeout(hideTimer); hideTimer = 0; }
      if (stop) { stop(); stop = null; }
      document.removeEventListener('keydown', onEscape, true);
      tip.setAttribute('hidden', '');
    }

    // Called after every change of hover or focus. The close waits one task (setTimeout with HIDE_DELAY_MS = 0), never longer: when the
    // pointer goes from the trigger onto the tooltip, the pointerleave of the trigger arrives before the pointerenter of the tooltip, and
    // a synchronous close would remove the tooltip between the two events.
    function update() {
      if (wanted()) {
        if (hideTimer) { window.clearTimeout(hideTimer); hideTimer = 0; }
        if (!shown() && !dismissed && !showTimer) showTimer = window.setTimeout(show, SHOW_DELAY_MS);
        return;
      }
      dismissed = false;
      if (showTimer) { window.clearTimeout(showTimer); showTimer = 0; }
      if (shown() && !hideTimer) {
        hideTimer = window.setTimeout(function () { hideTimer = 0; if (!wanted()) hide(); }, HIDE_DELAY_MS);
      }
    }

    function mouseLike(e) { return e.pointerType === 'mouse' || e.pointerType === 'pen'; }

    trigger.addEventListener('pointerenter', function (e) { if (mouseLike(e)) { hoverTrigger = true; update(); } });
    trigger.addEventListener('pointerleave', function (e) { if (mouseLike(e)) { hoverTrigger = false; update(); } });
    tip.addEventListener('pointerenter', function (e) { if (mouseLike(e)) { hoverTip = true; update(); } });
    tip.addEventListener('pointerleave', function (e) { if (mouseLike(e)) { hoverTip = false; update(); } });
    trigger.addEventListener('focus', function () { if (keyboardFocus(trigger)) { focused = true; update(); } });
    trigger.addEventListener('blur', function () { focused = false; update(); });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-tooltip-trigger][aria-describedby]'), init);

  window.HopeTooltip = { SHOW_DELAY_MS: SHOW_DELAY_MS, HIDE_DELAY_MS: HIDE_DELAY_MS };
})();

/* ===== js/action-bar.js ===== */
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

/* ===== js/line-chart.js ===== */
/* Hope DS: js/line-chart.js
   Draws the plot of css/components/line-chart.css from the data-value of each item of .line-chart__labels, for every
   [data-line-chart]. The plot is decorative (aria-hidden); the list keeps the values readable without this script.
   An item with no data-value is a period with no data: it has no dot and breaks the line. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function init(root) {
    var list = root.querySelector('.line-chart__labels');
    if (!list || root.querySelector('.line-chart__plot')) return;
    var items = list.children;
    var plot = document.createElement('div');
    plot.className = 'line-chart__plot';
    plot.setAttribute('aria-hidden', 'true');
    var svg = el('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' });
    [0, 50, 100].forEach(function (y) { svg.appendChild(el('line', { 'class': 'line-chart__grid', x1: 0, x2: 100, y1: y, y2: y })); });
    plot.appendChild(svg);

    var segment = [];
    function flush() {
      if (segment.length > 1) svg.appendChild(el('polyline', { 'class': 'line-chart__line', points: segment.join(' ') }));
      segment = [];
    }

    Array.prototype.forEach.call(items, function (item, i) {
      var raw = item.getAttribute('data-value');
      var value = raw === null || raw === '' ? NaN : Number(raw);
      if (!isFinite(value)) { flush(); return; }
      value = Math.max(0, Math.min(100, value));
      var x = ((i + 0.5) / items.length) * 100;
      segment.push(x + ',' + (100 - value));
      var dot = document.createElement('span');
      dot.className = 'line-chart__dot';
      dot.style.left = x + '%';
      dot.style.bottom = value + '%';
      plot.appendChild(dot);
    });
    flush();
    root.insertBefore(plot, list);
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-line-chart]'), init);
})();
