/*! Hope Design System v2.27.0 (@renanmoura/hope-css) · js/multiselect.js */
/* Hope DS: js/multiselect.js
   Progressive behavior for css/components/multiselect.css. It sits on top of js/popover.js: the trigger carries data-popover-trigger and
   aria-controls, so popover.js opens and closes the panel (click, Escape, click outside, focus leaving the panel) and places it with
   js/position.js (below, 8px, flipped above near the bottom of the viewport). Load popover.js and position.js before this file.
   Nothing of that is duplicated here. This file adds what a Popover does not have:

     - the summary text in the trigger (.multiselect__value) and the data-empty attribute on the trigger;
     - "Select all" and "Clear" (data-multiselect-action="all|clear");
     - ArrowDown on the trigger: opens the panel and moves the focus to the first option;
     - the bubbling event hope:multiselect-change.

   Root attributes (all optional, English defaults):
     data-placeholder   text when nothing is chosen                         default "Select options"
     data-all-label     text when every option is chosen                    default "All selected"
     data-many-label    text for two or more chosen, {n} is the count       default "{n} selected"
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
      inputs().forEach(function (input) {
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
      var first = inputs().filter(function (input) { return !input.disabled; })[0];
      if (first && trigger.getAttribute('aria-expanded') === 'true') first.focus();
    });

    update();
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-multiselect]'), init);
})();
