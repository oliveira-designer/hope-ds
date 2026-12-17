/*! Hope Design System v2.33.2 (@renanmoura/hope-css) · js/multiselect.js */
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
