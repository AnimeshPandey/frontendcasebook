// Given. Shows unfinished marks as they are, and trusts every link.
const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(((?:[^()]|\([^()]*\))+)\)/g;

function inline(text) {
  const out = document.createDocumentFragment();
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out.append(text.slice(last, m.index));
    const el = document.createElement(m[1] ? 'strong' : m[2] ? 'code' : 'a');
    el.textContent = m[1] ?? m[2] ?? m[3];
    if (m[4]) el.href = m[4];
    out.append(el);
    last = m.index + m[0].length;
  }
  out.append(text.slice(last));
  return out;
}

export function blocks(text) {
  const list = [[]];
  let code = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) code = !code;
    if (line === '' && !code) list.push([]);
    else list.at(-1).push(line);
  }
  return list.map((lines) => lines.join('\n')).filter(Boolean);
}

export function toElement(block) {
  if (block.startsWith('```')) {
    const pre = document.createElement('pre');
    pre.textContent = block.replace(/^```.*\n?/, '').replace(/\n?```$/, '');
    return pre;
  }
  if (block.startsWith('- ')) {
    const list = document.createElement('ul');
    for (const line of block.split('\n')) {
      const item = document.createElement('li');
      item.append(inline(line.replace(/^- /, '')));
      list.append(item);
    }
    return list;
  }
  const p = document.createElement('p');
  p.append(inline(block));
  return p;
}
