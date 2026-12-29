function formatCard({ value, caret, previous, inputType }) {
  const text = value.replace(/\D/g, '').replace(/(.{4})(?=.)/g, '$1 ');
  return { value: text, caret: text.length };
}
