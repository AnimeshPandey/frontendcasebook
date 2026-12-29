// Says on the lesson list which steps are done and which lessons are waiting to be written again.
import { summary } from './progress.js';
import { isDue, readableDay, today } from './review.js';

let saved = {};
try { saved = JSON.parse(localStorage.getItem('casebook-dsa-v1')) ?? {}; } catch { /* Nothing kept: nothing to say. */ }

for (const link of document.querySelectorAll('.entry__title a')) {
  const slug = link.getAttribute('href').split('/').filter(Boolean).pop();
  const { done, later } = summary(saved[slug]);
  const record = saved[slug]?.review;
  const parts = [];
  if (done.length) parts.push(`${done.length} of 5 steps done: ${done.join(', ')}.`);
  if (later.length) parts.push(`Done again on a later day: ${later.join(', ')}.`);
  if (record) parts.push(isDue(record, today()) ? 'Due now: write it again from blank.' : `Due again ${readableDay(record.due)}.`);
  if (!parts.length) continue;
  const note = document.createElement('p');
  note.className = 'lesson-due';
  note.textContent = parts.join(' ');
  link.closest('.entry').append(note);
}
