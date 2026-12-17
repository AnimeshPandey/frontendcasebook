# casebook-api

The Worker behind `api.frontendcasebook.com`. It isn't deployed. The site hides everything that needs it while `api.enabled` is `false` in `src/_data/site.json`.

| Method and path | Does | Needs |
|---|---|---|
| `POST /auth/send` `{ email }` | Emails a link that works once, for 15 minutes | 3 links an hour for one address, 10 requests a minute from one connection |
| `POST /auth/verify` `{ token }` | Uses up the link, creates the account if it's new, starts a 30-day session | |
| `POST /auth/signout` | Ends this browser's session | |
| `GET /me` | `{ email, entitlements }`; extends the session | session |
| `DELETE /me` | Deletes the account and everything stored about it | session |

Links and sessions are stored as SHA-256 hashes. The session is an HttpOnly cookie, and writes must come from the site's own origin.

## Switch it on

1. Add frontendcasebook.com to Cloudflare. Copy the GitHub Pages, email and verification records, then change the nameservers at Namecheap.
2. In Resend, verify `frontendcasebook.com` as a sending domain. Keep click tracking off.
3. In this folder:

   ```sh
   npm install
   npx wrangler d1 create casebook           # put the id in wrangler.toml
   npx wrangler d1 migrations apply casebook --remote
   npx wrangler secret put RESEND_API_KEY
   npx wrangler deploy
   ```

4. Set `api.enabled` to `true` in `src/_data/site.json` and merge.

## Tests

`npm test` runs the Worker over an in-memory SQLite with these migrations (`tests/helpers/api.mjs`). `tests/e2e/casebook-account.spec.ts` runs the site against it in a browser. Only the email is faked.
