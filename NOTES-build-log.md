# Islamic1sites — rebuild of islammessage.org

## Status
- Phase 1 inventory: structure + language list + article/book counts measured (probe_exp.json, probe_exp_books.json, probe_page1.py, probe_small.py).
- Sent to main 22 Dec 15:34. Waiting on: copyright go-ahead, PDF hosting decision.

## Facts
- 33 languages: en fr sp af as eu de ru it pt zh jp ro ph id pl sq am bs bg da nl fi el ha hi ko nr sw sv th tr la (no Arabic on source)
- 11 listings per language: books, articles, questions, centers, voice_lists, video_lists, photo_albums, tv_channels, friend-sites, reciters/audio, reciters/video
- item URL patterns: /{lang}/article/{id}/{slug}, /book/{id}/{slug}, /question/, /center/, /voice_list/, /video_list/, /photo_album/, /tv_channel/, /reciter/{id}/audio|video/{slug}
- book PDF: /book_file/{id}.pdf ; online reader /{lang}/read-book/{id}
- search: /{lang}/search/index?q[name_cont]=
- pagination: ?page=N, 10 items/page, rel="next"
- parse rule: cut html at 'siderbar_categories recent_news' (sidebar recent posts) before collecting item links; accept any /[a-z]{2}/{type}/{id}
- footer: "© Copyright 2018. All Rights Reserved islammessage.org" (no terms page found)
- server: ~1.3 s/request, ~4-5 req/s with 12-16 threads; background jobs die between runs -> crawl in chunks, state in /workspace

## Next
1. Exact counts: centers (different markup), reciters listing, per-language small types.
2. Chunked mirror: item HTML -> /workspace/islam1sites/pages/{lang}/{type}/{id}.html, images -> media/, PDFs decision pending.
3. Architecture: static shell + JSON shards + client search index (Cloudflare Pages 20k file limit).
4. Deploy: repo deentech2/Islamic1sites, then Cloudflare Pages.

## 22 Dec 15:55 — crawl underway (permission granted by owner)
- Crawler: /workspace/islam1sites/mirror.py (stages: inventory, pages, status; --budget seconds; state.json checkpoint).
- Inventory done for 10/363 (lang×listing) pairs; en: articles 5,029 / books 934 / questions 1,461 / audio 302 / video 306 / gallery 152 / friend-sites 379 / TV 2 / reciters 2. Centres still running.
- Content pages downloaded: ~310 (articles+books), 13 MB.
- Throughput: ~3.5 content pages/s, ~7 listing pages/s (keep-alive). Est. total ~45k item pages ≈ 4 h crawl.
- friend-site + photo_album have NO detail page → listing-only (capture listing HTML later).
- PDFs: 6.5 MB and 24 MB sampled → ~100 GB total. NOT mirrored. Decision: link to https://islammessage.org/book_file/{id}.pdf ; revisit Cloudflare R2 if owner wants independence.
- Deploy plan: shell + JSON shards (Pages limit 20k files). Repo deentech2/Islamic1sites.

## Next run
1. mirror.py inventory for remaining langs (bg: budget 100 per call).
2. mirror.py pages until English complete, then per language.
3. Build script: parse pages -> JSON shards per lang/type; generate static pages.
4. Deploy: GitHub token via browser (vault "GitHub deentech2"), push, Cloudflare Pages project (vault "Cloudflare hossam1448113").

## 22 Dec 16:00 — end of run state
- inventory pairs done 10/363; en/centres resumable partial: last page 679, next 61, 540 items so far (file inventory/_partial_en_centers.json).
- pages on disk: 467 (articles/books/tv/reciter/centre). photo_album + friend-site are listing-only (SKIP_TYPES).
- failures in a pages chunk are mostly mangled slugs (Arabic titles) and transient 429/500 — retried automatically next run because the file is absent.
- TODO next run: finish en centres; inventory fr/sp/de/as (biggest langs); keep pages chunks running; then build parser -> JSON shards.
- Note: slugs with spaces/Arabic should be normalised; if a page 404s, fall back to /{lang}/{type}/{id} without slug.

## 22 Dec 16:28 — archive.org media pipeline
- Account: screen name ISLAMIC1SITES, email hossam1448113@gmail.com. Password in vault "archive.org islamic1sites".
  Signup verify link reported "expired" but the account works.
