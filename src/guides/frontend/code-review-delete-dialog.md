---
title: "Code review round: a delete dialog"
description: "Review a React file list with a confirm dialog. It can delete the wrong file, hides a failed delete, is not really modal and names every button the same."
order: 88
checked: 2026-12-30
sources:
  - name: "MDN, The dialog element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
  - name: "W3C ARIA APG, Dialog pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
  - name: "MDN, Using the Fetch API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
cases: [dialog-element-native, key-prop-identity, keyboard-trap-escape]
related: [frontend/code-review-round]
---

## In brief

A confirm dialog exists to stop a mistake. Review it by trying to make it cause one: change the list while it is open, use only the keyboard, and make the request fail.

## How it works

The description says: "Adds delete with a confirmation. Uploads that finish appear at the top of the list."

`api.js`

```js
export async function deleteFile(id) {
  const response = await fetch(`/api/files/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Delete failed: ${response.status}`);
}
```

`Files.jsx`

```jsx
import { useEffect, useState } from 'react';
import { deleteFile } from './api.js';

export function Files({ initial }) {
  const [files, setFiles] = useState(initial);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    const add = (event) => setFiles((old) => [event.detail, ...old]);
    window.addEventListener('file-uploaded', add);
    return () => window.removeEventListener('file-uploaded', add);
  }, []);

  function confirmDelete() {
    deleteFile(files[target].id);
    setFiles(files.filter((_, index) => index !== target));
  }

  return (
    <>
      <ul>
        {files.map((file, index) => (
          <li key={file.id}>
            {file.name} <button type="button" onClick={() => setTarget(index)}>Delete</button>
          </li>
        ))}
      </ul>
      <dialog open={target !== null} onClose={() => setTarget(null)} aria-labelledby="question">
        <form method="dialog">
          <p id="question">Delete {files[target]?.name}?</p>
          <button>Cancel</button>
          <button onClick={confirmDelete}>Delete file</button>
        </form>
      </dialog>
    </>
  );
}
```

Write your comments before you open the findings. For each one, say what goes wrong, how you would show it and what you would change. There is also one line here that reviewers often flag and should not.

## Where it breaks in production

<details>
<summary>The findings, worst first</summary>

Each fault below was reproduced on 30 December 2026 with React 19.3.1 in Chromium and Firefox, against made up answers from the server, and the fixed files were run the same way.

1. **It can delete a different file from the one asked about.** The state holds a position. Ask to delete `photo.png`, let an upload finish, and the question changes to `notes.txt`, which is what gets deleted. Keep the file, or its id, not its place in the list.

2. **A failed delete looks like a success.** The file is removed from the screen without waiting for the answer. With a 500 it vanished, nothing was said, and the error was left unhandled. It is still on the server and returns on the next load. Remove it after the server agrees, or restore it and say so.

3. **The dialog is not modal.** A dialog shown with the `open` attribute is [non-modal](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog). Focus stayed on the button behind it, and Escape did nothing. Open it with `showModal()`, which moves focus inside, makes the rest of the page inert and closes on Escape.

4. **Every button is called Delete.** Someone who moves from button to button with a screen reader hears the same word for each row. Put the file name in the button's accessible name, keeping the visible word at the start.

**Leave this alone.** The Cancel button has no `onClick`. It does not need one: a button in a `form` with `method="dialog"` [closes the dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog), and `onClose` clears the state.

**The change, fixed**

`api.js`

```js
export async function deleteFile(id) {
  const response = await fetch(`/api/files/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Delete failed: ${response.status}`);
}
```

`Files.jsx`

```jsx
import { useEffect, useRef, useState } from 'react';
import { deleteFile } from './api.js';

export function Files({ initial }) {
  const [files, setFiles] = useState(initial);
  const [target, setTarget] = useState(null); // the file itself, not its position
  const [problem, setProblem] = useState('');
  const [going, setGoing] = useState([]); // ids whose delete is on its way
  const dialog = useRef(null);

  useEffect(() => {
    const add = (event) => setFiles((old) => [event.detail, ...old]);
    window.addEventListener('file-uploaded', add);
    return () => window.removeEventListener('file-uploaded', add);
  }, []);

  function ask(file) {
    if (going.includes(file.id)) return;
    setTarget(file);
    dialog.current.showModal();
  }

  async function confirmDelete() {
    const file = target;
    setProblem('');
    setGoing((old) => [...old, file.id]);
    try {
      await deleteFile(file.id);
      setFiles((old) => old.filter((other) => other.id !== file.id));
    } catch {
      setProblem(`${file.name} was not deleted. Try again.`);
    } finally {
      setGoing((old) => old.filter((id) => id !== file.id));
    }
  }

  return (
    <>
      <p role="alert">{problem}</p>
      <ul>
        {files.map((file) => (
          <li key={file.id}>
            {file.name}{' '}
            <button type="button" aria-label={`Delete ${file.name}`} aria-disabled={going.includes(file.id)} onClick={() => ask(file)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} onClose={() => setTarget(null)} aria-labelledby="question">
        <form method="dialog">
          <p id="question">Delete {target?.name}?</p>
          <button>Cancel</button>
          <button onClick={confirmDelete}>Delete file</button>
        </form>
      </dialog>
    </>
  );
}
```

</details>

## Trade-offs

Waiting for the server makes the list feel slower. Removing the row at once and putting it back on failure is also sound, if the message is clear and the row returns to its place. Say which you would accept.

Waiting also opens a gap: the row is still there and could be deleted again while the first request is out. The fixed version ignores a row until its answer arrives.

After a delete, the button that opened the dialog is gone. Decide where focus should go, such as the next row, and treat it as a follow-up if this change is urgent.

## Interview questions

### What does `showModal` give you that `open` does not? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Focus moves into the dialog, the rest of the page cannot be reached, Escape closes it and there is a backdrop to style. With `open` it is a box on the page.

**Follow-ups**

- Where does focus go when it closes?
- What would you focus first in a delete question?

**Red flags**

- Building the focus trap by hand with no reason.
- Relying on a dark overlay to block the page.

</details>

### When is an optimistic delete acceptable? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When it rarely fails, can be restored exactly, and the person is told. Not for money or for anything they cannot check later.

**Follow-ups**

- How do you restore the order?
- What about two deletes in flight?

**Red flags**

- Removing and hoping.
- A spinner over the whole page for one row.

</details>

### A customer lost a file this way. What do you change beyond the code? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Recover the file if anything can, and tell them what happened. Then make deletes reversible for a period, record who deleted what, and add the test that changes the list while the dialog is open.

**Follow-ups**

- Who owns the retention period?
- What would you tell support today?

**Red flags**

- Stopping at the fix.
- A second confirm dialog as the remedy.

</details>

## Practise

**Exercise.** Write a browser test that opens the dialog for one file, adds another to the list and confirms. Assert which request was sent.

**Expected result.** The first version sends the delete for the wrong file. The fixed version sends it for the file named in the question.
