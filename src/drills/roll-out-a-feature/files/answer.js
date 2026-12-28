function bucket(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash % 100;
}

export function createFlags(config) {
  return {
    isOn(name, userId) {
      const flag = Object.hasOwn(config, name) ? config[name] : undefined;
      if (!flag || flag.off) return false;
      if (flag.allow?.includes(userId)) return true;
      return bucket(`${name}:${userId}`) < (flag.percent ?? 0);
    },
  };
}
