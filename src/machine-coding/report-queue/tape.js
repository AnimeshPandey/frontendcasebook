// The fake server. It notes every request and the most that were ever waiting at once.
const server = (globalThis.__server = { requests: [], most: 0 });
const waiting = () => server.requests.filter((r) => !r.aborted && !r.answered).length;
let third = 0;

export default {
  net: [{
    when(request) {
      const id = Number(/^\/reports\/([1-8])$/.exec(request.path)?.[1]);
      if (request.method !== 'GET' || !id) return false;
      server.requests.push(request);
      server.most = Math.max(server.most, waiting());
      if (id === 3) third += 1;
      const fails = id === 5 || (id === 3 && third === 1);
      this.after = server.requests.length === 1 ? 10_000 : 200;
      this.status = fails ? 503 : 200;
      this.body = (r) => {
        r.answered = true;
        return fails ? 'Try again' : { name: `Report ${id}: ${['Sales', 'Refunds', 'Usage', 'Churn', 'Costs', 'Signups', 'Errors', 'Latency'][id - 1]}` };
      };
      return true;
    },
  }],
};
