import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const MARK = '\uFEFF';
const KNOWN = ['7', '8', '9'];
const FILE = ['7,Ana,555-0107', '8,Bo,555-0108', '9,Chidi,555-0109'];

export function play({ check, bom = true, renamed = false }) {
  const first = `${bom ? MARK : ''}${renamed ? 'customer_id' : 'id'}`;
  const header = [check ? first.replace(MARK, '') : first, 'name', 'phone'];
  const report = { updated: 0, added: 0, total: KNOWN.length, error: '' };
  if (check && !header.includes('id')) {
    report.error = `No id column. Found: ${header.join(', ')}`;
    return { ...report, first: header[0] };
  }
  for (const line of FILE) {
    const row = Object.fromEntries(header.map((name, i) => [name, line.split(',')[i]]));
    if (KNOWN.includes(row.id)) report.updated += 1;
    else { report.added += 1; report.total += 1; }
  }
  return { ...report, first: header[0] };
}

export function initDemo(root) {
  const flags = { bom: true, renamed: false, show: false };
  let check = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="bom" checked> <span>The file starts with a byte order mark</span></label></div>
        <div><label class="dk-check"><input type="checkbox" data-flag="renamed"> <span>The key column is called customer_id</span></label></div>
        <div><label class="dk-check"><input type="checkbox" data-flag="show"> <span>Show characters you cannot see</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!(flag in flags)) return;
        flags[flag] = event.target.checked;
        draw(vp);
      });
    }
    const { updated, added, total, error, first } = play({ check, bom: flags.bom, renamed: flags.renamed });
    const shown = flags.show ? first.replace(MARK, '[U+FEFF]') : first.replace(MARK, '');
    const verdict = error ? status('The file is refused and nothing changes.', 'ok')
      : added ? status(`Every customer is now there twice.`, 'bad')
        : status('Three customers, three new numbers.', 'ok');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">First column name as the job sees it. <code>${shown}</code></p>
      <p class="dk-m-0 dk-mt-10">${error || `Updated ${updated}, added ${added}.`}</p>
      <p class="dk-m-0 dk-mt-10">Customers in the database. <strong>${total}</strong></p>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { check = false; draw(vp); },
    renderFixed: (vp) => { check = true; draw(vp); },
  });
}
