export function byClass(root, names) {
  const wanted = names.split(/\s+/).filter(Boolean);
  const found = [];
  const walk = (parent) => {
    for (const child of parent.children) {
      if (wanted.length && wanted.every((name) => child.classList.contains(name))) found.push(child);
      walk(child);
    }
  };
  walk(root);
  return found;
}
