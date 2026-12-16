/*! Hope Design System v2.32.0 (@renanmoura/hope-css) · js/line-chart.js */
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
