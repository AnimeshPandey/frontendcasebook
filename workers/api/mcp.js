// Read-only MCP server over Streamable HTTP (JSON responses, no stream). Data comes from the site's public files.
import { parseChecks } from '../../lib/case-checks.mjs';

const VERSIONS = ['2025-06-18', '2025-03-26'];
const MAX_BODY = 64 * 1024;
const SLUG = /^[a-z0-9-]{1,100}$/;
const slugInput = { type: 'object', properties: { slug: { type: 'string', description: 'The case slug, as search_cases returns it' } }, required: ['slug'], additionalProperties: false };
const readOnly = { readOnlyHint: true, openWorldHint: false };

const TOOLS = [
  {
    name: 'search_cases',
    description: 'Find Frontend Casebook cases whose title, slug or track contains every word of the query.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 50 } }, required: ['query'], additionalProperties: false },
    annotations: readOnly,
  },
  { name: 'get_case', description: 'One case as Markdown: the bug, the mechanism, the fix and the takeaways.', inputSchema: slugInput, annotations: readOnly },
  { name: 'get_checks', description: "A case's quiz checks: question, options, the right answer and why.", inputSchema: slugInput, annotations: readOnly },
];

const rpc = (id, body, status = 200) => new Response(JSON.stringify({ jsonrpc: '2.0', id, ...body }), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const text = (value, isError = false) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }], isError });

async function site(env, path) {
  const res = await fetch(new URL(path, env.SITE_URL), { cf: { cacheTtl: 300, cacheEverything: true } });
  return res.ok ? res : null;
}

const CALLS = {
  async search_cases(env, { query, limit = 10 }) {
    const res = await site(env, '/data/cases.json');
    if (!res) return text('The case list is unavailable right now.', true);
    const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
    const hits = (await res.json()).cases.filter((c) => words.every((w) => `${c.title} ${c.slug} ${c.track}`.toLowerCase().includes(w)));
    return text(hits.slice(0, Math.min(Math.max(1, limit | 0), 50)));
  },
  async get_case(env, { slug }) {
    const res = SLUG.test(slug) && await site(env, `/${slug}/index.md`);
    return res ? text(await res.text()) : text(`No case with the slug "${String(slug).slice(0, 100)}".`, true);
  },
  async get_checks(env, { slug }) {
    const res = SLUG.test(slug) && await site(env, `/${slug}/`);
    if (!res) return text(`No case with the slug "${String(slug).slice(0, 100)}".`, true);
    const checks = parseChecks(await res.text()).map(({ correct, options, ...c }) => ({ ...c, options, answer: options[correct] }));
    return text(checks.length ? checks : 'This case has no checks.');
  },
};

export async function mcp(request, env) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const body = await request.text();
  if (body.length > MAX_BODY) return rpc(null, { error: { code: -32600, message: 'Request too large.' } }, 413);
  let msg;
  try { msg = JSON.parse(body); } catch { return rpc(null, { error: { code: -32700, message: 'Parse error.' } }, 400); }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return rpc(null, { error: { code: -32600, message: 'Send one JSON-RPC 2.0 request.' } }, 400);
  }
  if (msg.id === undefined) return new Response(null, { status: 202 });

  const params = msg.params && typeof msg.params === 'object' ? msg.params : {};
  switch (msg.method) {
    case 'initialize':
      return rpc(msg.id, { result: {
        protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'frontend-casebook', version: '1.0.0' },
        instructions: 'Read-only access to The Frontend Casebook: search cases, read one as Markdown, read its checks.',
      } });
    case 'ping':
      return rpc(msg.id, { result: {} });
    case 'tools/list':
      return rpc(msg.id, { result: { tools: TOOLS } });
    case 'tools/call': {
      const call = Object.hasOwn(CALLS, params.name) && CALLS[params.name];
      const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      if (!call) return rpc(msg.id, { error: { code: -32602, message: `Unknown tool: ${String(params.name).slice(0, 50)}` } });
      if (params.name === 'search_cases' ? typeof args.query !== 'string' : typeof args.slug !== 'string') {
        return rpc(msg.id, { error: { code: -32602, message: 'Missing or invalid arguments.' } });
      }
      return rpc(msg.id, { result: await call(env, args) });
    }
    default:
      return rpc(msg.id, { error: { code: -32601, message: `Method not found: ${msg.method.slice(0, 50)}` } });
  }
}
