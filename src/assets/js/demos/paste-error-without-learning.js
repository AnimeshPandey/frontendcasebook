import { wireToggleDemo } from './_demo-utils.js';

const ERR = 'TypeError: Cannot read properties of undefined (reading "map") at List.tsx:42';

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken(vp) {
      vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b8">Paste raw error only → generic fix.</p>
<textarea class="dk-w-full dk-h-56 dk-fs-11 dk-p-8 dk-border dk-r-6" readonly aria-label="What was pasted">${ERR}</textarea>
<div class="dk-mt-8 dk-p-10 dk-bg-surface-2 dk-r-6 dk-fs-12">AI: "Try optional chaining: data?.map(...)"</div></div>`;
    },
    renderFixed(vp) {
      vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b8">Add one-sentence hypothesis → teaching answer.</p>
<textarea class="dk-w-full dk-h-56 dk-fs-11 dk-p-8 dk-border dk-r-6" readonly aria-label="What was pasted">${ERR}\n\nHypothesis: items is undefined because fetch returned before setState.</textarea>
<div class="dk-mt-8 dk-p-10 dk-bg-surface-2 dk-r-6 dk-fs-12">AI: "You're right. Guard with default [] or loading state so .map never runs on undefined."</div></div>`;
    },
  });
}
