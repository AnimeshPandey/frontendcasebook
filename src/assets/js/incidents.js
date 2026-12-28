// Show one step at a time. Without this script every step is on the page.
(() => {
  const steps = [...document.querySelectorAll('[data-incident] > li')];
  if (!steps.length) return;
  steps.slice(1).forEach((step) => { step.hidden = true; });
  const debrief = document.querySelector('.incident__debrief');
  debrief.hidden = true;
  steps.forEach((step, i) => {
    for (const choice of step.querySelectorAll('details[data-good]')) {
      choice.addEventListener('toggle', () => {
        if (!choice.open) return;
        (steps[i + 1] ?? debrief).hidden = false;
      });
    }
  });
})();
