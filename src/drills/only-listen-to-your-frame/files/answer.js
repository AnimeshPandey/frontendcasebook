export function createReceiver({ origin, source, onResize }) {
  return (event) => {
    if (event.origin !== origin || event.source !== source) return;
    const { type, height } = event.data ?? {};
    if (type !== 'resize' || !Number.isFinite(height) || height < 0 || height > 2000) return;
    onResize(height);
  };
}
