import { wireToggleDemo, PRM } from './_demo-utils.js';

const PHOTOS = 8;

export function initDemo(root) {
  let timer;

  function setup(vp, respects) {
    clearInterval(timer);
    let reduce = PRM;
    let held = PRM && !respects;
    let done = 1;
    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';
    vp.innerHTML = `<style>
@keyframes cbk-rm-spin{to{transform:rotate(360deg)}}
@keyframes cbk-rm-bounce{to{transform:translateY(-10px)}}
[data-rm-moving] [data-ring]{animation:cbk-rm-spin .8s linear infinite!important}
[data-rm-moving] [data-badge]{animation:cbk-rm-bounce .5s ease-in-out infinite alternate!important}
</style>
<div class="dk-p-14-16">
  <label class="dk-flex dk-items-center dk-gap-10 dk-min-h-44 dk-fs-13 dk-pointer dk-ink">
    <input class="dk-w-20 dk-h-20 dk-flex-none" type="checkbox" data-reduce ${reduce ? 'checked' : ''}> Reduce Motion is on
  </label>
  <div class="dk-flex dk-gap-10 dk-items-center dk-min-h-92 dk-m-y8 dk-p-12-10 dk-border-box dk-bg-surface-2 dk-border dk-r-6 dk-fs-13 dk-ink" data-stage>
    <div class="dk-flex-none dk-w-28 dk-h-28 dk-border-box dk-r-full dk-border-4-solid-border dk-border-top-color-accent" data-ring aria-hidden="true"></div>
    <div class="dk-flex-1 dk-min-w-0">Uploading photos<div class="dk-min-h-20 dk-tabular" data-count></div></div>
    <span class="dk-flex-none dk-bg-accent dk-on-accent dk-fs-12 dk-fw-700 dk-p-3-9 dk-r-10" data-badge>3 new</span>
  </div>
  <p class="dk-fs-13 dk-lh-15 dk-m-0 dk-min-h-60 dk-ink" data-out aria-live="polite"></p>
  <button class="dk-btn" type="button" data-play hidden>Show the movement anyway</button>
</div>`;
    const $ = s => vp.querySelector(s);

    function draw() {
      const calm = respects && reduce;
      $('[data-stage]').toggleAttribute('data-rm-moving', !calm && !held);
      $('[data-ring]').style.display = calm ? 'none' : '';
      $('[data-count]').textContent = calm ? `${done} of ${PHOTOS} done` : '';
      $('[data-play]').hidden = !held;
      $('[data-out]').textContent = held
        ? 'Your device asks for less motion, so this example waits. A page with this bug would not.'
        : calm ? 'The spinner and the bounce are gone. A count says the upload is still going, without movement.'
        : reduce ? 'The switch is on and the page ignores it. Everything still moves.'
        : 'Reduce Motion is off, so the movement is fine. Turn it on above.';
    }

    $('[data-reduce]').addEventListener('change', e => { reduce = e.target.checked; if (!reduce) held = false; draw(); });
    $('[data-play]').addEventListener('click', () => { held = false; draw(); $('[data-reduce]').focus(); });
    timer = setInterval(() => {
      if (!vp.isConnected) return clearInterval(timer);
      done = done % PHOTOS + 1;
      if (respects && reduce) $('[data-count]').textContent = `${done} of ${PHOTOS} done`;
    }, 1200);
    draw();
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
