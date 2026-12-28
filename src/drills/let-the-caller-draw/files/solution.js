export function toggle(root, render, initial = false) {
  return { isOn: () => initial };
}
