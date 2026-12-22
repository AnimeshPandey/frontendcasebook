# casebook-api

The Worker behind `api.frontendcasebook.com`. It isn't deployed. The site hides everything that needs it while `api.enabled` is `false` in `src/_data/site.json`.

| Method and path | Does | Needs |
|---|---|---|
| `POST /auth/send` `{ email }` | Emails a link that works once, for 15 minutes | 3 links an hour for one address, about 10 requests a minute from one connection |
| `POST /auth/verify` `{ token }` | Uses up the link, creates the account if it's new, starts a 30-day session | |
| `POST /auth/signout` | Ends this browser's session | |
| `GET /me` | `{ email, entitlements }`; extends the session | session |
| `PUT /progress` `{ progress, epoch, reset }` | Merges this browser's progress into the account and returns the result | session |
| `DELETE /me` | Deletes the account and everything stored about it | session |

Links and sessions are stored as SHA-256 hashes. The session is an HttpOnly cookie, and writes must come from the site's own origin.

The limit per connection is counted in each Cloudflare location separately and can let a few extra requests through. The limit per address is exact, because the database holds it. An IPv6 connection counts as its whole /64 network.

Logs hold errors only, with the path and the message. Request logs and traces stay off: they would record each reader's browser and location.

Progress is one JSON document per account. `lib/progress-merge.mjs` holds the merge rule, and the Worker and the browser both use it. Settings (reading level, Casey's volume) stay on each device. "Reset Casey memory" while signed in clears the account's copy, and every other signed-in device follows at its next visit. Signing in adds the progress already in that browser to the account, whoever made it.

## Switch it on

1. Add frontendcasebook.com to Cloudflare. Copy the GitHub Pages, email and verification records, then change the nameservers at Namecheap.
2. In Resend, verify `frontendcasebook.com` as a sending domain. Keep click tracking off.
3. In this folder:

   ```sh
   npm install
   npx wrangler d1 create casebook           # put the id in wrangler.toml; add --location to choose the region
   npx wrangler d1 migrations apply casebook --remote
   npx wrangler secret put RESEND_API_KEY
   npx wrangler deploy
   ```

4. A sign-in makes several database calls in a row, so run the Worker near the database: add a `[placement]` section with its region to `wrangler.toml`, and compare the time of a sign-in before and after.
5. Set `api.enabled` to `true` in `src/_data/site.json` and merge.

## Grant Pro by hand

The reader has to sign in once first. `GET /me` then lists `pro`, and the browser picks it up on their next page.

```sh
npx wrangler d1 execute casebook --remote --command "INSERT OR REPLACE INTO entitlements (user_id, product, source, starts_at) SELECT id, 'pro', 'manual', unixepoch() * 1000 FROM users WHERE email = 'reader@example.com'"
```

It has no end date. To take it back:

```sh
npx wrangler d1 execute casebook --remote --command "DELETE FROM entitlements WHERE product = 'pro' AND user_id = (SELECT id FROM users WHERE email = 'reader@example.com')"
```

Nothing on the site checks for Pro yet.

## MCP server

`POST /mcp` is a read-only [MCP](https://modelcontextprotocol.io) server (Streamable HTTP, one JSON response per request, no session). Its tools read the site's public files, so it needs no binding and stores nothing:

| Tool | Reads |
|---|---|
| `search_cases { query, limit? }` | `/data/cases.json`: cases whose title, slug or track contains every word |
| `get_case { slug }` | `/<slug>/index.md` |
| `get_checks { slug }` | the case page's checks: question, options, answer and why (`lib/case-checks.mjs`) |

It goes live with the rest of the Worker. To try it locally, run `npx wrangler dev` and point an MCP client at `http://localhost:8787/mcp`.

## Tests

`npm test` runs the Worker over an in-memory SQLite with these migrations (`tests/helpers/api.mjs`). `tests/e2e/casebook-account.spec.ts` runs the site against it in a browser. Only the email is faked.
