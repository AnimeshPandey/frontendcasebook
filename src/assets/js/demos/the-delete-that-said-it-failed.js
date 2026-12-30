import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, checks) => {
  const onServer = new Set(['Draft invoice']);
  // A stand-in for the server: the first delete works and sends back no body.
  const remove = async (name) => (onServer.delete(name)
    ? new Response(null, { status: 204 })
    : new Response(JSON.stringify({ message: 'Not found' }), { status: 404 }));

  vp.innerHTML = `<ul class="dk-m-0 dk-fs-13 dk-lh-15" aria-label="Invoices" data-list><li>Draft invoice</li></ul>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-del>Delete</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15" data-server>On the server: 1 invoice</p>`;
  const list = vp.querySelector('[data-list]');
  const status = vp.querySelector('[data-state]');
  let done = false;
  vp.querySelector('[data-del]').addEventListener('click', async (event) => {
    if (done) return;
    const button = event.currentTarget;
    try {
      const reply = await remove('Draft invoice');
      if (!reply.ok) throw new Error(`the server said ${reply.status}`);
      if (!checks) await reply.json();
      else {
        const text = await reply.text(); // empty for a 204
        if (text) JSON.parse(text);
      }
      list.textContent = '';
      status.textContent = 'Deleted.';
      done = true;
      button.setAttribute('aria-disabled', 'true'); // there is nothing left to delete
      status.className = 'dk-ok';
    } catch (error) {
      status.textContent = `Could not delete: ${error.name === 'SyntaxError' ? 'the reply was not JSON' : error.message}.`;
      status.className = 'dk-bad';
    }
    vp.querySelector('[data-server]').textContent = `On the server: ${onServer.size} ${onServer.size === 1 ? 'invoice' : 'invoices'}`;
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
