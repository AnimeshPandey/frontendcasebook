#!/usr/bin/env node
/**
 * assert-casey-fur.mjs — fail CI if any Casey PNG has become a black silhouette.
 *
 * A healthy Casey PNG has ≥8000 opaque white/cream pixels (the fur).
 * A corrupted one (flood-fill ate the fur) has almost none.
 *
 * Pure Node.js — no external image libs needed. Only checks 8-bit RGBA/RGB PNGs.
 */
import { readFileSync, readdirSync } from 'fs';
import { inflateSync } from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CASEY_SRC = path.join(ROOT, 'src/assets/casey');
const TIERS = ['junior', 'mid', 'staff'];

// Thresholds — must have ≥ MIN_WHITE white-ish opaque pixels,
// and white count must be ≥ RATIO × dark count.
const MIN_WHITE = 8000;
const DARK_RATIO = 2;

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

function countFur(file) {
  const buf = readFileSync(file);
  const { width, height, bitDepth, colorType, idatParts } = parsePng(buf);
  if (bitDepth !== 8) return null; // skip unusual bit depths
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : null;
  if (!channels) return null;

  const raw = inflateSync(Buffer.concat(idatParts));
  const stride = 1 + width * channels;
  let white = 0;
  let dark = 0;
  let prev = null;

  for (let y = 0; y < height; y++) {
    const base = y * stride;
    const filter = raw[base];
    const rowRaw = raw.slice(base + 1, base + 1 + width * channels);
    const row = reconstructRow(filter, rowRaw, prev, channels);
    prev = row;

    for (let x = 0; x < width; x++) {
      const i = x * channels;
      const r = row[i], g = row[i + 1], b = row[i + 2];
      const a = channels === 4 ? row[i + 3] : 255;
      if (a < 200) continue;
      if (r > 210 && g > 210 && b > 200) white++;
      if (r < 40 && g < 40 && b < 50) dark++;
    }
  }
  return { white, dark, width, height };
}

const errors = [];

for (const tier of TIERS) {
  const tierDir = path.join(CASEY_SRC, tier);
  let files;
  try {
    files = readdirSync(tierDir).filter((f) => f.endsWith('.png'));
  } catch {
    errors.push(`Missing tier directory: ${tier}`);
    continue;
  }

  for (const file of files) {
    const fullPath = path.join(tierDir, file);
    let result;
    try {
      result = countFur(fullPath);
    } catch (e) {
      errors.push(`${tier}/${file}: parse error — ${e.message}`);
      continue;
    }
    if (!result) continue; // non-8-bit or non-RGBA/RGB — skip

    const { white, dark } = result;
    const label = `${tier}/${file}`;
    if (white < MIN_WHITE) {
      errors.push(`${label}: only ${white} white pixels (need ≥${MIN_WHITE}) — possible black silhouette`);
    } else if (dark > 0 && white < dark * DARK_RATIO) {
      errors.push(`${label}: white=${white} < dark=${dark}×${DARK_RATIO} — fur may be corrupted`);
    }
  }
}

if (errors.length) {
  console.error('Casey fur check FAILED:');
  errors.forEach((e) => console.error('  ✗', e));
  process.exit(1);
}

const totalPngs = TIERS.reduce((n, t) => {
  try { return n + readdirSync(path.join(CASEY_SRC, t)).filter((f) => f.endsWith('.png')).length; }
  catch { return n; }
}, 0);

const MIN_PNG_INVENTORY = 48;
if (totalPngs < MIN_PNG_INVENTORY) {
  console.error(`Casey fur check FAILED: only ${totalPngs} tier PNGs (need ≥${MIN_PNG_INVENTORY})`);
  process.exit(1);
}

console.log(`OK: ${totalPngs} Casey PNGs passed fur check across ${TIERS.length} tiers`);
