# Islamic Message — static site

A complete, dependency-free static mirror of the Islamic Message library (islammessage.org):
33 content languages, a translated interface for 31 of them, articles, books, Q&A, Qur'an, audio,
video, a mosque directory, and a search that starts from one letter.

Live: https://islammessage1.pages.dev
Cloudflare Pages project: `islammessage1`

## What is in here

```
site/                the deployable site (this folder is what gets uploaded)
  index.html         home page (English; every language has its own folder)
  <code>/            one folder per content language: en at the root, then
                     fr sp de ru pt it nl sv da fi el pl ro sq bs bg tr sw ha am af id ph hi th zh jp ko as eu nr la
  assets/            style.css, app.js (interface i18n, reading tools), content.js (lists + search),
                     router.js, sections.js, covers.css, fonts, icons
  i18n/<code>.json   interface strings, 212 keys per language (ar is RTL)
  data/<code>/       content shards: article/, book/, qa/, quran/, audio/, video/, centres/, gallery/
  _worker.js         serves /read/*, /books/*, /files/*, /audio/*, /img/* through the site's own domain
  _routes.json       only those prefixes reach the worker; every page stays a static asset
  _headers           cache policy: /data/* and /i18n/* revalidate, /assets/* cached an hour
  sitemap.xml        330 URLs (33 languages x the 10 public pages)
  robots.txt         404.html  manifest.webmanifest  sw.js  offline.html
scripts/             the build pipeline (see below)
media/               archive ledgers + the rights audit of the 934 PDFs
NOTES-build-log.md   the running build log
```

`site/data/` is not committed (it is ~481 MB, ~131 MB gzipped). Either add it as a release asset and
extract it into `site/data/` before deploying, or regenerate it with the crawl scripts.

## Build

```
python3 scripts/gen.py          # regenerates the 11 pages per language + localised <title> from site/i18n
```

`gen.py` reads `site/index.html` as the home-page template, writes `site/<code>/*.html`, and copies the
home page into every language folder. Nothing else needs compiling: no bundler, no npm dependencies.

Content shards under `site/data/` are produced by `scripts/crawl.py` / `scripts/content_build.py`
against the source site; they are already built in this delivery.

## Deploy

```
export CLOUDFLARE_API_TOKEN=...        # token with Pages:Edit on the account
export CLOUDFLARE_ACCOUNT_ID=c6638faecb7f78413b32ba4740daf0f7
npx -y wrangler@3 pages deploy site --project-name islammessage1 --branch main --commit-dirty=true
```

Production alias lags the deployment by 40-120 seconds; the preview URL printed by wrangler is live
immediately. Per-file limit on Cloudflare Pages is 25 MiB, which is why book data ships in ~20-item chunks.

## How the pieces fit

- **Interface language** is separate from **content language**. The interface follows `?ui=<code>` or
  `localStorage.im-ui-lang`, otherwise the page's own language; content follows the URL folder.
  Arabic switches the layout to RTL. `la` and `as` intentionally keep an English interface: `la` holds 12
  Quechua articles and `as` is a mixed Asia section (2416 articles in ~30 languages, no majority).
- **Reading tools** (font size, dark mode, print, share, copy, favourites, resume) live in `app.js` and
  persist in localStorage. Default theme is light; dark mode is a manual toggle.
- **Search** indexes `site/data/*/**` client-side and matches from the first letter, with a yellow highlight.
- **Book downloads and reading** never expose the source site or archive.org: `_worker.js` streams
  `/read/<file>` (inline) and `/books/<file>` (attachment) from the archive item
  `islamic1sites-books-en`, falling back to `islamic1sites-books-en3`, then to the source site for a PDF
  that is not archived yet.

## Rights

The 934 source PDFs were audited page by page (`media/rights_audit.json`, first three pages of each file).
790 carry no rights notice, 12 are explicitly free to distribute, and **132 are held**: 74 with an explicit
"all rights reserved / no reproduction without permission" notice and 58 with a copyright notice and no
grant. The held files are listed in `media/rights_blocklist.json` with the evidence text and are excluded
from the uploader. Nothing was deleted; the decision on the 54 already published is with the site owner.
The Qur'an translation is Marmaduke Pickthall (1930), public domain.

## Accounts

The site has no accounts, no login, no tracking and no third-party scripts.
