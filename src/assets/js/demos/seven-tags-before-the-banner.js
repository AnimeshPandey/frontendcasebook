import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const SCRIPTS = [
  { name: 'cart and checkout', category: 'necessary', cookies: ['session'] },
  { name: 'consent manager', category: 'necessary', cookies: [] },
  { name: 'error monitoring', category: 'necessary', cookies: [] },
  { name: 'analytics', category: 'analytics', cookies: ['an_id', 'an_session'] },
  { name: 'session replay', category: 'analytics', cookies: ['replay_id'] },
  { name: 'A/B testing', category: 'personalization', cookies: ['ab_bucket'] },
  { name: 'recommendations', category: 'personalization', cookies: ['reco_id'] },
  { name: 'ad pixel', category: 'marketing', cookies: ['ad_click'] },
  { name: 'retargeting tag', category: 'marketing', cookies: ['rt_uid'] },
  { name: 'affiliate tracker', category: 'marketing', cookies: ['aff_ref'] },
];
export const ANSWERS = {
  reject: { label: 'Reject all', granted: [] },
  analytics: { label: 'Analytics only', granted: ['analytics'] },
  all: { label: 'Accept all', granted: ['analytics', 'personalization', 'marketing'] },
};
const OPTIONAL = SCRIPTS.filter((s) => s.category !== 'necessary');

// marketing-waits is the half-measure the story tests: only ad tags wait.
export function runs(policy, script, granted) {
  return script.category === 'necessary' || policy === 'head'
    || (policy === 'marketing-waits' && script.category !== 'marketing')
    || granted.includes(script.category);
}

function tally(policy, granted, stored) {
  const cookies = (xs) => xs.flatMap((s) => s.cookies);
  const before = stored ? [] : OPTIONAL.filter((s) => runs(policy, s, []));
  const ran = OPTIONAL.filter((s) => runs(policy, s, granted));
  const refused = ran.filter((s) => !granted.includes(s.category));
  return { banner: !stored, before, cookiesBefore: cookies(before), ran, cookies: cookies(ran), refused, refusedCookies: cookies(refused) };
}
export const firstVisit = (policy, granted) => tally(policy, granted, false);
export const returnVisit = (policy, granted) => tally(policy, granted, true);

const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
const consentCookie = (granted) => `consent=${granted.join('.') || 'none'}`;

function setup(vp, policy) {
  const fixed = policy === 'gated';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;overflow-wrap:anywhere;">A shop page with ten scripts: three it needs and seven optional ones. ${fixed ? 'The optional ones wait in a loader that reads the stored choice, and no answer counts as no.' : 'All ten sit in the page head, as they did before the banner was added.'}</p>
    <div data-banner style="margin-top:10px;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-surface-2);">
      <p style="margin:0 0 6px;font-size:13px;overflow-wrap:anywhere;">We'd like to use cookies for analytics, personalization and ads.</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">${Object.entries(ANSWERS).map(([k, a]) => btn(a.label, `data-answer="${k}"`)).join('')}</div>
    </div>
    <div class="dk-mt-10" style="display:flex;flex-wrap:wrap;gap:8px;">${btn('Visit again', 'data-again disabled')}${btn('Start over', 'data-reset')}</div>
    <div data-out role="status" class="dk-mt-10" style="font-size:13px;line-height:1.5;overflow-wrap:anywhere;"></div>
    <p data-detail style="margin:6px 0 0;font-size:12px;line-height:1.5;color:var(--casebook-ink-muted);overflow-wrap:anywhere;"></p>`;
  const banner = vp.querySelector('[data-banner]');
  const again = vp.querySelector('[data-again]');
  let jar, stored, visits;

  const show = (msg, tone, ran, granted) => {
    vp.querySelector('[data-out]').innerHTML = status(msg, tone);
    const names = ran.length ? ran.map((s) => (granted.includes(s.category) ? s.name : `${s.name} (no consent)`)).join(', ') : 'none';
    vp.querySelector('[data-detail]').textContent = `Optional scripts that ran: ${names}. Cookies in the jar (${jar.size}): ${[...jar].join(', ')}.`;
  };

  function waiting() {
    jar = new Set(['session']);
    stored = null;
    visits = 1;
    banner.hidden = false;
    again.disabled = true;
    const t = firstVisit(policy, []);
    t.cookiesBefore.forEach((c) => jar.add(c));
    show(`The banner is waiting. Already ran: ${t.before.length} of ${OPTIONAL.length} optional scripts, which set ${n(t.cookiesBefore.length, 'cookie')}.`, t.before.length ? 'bad' : 'ok', t.before, []);
  }

  vp.querySelectorAll('[data-answer]').forEach((b) => b.addEventListener('click', () => {
    const a = ANSWERS[b.dataset.answer];
    const t = firstVisit(policy, a.granted);
    stored = a.granted;
    t.cookies.forEach((c) => jar.add(c));
    jar.add(consentCookie(stored));
    banner.hidden = true;
    again.disabled = false;
    again.focus();
    const msg = t.refused.length
      ? `You chose ${a.label}, but ${n(t.refused.length, 'refused script')} had already run and set ${n(t.refusedCookies.length, 'cookie')}. They stay in the jar.`
      : `You chose ${a.label}. Refused scripts that ran: 0. ${fixed ? `Loaded after your answer: ${n(t.ran.length, 'script')}, ${n(t.cookies.length, 'cookie')}.` : `All ${t.before.length} optional scripts had run before you answered.`}`;
    show(msg, t.refused.length ? 'bad' : t.before.length ? 'warn' : 'ok', t.ran, stored);
  }));

  again.addEventListener('click', () => {
    const t = returnVisit(policy, stored);
    visits += 1;
    t.cookies.forEach((c) => jar.add(c));
    const how = fixed ? `The loader read ${consentCookie(stored)}.` : 'The scripts in the head never check it.';
    const msg = `Visit ${visits}: no banner, a choice is stored. ${how} ${n(t.ran.length, 'optional script')} ran${t.refused.length ? `, ${t.refused.length} of them refused, setting ${n(t.refusedCookies.length, 'cookie')} you said no to.` : ', none of them refused.'}`;
    show(msg, t.refused.length ? 'bad' : 'ok', t.ran, stored);
  });

  vp.querySelector('[data-reset]').addEventListener('click', () => {
    waiting();
    banner.querySelector('button').focus();
  });
  waiting();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'head'),
    renderFixed: (vp) => setup(vp, 'gated'),
  });
}
