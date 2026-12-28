export function createRuntime() {
  const slots = [];
  let at = 0;
  let component;
  let pending = [];
  let queued = false;

  const render = () => {
    at = 0;
    component();
    const effects = pending;
    pending = [];
    for (const slot of effects) {
      slot.cleanup?.();
      const result = slot.fn();
      slot.cleanup = typeof result === 'function' ? result : undefined;
    }
  };

  const schedule = () => {
    if (queued || !component) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (component) render();
    });
  };

  return {
    useState(initial) {
      const slot = (slots[at++] ??= { value: typeof initial === 'function' ? initial() : initial });
      slot.set ??= (next) => {
        const value = typeof next === 'function' ? next(slot.value) : next;
        if (Object.is(value, slot.value)) return;
        slot.value = value;
        schedule();
      };
      return [slot.value, slot.set];
    },
    useEffect(fn, deps) {
      const slot = (slots[at++] ??= {});
      const changed = !deps || !slot.deps || deps.length !== slot.deps.length || deps.some((d, i) => !Object.is(d, slot.deps[i]));
      slot.deps = deps;
      if (!changed) return;
      slot.fn = fn;
      pending.push(slot);
    },
    mount(fn) {
      component = fn;
      render();
      return () => {
        component = undefined;
        for (const slot of slots) slot?.cleanup?.();
      };
    },
  };
}
