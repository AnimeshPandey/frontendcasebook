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
<div style="padding:14px 16px;">
  <label style="display:flex;align-items:center;gap:10px;min-height:44px;font-size:13px;cursor:pointer;color:var(--casebook-ink);">
    <input type="checkbox" data-reduce ${reduce ? 'checked' : ''} style="width:20px;height:20px;flex:none;"> Reduce Motion is on
  </label>
  <div data-stage style="display:flex;gap:10px;align-items:center;min-height:92px;margin:8px 0;padding:12px 10px;box-sizing:border-box;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;color:var(--casebook-ink);">
    <div data-ring aria-hidden="true" style="flex:none;width:28px;height:28px;box-sizing:border-box;border-radius:50%;border:4px solid var(--casebook-border);border-top-color:var(--casebook-accent);"></div>
    <div style="flex:1;min-width:0;">Uploading photos<div data-count style="min-height:20px;font-variant-numeric:tabular-nums;"></div></div>
    <span data-badge style="flex:none;background:var(--casebook-accent);color:var(--casebook-accent-contrast);font-size:12px;font-weight:700;padding:3px 9px;border-radius:10px;">3 new</span>
  </div>
  <p data-out aria-live="polite" style="font-size:13px;line-height:1.5;margin:0;min-height:60px;color:var(--casebook-ink);"></p>
  <button type="button" data-play hidden style="${btn}">Show the movement anyway</button>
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
