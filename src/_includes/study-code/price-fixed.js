function createFeed({ frame, draw, history, limit }) {
  const points = [];
  let last = 0;
  let price = null;
  let high = null;
  let low = null;
  let live = true;
  let held = null;
  let asked = false;

  const paint = () => {
    if (asked) return;
    asked = true;
    frame(() => {
      asked = false;
      draw({ price, high: high ?? price, low: low ?? price, live });
      high = low = null;
    });
  };

  const keep = (point) => {
    points.push(point);
    if (points.length > limit) points.shift();
  };

  const take = (trade) => {
    if (trade.id <= last) return;
    last = trade.id;
    price = trade.price;
    high = Math.max(high ?? price, price);
    low = Math.min(low ?? price, price);
    keep(price);
    paint();
  };

  return {
    trade(t) {
      if (held) held.push(t);
      else take(t);
    },
    drop() {
      live = false;
      paint();
    },
    reconnect() {
      held = [];
      history(last, (missed) => {
        if (missed) missed.forEach(take);
        else keep(null);
        const waiting = held;
        held = null;
        live = true;
        waiting.forEach(take);
        paint();
      });
    },
    points: () => points,
  };
}
