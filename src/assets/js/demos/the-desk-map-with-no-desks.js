import { wireToggleDemo } from './_demo-utils.js';

const DESKS = [1, 2, 3, 4, 5, 6].map((n) => ({ n, x: 10 + ((n - 1) % 3) * 98, y: n > 3 ? 66 : 10, w: 84, h: 44 }));

export function initDemo(root) {
  const draw = (vp, withButtons) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Click a desk to book it, or go in by keyboard.</p>
      <canvas width="300" height="120" class="dk-w-full dk-mt-8"></canvas>
      <p class="dk-mt-8 dk-m-0"><button type="button" data-enter>Tab into the drawing</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15" data-inside></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>No desk booked.</strong></p>`;
    const canvas = vp.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const status = vp.querySelector('[data-state]');
    const booked = new Set();
    const buttons = [];
    const say = (text, ok) => {
      status.textContent = text;
      status.className = ok ? 'dk-ok' : 'dk-bad';
    };
    const paint = () => {
      if (!ctx) return;
      const ink = getComputedStyle(canvas).color;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.font = '14px sans-serif';
      DESKS.forEach((d, i) => {
        ctx.beginPath();
        ctx.rect(d.x, d.y, d.w, d.h);
        ctx.stroke();
        ctx.fillText(`Desk ${d.n}${booked.has(d.n) ? ' ✓' : ''}`, d.x + 14, d.y + 27);
        // Draws the browser's focus ring on the canvas when this button has focus.
        if (buttons[i]) ctx.drawFocusIfNeeded(buttons[i]);
      });
    };
    const book = (n) => {
      booked.add(n);
      if (buttons[n - 1]) buttons[n - 1].textContent = `Desk ${n}, booked`;
      say(`Desk ${n} booked.`, true);
      paint();
    };
    if (withButtons) {
      for (const d of DESKS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = `Desk ${d.n}, free`;
        b.addEventListener('click', () => book(d.n));
        b.addEventListener('focus', paint);
        b.addEventListener('blur', paint);
        canvas.append(b);
        buttons.push(b);
      }
    }
    canvas.addEventListener('click', (e) => {
      const box = canvas.getBoundingClientRect();
      const x = ((e.clientX - box.left) * canvas.width) / box.width;
      const y = ((e.clientY - box.top) * canvas.height) / box.height;
      const hit = DESKS.find((d) => x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h);
      if (hit) book(hit.n);
    });
    vp.querySelector('[data-inside]').textContent = buttons.length
      ? `Inside the canvas element: ${buttons.length} buttons, one for each desk.`
      : 'Inside the canvas element: nothing.';
    vp.querySelector('[data-enter]').addEventListener('click', () => {
      const first = canvas.querySelector('button');
      if (!first) return say('There is nothing to focus. The keyboard skips the drawing.', false);
      first.focus();
      say('Desk 1 has focus. Press Enter to book it.', true);
    });
    paint();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
