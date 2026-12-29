export const load = (code) => new Function(`${code}\nreturn formatCard;`)();

const digitsBefore = (text, caret) => text.slice(0, caret).replace(/\D/g, '').length;

// Each row: previous, value, caret, inputType, expected value, digits left of the cursor.
const check = (name, rows) => ({
  name,
  passes(format) {
    try {
      return rows.every(([previous, value, caret, inputType, text, before]) => {
        const out = format({ value, caret, previous, inputType });
        return out.value.trim() === text
          && Number.isInteger(out.caret) && out.caret >= 0 && out.caret <= out.value.length
          && digitsBefore(out.value, out.caret) === before;
      });
    } catch {
      return false;
    }
  },
});

const TYPE = 'insertText';
const PASTE = 'insertFromPaste';
const BACK = 'deleteContentBackward';
const DELETE = 'deleteContentForward';

export const checks = [
  check('Digits are grouped in fours as you type', [
    ['424', '4242', 4, TYPE, '4242', 4],
    ['4242', '42424', 5, TYPE, '4242 4', 5],
    ['4242 4242 4242 424', '4242 4242 4242 4242', 19, TYPE, '4242 4242 4242 4242', 16],
  ]),
  check('The cursor stays beside the digit you edited', [
    ['4242 4242 9242 4242', '4242 4242 242 4242', 10, BACK, '4242 4242 2424 242', 8],
    ['4242 4242 2424 242', '4242 4242 42424 242', 11, TYPE, '4242 4242 4242 4242', 9],
    ['4242 4242', '42425 4242', 5, TYPE, '4242 5424 2', 5],
  ]),
  check('Backspace and Delete next to a space remove a digit', [
    ['1234 5678 9012', '1234 56789012', 9, BACK, '1234 5679 012', 7],
    ['1234 5678', '12345678', 4, DELETE, '1234 678', 4],
    ['1234 5678', '1234 567', 8, BACK, '1234 567', 7],
  ]),
  check('A paste keeps all its digits and leaves the cursor after them', [
    ['', '4242-4242-4242-4242', 19, PASTE, '4242 4242 4242 4242', 16],
    ['', ' 4242 4242 4242 4242 ', 21, PASTE, '4242 4242 4242 4242', 16],
    ['', '6205500000000000004', 19, PASTE, '6205 5000 0000 0000 004', 19],
    ['1111 4444', '111122223333 4444', 12, PASTE, '1111 2222 3333 4444', 12],
  ]),
  check('15 digits for a card starting 34 or 37, up to 19 for others', [
    ['', '378282246310005', 15, PASTE, '3782 822463 10005', 15],
    ['', '340000000000009', 15, PASTE, '3400 000000 00009', 15],
    ['3782 822463 10005', '3782 822463 100056', 18, TYPE, '3782 822463 10005', 15],
    ['3782 8224', '3782 82246', 10, TYPE, '3782 82246', 9],
    ['', '3530111333300000', 16, PASTE, '3530 1113 3330 0000', 16],
    ['6205 5000 0000 0000 004', '6205 5000 0000 0000 0041', 24, TYPE, '6205 5000 0000 0000 004', 19],
  ]),
  check('A stray letter changes nothing, cursor included', [
    ['4242', '4242a', 5, TYPE, '4242', 4],
    ['4242 4242', '42a42 4242', 3, TYPE, '4242 4242', 2],
  ]),
];
