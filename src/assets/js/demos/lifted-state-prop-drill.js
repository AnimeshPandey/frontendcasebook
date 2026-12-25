/**
 * demos/lifted-state-prop-drill.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": renders a 5-level component tree (Dashboard > Layout >
 * Sidebar > NavPanel > UserBadge) as stacked "file" cards, each showing its
 * current prop signature. Clicking "Ship: add notification badge" simulates
 * landing a new deep feature. In "broken" (prop drilling) mode the new prop
 * has to be threaded through every intermediate component's signature, so
 * all 5 cards flash as edited. In "fixed" (composition) mode only the owner
 * (Dashboard) and the consumer (UserBadge) change — Layout/Sidebar/NavPanel
 * just render {children} and never see the new prop, so they stay
 * untouched. The "files touched" count is the concrete, countable
 * difference between the two.
 */
import { wireToggleDemo } from './_demo-utils.js';

const CHAIN = ['Dashboard', 'Layout', 'Sidebar', 'NavPanel', 'UserBadge'];

function baseSig(name, mode) {
  if (name === 'Dashboard') {
    return mode === 'broken'
      ? 'function Dashboard() {\n  return <Layout user={currentUser} />\n}'
      : 'function Dashboard() {\n  return <Layout>\n    <Sidebar>\n      <NavPanel>\n        <UserBadge user={currentUser} />\n      </NavPanel>\n    </Sidebar>\n  </Layout>\n}';
  }
  if (name === 'UserBadge') {
    return 'function UserBadge({ user }) {\n  return <Avatar name={user.name} />\n}';
  }
  // Layout / Sidebar / NavPanel
  return mode === 'broken'
    ? `function ${name}({ user, children }) {\n  return <div>{children}</div> // + forwards "user" down\n}`
    : `function ${name}({ children }) {\n  return <div>{children}</div>\n}`;
}

function afterSig(name, mode) {
  if (mode === 'fixed') {
    if (name === 'Dashboard') {
      return 'function Dashboard() {\n  return <Layout>\n    <Sidebar>\n      <NavPanel>\n        <UserBadge user={currentUser} notificationCount={n} />\n      </NavPanel>\n    </Sidebar>\n  </Layout>\n}';
    }
    if (name === 'UserBadge') {
      return 'function UserBadge({ user, notificationCount }) {\n  return <Avatar name={user.name} badge={notificationCount} />\n}';
    }
    return baseSig(name, mode); // unchanged
  }
  // broken: every component's signature changes to add + forward notificationCount
  if (name === 'Dashboard') {
    return 'function Dashboard() {\n  return <Layout user={currentUser} notificationCount={n} />\n}';
  }
  if (name === 'UserBadge') {
    return 'function UserBadge({ user, notificationCount }) {\n  return <Avatar name={user.name} badge={notificationCount} />\n}';
  }
  return `function ${name}({ user, notificationCount, children }) {\n  return <div>{children}</div> // + forwards "user" AND "notificationCount"\n}`;
}

function shell() {
  return `
    <div class="dk-flex dk-gap-8 dk-wrap dk-items-center dk-mb-10">
      <button class="dk-btn dk-btn--primary" id="cbk-pd-ship" type="button">Ship: add notification badge</button>
      <button class="dk-btn" id="cbk-pd-reset" type="button">Reset</button>
    </div>
    <div class="dk-flex dk-col dk-gap-6 dk-mb-10" id="cbk-pd-tree"></div>
    <div class="dk-fs-12 dk-fw-600 dk-mb-8" id="cbk-pd-summary"></div>
    <div class="dk-fs-11-5 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-40 dk-pre-line" id="cbk-pd-log">Click "Ship" to land the feature and see which components change.</div>
  `;
}

function cardHtml(name, sig, touched) {
  const border = touched ? 'var(--casebook-accent)' : 'var(--casebook-border)';
  const badge = touched
    ? '<span class="dk-fs-11 dk-fw-700 dk-c-accent-ink">edited</span>'
    : '<span class="dk-fs-11 dk-faint">, unchanged, </span>';
  return `
    <div class="dk-r-8 dk-p-8-10 dk-bg dk-transition-border-color-2s" style="border:1px solid ${border};">
      <div class="dk-flex dk-between dk-items-center dk-mb-4">
        <strong class="dk-fs-12">${name}.jsx</strong>
        ${badge}
      </div>
      <pre class="dk-m-0 dk-fs-11 dk-lh-1-4 dk-mono dk-faint dk-pre-wrap">${sig}</pre>
    </div>
  `;
}

function setup(vp, mode) {
  vp.innerHTML = shell();
  const treeEl = vp.querySelector('#cbk-pd-tree');
  const summaryEl = vp.querySelector('#cbk-pd-summary');
  const log = vp.querySelector('#cbk-pd-log');
  let shipped = false;

  function render() {
    treeEl.innerHTML = CHAIN.map((name) => {
      const sig = shipped ? afterSig(name, mode) : baseSig(name, mode);
      const touched = shipped && sig !== baseSig(name, mode);
      return cardHtml(name, sig, touched);
    }).join('');
    if (shipped) {
      const touchedCount = CHAIN.filter((name) => afterSig(name, mode) !== baseSig(name, mode)).length;
      summaryEl.textContent = `${touchedCount} of ${CHAIN.length} files touched to ship this feature`;
      log.textContent = mode === 'broken'
        ? 'RESULT: the notification-count prop had to be threaded through every layout component just to reach UserBadge.'
        : 'RESULT: Layout, Sidebar, and NavPanel never learned notificationCount exists. Only the owner and the consumer changed.';
    } else {
      summaryEl.textContent = '';
      log.textContent = 'Click "Ship" to land the feature and see which components change.';
    }
  }

  vp.querySelector('#cbk-pd-ship').addEventListener('click', () => { shipped = true; render(); });
  vp.querySelector('#cbk-pd-reset').addEventListener('click', () => { shipped = false; render(); });

  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
