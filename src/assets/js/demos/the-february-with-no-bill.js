import { wireToggleDemo } from './_demo-utils.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const YEAR = 2026;

// One month after the previous bill, the way it is often written.
const chained = (start) => {
  const next = new Date(start);
  return [1, 2, 3, 4].map(() => {
    next.setMonth(next.getMonth() + 1);
    return new Date(next);
  });
};

// The nth month after the start, kept inside that month.
const addMonths = (start, n) => {
  const month = start.getMonth() + n;
  const lastDay = new Date(start.getFullYear(), month + 1, 0).getDate();
  return new Date(start.getFullYear(), month, Math.min(start.getDate(), lastDay));
};
const anchored = (start) => [1, 2, 3, 4].map((n) => addMonths(start, n));

const draw = (vp, schedule, day, pick) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15"><label>First bill, January <select data-day>${[15, 28, 29, 30, 31]
    .map((d) => `<option${d === day ? ' selected' : ''}>${d}</option>`)
    .join('')}</select></label></p>
    <ul class="dk-mt-8 dk-fs-13 dk-lh-15" data-bills aria-label="Next four bills"></ul>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const bills = schedule(new Date(YEAR, 0, day));
  vp.querySelector('[data-bills]').innerHTML = bills.map((d) => `<li>${d.getDate()} ${MONTHS[d.getMonth()]}</li>`).join('');
  const missed = [1, 2, 3, 4].filter((m) => !bills.some((d) => d.getMonth() === m)).map((m) => MONTHS[m]);
  const status = vp.querySelector('[data-state]');
  if (missed.length) {
    status.textContent = `No bill in ${missed.join(', ')}.`;
    status.className = 'dk-bad';
  } else {
    status.textContent = 'One bill in every month.';
    status.className = 'dk-ok';
  }
  vp.querySelector('[data-day]').addEventListener('change', (event) => pick(Number(event.target.value)));
};

export function initDemo(root) {
  let day = 31;
  const render = (schedule) => (vp) => {
    const run = () => draw(vp, schedule, day, (next) => {
      day = next;
      run();
      vp.querySelector('[data-day]').focus();
    });
    run();
  };
  wireToggleDemo(root, { renderBroken: render(chained), renderFixed: render(anchored) });
}
