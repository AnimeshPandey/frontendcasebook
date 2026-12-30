// Turns the empty exercise boxes of a guide into SQL editors. The page reads fully without this file.
import '../sandbox/element.js';

const page = document.querySelector('[data-sql-set]');

function editor(host, set, exercise) {
  const box = document.createElement('casebook-sandbox');
  // The same store as the lessons, so a saved progress file carries your queries too.
  box.setAttribute('save', `sql/${set.slug}:${exercise.id}`);
  box.setAttribute('label', `SQL for: ${exercise.title}`);
  box.exercise = { ...exercise, runtime: 'sql', schema: set.schema };
  host.replaceChildren(box);
}

if (page) {
  const { default: set } = await import(`../sql-sets/${page.dataset.sqlSet}.mjs`);
  for (const host of page.querySelectorAll('[data-sql]')) {
    const exercise = set.exercises.find((item) => item.id === host.dataset.sql);
    if (exercise) editor(host, set, exercise);
  }
}
