function createCode(submit, show) {
  return {
    input(value) {
      const code = value.slice(0, 6);
      show(code);
      if (code.length === 6) submit(Number(code)).catch(() => show(''));
    },
  };
}
