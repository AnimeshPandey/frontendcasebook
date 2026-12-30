function createFeed({ frame, draw, history, limit }) {
  const points = [];

  return {
    trade({ price }) {
      points.push(price);
      draw({ price, high: price, low: price, live: true });
    },
    drop() {},
    reconnect() {},
    points: () => points,
  };
}
