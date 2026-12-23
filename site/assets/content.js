/* Real content: listings, reader and search built from the imported data. */
(function () {
  "use strict";
  var LS = window.localStorage;
  var PER = 24;

  function T(s) {
    var d = window.__imI18n;
    return (d && d.text && d.text[s]) || s;
  }

  function lang() {
    var p = new URLSearchParams(location.search).get("lang");
    if (p) { LS.setItem("im-content-lang", p); return p; }
    var d = document.documentElement.getAttribute("data-im-lang");
    if (d) {
      var ready = window.IM_LANG_READY || ["en"];
      if (d !== "en" && ready.indexOf(d) < 0) {
        /* interface may be translated while this language's content is not built:
           serve the English library and say so, instead of a mixed page */
        window.__imContentFallback = d;
        return "en";
      }
      return d;
    }
    return LS.getItem("im-content-lang") || "en";
  }
  var JSON_CACHE = {};
  function getJSON(url) {
    if (JSON_CACHE[url]) return Promise.resolve(JSON_CACHE[url]);
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).then(function (data) {
      JSON_CACHE[url] = data;      /* same session, same build: safe to reuse */
      return data;
    });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function readerHref(type, id, L) {
    if (type === "book") return "book.html?id=" + encodeURIComponent(id) + "&lang=" + L;
    var extra = type === "question" ? "&type=question" : "";
    return "article.html?id=" + encodeURIComponent(id) + "&lang=" + L + extra;
  }
  function typeLabel(type) {
    var k = type === "book" ? "Book" : type === "question" ? "Question" : "Article";
    try { return typeof T === "function" ? T(k) : k; } catch (e) { return k; }
  }

  /* Deterministic cover design per book: same book, same cover, every build.
     Index comes from the sorted listing so ten different designs sit side by side. */
  /* imported records sometimes carry HTML entities as literal text (&rsquo;) */
  var ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "\u2019", lsquo: "\u2018",
    ldquo: "\u201c", rdquo: "\u201d", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", nbsp: " ",
    laquo: "\u00ab", raquo: "\u00bb", middot: "\u00b7", deg: "\u00b0", copy: "\u00a9", reg: "\u00ae",
    trade: "\u2122", eacute: "\u00e9", egrave: "\u00e8", agrave: "\u00e0", ccedil: "\u00e7",
    uuml: "\u00fc", ouml: "\u00f6", auml: "\u00e4", szlig: "\u00df", ntilde: "\u00f1", iexcl: "\u00a1" };
  /* Full HTML entity decoding (any named or numeric entity, not just a table). */
  function decodeEntAll(s) {
    s = String(s == null ? "" : s);
    if (s.indexOf("&") === -1) return s;
    try {
      var el = document.createElement("textarea");
      el.innerHTML = s.replace(/</g, "&lt;");
      return el.value;
    } catch (e) { return s; }
  }

  function decodeEnt(s) {
    return decodeEntAll(s).replace(/&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]{1,7});/g, function (m, e) {
      if (e.charAt(0) === "#") {
        var n = e.charAt(1).toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return isNaN(n) || n < 1 ? m : String.fromCharCode(n);
      }
      var v = ENT[e.toLowerCase()];
      return v === undefined ? m : v;
    });
  }

  function titleCase(title) {
    var proper = { islam: "Islam", muslim: "Muslim", muslims: "Muslims", allah: "Allah", god: "God",
      quran: "Qur'an", muhammad: "Muhammad", mohammed: "Muhammad", prophet: "Prophet",
      sunnah: "Sunnah", hadith: "Hadith", fiqh: "Fiqh", aqeedah: "Aqeedah", ramadan: "Ramadan",
      dua: "Dua", jesus: "Jesus", mary: "Mary", christ: "Christ", bible: "Bible", jews: "Jews",
      christianity: "Christianity", ummah: "Ummah", salah: "Salah", zakat: "Zakat", hajj: "Hajj",
      umrah: "Umrah", iman: "Iman", tawheed: "Tawheed", tawhid: "Tawhid", plerinage: "Pelerinage" };
    var small = { a: 1, an: 1, the: 1, of: 1, in: 1, on: 1, and: 1, or: 1, to: 1, for: 1,
      from: 1, with: 1, by: 1, at: 1, as: 1, is: 1, du: 1, de: 1, la: 1, le: 1 };
    title = decodeEnt(title);
    return String(title || "").split(/\s+/).map(function (w, i) {
      var m = w.match(/^([^A-Za-z0-9]*)([A-Za-z][A-Za-z'\u2019]*)([^A-Za-z0-9]*)$/);
      if (!m) return w;
      var pre = m[1], core = m[2], post = m[3];
      core = core.replace(/^([a-z])([A-Z])/, function (x, a, b) { return a.toUpperCase() + b; });
      while (/^([A-Z])\1/.test(core)) core = core.replace(/^([A-Z])\1/, "$1");
      var lower = core.toLowerCase();
      if (proper[lower]) return pre + proper[lower] + post;
      if (i > 0 && small[lower]) return pre + lower + post;
      return pre + lower.charAt(0).toUpperCase() + lower.slice(1) + post;
    }).join(" ");
  }
  /* Source titles keep their own capitalisation. Only ALL-CAPS or all-lowercase
     titles get normalised, so French, Spanish and German titles read correctly. */
  function tidy(title) {
    var t = decodeEnt(title || "").replace(/\s+/g, " ").trim();
    if (!t) return "";
    var letters = t.replace(/[^A-Za-z\u00C0-\u024F]/g, "");
    var upper = (t.match(/[A-Z\u00C0-\u00DE]/g) || []).length;
    var lower = (t.match(/[a-z\u00DF-\u00FF]/g) || []).length;
    if (letters.length > 3 && upper > lower * 3) return titleCase(t);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function coverHTML(title, idx) {
    var d = (idx % 10) + 1;
    var t = tidy(title);
    var size = t.length <= 30 ? 14 : t.length <= 48 ? 12 : t.length <= 64 ? 10 : t.length <= 80 ? 8.6 : t.length <= 100 ? 7.4 : t.length <= 130 ? 6.4 : 5.6;
    return '<div class="cov cov--' + d + '" data-no-i18n><div class="cov__in">' +
      '<div class="cov__kick">Islamic Message Library</div>' +
      '<div class="cov__title"><span style="font-size:' + size + 'cqw">' + esc(t) + '</span></div>' +
      '<div class="cov__foot"><span>Islamic Message</span><span>PDF · Free</span></div>' +
      '</div></div>';
  }

  function fitCovers(scope) {
    (scope || document).querySelectorAll(".cov__title > span").forEach(function (span) {
      var box = span.parentElement;
      var size = parseFloat(getComputedStyle(span).fontSize) || 16;
      var guard = 0;
      while ((span.scrollHeight > box.clientHeight + 1 || span.scrollWidth > box.clientWidth + 1) && guard < 24) {
        size -= 0.8;
        span.style.fontSize = size + "px";
        guard++;
      }
    });
  }

  function card(item, type, L, idx) {
    var eds0 = item.items || [item];
    var varRow = eds0.length > 1
      ? '<div class="card__eds" style="display:flex;gap:.3rem;flex-wrap:wrap;margin-top:.5rem" aria-label="Versions">' +
        '<span class="muted" style="font-size:.72rem;align-self:center">' +
        eds0.length + ' ' + (type === "book" ? T("editions") : T("versions")) + '</span>' +
        eds0.map(function (e, k) {
          return '<a href="' + readerHref(type, e.i, L) + '" title="' + esc(T(type === "book" ? "Edition" : "Version")) + ' ' + (k + 1) +
            '" style="font-size:.72rem;padding:.1rem .4rem;border:1px solid var(--border);border-radius:6px;text-decoration:none;color:inherit">' +
            (k + 1) + '</a>';
        }).join("") + '</div>'
      : "";
    if (type === "book") {
      var eds = item.items || [item];
      var first = eds[0];
      var edsRow = varRow;
      return '<article class="card card--book" data-no-i18n dir="ltr">' +
        '<a class="card__coverlink" href="' + readerHref(type, first.i, L) + '" aria-label="' + esc(tidy(item.n)) + '">' +
        coverHTML(item.n, idx) + '</a>' +
        '<div class="card__body card__body--tight">' +
        '<div class="card__name">' + esc(tidy(item.n)) + '</div>' +
        '<div class="card__by">' + esc(item.c || "Islamic Message Library") +
        (item.d ? '<span class="dot">·</span>' + esc(item.d) : "") + '</div>' +
        edsRow + '</div></article>';
    }
    return '<article class="card" data-no-i18n dir="ltr">' +
      '<div class="card__body">' +
      '<span class="tag">' + typeLabel(type) + '</span>' +
      '<h3 class="card__title"><a href="' + readerHref(type, item.i, L) + '">' + esc(tidy(item.n)) + '</a></h3>' +
      '<p class="card__text">' + esc(decodeEnt(item.x || "").slice(0, 150)) + '</p>' +
      (item.d ? '<p class="muted" style="font-size:.8rem;margin-top:.5rem">' + esc(item.d) + '</p>' : '') +
      varRow + '</div></article>';
  }

  /* ---------- listings ---------- */
  function initList(L) {
    var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "");
    if (page !== "articles" && page !== "books" && page !== "qa") return;
    var host = document.querySelector(".grid");
    if (!host) return;
    var type = page === "books" ? "book" : page === "qa" ? "question" : "article";
    var state = { items: [], shown: PER, q: "", offset: 0 };
    var oldPager = document.querySelector('nav[aria-label="Pagination"]');
    if (oldPager) oldPager.style.display = "none";
    host.innerHTML = '<p class="muted" style="grid-column:1/-1">Loading…</p>';

    var chipsRow = document.createElement("div");
    chipsRow.className = "filters";
    chipsRow.style.cssText = "margin:0 0 1.1rem";
    var filterBar = document.querySelector(".filters");
    if (filterBar) {
      filterBar.innerHTML = "";
      filterBar.setAttribute("data-cat-filters", "");
      chipsRow = filterBar;
    } else {
      host.parentNode.insertBefore(chipsRow, host);
    }
    var activeCat = "";

    var bar = document.createElement("div");
    bar.style.cssText = "display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;margin:0 0 1.25rem";
    bar.innerHTML = '<input type="search" data-list-filter dir="ltr" placeholder="" aria-label="' +
      T("Filter") + '" style="flex:1 1 220px;min-width:0;padding:.65rem .9rem;border:1px solid var(--border);border-radius:10px;font:inherit;background:var(--card);color:inherit">' +
      '<select data-list-sort aria-label="Order" style="padding:.6rem .7rem;border:1px solid var(--border);border-radius:10px;font:inherit;background:var(--card);color:inherit">' +
      '<option value="easy" selected>' + T("Easiest first") + '</option>' +
      '<option value="az">' + T("A to Z") + '</option>' +
      '<option value="new">' + T("Newest first") + '</option></select>' +
      '<span class="muted" data-list-count style="font-size:.85rem"></span>';
    host.parentNode.insertBefore(bar, host);

    var more = document.createElement("div");
    more.style.cssText = "display:flex;justify-content:center;margin-top:2rem";
    more.innerHTML = '<button class="btn btn--ghost" data-list-more hidden>Load more</button>';
    host.parentNode.appendChild(more);

    function paintChips() {
      var counts = {};
      state.items.forEach(function (it) { if (it.c) counts[it.c] = (counts[it.c] || 0) + 1; });
      var cats = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 9);
      chipsRow.innerHTML = '<button class="chip" data-cat="" aria-pressed="' + (activeCat === "" ? "true" : "false") + '">' + T("All") + '</button>' +
        cats.map(function (c) {
          return '<button class="chip" data-cat="' + esc(c) + '" dir="ltr" aria-pressed="' + (activeCat === c ? "true" : "false") + '">' + esc(c) + '</button>';
        }).join("");
    }
    chipsRow.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cat]");
      if (!b) return;
      activeCat = b.getAttribute("data-cat");
      state.shown = PER;
      paintChips();
      paint();
    });

    function paint() {
      var q = state.q.toLowerCase();
      var inp = bar.querySelector("[data-list-filter]");
      if (inp) {
        inp.placeholder = T("Filter " + (type === "book" ? "books" : type === "question" ? "questions" : "articles") + "…");
      }
      var mode = (bar.querySelector("[data-list-sort]") || {}).value || "easy";
      var list = state.items.filter(function (it) {
        if (activeCat && it.c !== activeCat) return false;
        return !q || (it.n || "").toLowerCase().indexOf(q) !== -1 || (it.x || "").toLowerCase().indexOf(q) !== -1;
      });
      if (mode === "az") {
        list = list.slice().sort(function (a, b) { return String(a.n || "").localeCompare(String(b.n || "")); });
      } else if (mode === "new") {
        list = list.slice().sort(function (a, b) {
          var da = Date.parse(a.d || "") || 0, db = Date.parse(b.d || "") || 0;
          return db - da;
        });
      }
      var slice = list.slice(0, state.shown);
      host.innerHTML = slice.length
        ? slice.map(function (it, k) { return card(it, type, L, k); }).join("")
        : '<p class="muted" style="grid-column:1/-1">' + T("Nothing matches that search.") + '</p>';
      var c = bar.querySelector("[data-list-count]");
      if (c) c.textContent = list.length + " " + T(list.length === 1 ? "item" : "items");
      var b = more.querySelector("[data-list-more]");
      if (b) b.hidden = list.length <= state.shown;
      fitCovers(host);
    }

    window.__imRepaint = paint;
    getJSON("/data/" + L + "/" + type + "/index.json").then(function (items) {
      items = items || [];
      /* One card per title. Titles that match after normalising case, diacritics and
         punctuation become variants of that card instead of repeated cards. Nothing
         is deleted: every version stays reachable from the card. */
      var byTitle = {}, order = [];
      items.forEach(function (it) {
        var k = String(it.n || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
          .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
        if (!k) k = "id:" + it.i;
        if (!byTitle[k]) {
          byTitle[k] = { i: it.i, n: it.n, d: it.d, c: it.c, lvl: it.lvl, x: it.x, items: [it] };
          order.push(k);
        } else {
          byTitle[k].items.push(it);
        }
      });
      items = order.map(function (k) { return byTitle[k]; });
      state.items = items;
      paintChips();
      paint();
    }).catch(function () {
      host.innerHTML = '<p class="muted" style="grid-column:1/-1">This language is still being imported.</p>';
    });

    bar.addEventListener("change", function (e) {
      if (e.target && e.target.hasAttribute("data-list-sort")) { state.shown = PER; paint(); }
    });
    bar.addEventListener("input", function (e) {
      state.q = e.target.value.trim();
      state.shown = PER;
      paint();
    });
    more.addEventListener("click", function () {
      state.shown += PER;
      paint();
    });
  }



  /* ---------- book detail page (/book?id=…) ---------- */
  function fileSlug(id, slug) {
    var tail = String(slug || "book").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    return String(id) + "-" + (tail || "book") + "-book.pdf";
  }

  function initBookPage(L) {
    var host = document.querySelector("[data-book-detail]");
    if (!host) return;
    var id = new URLSearchParams(location.search).get("id");
    if (!id) return;
    var titleEl = host.querySelector("[data-book-title]");
    var coverEl = host.querySelector("[data-book-cover]");
    var descEl = host.querySelector("[data-book-desc]");
    var metaEl = host.querySelector("[data-book-meta]");
    var readEl = host.querySelector("[data-book-read]");
    var dlEl = host.querySelector("[data-book-download]");
    var noteEl = host.querySelector("[data-book-note]");

    getJSON("/data/" + L + "/book/map.json").then(function (map) {
      var n = map[id];
      if (n === undefined) throw new Error("missing");
      return getJSON("/data/" + L + "/book/" + ("00" + n).slice(-3) + ".json");
    }).then(function (chunk) {
      var it = (chunk || []).filter(function (x) { return String(x.id) === String(id); })[0];
      if (!it) throw new Error("missing");
      var name = tidy(it.title);
      document.title = name + " — Islamic Message";
      if (titleEl) titleEl.textContent = name;
      if (coverEl) coverEl.innerHTML = coverHTML(it.title, 0);
      if (descEl) { descEl.innerHTML = it.body || ""; tidyBody(descEl); }
      if (metaEl) metaEl.textContent = it.date || "";

      function wire(file) {
        if (readEl) { readEl.setAttribute("href", "/read/" + file); readEl.hidden = false; }
        if (dlEl) { dlEl.setAttribute("href", "/books/" + file); dlEl.setAttribute("download", file); dlEl.hidden = false; }
      }
      wire(fileSlug(id, it.slug));
      getJSON("/data/" + L + "/book/files.json").then(function (files) {
        if (files && files[id]) wire(files[id]);
      }).catch(function () {});
      if (noteEl) {
        noteEl.hidden = false;
        noteEl.textContent = "The PDF opens from this site. If the file is large, give it a moment to start.";
      }
      document.dispatchEvent(new Event("im:content"));
    }).catch(function () {
      if (titleEl) titleEl.textContent = "Book not found";
      if (descEl) descEl.innerHTML = '<p class="muted">This book could not be loaded. It may not be imported yet.</p>';
    });
  }


  /* ---------- questions listing (qa.html) ---------- */
  function initQa(L) {
    var first = document.querySelector(".qa-item");
    if (!first) return;
    var host = first.parentNode;
    var PER = 40, shown = PER, items = [], q = "";

    var bar = document.createElement("div");
    bar.style.cssText = "display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;margin:0 0 1rem";
    bar.innerHTML = '<input type="search" data-qa-filter dir="ltr" placeholder="' + T("Filter questions…") + '" aria-label="' + T("Filter") + '" style="flex:1 1 240px;min-width:0;padding:.65rem .9rem;border:1px solid var(--border);border-radius:10px;font:inherit;background:var(--card);color:inherit">' +
      '<span class="muted" data-qa-count style="font-size:.85rem"></span>';
    host.parentNode.insertBefore(bar, host);

    var more = document.createElement("div");
    more.style.cssText = "display:flex;justify-content:center;margin-top:1.5rem";
    more.innerHTML = '<button class="btn btn--ghost" data-qa-more hidden>Load more</button>';
    host.parentNode.insertBefore(more, host.nextSibling);

    window.__imRepaint = paint;
    function paint() {
      var list = items.filter(function (it) {
        if (!q) return true;
        return (it.n + " " + (it.x || "")).toLowerCase().indexOf(q) !== -1;
      });
      host.innerHTML = list.slice(0, shown).map(function (it) {
        return '<a class="qa-item" data-no-i18n dir="ltr" href="' + readerHref("question", it.i, L) + '">' +
          '<span class="qa-item__mark">Q</span><span class="qa-item__q">' + esc(decodeEnt(it.n)) + '</span>' +
          '<span class="muted" style="font-size:.8rem">' + esc(it.d || "") + '</span><span class="qa-item__go">→</span></a>';
      }).join("") || '<p class="muted" style="padding:1rem 0">Nothing matches that filter.</p>';
      var c = bar.querySelector("[data-qa-count]");
      if (c) c.textContent = list.length + " questions";
      var m = more.querySelector("[data-qa-more]");
      if (m) m.hidden = list.length <= shown;
    }

    getJSON("/data/" + L + "/question/index.json").then(function (data) {
      items = data || [];
      paint();
    }).catch(function () {});

    bar.querySelector("[data-qa-filter]").addEventListener("input", function (e) {
      q = e.target.value.trim().toLowerCase();
      shown = PER;
      paint();
    });
    more.querySelector("[data-qa-more]").addEventListener("click", function () {
      shown += PER;
      paint();
    });
  }

  /* ---------- body tidy: collapse whitespace, drop empty blocks, split blobs ---------- */
  function tidyBody(root) {
    // 1. drop empty paragraphs/divs/spans left by the importer
    root.querySelectorAll("p, div, span, li").forEach(function (el) {
      if (!el.textContent.replace(/\u00a0/g, " ").trim() && !el.querySelector("img, br, table, iframe, video, audio")) {
        if (el.tagName !== "DIV" || !el.querySelector("*")) el.remove();
      }
    });
    // 2. normalise whitespace inside text nodes (runs of spaces, nbsp, stray newlines)
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (t) {
      var v = t.nodeValue.replace(/\u00a0/g, " ").replace(/[ \t\r\n]+/g, " ");
      if (v !== t.nodeValue) t.nodeValue = v;
    });
    // 3. <br><br> becomes a real paragraph break
    root.querySelectorAll("br + br").forEach(function (br) {
      var p = document.createElement("p");
      br.parentNode.replaceChild(p, br);
      if (br.nextSibling && br.nextSibling.nodeName === "BR") br.nextSibling.remove();
    });
    // 4. one very long paragraph becomes readable paragraphs at sentence ends
    root.querySelectorAll("p").forEach(function (p) {
      var text = p.textContent.trim();
      if (text.length < 900 || p.querySelector("*")) return;
      var parts = text.replace(/([.!?\u061f])\s+/g, "$1\u0001").split("\u0001"), buf = "", made = [];
      parts.forEach(function (sentence) {
        buf += (buf ? " " : "") + sentence;
        if (buf.length >= 480) { made.push(buf); buf = ""; }
      });
      if (buf) made.push(buf);
      if (made.length < 2) return;
      var frag = document.createDocumentFragment();
      made.forEach(function (chunk) {
        var el = document.createElement("p");
        el.textContent = chunk;
        frag.appendChild(el);
      });
      p.parentNode.replaceChild(frag, p);
    });
  }

  /* ---------- reader ---------- */
  function initReader(L) {
    var prose = document.querySelector("[data-prose]");
    if (!prose) return;
    var p = new URLSearchParams(location.search);
    var id = p.get("id");
    if (!id) return;
    var isBook = /(^|\/)book(\.html)?$/.test(location.pathname);
    var type = isBook ? "book" : (p.get("type") || "article");

    getJSON("/data/" + L + "/" + type + "/map.json").then(function (map) {
      var n = map[id];
      if (n === undefined) throw new Error("missing");
      return getJSON("/data/" + L + "/" + type + "/" + ("00" + n).slice(-3) + ".json");
    }).then(function (chunk) {
      var item = (chunk || []).filter(function (x) { return String(x.id) === String(id); })[0];
      if (!item) throw new Error("missing");
      document.title = item.title + " — Islamic Message";
      var h1 = document.querySelector(".reader__head h1");
      if (h1) {
        h1.textContent = tidy(item.title);
        if (isBook && !document.querySelector(".book-cover")) {
          var wrap = document.createElement("div");
          wrap.className = "book-cover";
          wrap.innerHTML = coverHTML(item.title, 0);
          h1.parentNode.insertBefore(wrap, h1);
        }
      }
      var cat = document.querySelector(".reader__cat");
      if (cat) cat.textContent = typeLabel(type);
      var meta = document.querySelector(".reader__meta");
      if (meta) meta.textContent = [item.date, typeLabel(type)].filter(Boolean).join(" · ");
      prose.innerHTML = item.body || '<p class="muted">No text in this record.</p>';
      tidyBody(prose);

      var rd = document.querySelector('a[href^="/read/"]');
      var dl = document.querySelector('a[href^="/books/"]');
      if (rd || dl) {
        var file = String(id) + ".pdf";
        var setLinks = function (name) {
          if (rd) { rd.setAttribute("href", "/read/" + name); rd.setAttribute("target", "_blank"); rd.setAttribute("rel", "noopener"); }
          if (dl) { dl.setAttribute("href", "/books/" + name); dl.setAttribute("download", name); }
        };
        setLinks(file);
        getJSON("/data/" + L + "/book/files.json").then(function (files) {
          if (files && files[id]) setLinks(files[id]);
        }).catch(function () {});
      }
      document.dispatchEvent(new Event("im:content"));
    }).catch(function () {
      prose.innerHTML = '<p class="muted">This item could not be loaded. It may not be imported yet.</p>';
    });
  }

  /* ---------- search over the imported index ---------- */
  function initSearch(L) {
    var input = document.querySelector("[data-search-input]");
    if (!input) return;
    var results = document.createElement("div");
    results.setAttribute("data-real-results", "");
    results.style.marginTop = "1rem";
    var old = document.querySelectorAll("[data-result]");
    var listHost = old.length ? old[0].parentNode : document.querySelector(".container");
    old.forEach(function (n) { n.remove(); });
    if (listHost) listHost.appendChild(results);

    var all = [];
    var types = ["article", "book", "question"];
    Promise.all(types.map(function (t) {
      return getJSON("/data/" + L + "/" + t + "/index.json")
        .then(function (items) { return (items || []).map(function (x) { return { i: x.i, n: x.n, x: x.x, d: x.d, t: t }; }); })
        .catch(function () { return []; });
    })).then(function (groups) {
      groups.forEach(function (g) { all = all.concat(g); });
      var q = new URLSearchParams(location.search).get("q") || "";
      if (q) { input.value = q; run(q); }
    });

    function norm(s) {
      return String(s || "").toLowerCase().replace(/[\u2018\u2019']/g, "").replace(/[^a-z0-9\u0600-\u06ff ]+/g, " ").replace(/\s+/g, " ").trim();
    }
    function hl(text, q) {
      var clean = esc(decodeEnt(text));
      if (!q) return clean;
      var safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return clean.replace(new RegExp("(" + safe + ")", "i"), '<mark class="hl">$1</mark>');
    }
    function run(raw) {
      var q = norm(raw);
      if (!q) { results.innerHTML = ""; return; }
      var hits = all.filter(function (it) {
        return norm(it.n).indexOf(q) !== -1 || norm(it.x).indexOf(q) !== -1;
      }).sort(function (a, b) {
        var an = norm(a.n), bn = norm(b.n);
        var as = an === q ? 3 : an.indexOf(q) === 0 ? 2 : an.indexOf(q) !== -1 ? 1 : 0;
        var bs = bn === q ? 3 : bn.indexOf(q) === 0 ? 2 : bn.indexOf(q) !== -1 ? 1 : 0;
        return bs - as;
      }).slice(0, 60);
      results.innerHTML = hits.length
        ? hits.map(function (it) {
            return '<a class="result" data-no-i18n href="' + readerHref(it.t, it.i, L) + '" style="display:block;text-decoration:none;color:inherit">' +
              '<h3>' + hl(it.n, q) + '</h3><p>' + typeLabel(it.t) + (it.d ? " · " + esc(it.d) : "") + '</p></a>';
          }).join("")
        : '<p class="muted" style="padding:2rem 0">Nothing matches that search.</p>';
    }
    var t = null;
    input.addEventListener("input", function () {
      clearTimeout(t);
      var v = input.value;
      t = setTimeout(function () { run(v); }, 120);
    });
  }

  var L = lang();
  window.addEventListener("resize", function () { fitCovers(document); });
  document.addEventListener("im:i18n", function () { fitCovers(document); });

  function bootContent() {
    L = lang();
    initList(L);
    initReader(L);
    initQa(L);
    initBookPage(L);
    initSearch(L);
  }
  window.imContentInit = bootContent;
  bootContent();
})();
