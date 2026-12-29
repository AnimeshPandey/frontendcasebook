const lum = ([r, g, b]) => [r, g, b].map((v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

export const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

export const render = (files, fixed) => {
  const [html, css] = files.map((f) => f.lines.map((l) => (fixed && l.fix) || l.code).join('\n'));
  return { html, css };
};

export const score = (files, flagged) => {
  const lines = files.flatMap((f) => f.lines);
  const real = lines.filter((l) => l.verdict === 'block');
  const named = new Set(real.flatMap((l) => (l.also ? [l.id, l.also] : [l.id])));
  return {
    caught: real.filter((l) => flagged.has(l.id) || flagged.has(l.also)).length,
    real: real.length,
    extra: [...flagged].filter((id) => !named.has(id)).length,
  };
};

// WCAG says not to round up.
const shown = (r) => (Math.floor(r * 10) / 10).toFixed(1);
const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
const ratio = (el, card) => {
  const own = getComputedStyle(el).backgroundColor;
  const back = /, 0\)$|transparent/.test(own) ? getComputedStyle(card).backgroundColor : own;
  return contrast(rgb(getComputedStyle(el).color), rgb(back));
};

function told(card) {
  const q = (s) => card.querySelector(s);
  const alt = q('.signup__seats').getAttribute('alt');
  const email = q('.signup__email');
  const close = q('.signup__close').getAttribute('aria-label');
  const grey = ratio(q('.signup__hint'), card);
  return [
    ['Seat picture', alt === null ? 'No text. Some readers say the file name.' : `“${alt}”`, alt !== null],
    ['Sparkle', 'Skipped, on purpose.', true],
    ['Email box', email.closest('label') ? '“Work email”, from a label that stays.' : '“Work email”, from a placeholder that disappears from view once you type.', Boolean(email.closest('label'))],
    ['Cross button', close ? `“${close}”, button` : 'Button, with no name.', Boolean(close)],
    ['Small print', `${shown(grey)} to 1 against the card. It needs 4.5.`, grey >= 4.5],
    ['Disabled button', `${shown(ratio(q('.signup__invite'), card))} to 1. Allowed: it is inactive.`, true],
  ];
}

export function mount(root) {
  const { files } = JSON.parse(root.querySelector('[data-review-data]').textContent);
  const flagged = new Set();
  const el = (s) => root.querySelector(s);
  const compare = el('[data-compare]');
  const status = el('[data-status]');
  const preview = el('[data-preview]');
  const style = document.createElement('style');
  root.append(style);
  preview.addEventListener('submit', (e) => e.preventDefault());
  status.hidden = false;

  const show = (fixed) => {
    const { html, css } = render(files, fixed);
    style.textContent = css;
    preview.innerHTML = html;
    el('[data-told]').replaceChildren(...told(preview.firstElementChild).map(([what, says, ok]) => {
      const li = document.createElement('li');
      li.classList.toggle('is-ok', ok);
      const b = document.createElement('strong');
      b.textContent = `${what}: `;
      li.append(b, says);
      return li;
    }));
    root.querySelectorAll('[data-version]').forEach((button) => button.setAttribute('aria-pressed', button.dataset.version === (fixed ? 'fixed' : 'sent')));
  };

  const reviewing = (on) => {
    root.classList.toggle('is-reviewing', on);
    root.querySelectorAll('[data-after]').forEach((note) => { note.hidden = on; });
    root.querySelectorAll('.review__flag').forEach((b) => b.setAttribute('aria-disabled', String(!on)));
    el('[data-result]').hidden = on;
    compare.hidden = !on;
    el('[data-again]').hidden = on;
  };

  root.querySelectorAll('[data-line]').forEach((row) => {
    const code = row.querySelector('code');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'review__flag';
    button.setAttribute('aria-pressed', 'false');
    code.replaceWith(button);
    button.append(code);
    button.addEventListener('click', () => {
      if (!root.classList.contains('is-reviewing')) return;
      const id = row.dataset.line;
      const on = !flagged.has(id);
      flagged[on ? 'add' : 'delete'](id);
      button.setAttribute('aria-pressed', String(on));
      status.textContent = `${flagged.size} ${flagged.size === 1 ? 'line' : 'lines'} flagged.`;
    });
  });

  compare.addEventListener('click', () => {
    const s = score(files, flagged);
    reviewing(false);
    show(false);
    const also = s.extra ? `, and questioned ${s.extra} other ${s.extra === 1 ? 'line' : 'lines'}` : '';
    status.textContent = `You caught ${s.caught} of ${s.real} real problems${also}.`;
    status.focus();
  });
  el('[data-again]').addEventListener('click', () => {
    flagged.clear();
    root.querySelectorAll('.review__flag').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    status.textContent = 'Nothing flagged yet.';
    preview.replaceChildren();
    reviewing(true);
    status.focus();
  });
  root.querySelectorAll('[data-version]').forEach((button) => button.addEventListener('click', () => show(button.dataset.version === 'fixed')));
  reviewing(true);
  root.dataset.ready = '';
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-review]').forEach(mount);
