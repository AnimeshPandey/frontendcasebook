import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const COUNT = 10000;
const SEED = 118;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

export const PATHS = ['site', 'platform', 'screenshot', 'edit'];

// Same draws as the book's images(), so the counts match chapter 118.
export function images(rng = mulberry32(SEED), n = COUNT) {
  return Array.from({ length: n }, () => {
    const r = rng.next();
    const path = r < 0.4 ? 'site' : r < 0.75 ? 'platform' : r < 0.9 ? 'screenshot' : 'edit';
    return { path, platformKeeps: rng.next() < 0.4, editorKeeps: rng.next() < 0.3, wm: rng.next() };
  });
}

export const WATERMARK_SURVIVES = { site: 1, platform: 0.97, screenshot: 0.9, edit: 0.7 };

export const MARK = [
  { how: "a visible label in the product's own UI", label: true, manifest: 'none', watermark: false },
  { how: 'C2PA manifest embedded; the CDN drops it when it resizes', label: false, manifest: 'stripped', watermark: false },
  { how: 'C2PA manifest; the CDN keeps it and signs its own edits', label: false, manifest: 'kept', watermark: false },
  { how: 'the same, plus an invisible watermark that finds the manifest again', label: false, manifest: 'kept', watermark: true },
];

export function recoverable(i, m) {
  if (m.watermark && i.wm < WATERMARK_SURVIVES[i.path]) return true;
  if (i.path === 'site') return m.label || m.manifest === 'kept';
  if (m.manifest !== 'kept') return false;
  return i.path === 'platform' ? i.platformKeeps : i.path === 'edit' ? i.editorKeeps : false;
}

export function mark(is, m) {
  const by = Object.fromEntries(PATHS.map((p) => [p, { n: 0, ok: 0 }]));
  for (const i of is) {
    by[i.path].n++;
    if (recoverable(i, m)) by[i.path].ok++;
  }
  const pct = (p) => (by[p].ok / by[p].n) * 100;
  const all = PATHS.reduce((s, p) => s + by[p].ok, 0);
  return { site: pct('site'), platform: pct('platform'), screenshot: pct('screenshot'), edit: pct('edit'), overall: (all / is.length) * 100, all, by };
}

export const WHERE = {
  site: "Seen only on the product's pages",
  platform: 'Uploaded to another platform',
  screenshot: 'Screenshotted',
  edit: 'Cropped in an editor',
};
export const COLUMNS = {
  broken: ['The badge in the app', 'A manifest the CDN drops'],
  fixed: ['A manifest the CDN signs again', 'The same, plus a watermark'],
};

export const n = (x) => x.toLocaleString('en-US');
export const pc = (x) => `${x.toFixed(0)}%`;

function cell(ok, total) {
  const tone = ok === 0 ? ' dk-bad' : ok / total >= 0.9 ? ' dk-ok' : '';
  return `<td class="dk-p-4-6 dk-border-b"><span class="dk-fw-700${tone}">${n(ok)}</span><span class="dk-block dk-muted">${pc((ok / total) * 100)}</span></td>`;
}

function table(fixed, runs) {
  const head = 'dk-p-4-6 dk-border-b dk-text-left';
  const rows = PATHS.map((p) => `
    <tr>
      <th scope="row" class="${head} dk-fw-400">${WHERE[p]}<span class="dk-block dk-muted">${n(runs[0].by[p].n)} images</span></th>
      ${runs.map((r) => cell(r.by[p].ok, r.by[p].n)).join('')}
    </tr>`).join('');
  return `
    <div class="dk-overflow-x-auto dk-mt-10">
      <table class="dk-w-full dk-collapse dk-fs-12 dk-tabular">
        <caption class="dk-text-left dk-muted dk-p-4-0">Images that can still say a model made them</caption>
        <thead><tr>
          <th scope="col" class="${head}">Where the image went</th>
          ${COLUMNS[fixed ? 'fixed' : 'broken'].map((c) => `<th scope="col" class="${head}">${c}</th>`).join('')}
        </tr></thead>
        <tbody>${rows}
          <tr>
            <th scope="row" class="${head}">All images<span class="dk-block dk-muted dk-fw-400">${n(COUNT)} images</span></th>
            ${runs.map((r) => cell(r.all, COUNT)).join('')}
          </tr>
        </tbody>
      </table>
    </div>`;
}

export function report(fixed, is = images()) {
  const runs = (fixed ? MARK.slice(2) : MARK.slice(0, 2)).map((m) => mark(is, m));
  const [a, b] = runs;
  const out = fixed
    ? status(`${n(b.all)} of ${n(COUNT)} images can still be traced to their credentials.`, 'ok')
    : status(`${n(b.all)} of ${n(COUNT)} images carry their credentials, not even the ${n(b.by.site.n)} seen only on the product's pages.`, 'bad');
  const detail = fixed
    ? `<p class="dk-m-t8">With the CDN signing its resize as a new action, the manifest reaches ${n(a.all)} (${pc(a.overall)}): all ${n(a.by.site.ok)} on the product's pages, ${n(a.by.platform.ok)} of ${n(a.by.platform.n)} platform uploads and ${n(a.by.edit.ok)} of ${n(a.by.edit.n)} crops.</p>
      <p class="dk-m-t8">A screenshot is a new file with no metadata, so the manifest reaches ${n(a.by.screenshot.ok)} of ${n(a.by.screenshot.n)} screenshots. The watermark finds it again for ${n(b.by.screenshot.ok)} of them.</p>`
    : `<p class="dk-m-t8">The CDN re-encodes every image to WebP at five widths for <code>srcset</code> and drops the manifest on the way. Every copy anyone sees, saves or shares starts from one of those files.</p>
      <p class="dk-m-t8">The badge in the app reached ${n(a.all)} (${pc(a.overall)}), and only while people looked at the product's own pages.</p>`;
  return { out, detail: detail + table(fixed, runs), runs };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A brand studio generates ${n(COUNT)} campaign images, and each one is signed with a C2PA manifest saying a model made it. Then they go out: 4 in 10 are seen only on the product's pages, and the rest are uploaded elsewhere, screenshotted or cropped. ${fixed
      ? 'The CDN keeps the manifest and signs its own resize. The second column adds an invisible watermark that points back to a stored copy of the manifest.'
      : 'The CDN resizes each image for the page and writes new files without the manifest. The first column is the badge the product showed before.'}</p>
    <div class="dk-mt-8">${btn(`Publish ${n(COUNT)} images`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = report(fixed);
    vp.querySelector('[data-out]').innerHTML = r.out;
    vp.querySelector('[data-detail]').innerHTML = r.detail;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
