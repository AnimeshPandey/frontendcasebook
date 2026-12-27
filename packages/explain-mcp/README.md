# @frontendcasebook/explain-mcp

An MCP server that lets your coding agent read a frontend report the way a senior engineer would. Give it a Lighthouse report, axe results, a HAR export, response headers, bundle stats, a Chrome trace or a browser error. It returns each problem in plain English, with why it matters, the fix, and the [Frontend Casebook](https://frontendcasebook.com/) case that explains it.

It runs the same checks as [`@frontendcasebook/explain`](https://www.npmjs.com/package/@frontendcasebook/explain), as tools your agent can call. It is read-only and makes no network request.

```
Headers, status 200

Problem: 'unsafe-inline' lets any inline script run
Why: With 'unsafe-inline' and no nonce or hash, an injected <script> or onclick runs as freely as your own. Browsers ignore 'unsafe-inline' once a nonce or hash is in the same list.
Fix: Move inline code into files, or allow each inline block you own with a nonce or a hash.
Case: https://frontendcasebook.com/csp-inline-script/
```

## Set it up

It needs Node 20.19 or later. Each client starts the server itself with `npx`.

**Claude Code**

```sh
claude mcp add casebook-explain -- npx -y @frontendcasebook/explain-mcp
```

**Cursor:** in `.cursor/mcp.json` (one project) or `~/.cursor/mcp.json` (every project):

```json
{
  "mcpServers": {
    "casebook-explain": { "command": "npx", "args": ["-y", "@frontendcasebook/explain-mcp"] }
  }
}
```

**VS Code:** in `.vscode/mcp.json`:

```json
{
  "servers": {
    "casebook-explain": { "type": "stdio", "command": "npx", "args": ["-y", "@frontendcasebook/explain-mcp"] }
  }
}
```

**Claude Desktop:** the same `mcpServers` block as Cursor, in `claude_desktop_config.json`.

It speaks MCP revision 2026-07-28 and the older handshake (2024-11-05 to 2025-11-25), so old and new clients both work.

Clients that browse the [MCP Registry](https://registry.modelcontextprotocol.io) find it as `io.github.AnimeshPandey/explain-mcp`; `server.json` is its entry there.

Then ask, for example, "Explain the Lighthouse report in reports/home.json" or "What does this error mean?" with the message pasted.

## Tools

Each tool takes `text` (the report itself) or `path` (a local file, gzip too), never both.

| Tool | Reads |
| --- | --- |
| `explain_lighthouse` | A Lighthouse JSON report |
| `explain_axe` | axe-core results |
| `explain_har` | A HAR network export |
| `explain_headers` | Response headers, starting with the status line, as `curl -sI` prints them |
| `explain_bundle` | Bundle stats from webpack, Rollup, Vite (visualizer) or esbuild (metafile). Also takes `budget_kb`, `forbid` (package names or path globs that must not ship) and `eager_kb` (first-load limit) |
| `explain_trace` | A Chrome performance trace |
| `explain_error` | One browser error message, matched in Chromium, Firefox and Safari wording, or log lines, grouped by message |

Each result comes as text for the agent to read, and as `structuredContent` holding the same findings as `explain --json`. When a report doesn't match its tool (say, axe results passed to `explain_lighthouse`), the tool names the right one. When no case covers a problem, the result says so; it never invents a link.

## What it reads and sends

- It reads only the text or the file you pass it, and files over 256 MB are refused.
- It writes nothing and makes no network request: there is no `--url` mode here.
- HAR files and logs can hold cookies and tokens. The server tells the agent not to repeat them, but remove them before sharing a file anywhere.
- It has no runtime dependencies. The explain code is copied in when the package is built.

## Licence

MIT, see [LICENSE](LICENSE). The cases it links to are not covered by this licence. Report a security problem privately through the repository's [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy).
