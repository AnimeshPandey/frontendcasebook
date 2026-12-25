import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const EMAILS = 100000;
const SEED = 1332;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (next) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());

// The book's model, chapter 133: 20% customers, 3 timings per address, hashing adds 80 ms to 120 ms with 40 ms of noise.
export function enumerate(emails, mode, seed = SEED) {
  const next = mulberry32(seed);
  let found = 0;
  let wrong = 0;
  for (let i = 0; i < emails; i++) {
    const exists = next() < 0.2;
    let guess = false;
    if (mode === 'message' || mode === 'signup') guess = exists;
    if (mode === 'timing') {
      let t = 0;
      for (let k = 0; k < 3; k++) t += 120 + (exists ? 80 : 0) + 40 * normal(next);
      guess = t / 3 > 160;
    }
    if (guess && exists) found++;
    if (guess && !exists) wrong++;
  }
  return { found, wrong };
}

export function signInMs(emails, hashAlways, seed = SEED) {
  const next = mulberry32(seed);
  const sum = { customer: 0, other: 0 };
  const n = { customer: 0, other: 0 };
  for (let i = 0; i < emails; i++) {
    const who = next() < 0.2 ? 'customer' : 'other';
    let t = 0;
    for (let k = 0; k < 3; k++) t += 120 + (hashAlways || who === 'customer' ? 80 : 0) + 40 * normal(next);
    sum[who] += t / 3;
    n[who]++;
  }
  return { customer: Math.round(sum.customer / n.customer), other: Math.round(sum.other / n.other) };
}

export const FORMS = [
  {
    name: 'Password reset',
    mode: 'message',
    broken: ["We've sent you a reset link.", 'No account with that email.'],
    fixed: 'If that email has an account, we have sent it a link.',
    inbox: ['a reset link', 'nothing'],
  },
  {
    name: 'Sign-in with a wrong password',
    mode: 'timing',
    broken: ['Wrong email or password.', 'Wrong email or password.'],
    fixed: 'Wrong email or password.',
  },
  {
    name: 'Sign-up',
    mode: 'signup',
    broken: ['That email is already registered.', 'Check your email to finish signing up.'],
    fixed: 'Check your email to finish signing up.',
    inbox: ['"You already have an account", with sign-in and reset links', 'a link to finish signing up'],
  },
];

export function runScript(fixed, emails = EMAILS) {
  const ms = signInMs(emails, fixed);
  const rows = FORMS.map((f) => ({
    name: f.name,
    says: fixed ? [f.fixed, f.fixed] : f.broken,
    ms: f.mode === 'timing' ? [ms.customer, ms.other] : null,
    inbox: fixed ? f.inbox : null,
    ...enumerate(emails, fixed ? 'none' : f.mode),
  }));
  const best = rows.reduce((a, b) => (b.found - b.wrong > a.found - a.wrong ? b : a));
  return { rows, best, ms };
}

const fmt = (n) => n.toLocaleString('en-US');
const guesses = (n) => (n ? `${fmt(n)} wrong guesses` : 'no wrong guesses');

function row(r) {
  const time = (i) => (r.ms ? ` <span class="dk-muted">(${r.ms[i]} ms on average)</span>` : '');
  const inbox = r.inbox ? `<span class="dk-block dk-mt-4 dk-fs-12 dk-muted dk-break">Then by email, which only the owner reads: Bruno gets ${r.inbox[0]}; the other address gets ${r.inbox[1]}.</span>` : '';
  const named = r.found ? `${status(`${fmt(r.found)} customers named`, 'bad')}, ${guesses(r.wrong)}` : status('0 customers named', 'ok');
  return `<li class="dk-p-8-0 dk-border-t">
    <strong>${r.name}</strong>
    <span class="dk-block dk-mt-4 dk-break">Bruno's address: "${r.says[0]}"${time(0)}</span>
    <span class="dk-block dk-break">An address with no account: "${r.says[1]}"${time(1)}</span>
    ${inbox}
    <span class="dk-block dk-mt-4">${named}</span>
  </li>`;
}

function verdict(r, fixed) {
  const timing = r.rows.find((x) => x.ms);
  if (fixed) return `${status(`The script's list: ${fmt(r.best.found)} customers.`, 'ok')} All ${fmt(EMAILS)} addresses got the same words, and sign-in took about ${r.ms.customer} ms for customers and ${r.ms.other} ms for everyone else, so nothing on screen says who has an account.`;
  return `${status(`The script's list: ${fmt(r.best.found)} customers out of ${fmt(EMAILS)} addresses, ${guesses(r.best.wrong)}, from the ${r.best.name.toLowerCase()} form.`, 'bad')} Fix only the two messages and sign-in timing still names ${fmt(timing.found)}, with ${guesses(timing.wrong)}.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A script sends each of the shop's three forms two addresses, Bruno's and one with no account, then checks ${fmt(EMAILS)} addresses the same way. One in five of them belongs to a customer. ${fixed
      ? 'Every form gives every address the same answer in the same time, and the email says the rest.'
      : 'Reset and sign-up say whether the account exists, and sign-in hashes the password only for real accounts.'}</p>
    <div class="dk-mt-8">${btn('Run the script', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-rows></ul>`;
  const out = vp.querySelector('[data-out]');
  const list = vp.querySelector('[data-rows]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = runScript(fixed);
    list.innerHTML = r.rows.map(row).join('');
    out.innerHTML = verdict(r, fixed);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
