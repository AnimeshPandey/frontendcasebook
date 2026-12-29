export function watchWidth(onChange) {
  const listener = () => onChange(window.innerWidth);
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
}
