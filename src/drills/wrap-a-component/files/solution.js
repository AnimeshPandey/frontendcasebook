export function withLoading(Component) {
  return Component;
}

export const withDefaults = (defaults) => (Component) => Component;

export const compose = (...wrappers) => (Component) => Component;
