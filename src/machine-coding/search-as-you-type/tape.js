// The fake server. The shorter the search, the longer it takes, so old replies arrive last.
const NAMES = ['Anna Rao', 'Annika Berg', 'Arjun Mehta', 'Bo Li', 'Chen Wei'];
let failed = false;

export default {
  net: [{
    when(request) {
      if (request.method !== 'GET' || !request.path.startsWith('/people?q=')) return false;
      const q = request.path.slice('/people?q='.length).toLowerCase();
      this.after = q.length === 1 ? 2000 : 200;
      const fails = q === 'bo' && !failed;
      if (fails) failed = true;
      this.status = fails ? 503 : 200;
      this.body = fails ? 'Try again' : { people: NAMES.filter((n) => n.toLowerCase().startsWith(q)) };
      return true;
    },
  }],
};
