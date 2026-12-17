/* Keeps this browser's progress and the account's in step. Loaded only while signed in. */
import { mergeProgress } from './progress-merge.js';

const PROGRESS = 'casebook-companion-v1';
const MARK = 'casebook-sync-v1';
const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};
let synced;

export async function sync() {
  const { api, load } = window.CasebookAuth;
  const mark = localStorage.getItem(MARK);
  const { epoch, reset } = read(MARK);
  const progress = mergeProgress(read(PROGRESS));
  if (!reset && JSON.stringify(progress) === synced) return;

  const res = await api('PUT', '/progress', { epoch, reset, progress });
  if (!res.ok || !load()) return;
  // A reset while this was on its way has to win.
  if (localStorage.getItem(MARK) !== mark) return sync();

  const local = read(PROGRESS);
  const resetElsewhere = !reset && epoch !== undefined && epoch !== res.data.epoch;
  const merged = mergeProgress(resetElsewhere ? {} : local, res.data.progress);
  localStorage.setItem(PROGRESS, JSON.stringify({ v: 1, ...local, ...merged }));
  localStorage.setItem(MARK, JSON.stringify({ epoch: res.data.epoch }));
  synced = JSON.stringify(merged);
  document.dispatchEvent(new CustomEvent('casebook-progress-sync'));
}
