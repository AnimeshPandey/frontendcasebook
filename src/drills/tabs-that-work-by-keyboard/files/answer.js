let sets = 0;

export function mount(root) {
  const set = ++sets;
  const tabs = [...root.querySelectorAll('[data-tab]')];
  const panels = tabs.map((tab) => root.querySelector(`[data-panel="${tab.dataset.tab}"]`));
  tabs[0].parentElement.setAttribute('role', 'tablist');
  tabs[0].parentElement.setAttribute('aria-label', 'Sections');
  tabs.forEach((tab, i) => {
    tab.id ||= `tab-${set}-${i}`;
    panels[i].id ||= `panel-${set}-${i}`;
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    panels[i].tabIndex = 0;
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (event) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      select((to + tabs.length) % tabs.length, true);
    });
  });
  const select = (index, focus) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      tab.style.textDecoration = i === index ? 'underline' : '';
      tab.style.fontWeight = i === index ? 'bold' : '';
      panels[i].hidden = i !== index;
    });
    if (focus) tabs[index].focus();
  };
  select(0);
}
