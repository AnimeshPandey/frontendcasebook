import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SOURCE = 'export const api = (path) => fetch(process.env.API_URL + path);';
const ENVS = { production: 'https://api.shop.example', staging: 'https://staging-api.shop.example' };

const sha = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

function setup(vp, mode) {
  const cache = new Map();
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>// turbo.json
"build": { "outputs": ["dist/**"]${mode === 'fixed' ? ', "env": ["API_URL"]' : ''} }
# CI
turbo run build${mode === 'fixed' ? '' : ' --env-mode=loose'}</code></pre>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-env="production" style="${BTN}font-weight:600;">Build for production</button>
      <button type="button" data-env="staging" style="${BTN}font-weight:600;">Build for staging</button>
    </div>
    <div role="log" aria-label="Build log"><ol data-log style="margin:8px 0 0;padding-inline-start:20px;font-size:13px;line-height:1.6;color:var(--casebook-ink);word-break:break-word;"></ol></div>`;

  const $ = (s) => vp.querySelector(s);
  vp.querySelectorAll('[data-env]').forEach((btn) => btn.addEventListener('click', async () => {
    const env = btn.dataset.env;
    const url = ENVS[env];
    const hashed = mode === 'fixed' ? `${SOURCE}\nAPI_URL=${url}` : SOURCE;
    const key = (await sha(hashed)).slice(0, 12);
    const hit = cache.has(key);
    const output = hit ? cache.get(key) : `fetch("${url}" + path)`;
    if (!hit) cache.set(key, output);
    const wrong = !output.includes(`"${url}"`);
    const li = document.createElement('li');
    li.innerHTML = `${env}: hash <code>${key}</code>, ${hit ? 'cache hit, restored dist/' : 'cache miss, built'}. Bundle calls <code style="color:${wrong ? BAD : OK};">${output.match(/"([^"]+)"/)[1]}</code>${wrong ? ` <strong style="color:${BAD};">The ${env} build is calling the ${env === 'staging' ? 'production' : 'staging'} API.</strong>` : ''}`;
    $('[data-log]').append(li);
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
