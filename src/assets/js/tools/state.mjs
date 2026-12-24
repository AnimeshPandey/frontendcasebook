export const TRAITS = [
  ['derivable', 'Can it be worked out from other state you already have?'],
  ['fromServer', 'Does it come from the server, which could change it without you?'],
  ['shareableInLink', 'Should a shared link, a reload or the Back button bring it back?'],
  ['unsavedUserInput', 'Is it something the person is still typing, which only counts once they submit?'],
  ['usedAcrossRoutes', 'Do parts of the app far apart, or on other pages, read it?'],
];

export const KINDS = {
  derived: { owner: 'nobody: compute it in a selector', trait: 'derivable' },
  'server cache': { owner: 'query cache', trait: 'fromServer' },
  URL: { owner: 'router', trait: 'shareableInLink' },
  'form draft': { owner: 'the form until submit', trait: 'unsavedUserInput' },
  'global client': { owner: 'one app store', trait: 'usedAcrossRoutes' },
  'local UI': { owner: 'the component that renders it', trait: null },
};

export function classify(traits = {}) {
  const kind = Object.keys(KINDS).find((k) => KINDS[k].trait && traits[KINDS[k].trait]) || 'local UI';
  const also = TRAITS.map(([t]) => t).filter((t) => traits[t] && t !== KINDS[kind].trait);
  return { kind, owner: KINDS[kind].owner, also };
}

export const EXAMPLE = [
  ['todo items', { fromServer: true }],
  ['active filter', { shareableInLink: true, usedAcrossRoutes: true }],
  ['new-todo text box', { unsavedUserInput: true }],
  ['theme', { usedAcrossRoutes: true }],
  ['hovered row', {}],
  ['open count', { derivable: true, fromServer: true }],
  ['visible list', { derivable: true }],
];

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
export function markdown(rows) {
  return ['| State | Kind | Owner |', '|---|---|---|', ...rows.map(([name, traits]) => {
    const r = classify(traits);
    return `| ${cell(name)} | ${r.kind} | ${r.owner} |`;
  })].join('\n');
}

export const NOTES = {
  fromServer: 'It comes from the server too: read it from the cached response, and keep no second copy.',
  shareableInLink: 'A link should bring it back too: keep the part that picks it, such as an id or a page number, in the URL.',
  unsavedUserInput: 'Someone may be typing it: keep the draft in the form until it counts.',
  usedAcrossRoutes: 'Other parts of the app read it: share the one owner, not a copy.',
};