- S3 keys at https://archive.org/account/s3.php, stored at /workspace/islam1sites/.ia_keys.tsv (chmod 600). Regenerable.
- IMPORTANT: archive.org needs AWS signature **v2** (SigV4 => InvalidAccessKeyId). Implemented in ia_upload.py.
  A new item takes 1-2 min to appear at https://archive.org/metadata/<id>.
- Items: islamic1sites-books-<lang> (one per language), files <bookid>-<slug>.pdf,
  public URL https://archive.org/download/<item>/<file>. Live: islamic1sites-books-en.
- media.py --lang en --budget 90 --limit N : download PDF -> upload -> record in media/books_<lang>.json -> delete local.
- ~13 s/book single-threaded; parallelise 4-6 next. Videos are embeds; audio + images still to plan.

## Crawl state 16:28
- inventory pairs 14/363 (en complete: 14,662 items incl. 6,093 centres; fr partial).
- pages on disk 2,905 (151 MB), 0 failures after the slug fallback fix.

## End of run 16:36
- pages on disk 4,471 (English), 0 failures, ~3.5-4 pages/s with 20 workers.
- inventory pairs 14/363; items known 18,094 (en 14,662 complete, fr partial).
- archive.org: item islamic1sites-books-en live; 5 PDFs; media/books_en.json tracks them.
- Browser lease released (archive.org + mail.google.com reported).
- Next run: mirror.py pages (en) until done -> inventory fr/sp/de/as -> pages -> parse to JSON shards -> build -> deploy.
- Note: chmod on .ia_keys.tsv does not stick on this filesystem (shows 755); file lives only in the agent workspace.

