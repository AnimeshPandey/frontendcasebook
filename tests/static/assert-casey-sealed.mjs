#!/usr/bin/env node
// Fail when Casey art has see-through pixels inside the outline (keyed-out fur).
import { readFileSync, readdirSync } from 'fs';
import { inflateSync } from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CASEY_SRC = path.join(ROOT, 'src/assets/casey');
const R = 3;

function parsePng(buf) {
  const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== SIG[i]) throw new Error('Invalid PNG signature');
  }
  let offset = 8;
  let width, height, bitDepth, colorType;
  const idatParts = [];
  while (offset < buf.length - 4) {
    const len = buf.readUInt32BE(offset);
    const type = buf.slice(offset + 4, offset + 8).toString('ascii');
    const data = buf.slice(offset + 8, offset + 8 + len);
    offset += 12 + len;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }
  return { width, height, bitDepth, colorType, idatParts };
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function reconstructRow(filter, raw, prev, channels) {
  const len = raw.length;
  const out = Buffer.alloc(len);
  const L = (i) => (i >= channels ? out[i - channels] : 0);
  const U = (i) => (prev ? prev[i] : 0);
  const LU = (i) => (prev && i >= channels ? prev[i - channels] : 0);
  for (let i = 0; i < len; i++) {
    const x = raw[i];
    switch (filter) {
      case 0: out[i] = x; break;
      case 1: out[i] = (x + L(i)) & 0xff; break;
      case 2: out[i] = (x + U(i)) & 0xff; break;
      case 3: out[i] = (x + ((L(i) + U(i)) >> 1)) & 0xff; break;
      case 4: out[i] = (x + paeth(L(i), U(i), LU(i))) & 0xff; break;
      default: out[i] = x;
    }
  }
  return out;
}

function decodeRgba(file) {
  const buf = readFileSync(file);
  const { width, height, bitDepth, colorType, idatParts } = parsePng(buf);
  if (bitDepth !== 8) return null;
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : null;
  if (!channels) return null;

  const raw = inflateSync(Buffer.concat(idatParts));
  const stride = 1 + width * channels;
  const rgba = Buffer.alloc(width * height * 4);
  let prev = null;

  for (let y = 0; y < height; y++) {
    const base = y * stride;
    const filter = raw[base];
    const rowRaw = raw.slice(base + 1, base + 1 + width * channels);
    const row = reconstructRow(filter, rowRaw, prev, channels);
    prev = row;
    for (let x = 0; x < width; x++) {
      const i = x * channels;
      const o = (y * width + x) * 4;
      rgba[o] = row[i];
      rgba[o + 1] = row[i + 1];
      rgba[o + 2] = row[i + 2];
      rgba[o + 3] = channels === 4 ? row[i + 3] : 255;
    }
  }
  return { width, height, rgba };
}

function slide(src, w, h, r, max, horizontal) {
  const out = new Uint8Array(src.length);
  const [n, m] = horizontal ? [h, w] : [w, h];
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < m; b++) {
      let v = max ? 0 : 1;
      for (let k = Math.max(0, b - r); k <= Math.min(m - 1, b + r); k++) {
        const s = src[horizontal ? a * w + k : k * w + a];
        v = max ? v | s : v & s;
      }
      out[horizontal ? a * w + b : b * w + a] = v;
    }
  }
  return out;
}

function enclosedHoles({ width: w, height: h, rgba }) {
  const bar = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) bar[i] = rgba[i * 4 + 3] >= 128 ? 1 : 0;
  const morph = (m, max) => slide(slide(m, w, h, R, max, true), w, h, R, max, false);
  const closed = morph(morph(bar, true), false);
  const ext = new Uint8Array(w * h);
  const queue = [];
  const push = (i) => { if (!closed[i] && !ext[i]) { ext[i] = 1; queue.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (queue.length) {
    const i = queue.pop();
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  const nearExt = slide(slide(ext, w, h, 1, true, true), w, h, 1, true, false);
  let holes = 0;
  let fringe = 0;
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, a] = rgba.subarray(i * 4, i * 4 + 4);
    if (!nearExt[i] && a < 255) holes++;
    if (ext[i] && a && r * 299 + g * 587 + b * 114 >= 170000) fringe++;
  }
  return { holes, fringe };
}

const files = ['junior', 'mid', 'staff'].flatMap((t) =>
  readdirSync(path.join(CASEY_SRC, t)).filter((f) => f.endsWith('.png')).map((f) => `${t}/${f}`),
);
files.push('hub/casey-empty.png', 'lottie/junior/images/idle.png', 'lottie/mid/images/idle.png', 'lottie/staff/images/idle.png');

const leaks = [];
for (const rel of files) {
  const img = decodeRgba(path.join(CASEY_SRC, rel));
  if (!img) continue;
  const { holes, fringe } = enclosedHoles(img);
  if (holes > 0) leaks.push(`${rel}: ${holes} see-through px inside the outline`);
  if (fringe > 0) leaks.push(`${rel}: ${fringe} white matte px outside the outline`);
}
for (const t of ['junior', 'mid', 'staff']) {
  const idle = decodeRgba(path.join(CASEY_SRC, t, 'idle.png'));
  const talk = decodeRgba(path.join(CASEY_SRC, t, 'talk.png'));
  // Talking Casey alternates these two; any outline change flickers.
  if (!talk) leaks.push(`${t}/talk.png: missing`);
  else if (idle.rgba.some((v, i) => i % 4 === 3 && v !== talk.rgba[i])) leaks.push(`${t}/talk.png: outline differs from idle.png`);
}
if (leaks.length) {
  console.error('assert-casey-sealed: FAIL\n  ' + leaks.join('\n  ') + '\n  Fix: python3 scripts/fix-casey-transparency.py --seal');
  process.exit(1);
}
console.log(`assert-casey-sealed: OK (${files.length} images, no see-through fur, no white fringe)`);
