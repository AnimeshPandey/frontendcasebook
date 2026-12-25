const FILTERS = ['Last 7 days', 'Last 14 days', 'Last 30 days', 'Last 90 days', 'Last year', 'All time'];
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
    <div class="dk-mt-14">
      <button class="dk-btn" type="button" data-run>Run</button>
      <div class="dk-overflow-x-auto dk-mt-10" role="region" tabindex="0" aria-label="Render counts">
        <table class="dk-w-full dk-min-w-520 dk-collapse dk-fs-12-5 dk-ink">
          <caption class="dk-text-left dk-muted dk-p-b-6">A row through ${renders} parent re-renders, each with a new filter, then one click</caption>
          <thead><tr class="dk-text-left dk-border-b">
            <th class="dk-p-6-8-6-0" scope="col">Version</th>
            <th class="dk-p-6-8" scope="col">Re-renders skipped</th>
            <th class="dk-p-6-8" scope="col">Prop comparisons</th>
            <th class="dk-p-6-0-6-8" scope="col">Click sees filter</th>
          </tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
      <p class="dk-m-t8 dk-fs-13 dk-ink" data-summary role="status"></p>
    </div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const results = VERSIONS.map((v) => ({ v, r: simulate(v) }));
    host.querySelector('[data-rows]').innerHTML = results.map(({ v, r }) => {
      const stale = r.seen !== r.current;
      const wasted = v.label !== 'No memo' && r.skips === 0;
      return `<tr class="dk-border-b">
        <td class="dk-p-8-8-8-0 dk-va-top"><div>${v.label}</div><div class="dk-mono dk-fs-11-5 dk-muted">${v.note.replace(/</g, '&lt;')}</div></td>
        <td class="dk-p-8 dk-va-top ${wasted ? 'dk-bad' : 'dk-c-inherit'}">${r.skips} of ${renders}${wasted ? ' (memo never hit)' : ''}</td>
        <td class="dk-p-8 dk-va-top">${r.compares}</td>
        <td class="dk-p-8-0-8-8 dk-va-top ${stale ? 'dk-bad' : 'dk-ok'} dk-fw-600">${r.seen}${stale ? ` (stale; current is ${r.current})` : ''}</td>
      </tr>`;
    }).join('');
    host.querySelector('[data-summary]').textContent = 'Inline props: memo compared every time and skipped nothing. Custom compare: skipped everything and kept a stale handler. Stable props: skipped everything with a current handler.';
  });
}
