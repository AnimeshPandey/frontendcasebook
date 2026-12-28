function bucket(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  // Mix the bits: plain FNV keeps patterns between inputs that differ in one character.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  return ((hash ^ (hash >>> 16)) >>> 0) % 100;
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
