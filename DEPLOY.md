# Deploying this repository

1. Requirements: Node 18+ (for `npx wrangler`), Python 3.9+ (only for the build script), and a
   Cloudflare API token with **Pages: Edit** on the account that owns the `islammessage1` project.

2. Content shards. `site/data/` is not in git. Get it one of two ways:
   - download the `site-data.tar.gz` release asset and `tar -xzf site-data.tar.gz` (run at the repository root; it creates `site/data/`), or
   - rebuild it with `python3 scripts/crawl.py` (needs network access to islammessage.org).

3. Build the pages:

   ```
   python3 scripts/gen.py
   ```

4. Deploy:

   ```
   export CLOUDFLARE_API_TOKEN=...        # never commit this
   export CLOUDFLARE_ACCOUNT_ID=c6638faecb7f78413b32ba4740daf0f7
   npx -y wrangler@3 pages deploy site --project-name islammessage1 --branch main --commit-dirty=true
   ```

5. Check the preview URL wrangler prints. The production alias (https://islammessage1.pages.dev) picks the
   new build up 40-120 seconds later.

6. Custom domain, if wanted: Cloudflare dashboard -> Workers & Pages -> islammessage1 -> Custom domains.
   `_worker.js` and `_routes.json` already handle `/read/*`, `/books/*`, `/files/*`, `/audio/*`, `/img/*`.
