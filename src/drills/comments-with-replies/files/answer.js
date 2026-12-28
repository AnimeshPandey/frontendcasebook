export function mount(root, comments) {
  const make = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const form = (label, action, onPost) => {
    const input = make('input');
    input.setAttribute('aria-label', label);
    const el = make('form', {}, input, ' ', make('button', { textContent: action }));
    el.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      onPost(text);
    });
    return el;
  };
  const render = ({ author, text, replies = [] }) => {
    const list = make('ul', {}, ...replies.map(render));
    const open = make('button', { type: 'button', textContent: 'Reply' });
    open.setAttribute('aria-label', `Reply to ${author}`);
    const item = make('li', {}, make('p', {}, make('b', { textContent: author }), ` ${text}`), open, list);
    let reply;
    open.addEventListener('click', () => {
      reply ??= form(`Reply to ${author}`, 'Post reply', (value) => {
        list.append(render({ author: 'You', text: value }));
        reply.remove();
        reply = undefined;
        open.focus();
      });
      open.after(reply);
      reply.querySelector('input').focus();
    });
    return item;
  };
  const top = make('ul', {}, ...comments.map(render));
  root.replaceChildren(form('Add a comment', 'Comment', (text) => top.append(render({ author: 'You', text }))), top);
}
