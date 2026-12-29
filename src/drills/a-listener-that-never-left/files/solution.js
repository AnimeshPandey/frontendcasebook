export function watchWidth(onChange) {
  window.addEventListener('resize', () => onChange(window.innerWidth));
  return () => window.removeEventListener('resize', () => onChange(window.innerWidth));
}
