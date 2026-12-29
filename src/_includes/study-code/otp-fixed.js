function createCode(submit, show) {
  const sent = new Set();

  return {
    input(value) {
      // The number after "code", else the first six on their own.
      const found =
        value.match(/code\D*(\d{3}[ -]?\d{3})(?!\d)/i)?.[1] ??
        value.match(/(?<!\d)\d{3}[ -]?\d{3}(?!\d)/)?.[0];
      // Words with no code in them: leave the field alone.
      if (!found && /[^\d\s-]/.test(value)) return;
      const code = (found ?? value).replace(/\D/g, '').slice(0, 6);
      show(code);
      if (code.length < 6 || sent.has(code)) return;
      sent.add(code);
      submit(code).catch(() => {});
    },
  };
}
