import { wireToggleDemo } from './_demo-utils.js';

const NAMES = [
  ['An ordinary name', 'Asha'],
  ['A name that closes the tag', '</script><script>window.stolen = 1</script>'],
  ['A name that only opens things', '<!--<script>'],
];

const plain = (user) => JSON.stringify(user);
const escaped = (user) => JSON.stringify(user).replace(/</g, '\\u003c');

const draw = (vp, encode) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A server writes your profile into a script tag. The demo gives that page to the browser's HTML parser, which builds it and runs none of its scripts.</p>
    <p class="dk-flex dk-wrap dk-gap-8 dk-mt-8 dk-m-0" data-names></p>
    <label class="dk-block dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Display name <input type="text" class="dk-p-8 dk-border dk-r-8 dk-max-w-full" data-name autocomplete="off"></label>
    <p class="dk-break dk-mt-8 dk-m-0 dk-p-8 dk-border dk-r-8 dk-fs-13 dk-lh-15" data-source></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const field = vp.querySelector('[data-name]');
  const source = vp.querySelector('[data-source]');
  const status = vp.querySelector('[data-state]');
  const show = () => {
    const user = { name: field.value };
    const tag = `<script>window.user = ${encode(user)};</script>`;
    source.textContent = tag;
    const page = new DOMParser().parseFromString(`<!doctype html><body>${tag}<p id="welcome">Welcome</p></body>`, 'text/html');
    const scripts = page.querySelectorAll('script');
    const welcome = page.querySelector('#welcome');
    let name;
    try {
      name = JSON.parse(scripts[0].textContent.replace(/^window\.user = /, '').replace(/;$/, '')).name;
    } catch {
      name = undefined;
    }
    const added = page.body.querySelectorAll(':not(script):not(#welcome)').length;
    let line;
    if (added) line = 'The name added markup of its own to the page. An event handler in it could run.';
    else if (scripts.length > 1) line = `The page now has ${scripts.length} scripts. The second one is: ${scripts[1].textContent}`;
    else if (!welcome) line = 'The script swallowed the rest of the page. Welcome is gone and the data does not parse.';
    else if (name !== user.name) line = 'The data was cut short.';
    else line = 'One script, Welcome is on the page, and the name reads back unchanged.';
    status.textContent = line;
    status.className = !added && scripts.length === 1 && welcome && name === user.name ? 'dk-ok' : 'dk-bad';
  };
  const names = vp.querySelector('[data-names]');
  for (const [label, name] of NAMES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dk-btn';
    button.textContent = label;
    button.addEventListener('click', () => {
      field.value = name;
      show();
    });
    names.append(button);
  }
  field.addEventListener('input', show);
  field.value = NAMES[0][1];
  show();
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, plain),
    renderFixed: (vp) => draw(vp, escaped),
  });
}
