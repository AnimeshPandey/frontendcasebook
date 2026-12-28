const nameOf = (Component) => Component.displayName || Component.name || 'Component';

const named = (wrapper, name, Component) => Object.assign(wrapper, { displayName: `${name}(${nameOf(Component)})` });

export function withLoading(Component) {
  return named(({ loading, ...props }) => (loading ? 'Loading' : Component(props)), 'withLoading', Component);
}

export const withDefaults = (defaults) => (Component) =>
  named((props) => Component({ ...defaults, ...props }), 'withDefaults', Component);

export const compose = (...wrappers) => (Component) => wrappers.reduceRight((inner, wrap) => wrap(inner), Component);
