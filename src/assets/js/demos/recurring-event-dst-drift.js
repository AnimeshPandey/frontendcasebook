import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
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
    <p style="margin:0;font-size:13px;">A daily stand-up at 09:00 New York time, created on 1 January 2026. ${fixed ? 'Stored as 09:00 in America/New_York and expanded day by day.' : 'Stored as one UTC instant, repeated every 24 hours.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Expand the meeting for 2026</button>
    <div data-table style="margin-top:8px;overflow-x:auto;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;"></div>`;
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
    const cell = 'padding:4px 10px 4px 0;border-bottom:1px solid var(--casebook-border);font-variant-numeric:tabular-nums;';
    const rows = SHOW.map((md) => {
      const t = occurrence(dayIndex(md), fixed);
      const ny = hm(t, NY);
      return `<tr><td style="${cell}">${label(t)}</td><td style="${cell}${ny === '09:00' ? '' : `color:${BAD};font-weight:600;`}">${ny}</td><td style="${cell}">${hm(t, LDN)}</td></tr>`;
    }).join('');
    $('[data-table]').innerHTML = `<table style="border-collapse:collapse;font-size:12.5px;"><thead><tr><th scope="col" style="${cell}text-align:left;">Day</th><th scope="col" style="${cell}text-align:left;">New York</th><th scope="col" style="${cell}text-align:left;">London</th></tr></thead><tbody>${rows}</tbody></table>`;
    $('[data-out]').innerHTML = fixed
      ? `<strong style="color:${OK};">09:00 in New York on all 365 days.</strong> London sees it at 13:00 instead of 14:00 on ${ldnOff} days, while only the US is on summer time. That shift is correct: the meeting belongs to New York.`
      : `<strong style="color:${BAD};">New York sees the meeting at 10:00 on ${nyOff} of 365 days</strong>, starting ${label(first)}, when the clocks went forward. The stored instant never moved; the local clock did.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
