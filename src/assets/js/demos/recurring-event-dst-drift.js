import { wireToggleDemo } from './_demo-utils.js';
const NY = 'America/New_York';
const LDN = 'Europe/London';
const DAY = 864e5;
const SHOW = ['03-07', '03-08', '03-28', '03-29', '10-24', '10-25', '11-01'];

const fmt = {};
function parts(t, tz) {
  fmt[tz] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  return Object.fromEntries(fmt[tz].formatToParts(t).map((p) => [p.type, p.value]));
}
const hm = (t, tz) => { const p = parts(t, tz); return `${p.hour}:${p.minute}`; };

// The instant when the wall clock in tz reads that local time.
function zoned(y, m, d, h, tz) {
  const want = Date.UTC(y, m, d, h);
  let t = want;
  for (let i = 0; i < 3; i++) {
    const p = parts(t, tz);
    t += want - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  }
  return t;
}

const FIRST = zoned(2026, 0, 1, 9, NY);
const occurrence = (i, fixed) => (fixed ? zoned(2026, 0, 1 + i, 9, NY) : FIRST + i * DAY);
const dayIndex = (md) => (Date.UTC(2026, +md.slice(0, 2) - 1, +md.slice(3)) - Date.UTC(2026, 0, 1)) / DAY;
const label = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: NY, weekday: 'short', day: 'numeric', month: 'short' }).format(t);

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A daily stand-up at 09:00 New York time, created on 1 January 2026. ${fixed ? 'Stored as 09:00 in America/New_York and expanded day by day.' : 'Stored as one UTC instant, repeated every 24 hours.'}</p>
    <button class="dk-btn dk-mt-8" type="button" data-run>Expand the meeting for 2026</button>
    <div class="dk-mt-8 dk-overflow-x-auto" data-table></div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-run]').addEventListener('click', () => {
    let nyOff = 0;
    let ldnOff = 0;
    let first = null;
    for (let i = 0; i < 365; i++) {
      const t = occurrence(i, fixed);
      if (hm(t, NY) !== '09:00') { nyOff++; first ??= t; }
      if (hm(t, LDN) !== '14:00') ldnOff++;
    }
    const rows = SHOW.map((md) => {
      const t = occurrence(dayIndex(md), fixed);
      const ny = hm(t, NY);
      return `<tr><td class="dk-p-4-10-4-0 dk-border-b dk-tabular">${label(t)}</td><td class="dk-p-4-10-4-0 dk-border-b dk-tabular" style="${ny === '09:00' ? '' : `color:var(--casebook-critical);font-weight:600;`};"${ny === '09:00' ? '' : ' data-mark="bad"'}>${ny}</td><td class="dk-p-4-10-4-0 dk-border-b dk-tabular">${hm(t, LDN)}</td></tr>`;
    }).join('');
    $('[data-table]').innerHTML = `<table class="dk-collapse dk-fs-12-5"><thead><tr><th class="dk-p-4-10-4-0 dk-border-b dk-tabular dk-text-left" scope="col">Day</th><th class="dk-p-4-10-4-0 dk-border-b dk-tabular dk-text-left" scope="col">New York</th><th class="dk-p-4-10-4-0 dk-border-b dk-tabular dk-text-left" scope="col">London</th></tr></thead><tbody>${rows}</tbody></table>`;
    $('[data-out]').innerHTML = fixed
      ? `<strong class="dk-ok">09:00 in New York on all 365 days.</strong> London sees it at 13:00 instead of 14:00 on ${ldnOff} days, while only the US is on summer time. That shift is correct: the meeting belongs to New York.`
      : `<strong class="dk-bad">New York sees the meeting at 10:00 on ${nyOff} of 365 days</strong>, starting ${label(first)}, when the clocks went forward. The stored instant never moved; the local clock did.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
