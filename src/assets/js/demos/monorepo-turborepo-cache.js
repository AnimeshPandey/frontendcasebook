import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const SOURCE = 'export const api = (path) => fetch(process.env.API_URL + path);';
const ENVS = { production: 'https://api.shop.example', staging: 'https://staging-api.shop.example' };

const sha = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

function setup(vp, mode) {
  const cache = new Map();
  vp.innerHTML = `
    <pre class="dk-m-0 dk-p-8-10 dk-border dk-r-8 dk-fs-12 dk-overflow-auto"><code>// turbo.json
"build": { "outputs": ["dist/**"]${mode === 'fixed' ? ', "env": ["API_URL"]' : ''} }
# CI
turbo run build${mode === 'fixed' ? '' : ' --env-mode=loose'}</code></pre>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">
      <button class="dk-btn" type="button" data-env="production">Build for production</button>
      <button class="dk-btn" type="button" data-env="staging">Build for staging</button>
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
    li.innerHTML = `${env}: hash <code>${key}</code>, ${hit ? 'cache hit, restored dist/' : 'cache miss, built'}. Bundle calls <code style="color:${wrong ? BAD : OK};">${output.match(/"([^"]+)"/)[1]}</code>${wrong ? ` <strong class="dk-bad">The ${env} build is calling the ${env === 'staging' ? 'production' : 'staging'} API.</strong>` : ''}`;
    $('[data-log]').append(li);
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
