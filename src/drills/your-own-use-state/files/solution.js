export function createRuntime() {
  return {
    useState: (initial) => [initial, () => {}],
    useEffect() {},
    mount(component) { component(); return () => {}; },
  };
}
