import { wireToggleDemo } from './_demo-utils.js';

// What runs on the server. The page is only one of the things that can call it.
export function deletePost(posts, session, id, { check }) {
  if (check && session?.role !== 'admin') return { status: 403, posts };
  return { status: 200, posts: posts.filter((post) => post.id !== id) };
}

export function initDemo(root) {
  const draw = (vp, check) => {
    let posts = [{ id: 7, title: 'Summer opening hours' }];
    const session = { user: 'sam', role: 'reader' };
    vp.innerHTML = `<p class="dk-fs-13">Signed in as Sam, a reader. There is no delete button.</p>
      <ul class="dk-fs-13" data-list></ul>
      <button type="button" class="dk-btn dk-mt-8" data-send>Call deletePost(7) yourself</button>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const list = () => {
      vp.querySelector('[data-list]').replaceChildren(...(posts.length ? posts : [{ title: 'No posts' }]).map((post) => {
        const li = document.createElement('li');
        li.textContent = post.title;
        return li;
      }));
    };
    list();
    vp.querySelector('[data-send]').addEventListener('click', (event) => {
      event.currentTarget.disabled = true;
      const reply = deletePost(posts, session, 7, { check });
      posts = reply.posts;
      list();
      const ok = reply.status === 403;
      vp.querySelector('[data-out]').innerHTML = `The pretend server ${ok ? 'refused' : 'accepted'} the call: <strong class="${ok ? 'dk-ok' : 'dk-bad'}">${reply.status}</strong>. ${ok ? 'The post is still there.' : 'A reader deleted the post.'}`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
