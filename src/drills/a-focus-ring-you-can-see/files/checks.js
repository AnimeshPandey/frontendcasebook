// Shows an element as if it had keyboard focus, without moving real focus: every :focus and
// :focus-visible selector is rewritten to an attribute of the same weight, then put back.
function asFocused(element, measure) {
  const changed = [];
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText) {
        const next = rule.selectorText.replace(/:focus(-visible)?(?![-\w])/g, '[data-shown-focus]');
        if (next !== rule.selectorText) {
          changed.push([rule, rule.selectorText]);
          rule.selectorText = next;
        }
      }
      if (rule.cssRules) walk(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules);
  element.setAttribute('data-shown-focus', '');
  try {
    measure(getComputedStyle(element));
  } finally {
    element.removeAttribute('data-shown-focus');
    for (const [rule, selector] of changed) rule.selectorText = selector;
  }
}

export default [
  {
    id: "ring",
    name: "Every link shows a ring of at least 2px when focused",
    async run(t) {
      for (const link of document.querySelectorAll('.card a')) {
        asFocused(link, (style) => {
          t.equal(style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2, true, link.textContent + ' has an outline');
        });
      }
    },
  },
  {
    id: "whole",
    name: "No part of the ring is cut off",
    async run(t) {
      for (const link of document.querySelectorAll('.card a')) {
        asFocused(link, (style) => {
          const out = Math.max(0, parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth));
          const box = link.getBoundingClientRect();
          for (let el = link.parentElement; el && el !== document.body; el = el.parentElement) {
            const s = getComputedStyle(el);
            if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
            const r = el.getBoundingClientRect();
          const extra = s.overflowX === 'clip' ? parseFloat(s.overflowClipMargin) || 0 : 0;
            const room = Math.min(box.left - r.left - el.clientLeft, box.top - r.top - el.clientTop,
              r.left + el.clientLeft + el.clientWidth - box.right, r.top + el.clientTop + el.clientHeight - box.bottom) + extra;
            t.equal(room + 0.5 >= out, true, link.textContent + ': the ring needs ' + out + 'px and has ' + Math.round(room));
          }
        });
      }
    },
  },
  {
    id: "round",
    name: "The card keeps its rounded corners",
    async run(t) {
      const card = document.querySelector('.card');
      t.equal(parseFloat(getComputedStyle(card).borderTopLeftRadius) >= 8, true, 'corner radius of the card');
    },
  },
  {
    id: "corners",
    name: "The links follow the curve at the card's corners",
    async run(t) {
      const card = document.querySelector('.card').getBoundingClientRect();
      const links = [...document.querySelectorAll('.card a')];
      const ends = [[links[0], 'top', ['borderTopLeftRadius', 'borderTopRightRadius']],
        [links[links.length - 1], 'bottom', ['borderBottomLeftRadius', 'borderBottomRightRadius']]];
      for (const [link, side, corners] of ends) {
        // A link set well inside the card never reaches the curve.
        if (Math.abs(link.getBoundingClientRect()[side] - card[side]) > 5) continue;
        for (const corner of corners) {
          t.equal(parseFloat(getComputedStyle(link)[corner]) >= 8, true, link.textContent + ': ' + corner);
        }
      }
    },
  },
];
