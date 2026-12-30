export function poll(check, { every, tries }) {
  return new Promise((resolve) => {
    const timer = setInterval(async () => {
      const value = await check().catch(() => undefined);
      if (value !== undefined) {
        clearInterval(timer);
        resolve(value);
      }
    }, every);
  });
}
