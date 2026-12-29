function formatCard({ value, caret, previous, inputType }) {
  let digits = value.replace(/\D/g, '');
  let before = value.slice(0, caret).replace(/\D/g, '').length;

  // The edit removed a space and no digit.
  const onlySpace = value.length < previous.length && digits === previous.replace(/\D/g, '');
  if (onlySpace && inputType === 'deleteContentBackward' && before > 0) {
    before -= 1;
    digits = digits.slice(0, before) + digits.slice(before + 1);
  }
  if (onlySpace && inputType === 'deleteContentForward') digits = digits.slice(0, before) + digits.slice(before + 1);

  const amex = /^3[47]/.test(digits);
  digits = digits.slice(0, amex ? 15 : 19);
  before = Math.min(before, digits.length);

  let text = '';
  let at = 0;
  for (let i = 0; i < digits.length; i++) {
    if (amex ? i === 4 || i === 10 : i > 0 && i % 4 === 0) text += ' ';
    text += digits[i];
    if (i + 1 === before) at = text.length;
  }
  return { value: text, caret: at };
}
