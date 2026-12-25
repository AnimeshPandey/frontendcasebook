import { wireToggleDemo } from './_demo-utils.js';

const GROUPS = [
  { legend: 'Personal', fields: [['First name','text'],['Last name','text']] },
  { legend: 'Contact',  fields: [['Email','email'],['Phone','tel']] },
];

function formHTML(labelGap, fieldGap, groupGap) {
  return GROUPS.map((g) => `
<fieldset class="dk-border-0 dk-p-0 dk-min-w-0" style="margin:0 0 ${groupGap}px;">
  <legend class="dk-p-0 dk-fs-11 dk-fw-700 dk-tt-uppercase dk-ls-04em dk-faint" style="margin-bottom:${labelGap === fieldGap ? labelGap : 12}px;">${g.legend}</legend>
  ${g.fields.map(([label, type], i) => `
  <label class="dk-block dk-fs-12 dk-muted" style="margin-bottom:${i === g.fields.length - 1 ? 0 : fieldGap}px;">${label}
    <input class="dk-block dk-w-full dk-border-box dk-p-7-10 dk-border dk-r-6 dk-bg-surface dk-ink dk-fs-16" type="${type}" autocomplete="off" style="margin-top:${labelGap}px;">
  </label>`).join('')}
</fieldset>`).join('');
}

export function initDemo(root) {
  function renderBroken(vp) {
    vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b10">Equal spacing: 16px everywhere. Which label belongs to which field?</p>
${formHTML(16, 16, 16)}
</div>`;
  }

  function renderFixed(vp) {
    vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b10">4px from label to field, 24px between fields, 40px between groups.</p>
${formHTML(4, 24, 40)}
</div>`;
  }

  wireToggleDemo(root, { renderBroken, renderFixed });
}
