/**
 * scaffold-templates.mjs — pure template-generation functions for
 * cases/scripts/scaffold-case.mjs. No file I/O here (that lives in the
 * CLI itself) so every function here is unit-testable in isolation.
 */

const DEMO_TYPES = ['toggle', 'animation', 'code-only'];
const STORY_TYPES = ['generic', 'war-story'];
const TIERS = ['free', 'pro'];
const WAVES = [2, 3, 4]; // wave 1 is live; scaffolded cases always start in an upcoming wave

/** kebab-case a title into a slug, matching the convention used by every existing slug in manifest.json. */
export function slugify(title) {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

/** Derives valid enum values from the manifest itself, so they can never drift from what the site actually uses. */
export function deriveEnums(manifest) {
  const cases = manifest.cases ?? [];
  const tracks = [...new Set(cases.map((c) => c.track))].sort();
  return {
    tracks,
    tiers: TIERS,
    demoTypes: DEMO_TYPES,
    storyTypes: STORY_TYPES,
    waves: WAVES,
  };
}

export function validateNewCaseInput(input, enums) {
  const errors = [];
  if (!input.title || !input.title.trim()) errors.push('title is required');
  if (!enums.tracks.includes(input.track)) {
    errors.push(`track "${input.track}" is not one of the existing tracks: ${enums.tracks.join(', ')}`);
  }
  if (!enums.tiers.includes(input.tier)) errors.push(`tier must be one of: ${enums.tiers.join(', ')}`);
  if (!enums.demoTypes.includes(input.demoType)) errors.push(`demoType must be one of: ${enums.demoTypes.join(', ')}`);
  if (!enums.storyTypes.includes(input.storyType)) errors.push(`storyType must be one of: ${enums.storyTypes.join(', ')}`);
  if (!enums.waves.includes(input.wave)) errors.push(`wave must be one of: ${enums.waves.join(', ')}`);
  if (!input.principle || !input.principle.trim()) errors.push('principle is required');
  return errors;
}

/**
 * Builds a new manifest.json case entry. Fields not exposed as scaffold
 * prompts (audienceLevels, defaultTone, demoRequired, outcomes, chapters,
 * artPanels) are uniform across all 229 existing entries — verified
 * during this session's audit — so they're fixed constants here, not
 * user input, and can't be typo'd into a one-off inconsistent shape.
 */
export function buildManifestEntry({ slug, title, track, tier, wave, readMin, principle, demoType, storyType, flagship }) {
  return {
    slug,
    title,
    track,
    tier,
    wave,
    readMin: readMin ?? 10,
    principle,
    demoType,
    demoRequired: true,
    storyType,
    referenceKeys: [],
    audienceLevels: ['junior', 'mid', 'staff'],
    defaultTone: 'junior',
    flagship: Boolean(flagship),
    priority: 'medium',
    artPanels: 8,
    status: 'idea',
    outcomes: [],
    mvpLaunch: false,
  };
}

const tones = (id, slug) => ['junior', 'mid', 'staff']
  .map((t) => `{% tone "${t}" %}\nTODO(${slug}): ${id}/${t} copy.\n{% endtone %}`).join('\n\n');

function demoBlock({ slug, demoType }) {
  const args = { title: `TODO(${slug}): demo aria-label`, type: demoType, noscript: `<strong>Demo requires JavaScript.</strong> TODO(${slug}): noscript summary.` };
  if (demoType === 'toggle') Object.assign(args, { broken: 'TODO: broken-state label', fixed: 'TODO: fixed-state label', label: 'Showing: TODO fixed-state label' });
  const body = demoType === 'toggle' ? '' : '<div class="case-demo__viewport" id="demo-viewport"></div>';
  return `${tones('demo', slug)}\n\n{% demo ${JSON.stringify(args)} %}${body}{% enddemo %}`;
}

const BODIES = {
  'ui-strip': ({ slug }) => `{% strip "TODO(${slug}): annotated before/after label" %}{% endstrip %}`,
  demo: demoBlock,
  // Takeaways stay bare text in the tone div, as on every live case.
  takeaway: ({ slug }) => `{% takeaways %}\n<li>\n${['junior', 'mid', 'staff'].map((t) => `<div class="tone-${t}">TODO(${slug}): takeaway/${t}.</div>`).join('\n')}\n</li>\n{% endtakeaways %}`,
};

/** A new case.md: the required blocks of the case blueprint, in order, as shortcodes with TODO copy. */
export function buildCaseMd(entry, blueprint) {
  const { slug } = entry;
  const chapters = blueprint.blocks.filter((b) => b.required && !b.by).map((b) => {
    const title = b.title || `TODO(${slug}): ${b.id} headline`;
    const body = (BODIES[b.id] || (() => tones(b.id, slug)))(entry);
    return `{% chapter "${b.id}", "${title}" %}\n\n${body}\n\n{% endchapter %}`;
  });
  return `---
description: "TODO(${slug}): one-sentence description for SEO/social."
slug: ${slug}
relatedCases: []
---
${chapters.join('\n\n')}
`;
}

/**
 * Builds a scaffolded casey.json. hook/demo hints get an obvious human-
 * visible TODO marker (findBoilerplateSlots() only checks concept/
 * fe-depth, so hook/demo need a marker a person will actually notice).
 * concept/fe-depth hints are left as genuinely empty strings — matching
 * exactly what findBoilerplateSlots() (cases/scripts/content/lib/
 * boilerplate.mjs) already treats as "needs a draft", so a scaffolded
 * case is automatically caught by the existing guard with zero new code
 * required, and is honestly marked incomplete rather than carrying
 * decoy boilerplate text the way the pre-audit 165 slots did.
 */
export function buildCaseyJson(slug) {
  const hintChapter = (chapter, guarded) => ({
    chapter,
    junior: guarded ? '' : `TODO(${slug}): ${chapter}/junior hint`,
    mid: guarded ? '' : `TODO(${slug}): ${chapter}/mid hint`,
    staff: guarded ? '' : `TODO(${slug}): ${chapter}/staff hint`,
  });

  const data = {
    slug,
    hints: [
      hintChapter('hook', false),
      hintChapter('demo', false),
      hintChapter('concept', true),
      hintChapter('fe-depth', true),
    ],
    anecdotes: [],
    voice: {
      enabled: true,
      sections: [
        { chapter: 'hook', junior: `TODO(${slug}): hook voice, junior.`, mid: '', staff: '' },
        { chapter: 'concept', junior: 'The concept chapter is the principle. Read it before the demo so the toggle makes sense.', mid: '', staff: '' },
        { chapter: 'demo', junior: `TODO(${slug}): demo voice, junior.`, mid: '', staff: '' },
        { chapter: 'takeaway', junior: `This section covers takeaway for ${slug}.`, mid: '', staff: '' },
      ],
    },
    actions: [
      {
        chapter: 'demo',
        junior: [
          { label: 'Try broken', target: '[data-demo-state=broken]' },
          { label: 'Try fixed', target: '[data-demo-state=fixed]' },
        ],
        mid: [
          { label: 'Toggle broken', target: '[data-demo-state=broken]' },
          { label: 'Toggle fixed', target: '[data-demo-state=fixed]' },
        ],
        staff: [
          { label: 'Broken state', target: '[data-demo-state=broken]' },
          { label: 'Fixed state', target: '[data-demo-state=fixed]' },
        ],
      },
      {
        chapter: 'hook',
        junior: [{ label: 'Jump to demo', target: '[data-chapter=demo]' }],
        mid: [{ label: 'Skip to demo', target: '[data-chapter=demo]' }],
        staff: [{ label: 'Demo chapter', target: '[data-chapter=demo]' }],
      },
      {
        chapter: 'takeaway',
        junior: [
          { label: `TODO(${slug}): next case link`, href: null },
          { label: 'Back to all cases', href: '/' },
          { label: 'Reading library', href: '/library/' },
        ],
        mid: [
          { label: `TODO(${slug}): next case link`, href: null },
          { label: 'Hub', href: '/' },
          { label: 'Library', href: '/library/' },
        ],
        staff: [
          { label: `TODO(${slug}): next case link`, href: null },
          { label: 'Case hub', href: '/' },
          { label: 'War stories', href: '/library/' },
        ],
      },
    ],
  };
  return JSON.stringify(data, null, 2) + '\n';
}
