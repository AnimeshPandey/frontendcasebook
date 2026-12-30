---
title: "Files in the browser"
description: "What a chosen file really tells you: its type is a guess from the name, its text may not be UTF-8, and an object URL keeps it alive."
order: 43
checked: 2026-12-29
sources:
  - name: "MDN, Blob: type"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Blob/type
  - name: "MDN, Blob: text()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Blob/text
  - name: "MDN, URL: revokeObjectURL()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static
  - name: "MDN, the accept attribute"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/accept
  - name: "MDN, the a element, download"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a
cases: [the-names-the-spreadsheet-garbled, the-chart-that-downloaded-black, multimodal-upload-preview]
related: [frontend/forms-that-help, frontend/moving-work-off-the-main-thread]
---

## In brief

A file input gives you a name, a size, a type and the bytes. Only the size and the bytes are facts about the content. The name and the type are labels that anyone can change.

## How it works

### Type is a label

The browser assumes `file.type` from the file name's extension. A PNG renamed to `.txt` reports `text/plain`. An unusual extension can give an empty string. The `accept` attribute only guides the file picker, and does not check what was chosen.

### Reading

`file.text()` always decodes as UTF-8. A CSV saved in an older Windows encoding reads with replacement characters: in Chromium 159 and Firefox 159 the single byte for `é` in such a file came out as `�`. `new TextDecoder('utf-8', { fatal: true })` throws on it, which lets you ask the person instead of saving damaged names.

`file.slice(start, end)` gives a smaller `Blob` without you reading the rest, which is how you check the first bytes or send a large file in parts.

### Showing a file before sending it

`URL.createObjectURL(file)` gives a URL you can put in an `img` or `video`. It stays until you call `URL.revokeObjectURL(url)` or the page goes away. After revoking, a fetch of that URL fails.

### Saving a file

A link with `download` saves instead of opening, for same origin, `blob:` and `data:` URLs. For a file on another origin the browser ignores the attribute.

## Where it breaks in production

- An upload is accepted because its name ends in `.png`, and the server trusts that.
- Imported names arrive with `�` in them and are stored that way.
- A gallery creates an object URL for every preview, never revokes them, and memory grows as people add photos.
- A preview disappears because the URL was revoked before the image loaded.
- A download button opens the file in the browser instead of saving it, because the file moved to another domain.

## Trade-offs

- Checking the first bytes catches mistakes early and costs little. It is not security: the server has to check the file again.
- Object URLs are quick and hold the file in place. A data URL needs no cleanup and is about a third larger than the file, because of base64.
- Reading a whole large file into memory is simple. Slicing it takes more code and lets you show progress and retry one part.

## Interview questions

### A user uploads photo.png and your server cannot open it. file.type said image/png. How? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The type comes from the name, not the content. The file may be something else with a new extension. Check the first bytes if the page needs to know early, and always check on the server.

**Follow-ups**

- What would you show the user?
- What does `accept="image/png"` add?

**Red flags**

- Treating `accept` as validation.

</details>

### Accented names in an imported CSV are broken. What do you check? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The encoding. `file.text()` assumes UTF-8 and the file may be in another one. Decode with `fatal: true`, and if it throws, offer the other encoding and show a preview before importing.

**Follow-ups**

- Why is guessing the encoding risky?
- What if the broken text is already in the database?

**Red flags**

- Replacing the odd characters with a lookup table.

</details>

### Design the preview step for adding 200 photos. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Do not decode 200 full images at once. Create previews for what is on screen, make small thumbnails, revoke object URLs when a preview leaves, and move heavy resizing off the main thread. Upload a few at a time with progress and retry per file.

**Follow-ups**

- When is it safe to revoke a URL?
- How do you keep the order when uploads finish out of order?

**Red flags**

- Reading every file as a data URL into component state.

</details>

## Practise

**Exercise.** Read a file that is not UTF-8. It needs `npm i playwright` and `npx playwright install chromium`. Save as `files.cjs` and run `node files.cjs`.

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<input type="file" id="f">');
  // A real file on disk: four bytes of text in a Windows encoding, named like a picture.
  require('fs').writeFileSync('names.png', Buffer.from([74, 111, 115, 0xe9]));
  await page.setInputFiles('#f', 'names.png');
  console.log(await page.evaluate(async () => {
    const file = document.querySelector('#f').files[0];
    const bytes = await file.arrayBuffer();
    let strict = 'ok';
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (error) { strict = error.name; }
    const url = URL.createObjectURL(file);
    URL.revokeObjectURL(url);
    let after = 'ok';
    try { await fetch(url); } catch (error) { after = error.name; }
    return { type: file.type, text: await file.text(), windows: new TextDecoder('windows-1252').decode(bytes), strict, after };
  }));
  await browser.close();
})();
```

**Expected result.** `type` is `image/png` although the bytes are text, `text` ends in `�`, `windows` reads `José`, and `strict` and `after` are both `TypeError`.
