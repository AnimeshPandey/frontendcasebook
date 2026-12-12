import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const NAMES = ['Ana Silva', 'Ben Okafor', 'Chen Wei', 'Dana Novak', 'Eli Haddad', 'Fatima Iyer', 'Goran Rossi', 'Hana Tanaka', 'Ivan Larsen', 'Jun Park'];
const COLOURS = ['#3B6EA5', '#2E7D4F', '#8A5A9E', '#B8562F', '#0F7B6C'];
const PERMS = ['projects.read', 'projects.write', 'billing.read', 'members.invite', 'reports.export', 'tokens.manage', 'sso.configure', 'audit.read'];

function fullUser(i) {
  const name = `${NAMES[i % 10]} ${i}`;
  return {
    id: `u_${i}`, name, avatarUrl: `https://cdn.example/avatars/${i}.png`,
    email: `user${i}@example.com`, phone: `+44 20 7946 ${String(1000 + i).slice(-4)}`, title: 'Product designer', department: 'Design',
    location: { city: 'Lisbon', country: 'PT', timezone: 'Europe/Lisbon' },
    address: { line1: `${i} Rua Augusta`, line2: 'Floor 3', city: 'Lisbon', postcode: '1100-053', country: 'Portugal' },
    permissions: PERMS,
    preferences: { theme: 'system', language: 'en-GB', notifications: { email: true, push: false, sms: false }, digest: 'weekly' },
    recentActivity: Array.from({ length: 5 }, (_, k) => ({ id: `a_${i}_${k}`, type: 'comment', at: '2026-12-01T10:00:00Z', target: `Task ${k}` })),
    manager: { id: 'u_1', name: 'Ana Silva' }, bio: 'Designs the onboarding flows and the billing settings. Previously worked on mobile banking apps and design systems.',
    createdAt: '2024-03-02T09:00:00Z', updatedAt: '2026-11-28T16:20:00Z', status: 'active', seat: 'full', locale: 'en-GB', pronouns: '',
  };
}
const slimUser = (i) => { const u = fullUser(i); return { id: u.id, name: u.name, avatarUrl: u.avatarUrl }; };
const leaves = (o) => Object.values(o).reduce((n, v) => n + (v && typeof v === 'object' && !Array.isArray(v) ? leaves(v) : 1), 0);

function setup(vp, mode) {
  const fragment = mode === 'broken' ? 'members { ...UserDetails }' : 'members { ...AvatarUser }';
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Fetch 200 people</button>
    </div>
    <pre style="margin:10px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>query Team { team(id: "design") { ${fragment} } }</code></pre>
    <div data-avatars aria-label="Team members" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:10px;min-height:28px;"></div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  $('[data-run]').addEventListener('click', () => {
    const make = mode === 'broken' ? fullUser : slimUser;
    const body = JSON.stringify({ data: { team: { members: Array.from({ length: 200 }, (_, i) => make(i)) } } });
    const bytes = new TextEncoder().encode(body).length;
    const times = [];
    let parsed;
    for (let k = 0; k < 5; k++) { const t0 = performance.now(); parsed = JSON.parse(body); times.push(performance.now() - t0); }
    times.sort((a, b) => a - b);
    const members = parsed.data.team.members;
    $('[data-avatars]').innerHTML = members.slice(0, 60).map((m, i) => `<span title="${m.name}" style="display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:${COLOURS[i % 5]};color:#fff;font-size:11px;font-weight:700;">${m.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>`).join('') + '<span style="align-self:center;font-size:12px;color:var(--casebook-ink-muted);">+140</span>';
    const fields = leaves(members[0]);
    $('[data-out]').innerHTML = `Response: <strong style="color:${bytes > 100000 ? BAD : OK};">${(bytes / 1024).toFixed(0)} KB</strong> · parse <strong>${times[2].toFixed(2)} ms</strong> on this device (median of 5)<br>Fields requested per person: <strong style="color:${fields > 3 ? BAD : OK};">${fields}</strong> · fields the avatar row reads: <strong>3</strong>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