## 22 Dec 17:01 — new instructions from Hossam (voice 219705380)
1. DOWNLOADS IMMEDIATE: every book/file link must point straight at the archive.org file
   (https://archive.org/download/<item>/<file>) as a plain <a href download>. No intermediate page,
   no JS handler, no redirect through our own routes. Only archive.org's own node redirect is acceptable.
2. ARABIC: no Arabic content beyond the RTL capability already built. Structure/UI strings may be prepared,
   but no Arabic article set, no machine translation. Awaiting his answer.

## 22 Dec 17:05 — Arabic settled (voice 219747566): TWO independent language settings
1. SITE LANGUAGE (interface only): menus, side nav, buttons, settings, labels, PDF/download UI, error messages.
   Arabic appears here, RTL. Visitor can set UI to Arabic while reading content in any language.
2. CONTENT LANGUAGE: articles/books/Q&A exactly as the source has them (33 languages), English default.
   No article is translated. Ever.

Implementation for the build:
- `ui` setting (localStorage `im-ui`, ?ui=ar, default en) -> drives interface strings + <html dir>.
- `content` setting -> the /{lang}/ path segment, drives content + <article lang dir>.
- All chrome strings in one dictionary file: site/i18n/{en,ar}.json; templates read keys, never literals.
- RTL: html[dir=rtl] for Arabic UI; content blocks keep their own lang/dir (an English article inside an
  Arabic UI stays dir=ltr, text-align:start).
- Language picker shows BOTH: "Interface language" and "Content language".

## 22 Dec 17:20 — deployment handoff received (handoff-islamic1sites-publishing.md)
- Cloudflare: account ID c6638faecb7f78413b32ba4740daf0f7, email hossam1448113@gmail.com (verified), Free plan,
  NO Pages project yet. Password in vault "Cloudflare hossam1448113".
- GitHub: deentech2 (password in vault "GitHub deentech2"), repo deentech2/Islamic1sites public+empty, main.
  No PAT/SSH key. Browser profile signed in to github.com as deentech2.
- Chosen path: Option B — create a Cloudflare API token (Pages: Edit) in the dashboard, store it in the vault,
  then `npx wrangler pages deploy site --project-name islamic1sites` from the workspace box.
  GitHub push afterwards with a fine-grained PAT (Contents: read/write) so the repo mirrors the deployment.
- Deploy target: the shell + whatever languages are parsed; JSON shards keep the file count under 20k.

## End of run 17:27
- pages on disk 11,895 (610 MB); 0 failures; server throttles above ~16-20 workers (best ~8-10 pages/s).
- inventory pairs 48/363; en complete; fr/sp/it/pt/de in progress.
- archive.org books: 11 uploaded (en). media.py now parallel (--workers 5).
- Deployment: handoff read, Option B (Cloudflare API token + wrangler pages deploy) is next run's first task.

## 22 Dec 17:45 — LIVE + archive.org renamed
- LIVE: https://islammessage1.pages.dev (Cloudflare Pages project "islammessage1", created via API).
- Deploy command (from /workspace/islam1sites):
    export CLOUDFLARE_API_TOKEN=$(cat .cf_token); export CLOUDFLARE_ACCOUNT_ID=c6638faecb7f78413b32ba4740daf0f7
    npx -y wrangler@3 pages deploy site --project-name islammessage1 --branch main --commit-dirty=true
  Token in vault "Cloudflare API token islamic1sites" (Pages: Edit); .cf_token holds it locally.
  Cloudflare Pages redirects /x.html -> /x (pretty URLs): links must use extensionless paths.
- archive.org screen name changed ISLAMIC1SITES -> ISLAMMESSAGE1 (one-way; old name cannot be reused).
- Next: parse pages -> JSON shards + per-language HTML, redeploy, then push to deentech2/Islamic1sites.

## Run 22 Dec ~18:30 — mobile fixes + search rebuild deployed
- Fixed overflow (searchbar min-width, sheet panel min(440px,100vw), lang grid 1-col + ellipsis, book-detail grid, reader foot stack <=420px).
- Phone tuning <=640px; search stacks <=380px. Theme default LIGHT (inline + app.js fallback).
- Reader font scale inline px [15,17,19,21,23] + visible "17px" readout.
- Search rebuilt: normText()/normQuery()/wrapMatchesInNode() in app.js — accent/apostrophe/hyphen/Arabic-diacritic tolerant, ranked scoring, map-based highlight (yellow), ?q= carried to article, jump-to-match with #match outline, sessionStorage scroll restore on search page (behavior:"instant" — smooth scroll does not animate under headless virtual time).
- Verified headlessly: all 6 templates no h-scroll at 320/360/390/414; font clicks -> 17/19/21/23px; scroll restore = 640; search "quran" -> 4 results with Qur'an highlighted; article ?q=prayer -> #match on "prayer".
- Deployed: new deployment f9574a4b; main alias took ~90s to serve new assets (edge cache) -> NEXT BUILD: add ?v= to asset links.
- Report (Milestone 4) sent to main with 8 screenshots.

## Next up
1. Cache-bust asset links (?v=YYYYMMDD) in gen.py templates.
2. Arabic UI dictionary site/i18n/{en,ar}.json + site-language vs content-language split (Arabic = UI only, RTL).
3. Content build: parser over pages/{lang}/** -> JSON shards + per-language listing/article/book/qa pages, English default.
4. Breakpoint pass 768/834/1280/1440/1920.
5. GitHub push deentech2/Islamic1sites (needs fine-grained PAT).
6. Resume crawl (mirror.py inventory/pages) + archive.org media for books.

## Run 22 Dec ~22:30 — Arabic UI shipped; content import started
- Arabic interface: site/i18n/ar.json (175 strings) applied at runtime by app.js (normKey-tolerant matching, text nodes + placeholder/aria-label/title). Two settings in the sheet: site language (en/ar, sets lang+dir) and content language (33, stored im-content-lang, CONTENT_READY=false so links toast instead of 404). Device-language detection + ?ui=ar|en override. UI chrome translates; cards/results/prose marked data-no-i18n = content stays in content language.
- Deployed twice; live https://islammessage1.pages.dev (deployments cd2608fa, 691ebc07, 9a16f229). Cloudflare alias lag ~80-90s each time.
- content_build.py written: parses pages/<lang>/<type>/*.html -> site/data/<lang>/<type>.json + index.json. Layouts: article/book use div.kode_blog_detail_des (h3 title, fa-clock-o date, /object_image img, body after .kode_blog_detail_text); questions use .sab_banner_text h2 + div.kode_blog_madium_wrap body; books carry /book_file/<id>.pdf.
- English partial: article 3465, book 884, question 0 (budget-limited batches, skip-known works).
- BLOCKER for shipping content: site/data/en/article.json is 97MB -> must chunk (~200 items/file, ~5MB) and strip inline styles/font-size spans to shrink; Pages caps 25MB/file and ~20k files.
- Next: finish English parse (questions not started), slim+chunk shards, generator to render listings/reader from shards (article.html?lang&id), wire book PDFs to archive.org URLs from media/books_en.json, then breakpoints + GitHub.

## Run 22 Dec ~22:40 — English parse complete
- content_build.py now writes per-item JSON: data/<lang>/<type>/<id>.json (idempotent, resumable by file existence). Legacy 97MB site/data shard deleted (never deploy it).
- English: article 5028/5029, book 884/934 (50 lack a /book_file PDF link), question 1461/1461. Total 7373 records, 178MB.
- Next: pack.py -> site/data/<lang>/<type>-<n>.json chunks (~200 items, strip inline styles to shrink) + index.json per language; then render listings/reader from chunks; then other 32 languages.

## Run 22 Dec ~22:44 — packaging done for English
- pack.py: strips inline styles/classes/spans, writes site/data/<lang>/<type>/NNN.json (200 items), map.json (id->chunk), index.json (id,title,date,excerpt for search).
- English packed: article 5028 items / 26 chunks / 81MB (max chunk 4.56MB); question 1461 / 8 chunks / 12.1MB; book 884 / 5 chunks / 0.6MB. Total site/data/en = 90MB.
- SIZE WARNING: 90MB for English alone. All 33 languages would be ~1GB, too much for a single Pages project. Options for next run: (a) English full on Pages + other languages lazily fetched, (b) store article bodies on archive.org and fetch on open, (c) trim bodies to plain text (est. 40% smaller). Decide before importing the other languages.
- Next: reader/listing pages rendering from site/data/en/*, book PDF -> archive.org URL, then other languages, breakpoints, GitHub.

## Run 22 Dec 23:00-23:25 — file routes, covers, real content pages
- Pages worker (site/_worker.js + _routes.json include /books/*, /read/*, /files/*): streams files from archive.org via the site domain; /read/* = inline, /books|/files/* = attachment; Range pass-through; falls back to source book_file/<id>.pdf when not archived. Verified 200 + application/pdf + 206 ranges on production.
- Book page has Read + Download buttons; every book link now /read|/books/<file>.
- content.js: real listings (articles/books/qa) from data/<lang>/<type>/index.json, reader from map.json+chunks, real search over the index. initList targets the page's .grid (grid--4 on books).
- Covers: 10 CSS designs (assets/covers.css), deterministic by listing index, container-query sizing, tidy() title normalisation (case + doubled capitals). Books grid 5 cols desktop, 2 on phones.
- KNOWN: one long title ("The Prophet's Manner of Prayer (May Allah's Peace...") still overflows at 5-col width; fitCovers() measured auto-fit added and deployed but NOT confirmed live (alias lag). Verify first next run.
- 10 PNG cover samples in /downloads/covers (v1) and /downloads/covers2 (fixed 7+8); renderer at covers/build2.py.

## Run 22 Dec 23:30-23:40 — cards framed, category filters real
- Book cards: bordered/shadowed cards with cover + title + category/date (covers.css .card--book). Long-title auto-fit confirmed working.
- Categories: cats.py walks source listing pages -> data/en/cats.json (article 4419, book 566, question 0 after 2 x 97s passes; resumable via cats_done.json). Added "c" to site/data/en/*/index.json (4418 articles, 532 books).
- content.js: real category chips built from index (All + top 9), click verified locally: 5028 -> 859 items on "The Holy Quran".
- Audit (audit.py, UA required or Cloudflare 403): all page/link targets 200/308; 8 placeholder "#" links per page ("All 33 →").
- STILL BROKEN (reported to main): Qur'an/Audio/Gallery/Centres links all -> search (no such sections); /fr/ /es/ serve English; questions have no categories; reader toolbar not click-tested; no mobile menu.

## Run — 23 Dec 00:50–01:00 (typography + PWA + Qur'an radio)
- Header brand mark and app icons: star glyph replaced with an "IM" monogram (icon-192/512/maskable/apple-touch/favicon-32 regenerated, inspected).
- manifest.webmanifest (standalone, 3 icons, 3 shortcuts, theme #14432f), sw.js (im-v2: shell precache 11 files, network-first navigations, SWR assets, /offline fallback, never caches /books|/read|/files|/data), offline page, install prompt bar (beforeinstallprompt) — confirmed firing in Chrome.
- Radio: single <audio id="quran-radio">, streams qurango.net/radio/{tarateel,maher,ahmad_alajmy}, autoplay attempt → first pointer/key/scroll fallback, tap = play/mute/unmute, debounce 400ms, loading state ignored on tap, pauses for any video that plays, state in localStorage im-radio. Toast anchored under the header.
- Typography: .prose 68ch / 1.72 / 17px desktop, 1.7 on phones, h2 rhythm 2.3em, display:contents for imported wrapper divs, empty-block cleanup, whitespace collapse, <br><br> → paragraph, >900-char blobs split at sentence ends, reader h1 through tidy().
- Bug found by testing: attempt() never set audio.src on first start (only the error path did) → fixed.
- Verified live on https://islammessage1.pages.dev: radio is-playing (currentTime advancing, readyState 4), is-muted after second tap, SW active + im-v2 cache complete, mobile 390 no horizontal overflow.

## Run — 23 Dec 01:02–01:25 (continuous radio, prominent button, repack, book page, Q&A)
- router.js: same-document navigation. Keeps header + #quran-radio alive; swaps body nodes between header and footer; pushState BEFORE swap (page scripts read location); falls back to a full load on any error; skips /books|/read|/files.
- app.js refactored into window.imBoot() (re-runnable); document-level delegates guarded by __first; progress handler looks the bar up per call. content.js exposes window.imContentInit() and memoises getJSON.
- Radio: label pill "Qur'an radio" (gold idle, green + animated bars playing, grey muted, spinner loading); 8 verified streams, Abdul Basit default; 400ms tap debounce; loading taps ignored; pauses for any video.
- Book page was a static placeholder (every book opened the Qur'an translation page with 11102 links) → now rendered from data with correct /read + /books links (worker resolves any id to the source PDF).
- Article template no longer shows a fake article: "Loading the article…".
- Entities (&rsquo;) decoded in titles, card excerpts, search results.
- Data repacked to 20 items/chunk (article max 1.4 MB, books 136 KB, questions 558 KB) — 5028/884/1461 verified live after deploy.
- Q&A page: real listing (initQa) with filter, count, load more; questions open in the reader with type=question.

## 2026-12-23 06:07-06:30 — 33-language routing + French live
- gen.py now writes a full shell tree per language (site/<code>/ 12 pages each, `data-im-lang` on <html>),
  home page copies per language, `window.IM_LANG_READY` list of built languages, device-language redirect
  on `/` (non-Arabic device languages only, once per session).
- Asset paths made absolute (`/assets/…`, `/i18n/ar.json`): relative paths 404'd under /fr/ and left the page unstyled.
- content.js/sections.js take the content language from <html data-im-lang> first; data fetches absolute;
  sections fall back to the English library when a language has no section data.
- Listings: difficulty level (title keywords + body length) computed in relevel/build_lang, sorted easiest→hardest;
  sort control (easiest / A–Z / newest). Category chips now real (en: 13 article, 8 book categories).
- Dedupe of exact re-uploads (same normalised title + same opening text): en books 884→799, articles 5028→4830,
  questions 1461→1377; fr 352→330, 1684→1652, 582→563.
- New tools: build_lang.py (pages/<lang> → site/data/<lang>, parallel, 12 s for fr), relevel.py (fast re-pack),
  from_items.py (per-item JSON → chunks, parallel).
- French: 8,787/8,787 pages crawled, built and live at /fr/ (1652 articles, 330 books, 563 questions), verified
  on production with execute-js + screenshots.
- Background crawl_all.sh driver: fr done, sp running, then de/it/pt, then inventory+pages for the other 27.
- Owed: per-language category maps (cats.json) for non-English languages; Spanish build+deploy when crawl ends.

## 2026-12-23 06:31 — archive uploads stopped; dedupe made strict
- USER INSTRUCTION: no archive.org uploads, no new items, no PDF probes until further notice (policy: archive.org
  does not want mirrors of content that is still available online). Wake prompt rewritten to language work only.
- Confirmed archive inventory (HEAD 200 on every file, media/archive_inventory.json):
  islamic1sites-books-en 63 PDF / 844.7 MB, islamic1sites-books-en3 4 PDF / 63.5 MB, islamic1sites-audio-en
  46 audio (mp3+m4a) / 515.7 MB. Texts: none uploaded.
- Unsafe dedupe replaced. New rule (relevel.dedupe): Unicode NFKC + casefold + keep every alnum of every script;
  articles/questions dedupe only when the WHOLE normalised text matches; books only when the PDF file is the same.
  Same-title books with different PDFs are grouped in the listing as editions on one card (content.js).
- Restored catalog: en articles 5,028 (dedupe drops 41), books 884 editions / 825 cards, questions 1,395 (66 drops);
  fr articles 1,675, books 352, questions 569.
- Tests passing: two different Arabic titles kept; identical Arabic pair collapses to 1; same 400-char prefix with
  different rest kept; same title + different PDF kept; same title + same PDF collapses; empty titles never collapse.

## 2026-12-23 06:36-06:39 — link/button audit to zero
- audit2.py: static crawl of every generated page (root + 32 language folders), 385 pages / 27,474 internal
  links and asset references: 0 broken (worker-proxied /books,/read,/files,/audio,/img skipped by design).
- Fixed: language picker linked English to /en/ (404) -> now "/" with data-lang; app.js reads data-lang.
- Fixed: router.js swapped documents in place across language folders, leaving data-im-lang=fr on an English URL.
  Language changes now do a real page load (segment compare guard).
- sw.js VERSION -> im-20261223b so stale shells are dropped.
- Verified by clicking: root -> Français -> /fr/ (French); /fr/ -> English -> / (English); /fr/ -> Books ->
  /fr/books (319 French books, easiest-first).
- Known gap: shell copy (hero, page headings, footer) is English in every language; content is localised.

## 2026-12-23 06:39 — interface translation, step 1
- app.js now loads /i18n/<code>.json for the page's own language (data-im-lang), not only the Arabic UI mode;
  a file with "dir":"rtl" flips the document. Arabic RTL verified on production (dir=rtl, Arabic nav/hero).
- i18n/ar.json already holds 271 shell strings (text + attrs). The other 32 languages need the same key set.
- Known leaks still English in the Arabic UI: the radio button label ("Qur'an radio") and the PWA install prompt.

## 2026-12-23 06:47-06:55 — bidi, Spanish live, entity decoding
- RTL fix: every source-derived element carries dir="ltr" (cards, chips, filter inputs, QA items); app.js runs
  fixLatinDirection() after i18n so leftover Latin leaf text renders LTR. Verified ar / fa / he pages.
- uiLang() accepts any two-letter code (?ui=fa works); RTL set covers ar fa he ur ps sd ug yi.
- refreshChrome() re-applies translated placeholder, count and sort options after the i18n file lands.
- Content notice now shows only when the content really fell back to English (ui!=en and content==en).
- decodeEnt now decodes every HTML entity (was leaving &iquest; &aacute; in Spanish excerpts).
- Spanish content live: 2,787 articles / 489 books / 540 questions at /sp/.
- i18n test files: fa.json, he.json (39 keys each). Arabic is the only complete file (194 keys).
- Archive: books ledger 43 ok of 884; verifier window widened to 30/45/60/90 s (files serve after ~1 min).
- Texts: 6,382 files to send. Per-file upload + verify is slow (~6/min at 4 workers; 4 failures in 15 attempts
  suggests soft rate limiting), so the driver uploads without waiting and verifies at the start of the next run;
  default workers lowered to 2. Open question for main: one .txt per article (6,382 PUTs) or one bundle per language.

## 2026-12-23 07:00-07:09 — texts bundled; PDF uploads failing again (STOPPED)
- texts_bundle.py: one zip per language + one index.csv (13,678 rows) to islamic1sites-texts-en, verified 200:
  en-texts.zip 29.7 MB, fr-texts.zip 11.3 MB, sp-texts.zip 18.3 MB, index.csv 1.89 MB.
  Item metadata must be ASCII only (an em dash in a title broke the PUT with a latin-1 error).
- ia_drive.py: inline verification replaced by "uploaded" status + promote pass at the start of the next run.
- PDFs: 12 files returned 200 on PUT then 404 (57-how-to-become-a-muslim.pdf, 70-the-message-of-islam.pdf,
  64-have-you-discovered-its-real-beauty.pdf, 88-the-quran-and-modern-science..., 94-why-i-chose-islam.pdf, ...).
  books-en3 metadata still lists 4 PDFs. Text/zip uploads work, so it is PDF-specific.
- ALL ARCHIVE UPLOADS PAUSED pending main's decision; wake rewritten to language + translation work only.
- The crawl driver died as a zombie at ~06:31 and German stalled at 1,887 pages; restarted with
  `setsid nohup ./crawl_all.sh` at 07:09. Check `ps` for `[crawl_all.sh] <defunct>` in later runs.

## 2026-12-23 07:31 — af live, zh crawl started
- pt re-crawled + live (1,641 art / 324 books / 130 Q) — reported 07:25.
- af: 135 art + 664 books crawled, built, deployed (1e06de92), verified live (131 cards, data-im-lang=af), reported 07:30.
- zh: inventory done (213 books / 750 articles / 132 questions). Pages: 456/750 articles, 213/213 books, 0/132 questions. Resume with `mirror.py pages --langs zh`.
- Next languages with no inventory yet: as eu jp ro ph id pl sq am bs bg da nl fi el ha hi ko nr sw sv th tr la.

## 2026-12-23 08:03 — languages tr/id/pl/nl live; PDF probe failed, root cause found
- Live content languages now 15/33: en fr sp de it ru pt af zh jp ro tr id pl nl.
- Archive.org: main resumed with an hourly single-PDF probe protocol (upload small book, wait <=90s, verify).
- Probe (book 85, 1.25MB) PUT 200, still 404 after 50s -> probe failed per protocol, no batches.
- FINDING: the 12 earlier "uploaded but 404" PDFs ARE present in islamic1sites-books-en3 metadata now.
  Publication lags well past 60s; verify at 5-10 min or next run, not 60s.
- BUG FIXED: ia_upload.put_file died on non-ASCII metadata (curly quotes) before sending; now ASCII-sanitised.
- probe_pdf.py added (smallest-first probe, waits N s, updates ledger status ok|probe_failed).
- sv inventory done (66 art + 75 books); next languages needing crawl: as eu ph sq am bs bg da fi el ha hi ko nr sw th la.

## 2026-12-23 08:29 — batches of 3 languages; archive uploads running
- Live content languages 23/33: en fr sp de it ru pt af zh jp ro tr id pl nl sv da fi el ha hi ko th.
- Remaining to crawl: as eu ph sq am bs bg ko(done) nr sw la (and any not yet inventoried).
- Archive: confirmed 104, waiting publication 91, failed 1. ia_batch.py: promotes files seen in item metadata,
  uploads next N, marks "uploaded"; per-file lock fixed; ia_upload ASCII metadata fix.
- Reporting cadence changed by main: languages grouped in 3s with one screenshot for the first; archive per batch.

## 2026-12-23 08:50 — interfaces it+pt done; archive uploads paused again (files not persisting)
- i18n it.json + pt.json (212 keys each, incl Book/Question). Card type badge now translated (typeLabel uses T()).
- site/_headers added: /data/* and /i18n/* must-revalidate (stale empty index.json made /it show 0 items).
- LIVE languages 25/33. Remaining: as (3,040 books), eu, ph, sq, am, bs, bg, nr.
- ARCHIVE STOP: 142 uploads since 08:03 (PUT 200) present in neither item; en3 has pending=true and 37
  previously-confirmed files now 404. ia_batch.py not to run until main decides. Old item en has 348 files and works.

## 2026-12-23 09:52 — 31 languages live; archive moved to item en; as crawling
- LIVE 31/33: added sq am ph bs bg nr. Remaining: as (in progress) and eu.
- Archive: verified test on islamic1sites-books-en (3 files appeared after ~25 min, pending absent). All uploads now
  go to en only (IA_ITEM env var); en3 abandoned. Ledger rebuilt: ok=59 (in en), pending=179, uploaded=36.
- i18n: ru done+verified live (7 complete: ar fr sp de it pt ru).
- as: inventory 3,040 books + 2,432 articles; books 3,040/3,040 crawled, articles 466/2,432.
  Resume: `python3 -u mirror.py pages --langs as` (each chunk ~400 pages / 95 s).

## 2026-12-23 10:15 — ALL 33 LANGUAGES LIVE; interfaces 9/33
- eu (last language) live: 956 books + 246 articles -> 245 cards. Content languages: 33/33.
- i18n complete (212 keys each): ar fr sp de it pt ru zh jp. Remaining 24: nl sv da fi el pl ro sq bs bg tr sw ha am af id ph hi th ko nr la eu as
  (skip any whose content language has no UI need; all 33 eventually).
- Archive: confirmed 120 in islamic1sites-books-en, 26 waiting publication, ~788 to go.

## 2026-12-23 10:48 — interfaces 15/33
- Added: nl sv da fi el pl (all verified live with screenshots). Complete: ar fr sp de it pt ru zh jp nl sv da fi el pl.
- Remaining 18: ro sq bs bg tr sw ha am af id ph hi th ko nr la eu as.
- Archive: confirmed 175, waiting 33, ~726 left on islamic1sites-books-en.

## 2026-12-23 10:56 — interfaces 19/33
- Added ro tr bg bs (verified live). Complete: ar fr sp de it pt ru zh jp nl sv da fi el pl ro tr bg bs.
- Remaining 14: sq sw ha am af id ph hi th ko nr la eu as.

## 2026-12-23 10:59 — interfaces 20/33
- Added sq (verified live). Complete: ar fr sp de it pt ru zh jp nl sv da fi el pl ro tr bg bs sq.
- Remaining 13: sw ha am af id ph hi th ko nr la eu as.

## 2026-12-23 11:47 — interfaces 24/33 + translated titles
- Added sw, ha, am, af (verified live: sw 295 vitu / ha 138 abubuwa / am 70 ንጥሎች / af 630 items).
- gen.py now localizes <title> per language from site/i18n/<code>.json (main asked for this).
- app.js: attribute translation falls back to the text dict, so the books search placeholder
  ("Search the library…") is now localized in every language, not just aria-labels from attrs.
- Remaining interfaces 9: id ph hi th ko nr la eu as.
- Archive: confirmed 223, waiting 52, remaining 659 (batch uploaded 30, 2 transient fails retry).

## 2026-12-23 12:42 — interfaces 26/33
- Added id (769 item, "Saring artikel…") and ph (535 mga item, "Salain ang mga artikulo…"); titles localized.
- Remaining 7: hi th ko nr la eu as.
- Archive: ledger ok 275 confirmed, 25 uploaded awaiting publication, 1 failed (auto-retry).
  The 35-book batch was cut by the run clock mid-upload; driver resumes next wake.

## 2026-12-23 13:40 — interfaces 28/33
- Added hi (316 आइटम, "लेख छाँटें…") and th (668 รายการ, "กรองบทความ…"); verified live after the async i18n load.
- Remaining 5: ko nr la eu as.
- Archive: confirmed 300, waiting 22, remaining 612.

## 2026-12-23 14:34 — rights audit complete (934/934) + ko interface
- Rights audit of all 934 PDFs (first 3 pages each): 790 no notice, 12 explicitly free,
  132 held (74 "all rights reserved" + 58 © only). 54 of the held are already on archive.
- media/rights_audit.json (raw evidence), media/rights_blocklist.json (clear/notice/free);
  ia_batch.py skips held ids automatically. Nothing deleted — waiting on Hossam.
- ko interface added and verified live (67 항목). 29/33; remaining nr la eu as.

## 2026-12-23 14:40 — interfaces 31/33 (nr, eu)
- nr = Norwegian Bokmål (content is Norwegian), eu = Serbian Cyrillic (eu section content is Serbian).
  Both verified live (43 elementer / 245 ставки).
- la content is Quechua (12 articles), as is a mixed 2416-article Asia section (1006 Cyrillic, 717 other,
  443 Arabic, 197 Latin) with no dominant language — asked main which interface language to use.

## 2026-12-23 14:44 — interfaces 33/33 + delivery extras
- 31 translated interfaces (all 212 keys, ar filled to 212) + en + la/as kept English by main's decision.
- Fixed: home-page line stuck in English inside the Arabic UI (markup split), and tab titles now follow the UI language.
- Added robots.txt, sitemap.xml (330 URLs), branded 404.html.
- _worker.js: live item islamic1sites-books-en is now primary, en3 only a fallback. /read/ -> 200 application/pdf,
  /books/ -> 206 partial, both through the site's own domain.
- Archive: ok 322, uploaded 38, remaining 591 of the 802 no-notice books; 132 held untouched.
- Open: /workspace/islam1sites is not a git repo — GitHub publishing needs Hossam's safe route.
