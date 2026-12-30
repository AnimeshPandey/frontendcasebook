import {
  EditorState, StateEffect, StateField, EditorView, Decoration, WidgetType, keymap, lineNumbers, drawSelection, highlightActiveLine,
  history, historyKeymap, defaultKeymap, indentOnInput, bracketMatching, syntaxHighlighting, HighlightStyle,
  javascriptLanguage, typescriptLanguage, cssLanguage, tags,
} from '../../vendor/codemirror.js';

const LANGUAGE = { js: javascriptLanguage, ts: typescriptLanguage, css: cssLanguage };
const colours = HighlightStyle.define([
  { tag: [tags.keyword, tags.tagName, tags.operatorKeyword], color: 'var(--casebook-accent-ink)' },
  { tag: [tags.string, tags.number, tags.bool, tags.regexp], color: 'var(--casebook-ok)' },
  { tag: tags.comment, color: 'var(--casebook-ink-faint)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.propertyName], color: 'var(--casebook-ink)', fontWeight: '600' },
]);

const setProblem = StateEffect.define();
class Note extends WidgetType {
  constructor(message) { super(); this.message = message; }
  eq(other) { return other.message === this.message; }
  toDOM() {
    const note = document.createElement('div');
    note.className = 'ch-editor__note';
    note.textContent = this.message;
    return note;
  }
}
const problem = StateField.define({
  create: () => Decoration.none,
  update(marks, tr) {
    for (const effect of tr.effects) {
      if (!effect.is(setProblem)) continue;
      if (!effect.value) return Decoration.none;
      const line = tr.state.doc.line(Math.min(tr.state.doc.lines, Math.max(1, effect.value.line)));
      return Decoration.set([
        Decoration.line({ class: 'ch-editor__problem' }).range(line.from),
        Decoration.widget({ widget: new Note(effect.value.message), side: 1, block: true }).range(line.to),
      ]);
    }
    return tr.docChanged ? Decoration.none : marks;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function createEditor(host, { files, given, onChange, onRun, language }) {
  let current = null;
  const stateFor = (name, text) => EditorState.create({
    doc: text,
    extensions: [
      lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), highlightActiveLine(),
      syntaxHighlighting(colours), LANGUAGE[language ?? name.split('.').pop()] ?? [], problem, EditorView.lineWrapping,
      keymap.of([{ key: 'Mod-Enter', run: onRun }, { key: 'Ctrl-Enter', run: onRun }, ...defaultKeymap, ...historyKeymap]),
      // axe only counts the editor's scroller as reachable when its content has a tabindex.
      EditorView.contentAttributes.of({ 'aria-label': given.includes(name) ? `${name}, read only` : name, tabindex: '0' }),
      given.includes(name) ? [EditorState.readOnly.of(true)] : [],
      EditorView.updateListener.of((update) => { if (update.docChanged) onChange(name, update.state.doc.toString()); }),
    ],
  });
  let states = Object.fromEntries(Object.entries(files).map(([name, text]) => [name, stateFor(name, text)]));
  const view = new EditorView({ parent: host });

  function show(name) {
    if (current) states[current] = view.state;
    current = name;
    view.setState(states[name]);
  }
  return {
    show,
    current: () => current,
    load(next) {
      states = Object.fromEntries(Object.entries(next).map(([name, text]) => [name, stateFor(name, text)]));
      const name = current;
      current = null;
      show(name);
    },
    mark(value) { view.dispatch({ effects: setProblem.of(value) }); },
    goTo(line) {
      const { from } = view.state.doc.line(Math.min(view.state.doc.lines, Math.max(1, line)));
      view.dispatch({ selection: { anchor: from }, effects: EditorView.scrollIntoView(from, { y: 'center' }) });
      view.focus();
    },
    // Typed at the cursor, over anything selected, as the keyboard would.
    insert(text) {
      view.dispatch(view.state.replaceSelection(text), { userEvent: 'input.type', scrollIntoView: true });
      view.focus();
    },
    focus: () => view.focus(),
  };
}
