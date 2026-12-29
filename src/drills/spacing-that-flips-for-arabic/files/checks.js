export default [
  {
    id: "ltr",
    name: "Left to right is unchanged",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.dir = 'ltr';
      const li = frame.querySelector('li');
      const style = getComputedStyle(li);
      const [num, text] = [...li.children].map(box);
      t.equal([style.borderLeftWidth, style.paddingLeft, Math.round(text.left - num.right)], ['4px', '12px', 8], 'left border, left padding, space after the number');
    },
  },
  {
    id: "rtl",
    name: "Right to left is the mirror image",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.dir = 'rtl';
      const li = frame.querySelector('li');
      const style = getComputedStyle(li);
      const [num, text] = [...li.children].map(box);
      const got = [style.borderRightWidth, style.borderLeftWidth, style.paddingRight, style.paddingLeft, Math.round(num.left - text.right)];
      frame.dir = 'ltr';
      t.equal(got, ['4px', '0px', '12px', '0px', 8], 'right border, left border, right padding, left padding, space after the number');
    },
  },
  {
    id: "one",
    name: "One set of rules serves both",
    async run(t) {
      const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText);
      t.ok(!rules.some((css) => (css.includes('[dir') || css.includes(':dir(')) && (css.includes('.steps') || css.includes('.num') || css.includes('li'))), 'no rules written for one direction');
    },
  },
];
