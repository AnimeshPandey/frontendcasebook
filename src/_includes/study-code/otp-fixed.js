function createCode(submit, show) {
  const sent = new Set();

  return {
    input(value) {
      // Six digits on their own, perhaps split in the middle.
      const found = value.match(/(?<!\d)\d{3}[ -]?\d{3}(?!\d)/);
      const code = (found ? found[0] : value).replace(/\D/g, '').slice(0, 6);
      show(code);
      if (code.length < 6 || sent.has(code)) return;
      sent.add(code);
      submit(code).catch(() => {});
    },
  };
}
