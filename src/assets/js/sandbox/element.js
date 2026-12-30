// <casebook-sandbox>: one exercise, whatever it runs in. The starter and the tests are on the page as
// text without this file. The exercise comes from the `exercise` property, or from a child
// <script type="application/json">. Events `run`, `pass` and `fail` carry the result.
import { codeBox } from '../code-box.js';
import { el, render } from './results.js';
import { mainOf, RUNTIMES } from './runtimes.js';

const RUNNING = { sql: 'Running. The first run downloads SQLite.' };
// The same store as the lessons, so a saved progress file carries this work too.
const KEY = 'casebook-dsa-v1';
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export class Sandbox extends HTMLElement {
  #exercise;
  #files = {};
  #boxes = {};
  #runtime;
  #out;
  #latest = 0;
  #live;
  #later;

  set exercise(value) {
    this.#exercise = value;
    if (this.isConnected) this.#draw();
  }

  get exercise() { return this.#exercise; }

  get files() { return { ...this.#files }; }

  connectedCallback() {
    if (this.#out) return;
    const data = this.querySelector(':scope > script[type="application/json"]');
    if (!this.#exercise && data) this.#exercise = JSON.parse(data.textContent);
    if (this.#exercise) this.#draw();
  }

  disconnectedCallback() {
    // A moved element is connected again at once. Only one that stayed out stops its runner.
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.#runtime?.then((runtime) => runtime.dispose?.(), () => {});
      this.#runtime = undefined;
      this.#live = undefined;
      clearTimeout(this.#later);
    });
  }

  // save="slug:field" says where the work is kept. Without it, nothing is.
  #place() { return this.getAttribute('save')?.split(':'); }

  #read() {
    const place = this.#place();
    return place ? stored()[place[0]]?.[place[1]] : undefined;
  }

  #write() {
    const place = this.#place();
    if (!place) return;
    const [slug, field] = place;
    const all = stored();
    const names = Object.keys(this.#boxes);
    all[slug] = { ...all[slug], [field]: names.length === 1 ? this.#files[names[0]] : Object.fromEntries(names.map((n) => [n, this.#files[n]])) };
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* Private browsing: nothing is kept. */ }
  }

  #draw() {
    const exercise = this.#exercise;
    const main = mainOf(exercise);
    const starter = exercise.files ?? { [main]: exercise.starter ?? '' };
    const edit = exercise.edit ?? [main];
    const saved = this.hasAttribute('fresh') ? undefined : this.#read();
    const mine = typeof saved === 'string' ? { [edit[0]]: saved } : saved;
    this.#files = { ...starter, ...mine };
    this.#boxes = {};
    const label = this.getAttribute('label') ?? exercise.title ?? 'Your code';
    const editors = edit.map((name) => {
      const title = edit.length === 1 ? label : `${label}: ${name}`;
      const box = codeBox({
        label: title,
        value: this.#files[name] ?? '',
        language: name.split('.').pop(),
        rows: Math.max(8, (starter[name] ?? '').split('\n').length + 3),
        onInput: (value) => { this.#files[name] = value; this.#write(); this.#follow(); this.dispatchEvent(new CustomEvent('edit', { bubbles: true })); },
        onRun: () => this.run(),
      });
      this.#boxes[name] = box;
      return box.el;
    });
    this.#out = el('div', { className: 'lesson-out' });
    this.#out.setAttribute('role', 'status');
    const stage = el('div', { className: 'sandbox-stage' });
    const restore = () => {
      for (const [name, box] of Object.entries(this.#boxes)) box.value = this.#files[name] = starter[name] ?? '';
      this.#write();
      this.#follow();
      this.#out.replaceChildren();
      this.dispatchEvent(new CustomEvent('restore', { bubbles: true }));
    };
    this.stage = stage;
    this.replaceChildren(
      ...editors,
      ...(main.endsWith('.ts') ? [el('p', { className: 'sandbox-note', textContent: 'TypeScript. The types are removed before the code runs, and nothing checks them.' })] : []),
      el('button', { type: 'button', className: 'lesson-button', textContent: exercise.runtime === 'sql' ? 'Run the query' : 'Run the tests', onclick: () => this.run() }),
      el('button', { type: 'button', className: 'lesson-button lesson-button--quiet', textContent: 'Start again', onclick: restore }),
      this.#out,
      stage,
    );
  }

  // A preview that is already open follows the typing, after a pause.
  #follow() {
    if (!this.#live) return;
    clearTimeout(this.#later);
    this.#later = setTimeout(() => this.#live?.update(this.files), 700);
  }

  // Shows the newest run only: a slow earlier run must not overwrite it.
  async run() {
    const mine = ++this.#latest;
    const exercise = this.#exercise;
    // Running saves nothing: only typing does. A blank box opened for review must not replace last week's answer.
    render(this.#out, { summary: RUNNING[exercise.runtime] ?? 'Running the tests.' });
    let result;
    try {
      this.#runtime ??= RUNTIMES[exercise.runtime](exercise, { stage: this.stage });
      const runtime = await this.#runtime;
      if (mine !== this.#latest) return;
      // A run shows the files as they are now, so a refresh still waiting would only repeat it.
      clearTimeout(this.#later);
      if (runtime.update) this.#live = runtime;
      result = await runtime.run(this.files);
    } catch (error) {
      // A file that cannot be read has a line. A runtime that could not load is tried again next time.
      if (!error.file) this.#runtime = undefined;
      result = { status: 'error', summary: error.file ? `${error.file}, line ${error.line}: ${error.message}` : error.message };
    }
    if (mine !== this.#latest) return;
    render(this.#out, result);
    this.dispatchEvent(new CustomEvent('run', { bubbles: true, detail: result }));
    if (result.status === 'passed' || result.status === 'failed') this.dispatchEvent(new CustomEvent(result.status === 'passed' ? 'pass' : 'fail', { bubbles: true, detail: result }));
    return result;
  }
}

if (!customElements.get('casebook-sandbox')) customElements.define('casebook-sandbox', Sandbox);
