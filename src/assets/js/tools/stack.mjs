const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const DIGIT = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) DIGIT[B64.charCodeAt(i)] = i;

export function decodeMappings(str) {
  const lines = [];
  let line = [];
  let seg = [];
  let col = 0;
  let src = 0;
  let srcLine = 0;
  let srcCol = 0;
  let name = 0;
  for (let i = 0; i <= str.length; ) {
    const c = str.charCodeAt(i);
    if (i === str.length || c === 44 || c === 59) {
      if (seg.length) {
        col += seg[0];
        const s = [col];
        if (seg.length >= 4) {
          src += seg[1];
          srcLine += seg[2];
          srcCol += seg[3];
          s.push(src, srcLine, srcCol);
          if (seg.length >= 5) s.push((name += seg[4]));
        }
        line.push(s);
        seg = [];
      }
      if (c !== 44) {
        lines.push(line.sort((a, b) => a[0] - b[0]));
        line = [];
        col = 0;
      }
      i++;
      continue;
    }
    let value = 0;
    let shift = 1;
    let digit;
    do {
      const ch = str.charCodeAt(i);
      digit = ch < 128 ? DIGIT[ch] : -1;
      if (!(digit >= 0)) throw new Error(`its mappings have a character that is not Base64 VLQ, at position ${i}.`);
      value += (digit & 31) * shift;
      shift *= 32;
      i++;
    } while (digit & 32);
    seg.push(value % 2 ? -(value - 1) / 2 : value / 2);
  }
  return lines;
}

const absolute = (s) => /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('/');

export function readMap(json, name = 'the map') {
  if (!json || typeof json !== 'object') throw new Error(`${name} is not a source map.`);
  if (Array.isArray(json.sections)) {
    return {
      file: json.file || null,
      sections: json.sections.map((s) => ({ line: s.offset.line, column: s.offset.column, map: readMap(s.map, name) })),
    };
  }
  if (json.version !== 3 || typeof json.mappings !== 'string' || !Array.isArray(json.sources)) {
    throw new Error(`${name} is not a version 3 source map: it needs "version": 3, "sources" and "mappings".`);
  }
  const root = json.sourceRoot ? json.sourceRoot.replace(/\/?$/, '/') : '';
  return {
    file: json.file || null,
    sources: json.sources.map((s) => (s == null ? null : root && !absolute(s) ? root + s : s)),
    content: json.sourcesContent || [],
    names: json.names || [],
    lines: decodeMappings(json.mappings),
  };
}

export function lookup(map, line, column) {
  if (map.sections) {
    let hit = null;
    for (const s of map.sections) if (s.line < line - 1 || (s.line === line - 1 && s.column <= column)) hit = s;
    if (!hit) return null;
    return lookup(hit.map, line - hit.line, line - 1 === hit.line ? column - hit.column : column);
  }
  const segs = map.lines[line - 1];
  if (!segs || !segs.length) return null;
  let lo = 0;
  let hi = segs.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segs[mid][0] <= column) {
      best = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  const s = segs[best];
  if (!s || s.length < 4) return null;
  return {
    source: map.sources[s[1]],
    line: s[2] + 1,
    column: s[3],
    name: s.length > 4 ? map.names[s[4]] ?? null : null,
    text: map.content[s[1]] ?? null,
  };
}

const V8 = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/;
const GECKO = /^\s*([^@\s]*)@(.+?):(\d+):(\d+)\s*$/;

export function parseFrame(line) {
  const m = V8.exec(line) || GECKO.exec(line);
  if (!m) return null;
  return { fn: (m[1] || '').replace(/^async /, '') || null, url: m[2], line: Number(m[3]), column: Number(m[4]) };
}

export const base = (url) => url.replace(/[?#].*$/, '').split('/').pop();

export function context(text, line, around = 3) {
  if (text == null) return null;
  const all = text.split(/\r?\n/);
  const from = Math.max(1, line - around);
  const to = Math.min(all.length, line + around);
  const out = [];
  for (let n = from; n <= to; n++) out.push({ n, text: all[n - 1].slice(0, 500) });
  return out;
}

export function decode({ trace, maps }) {
  const byFile = new Map();
  for (const m of maps) {
    if (m.map.file) byFile.set(base(m.map.file), m);
    byFile.set(m.name.replace(/\.map$/, ''), m);
  }
  const missing = new Set();
  const used = new Set();
  const frames = [];
  const message = [];
  for (const raw of trace.split(/\r?\n/)) {
    const f = parseFrame(raw);
    if (!f) {
      if (!raw.trim()) continue;
      if (frames.length) frames.push({ raw: raw.trim(), native: true });
      else message.push(raw.trim());
      continue;
    }
    const file = base(f.url);
    const m = byFile.get(file);
    let original = null;
    let reason = null;
    if (!m) {
      reason = 'no-map';
      if (/\.[cm]?js$/.test(file)) missing.add(file);
    } else {
      used.add(m.name);
      // Stack traces count columns from 1; source maps count them from 0.
      original = lookup(m.map, f.line, f.column - 1);
      if (original) original = { ...original, text: undefined, context: context(original.text, original.line) };
      else reason = 'no-mapping';
    }
    frames.push({ raw: raw.trim(), ...f, file, map: m ? m.name : null, original, reason });
  }
  if (!frames.some((f) => !f.native)) throw new Error('No stack frames found. Paste the lines that start with "at" (Chrome, Edge, Node) or contain "@" (Firefox, Safari).');
  return { message: message.join('\n'), frames, missing: [...missing], unused: maps.map((m) => m.name).filter((n) => !used.has(n)) };
}

export function decodeStack({ trace, maps }) {
  return decode({
    trace,
    maps: maps.map(({ name, text }) => {
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        throw new Error(`${name} is not valid JSON (${e.message}).`);
      }
      return { name, map: readMap(json, name) };
    }),
  });
}
