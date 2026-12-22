/**
 * Pulls real per-tone chapter prose out of a case's index.njk. This is the
 * grounding material for the draft generator: casey.json's concept/fe-depth
 * *hints* are frequently boilerplate (see lib/boilerplate.mjs), but the
 * actual chapter body text in index.njk is reliably case-specific — it's
 * the thing a good hint should actually be pointing at.
 */

import { createRequire } from 'node:module';

const { caseFile, caseHtml } = createRequire(import.meta.url)('../../../lib/case-source.js');

// index.njk, or case.md for cases scaffolded from the blueprint.
export const caseSourcePath = (slug) => caseFile(slug) || null;
export const readCaseHtml = (slug) => caseHtml(slug);

/** Sections in this codebase don't nest, so a plain indexOf close is safe. */
function extractSection(html, chapter) {
  const openRe = new RegExp(`<section\\b[^>]*data-chapter="${chapter}"[^>]*>`, 'i');
  const open = openRe.exec(html);
  if (!open) return null;
  const bodyStart = open.index + open[0].length;
  const bodyEnd = html.indexOf('</section>', bodyStart);
  return bodyEnd === -1 ? null : html.slice(bodyStart, bodyEnd);
}

// Code samples routinely contain literal `<div>`/`</div>` text as example
// markup (this is a site about frontend code, after all). Masking <pre>
// blocks out BEFORE the balanced-div scan below means that text can never
// be miscounted as a real structural tag and desync the depth counter —
// masking after extraction (as an earlier version of this file did) was
// too late, since the scan had already run over the raw code sample.
const PRE_PLACEHOLDER = '@@CODEBLOCK@@';

function maskPreBlocks(html) {
  return html.replace(/<pre[\s\S]*?<\/pre>/gi, ` ${PRE_PLACEHOLDER} `);
}

/** Div-depth-aware extraction — tone blocks can contain their own nested divs. */
function extractBalancedDiv(html, contentStart) {
  const tagRe = /<div\b[^>]*>|<\/div>/gi;
  tagRe.lastIndex = contentStart;
  let depth = 1;
  let match;
  while ((match = tagRe.exec(html))) {
    depth += match[0][1] === '/' ? -1 : 1;
    if (depth === 0) return html.slice(contentStart, match.index);
  }
  return null;
}

function extractToneBlock(sectionHtml, tone) {
  const masked = maskPreBlocks(sectionHtml);
  const openRe = new RegExp(`<div\\s+class="tone-${tone}"\\s*>`, 'i');
  const open = openRe.exec(masked);
  if (!open) return '';
  return extractBalancedDiv(masked, open.index + open[0].length) ?? '';
}

function htmlToPlainText(html) {
  if (!html) return '';
  return html
    .split(PRE_PLACEHOLDER)
    .join(' [code example] ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns the plain-text prose for one chapter/tone from a case's
 * index.njk, or '' if the case has no source file, no such chapter, or no
 * such tone block. Never throws — a missing extraction just means the
 * generator has less grounding for that slot, not a hard failure.
 */
export function chapterProse(html, chapter, tone) {
  if (!html) return '';
  const section = extractSection(html, chapter);
  if (!section) return '';
  return htmlToPlainText(extractToneBlock(section, tone));
}

// Paragraph HTML as the drafting prompt asks for it: inline <code> and <strong> kept, entities left encoded.
const inlineHtml = (s) => s.replace(/<(?!\/?(code|strong)>)[^>]+>/gi, ' ').replace(/\s+/g, ' ').trim();
const paragraphs = (block) => {
  const ps = [...block.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => inlineHtml(m[1]));
  return (ps.length ? ps : [inlineHtml(block)]).filter(Boolean);
};

/** A live case's prose in the drafting schema's shape: the eval set's known-good answers. */
export function caseDraft(html, chapters = ['hook', 'concept', 'story-1', 'fe-depth', 'takeaway']) {
  return {
    chapters: chapters.map((chapter) => {
      const section = extractSection(html, chapter) ?? (chapter === 'story-1' ? extractSection(html, 'story') : null) ?? '';
      const headline = inlineHtml(section.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || '');
      const tones = Object.fromEntries(['junior', 'mid', 'staff'].map((t) => [t, paragraphs(extractToneBlock(section, t))]));
      return { chapter, headline, tones };
    }),
  };
}
