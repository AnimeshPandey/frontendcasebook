// Says on the lesson list which lessons are waiting to be written again.
import { isDue, readableDay, today } from './review.js';

let saved = {};
try { saved = JSON.parse(localStorage.getItem('casebook-dsa-v1')) ?? {}; } catch { /* Nothing kept: nothing to say. */ }

for (const link of document.querySelectorAll('.entry__title a')) {
  const slug = link.getAttribute('href').split('/').filter(Boolean).pop();
  const record = saved[slug]?.review;
  if (!record) continue;
  const note = document.createElement('p');
  note.className = 'lesson-due';
  note.textContent = isDue(record, today()) ? 'Due now: write it again from blank.' : `Due again ${readableDay(record.due)}.`;
  link.closest('.entry').append(note);
}
