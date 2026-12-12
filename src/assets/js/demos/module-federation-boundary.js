import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CHECK = 'display:flex;gap:8px;align-items:center;min-height:40px;font-size:13px;color:var(--casebook-ink);';

const makeReact = (version) => ({ version, dispatcher: null });
const makeSession = (version) => ({ version, SessionContext: { name: 'SessionContext' } });

function useSession(react, session, providers) {
  if (!react.dispatcher) throw new Error('Invalid hook call. Hooks can only be called inside of the body of a function component.');
  return providers.get(session.SessionContext) ?? null;
}

function loadCart(shareReact, shareSession) {
  const hostReact = makeReact('19.1.0');
  const hostSession = makeSession('1.2.0');
  const cartReact = shareReact ? hostReact : makeReact('19.0.0');
  const cartSession = shareSession ? hostSession : makeSession('1.2.0');
  const providers = new Map([[hostSession.SessionContext, { name: 'Dana', items: 3 }]]);
  const loaded = [
    `react ${hostReact.version}${shareReact ? ' (shared, loaded once)' : ' (host)'}`,
    ...(shareReact ? [] : [`react ${cartReact.version} (cart's own copy)`]),
    `@shop/session ${hostSession.version}${shareSession ? ' (shared)' : ' (host)'}`,
    ...(shareSession ? [] : [`@shop/session ${cartSession.version} (cart's own copy)`]),
  ];
  hostReact.dispatcher = {};
  try {
    const user = useSession(cartReact, cartSession, providers);
    return { loaded, html: user ? `Hi, ${user.name} · Cart (${user.items})` : 'Hi, sign in · Cart (0)', ok: !!user, why: user ? 'The cart reads the host\'s session.' : 'The cart\'s SessionContext is a different object from the one the host provided, so it gets the default value: signed out.' };
  } catch (e) {
    return { loaded, html: 'Cart unavailable', ok: false, why: `The cart crashed: "${e.message}" The host's React DOM is rendering, but the cart calls hooks from its own copy of React.` };
  } finally {
    hostReact.dispatcher = null;
  }
}

function setup(vp, mode) {
  const on = mode === 'fixed' ? 'checked' : '';
  vp.innerHTML = `
    <p style="margin:0 0 4px;font-size:13px;color:var(--casebook-ink);">Host shell, signed in as Dana with 3 items. Its <code>shared</code> config:</p>
    <label style="${CHECK}"><input type="checkbox" data-react ${on} style="width:20px;height:20px;"> <code>react: { singleton: true }</code></label>
    <label style="${CHECK}"><input type="checkbox" data-session ${on} style="width:20px;height:20px;"> <code>'@shop/session': { singleton: true }</code></label>
    <button type="button" data-load style="${BTN}font-weight:600;margin-top:4px;">Load the cart remote</button>
    <div data-header style="margin-top:10px;padding:10px 12px;border:1px solid var(--casebook-border);border-radius:8px;font-size:14px;font-weight:600;color:var(--casebook-ink);">Cart header goes here</div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  $('[data-load]').addEventListener('click', () => {
    const r = loadCart($('[data-react]').checked, $('[data-session]').checked);
    $('[data-header]').textContent = r.html;
    $('[data-header]').style.color = r.ok ? OK : BAD;
    $('[data-out]').innerHTML = `Loaded: ${r.loaded.join(', ')}.<br>${r.why}`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
