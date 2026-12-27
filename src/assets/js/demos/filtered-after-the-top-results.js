import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const TENANTS = { cobble: 'Cobble Yoga', brightwell: 'Brightwell Dental', alder: 'Alder Clinics' };

// One shared index. The scores stand in for similarity to "How do I turn on single sign-on?" and are made up.
export const DOCS = [
  ['alder', 'Turn on single sign-on for staff', 0.93],
  ['alder', 'Single sign-on with your identity provider', 0.91],
  ['alder', 'Fix a failed single sign-on login', 0.89],
  ['alder', 'Sign-on settings for new locations', 0.87],
  ['alder', 'Require single sign-on for managers', 0.86],
  ['brightwell', 'Signing in through your work account', 0.85],
  ['alder', 'Renew the single sign-on certificate', 0.84],
  ['alder', 'Turn off password logins', 0.83],
  ['brightwell', 'Our sign-on rollout checklist', 0.81],
  ['cobble', 'Let teachers sign in with the studio account', 0.8],
  ['cobble', 'Reset a member password', 0.62],
  ['alder', 'Export attendance', 0.24],
  ['cobble', 'Add a class to the timetable', 0.21],
  ['brightwell', 'Change opening hours', 0.18],
].map(([tenant, title, score]) => ({ tenant, title, score }));

export const NEW_ARTICLES = [
  ['Sign-on for franchise owners', 0.88],
  ['Single sign-on questions from reception', 0.875],
  ['Map sign-on groups to roles', 0.855],
  ['Sign-on on shared front desk computers', 0.845],
  ['Test single sign-on before rollout', 0.825],
  ['Move staff from passwords to sign-on', 0.815],
].map(([title, score]) => ({ tenant: 'alder', title, score }));

export function search(docs, { tenant, k, filterFirst }) {
  const candidates = filterFirst ? docs.filter((d) => d.tenant === tenant) : docs;
  const ranked = [...candidates].sort((a, b) => b.score - a.score);
  const fetched = ranked.slice(0, k);
  const kept = fetched.filter((d) => d.tenant === tenant);
  // the asker's best article, wherever it was ranked
  const wanted = ranked.findIndex((d) => d.tenant === tenant);
  return { ranked, fetched, kept, wantedRank: wanted + 1, wanted: ranked[wanted] };
}

const row = (d, i, tenant) => {
  const mine = d.tenant === tenant;
  return `<li class="dk-p-6-0 dk-border-t"><span class="dk-fw-600">${i + 1}. ${d.title}</span><br><span class="dk-fs-12 dk-muted">${TENANTS[d.tenant]}, score ${d.score.toFixed(3)}: </span><span class="dk-fs-12 ${mine ? 'dk-ok' : 'dk-bad'}">${mine ? 'kept' : 'dropped, not theirs'}</span></li>`;
};

export function initDemo(root) {
  const state = { tenant: 'cobble', k: 5, more: false };
  let filterFirst = true;

  const controls = (label, key, options) =>
    `<div role="group" aria-label="${label}" class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-mt-8"><span class="dk-fs-12 dk-muted">${label}</span>${options
      .map(([value, text]) => btn(text, `data-key="${key}" data-value="${value}"`))
      .join('')}</div>`;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">One index holds the help articles of every customer. Someone asks: <strong>How do I turn on single sign-on?</strong> They may only see their own company's articles.</p>
        ${controls('Who is asking', 'tenant', Object.entries(TENANTS))}
        ${controls('Results fetched', 'k', [[5, 'Top 5'], [10, 'Top 10'], [20, 'Top 20']])}
        <label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-more> <span class="dk-flex-1 dk-min-w-0">Alder Clinics publishes 6 more sign-on articles</span></label>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-key]');
        if (!button) return;
        state[button.dataset.key] = button.dataset.key === 'k' ? Number(button.dataset.value) : button.dataset.value;
        draw(vp);
      });
      vp.querySelector('[data-more]').addEventListener('change', (event) => {
        state.more = event.target.checked;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-key]')) {
      const on = String(state[button.dataset.key]) === button.dataset.value;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const docs = state.more ? [...DOCS, ...NEW_ARTICLES] : DOCS;
    const r = search(docs, { tenant: state.tenant, k: state.k, filterFirst });
    const found = r.kept.length > 0;
    const headline = filterFirst
      ? `Searched ${TENANTS[state.tenant]} articles only. Fetched ${r.fetched.length}, kept ${r.kept.length}.`
      : `Fetched the top ${r.fetched.length} of all customers, then filtered. Kept ${r.kept.length}.`;
    const answer = found
      ? `The assistant answers from “${r.kept[0].title}”.`
      : 'The assistant says: “I could not find anything about that.”';
    const note = found
      ? ''
      : `<p class="dk-m-t6">Their own article, “${r.wanted.title}”, is ranked ${r.wantedRank}. The cut is at ${state.k}.</p>`;
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0" role="status">${status(headline, found ? 'ok' : 'bad')} ${answer}</p>${note}
      <ul class="dk-list-none dk-m-0 dk-mt-8 dk-p-0 dk-tabular">${r.fetched.map((d, i) => row(d, i, state.tenant)).join('')}</ul>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { filterFirst = false; draw(vp); },
    renderFixed: (vp) => { filterFirst = true; draw(vp); },
  });
}
