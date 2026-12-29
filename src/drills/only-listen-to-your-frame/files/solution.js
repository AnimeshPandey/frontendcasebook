export function createReceiver({ origin, source, onResize }) {
  return (event) => {
    if (event.origin.startsWith(origin)) onResize(event.data.height);
  };
}
