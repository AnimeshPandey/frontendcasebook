function createEditor(initial) {
  const lines = [...initial];
  let line = 0;
  let at = 0;

  return {
    setCaret(toLine, toAt) {
      line = toLine;
      at = toAt;
    },
    keydown({ key }) {
      if (key === 'Enter') {
        lines.splice(line, 1, lines[line].slice(0, at), lines[line].slice(at));
        line = 0;
        at = 0;
      }
      if (key === 'Backspace' && at === 0 && line > 0) {
        lines.splice(line - 1, 2, lines[line - 1] + lines[line]);
        line -= 1;
        at = lines[line].length;
      }
    },
    paste(text) {
      const joined = text.replace(/\n/g, ' ');
      lines[line] = lines[line].slice(0, at) + joined + lines[line].slice(at);
    },
    move() {},
    undo() {
      lines[line] = lines[line].slice(0, -1);
    },
    state: () => ({ lines: [...lines], caret: [line, at] }),
  };
}
