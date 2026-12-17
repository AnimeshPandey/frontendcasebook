export const first = [
  { id: 'a', time: '09:12', to: 'Leeds', platform: '4', status: 'On time' },
  { id: 'b', time: '09:20', to: 'Bath Spa', platform: '1', status: 'On time' },
  { id: 'c', time: '09:26', to: 'York', platform: '7', status: 'Boarding' },
  { id: 'd', time: '09:31', to: 'Hull <via Goole>', platform: '2', status: 'On time' },
  { id: 'e', time: '09:40', to: 'Penrith', platform: '3', status: 'Late 5 min' },
  { id: 'f', time: '09:52', to: 'Weston-super-Mare', platform: '6', status: 'On time' },
];

// Calls fn with the full list of trains, every time something changes.
export function onUpdate(fn) {
  addEventListener('board', (e) => fn(e.detail));
}
