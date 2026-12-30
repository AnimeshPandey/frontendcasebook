// The fake server. It holds parts in order, and notes anything sent to it twice.
const server = (globalThis.__server = { received: 2, sent: [], repeated: [], outOfOrder: [], waiting: 0, most: 0 });
const failed = new Set();

export default {
  net: [
    {
      when: (request) => request.method === 'GET' && request.path === '/uploads/7',
      after: 300,
      body: () => ({ parts: 6, received: server.received }),
    },
    {
      when(request) {
        if (request.method !== 'POST' || request.path !== '/uploads/7/parts') return false;
        const index = request.body?.index;
        server.sent.push(index);
        server.waiting += 1;
        server.most = Math.max(server.most, server.waiting);
        const first = !failed.has(index);
        const refused = index === 3 && first;
        const lost = index === 4 && first;
        failed.add(index);
        if (index < server.received) server.repeated.push(index);
        else if (index > server.received) server.outOfOrder.push(index);
        else if (!refused) server.received += 1;
        this.status = refused ? 503 : lost ? 504 : index > server.received ? 409 : 200;
        this.body = () => {
          server.waiting -= 1;
          return this.status === 200 ? { received: server.received } : 'Upload failed';
        };
        return true;
      },
      after: 300,
    },
  ],
};
