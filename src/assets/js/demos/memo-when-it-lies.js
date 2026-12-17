const FILTERS = ['Last 7 days', 'Last 14 days', 'Last 30 days', 'Last 90 days', 'Last year', 'All time'];
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const ROW_STYLE = { padding: 8 };

const shallowEqual = (a, b) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.is(a[k], b[k]));
};

// ponytail: models memo's prop check only, not React's scheduler
const makeRow = (useMemo, areEqual = shallowEqual) => {
  let prev = null;
  let rendered = null;
  const stats = { compares: 0, skips: 0 };
  return {
    stats,
    render(props) {
      if (useMemo && prev) {
        stats.compares++;
        if (areEqual(prev, props)) { stats.skips++; return rendered; }
      }
      prev = props;
      rendered = { onOpen: props.onOpen };
      return rendered;
    },
  };
};

const VERSIONS = [
  { label: 'No memo', note: 'baseline', row: () => makeRow(false), props: 'inline' },
  { label: 'memo, inline props', note: 'style={{…}}, onOpen={() => …}', row: () => makeRow(true), props: 'inline' },
  { label: 'memo, custom compare', note: '(p, n) => p.order.id === n.order.id', row: () => makeRow(true, (p, n) => p.order.id === n.order.id), props: 'inline' },
  { label: 'memo, stable props', note: 'module style, useCallback + ref', row: () => makeRow(true), props: 'stable' },
];

const simulate = (v) => {
  const row = v.row();
  const order = { id: 4821, status: 'shipped' };
  const filtersRef = { current: FILTERS[0] };
  let seen = null;
  const stableOnOpen = () => { seen = filtersRef.current; };
  let out = null;
  FILTERS.forEach((filters) => {
    filtersRef.current = filters;
    const props = v.props === 'stable'
      ? { order, style: ROW_STYLE, onOpen: stableOnOpen }
      : { order, style: { padding: 8 }, onOpen: () => { seen = filters; } };
    out = row.render(props);
  });
  out.onOpen();
  return { ...row.stats, seen, current: FILTERS.at(-1) };
};

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  if (!host) return;
  const renders = FILTERS.length - 1;
  host.innerHTML = `
    <div style="margin-top:14px;">
      <button type="button" data-run style="padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);">Run</button>
      <div role="region" tabindex="0" aria-label="Render counts" style="overflow-x:auto;margin-top:10px;">
        <table style="width:100%;min-width:520px;border-collapse:collapse;font-size:12.5px;color:var(--casebook-ink);">
          <caption style="text-align:left;color:var(--casebook-ink-muted);padding-bottom:6px;">A row through ${renders} parent re-renders, each with a new filter, then one click</caption>
          <thead><tr style="text-align:left;border-bottom:1px solid var(--casebook-border);">
            <th scope="col" style="padding:6px 8px 6px 0;">Version</th>
            <th scope="col" style="padding:6px 8px;">Re-renders skipped</th>
            <th scope="col" style="padding:6px 8px;">Prop comparisons</th>
            <th scope="col" style="padding:6px 0 6px 8px;">Click sees filter</th>
          </tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
      <p data-summary role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);"></p>
    </div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const results = VERSIONS.map((v) => ({ v, r: simulate(v) }));
    host.querySelector('[data-rows]').innerHTML = results.map(({ v, r }) => {
      const stale = r.seen !== r.current;
      const wasted = v.label !== 'No memo' && r.skips === 0;
      return `<tr style="border-bottom:1px solid var(--casebook-border);">
        <td style="padding:8px 8px 8px 0;vertical-align:top;"><div>${v.label}</div><div style="font-family:var(--casebook-mono,monospace);font-size:11.5px;color:var(--casebook-ink-muted);">${v.note.replace(/</g, '&lt;')}</div></td>
        <td style="padding:8px;vertical-align:top;color:${wasted ? BAD : 'inherit'};">${r.skips} of ${renders}${wasted ? ' (memo never hit)' : ''}</td>
        <td style="padding:8px;vertical-align:top;">${r.compares}</td>
        <td style="padding:8px 0 8px 8px;vertical-align:top;color:${stale ? BAD : OK};font-weight:600;">${r.seen}${stale ? ` (stale; current is ${r.current})` : ''}</td>
      </tr>`;
    }).join('');
    host.querySelector('[data-summary]').textContent = 'Inline props: memo compared every time and skipped nothing. Custom compare: skipped everything and kept a stale handler. Stable props: skipped everything with a current handler.';
  });
}
