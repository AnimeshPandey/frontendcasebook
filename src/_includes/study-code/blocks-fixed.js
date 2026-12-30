function createEditor(initial) {
  let lines = [...initial];
  let line = 0;
  let at = 0;
  const past = [];
  const save = () => past.push({ lines: [...lines], line, at });

  function split() {
    save();
    const text = lines[line];
    lines.splice(line, 1, text.slice(0, at), text.slice(at));
    line += 1;
    at = 0;
  }

  function backspace() {
    if (at > 0) {
      save();
      lines[line] = lines[line].slice(0, at - 1) + lines[line].slice(at);
      at -= 1;
    } else if (line > 0) {
      save();
      at = lines[line - 1].length;
      lines.splice(line - 1, 2, lines[line - 1] + lines[line]);
      line -= 1;
    }
  }

  return {
    setCaret(toLine, toAt) {
      line = toLine;
      at = toAt;
    },
    keydown({ key, isComposing, keyCode }) {
      // keyCode 229 covers browsers that end composing before the key.
      if (isComposing || keyCode === 229) return;
      if (key === 'Enter') split();
      if (key === 'Backspace') backspace();
    },
    paste(text) {
      if (!text) return;
      save();
      const parts = text.split(/\r\n|\r|\n/);
      const tail = lines[line].slice(at);
      parts[0] = lines[line].slice(0, at) + parts[0];
      at = parts.at(-1).length;
      parts[parts.length - 1] += tail;
      lines.splice(line, 1, ...parts);
      line += parts.length - 1;
    },
    move(from, by) {
      const to = from + by;
      if (!by || from < 0 || from >= lines.length || to < 0 || to >= lines.length) return;
      save();
      const order = lines.map((_, i) => i);
      order.splice(to, 0, ...order.splice(from, 1));
      lines = order.map((i) => lines[i]);
      line = order.indexOf(line);
    },
    undo() {
      const last = past.pop();
      if (last) ({ lines, line, at } = last);
    },
    state: () => ({ lines: [...lines], caret: [line, at] }),
  };
}
