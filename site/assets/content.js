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
      try {
        var hq = new URLSearchParams(location.search).get("h");
        if (hq) {
          var Q = parseQuery(hq);
          if (Q.all.length) {
            var walk = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT, null);
            var nodes = [], n2;
            while ((n2 = walk.nextNode())) nodes.push(n2);
            var re = new RegExp("(" + Q.all.slice().sort(function (a, b) { return b.length - a.length; }).map(variantRe).join("|") + ")", "gi");
            nodes.forEach(function (nd) {
              var v = nd.nodeValue;
              if (!v || !re.test(v)) return;
              var span = document.createElement("span");
              span.innerHTML = v.replace(re, '<mark class="hl">$1</mark>');
              nd.parentNode.replaceChild(span, nd);
              span.replaceWith.apply(span, Array.prototype.slice.call(span.childNodes));
            });
          }
        }
      } catch (e3) {}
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

  /* ---------- search: word matching, ranking, filters, highlighting ---------- */
  var LANG_NAMES = {en:"English",fr:"Français",sp:"Español",de:"Deutsch",ru:"Русский",pt:"Português",it:"Italiano",
    nl:"Nederlands",sv:"Svenska",da:"Dansk",fi:"Suomi",el:"Ελληνικά",pl:"Polski",ro:"Română",sq:"Shqip",bs:"Bosanski",
    bg:"Български",tr:"Türkçe",sw:"Kiswahili",ha:"Hausa",am:"አማርኛ",af:"Afrikaans",id:"Bahasa Indonesia",ph:"Filipino",
    hi:"हिन्दी",th:"ไทย",zh:"中文",jp:"日本語",ko:"한국어",as:"Asia",eu:"Europe",nr:"Norsk",la:"Quechua"};

  function sNorm(v) {
    var s = String(v || "");
    s = s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");         /* tashkeel + tatweel */
    s = s.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
         .replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ک/g, "ك").replace(/ی/g, "ي");
    s = s.replace(/[\u2018\u2019\u02BC'’`]/g, "").toLowerCase();
    s = s.replace(/[^\p{L}\p{N}\s]+/gu, " ");
    return s.replace(/\s+/g, " ").trim();
  }
  function parseQuery(raw) {
    var terms = [], phrases = [], m, re = /"([^"]+)"|“([^”]+)”/g, rest = raw;
    while ((m = re.exec(raw))) {
      var ph = sNorm(m[1] || m[2]);
      if (ph) phrases.push(ph);
      rest = rest.replace(m[0], " ");
    }
    rest.split(/\s+/).forEach(function (w) { var n = sNorm(w); if (n) terms.push(n); });
    return { terms: terms, phrases: phrases, all: terms.concat(phrases) };
  }
  function edit1(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
    }
    return true;
  }
  function scoreItem(item, Q) {
    var nt = " " + sNorm(item.n) + " ", nb = " " + sNorm(item.x) + " ", score = 0;
    for (var i = 0; i < Q.phrases.length; i++) {
      if (nt.indexOf(Q.phrases[i]) === -1 && nb.indexOf(Q.phrases[i]) === -1) return 0;
      score += nt.indexOf(Q.phrases[i]) !== -1 ? 260 : 90;
    }
    for (var j = 0; j < Q.terms.length; j++) {
      var t = Q.terms[j], inT = nt.indexOf(" " + t) !== -1 || nt.indexOf(t + " ") !== -1;
      if (!inT && nb.indexOf(" " + t) === -1 && nb.indexOf(t + " ") === -1) {
        if (t.length < 4) return 0;
        var words = (nt + " " + nb).split(" ");
        var near = words.some(function (w) { return w.length > 2 && edit1(w, t); });
        if (!near) return 0;
        score += 6;
        continue;
      }
      score += inT ? 45 : 8;
    }
    if (Q.all.length) {
      var q0 = Q.all.join(" ");
      if (nt.trim() === q0) score += 600;
      else if (nt.trim().indexOf(q0) === 0) score += 240;
      else if (nt.indexOf(q0) !== -1) score += 120;
    }
    return score;
  }
  /* a regex that still matches when the page text carries hamza forms, ta marbuta,
     alef maqsura or diacritics that the normalised query does not */
  function variantRe(term) {
    var map = { "ا": "[اأإآٱ]", "ي": "[يىئ]", "ه": "[هة]", "و": "[وؤ]", "ك": "[كک]", "ى": "[يى]", "ء": "[ءئؤ]" };
    var out = "";
    for (var i = 0; i < term.length; i++) {
      var ch = term[i];
      if (/\s/.test(ch)) { out += "\\s+"; continue; }
      var cls = map[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out += cls + "[\\u064B-\\u065F\\u0670]*";
    }
    return out;
  }
  function hlAll(html, Q) {
    if (!Q.all.length) return html;
    var parts = Q.all.slice().sort(function (a, b) { return b.length - a.length; }).map(variantRe);
    var re;
    try { re = new RegExp("(" + parts.join("|") + ")", "gi"); } catch (e) { return html; }
    return html.replace(re, '<mark class="hl">$1</mark>');
  }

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

    var countEl = document.querySelector("[data-search-count]");
    var params = new URLSearchParams(location.search);
    var state = { q: params.get("q") || "", lang: params.get("lang") || L, type: params.get("type") || "all", cat: params.get("cat") || "" };

    /* language + category selects */
    var bar = document.querySelector(".filters");
    var langSel = null, catSel = null;
    if (bar && !document.querySelector("[data-search-lang]")) {
      var wrap = document.createElement("div");
      wrap.className = "filters filters--selects";
      langSel = document.createElement("select");
      langSel.setAttribute("data-search-lang", "");
      langSel.setAttribute("aria-label", "Language");
      var ready = (window.IM_LANG_READY || ["en"]);
      var opts = ['<option value="all">All languages</option>'];
      ready.forEach(function (c) { opts.push('<option value="' + c + '">' + (LANG_NAMES[c] || c) + "</option>"); });
      langSel.innerHTML = opts.join("");
      catSel = document.createElement("select");
      catSel.setAttribute("data-search-cat", "");
      catSel.setAttribute("aria-label", "Section");
      catSel.innerHTML = '<option value="">All sections</option>';
      wrap.appendChild(langSel); wrap.appendChild(catSel);
      bar.parentNode.insertBefore(wrap, bar.nextSibling);
      langSel.value = state.lang; catSel.value = state.cat;
      langSel.addEventListener("change", function () { state.lang = langSel.value; run(); });
      catSel.addEventListener("change", function () { state.cat = catSel.value; run(); });
    } else if (document.querySelector("[data-search-lang]")) {
      langSel = document.querySelector("[data-search-lang]");
      catSel = document.querySelector("[data-search-cat]");
    }

    /* type chips */
    var chips = document.querySelectorAll("[data-filter]");
    Array.prototype.forEach.call(chips, function (c) {
      var v = c.getAttribute("data-filter");
      c.setAttribute("aria-pressed", String(v === state.type));
      c.addEventListener("click", function (e) {
        e.preventDefault();
        state.type = v;
        Array.prototype.forEach.call(chips, function (o) { o.setAttribute("aria-pressed", String(o.getAttribute("data-filter") === v)); });
        run();
      });
    });

    var cache = {};
    function loadLang(code) {
      if (cache[code]) return Promise.resolve(cache[code]);
      var types = ["article", "book", "question"];
      return Promise.all(types.map(function (t) {
        return getJSON("/data/" + code + "/" + t + "/index.json").then(function (items) {
          return (items || []).map(function (x) { return { i: x.i, n: x.n, x: x.x, c: x.c, t: t, l: code }; });
        }).catch(function () { return []; });
      })).then(function (groups) {
        var all = [];
        groups.forEach(function (g) { all = all.concat(g); });
        cache[code] = all;
        return all;
      });
    }
    function loadAudio(code) {
      return getJSON("/data/" + code + "/sections/audio.json").then(function (a) {
        return (a || []).filter(function (x) { return x && x.f; }).map(function (x) { return { i: x.id, n: x.n, x: x.d || "", c: "", t: "audio", l: code }; });
      }).catch(function () { return []; });
    }

    function writeUrl() {
      var p = new URLSearchParams();
      if (state.q) p.set("q", state.q);
      if (state.lang && state.lang !== L) p.set("lang", state.lang);
      if (state.type && state.type !== "all") p.set("type", state.type);
      if (state.cat) p.set("cat", state.cat);
      var qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
    }

    function render(items, Q, raw) {
      var hits = items.map(function (it) { return { it: it, s: scoreItem(it, Q) }; })
        .filter(function (x) { return x.s > 0; })
        .sort(function (a, b) { return b.s - a.s || String(a.it.n).length - String(b.it.n).length; })
        .slice(0, 80);
      if (countEl) countEl.textContent = hits.length ? hits.length + " " + T(hits.length === 1 ? "item" : "items") : "";
      if (!hits.length) {
        results.innerHTML = '<p class="muted" style="padding:2rem 0">Nothing matches that search.</p>';
        return;
      }
      results.innerHTML = hits.map(function (x) {
        var it = x.it;
        var href = it.t === "audio" ? "/audio.html?lang=" + it.l
          : readerHref(it.t, it.i, it.l) + "&h=" + encodeURIComponent(raw);
        var snip = it.x ? String(it.x).slice(0, 190) : "";
        return '<a class="result" data-no-i18n href="' + href + '" style="display:block;text-decoration:none;color:inherit">' +
          '<h3>' + hlAll(esc(decodeEnt(it.n || "")), Q) + "</h3>" +
          (snip ? '<p>' + hlAll(esc(decodeEnt(snip)), Q) + "</p>" : "") +
          '<p class="muted" style="font-size:.8rem">' + typeLabel(it.t) + (it.c ? " · " + esc(it.c) : "") +
          (it.l !== L ? " · " + (LANG_NAMES[it.l] || it.l) : "") + "</p></a>";
      }).join("");
    }

    function run() {
      var raw = (input.value || "").trim();
      state.q = raw;
      writeUrl();
      var Q = parseQuery(raw);
      if (!Q.all.length) { results.innerHTML = ""; if (countEl) countEl.textContent = ""; return; }
      results.innerHTML = '<p class="muted" style="padding:1rem 0">Searching…</p>';
      var codes = state.lang === "all" ? (window.IM_LANG_READY || ["en"]) : [state.lang || L];
      var jobs = codes.map(function (c) { return loadLang(c); });
      if (state.type === "all" || state.type === "audio") jobs = jobs.concat(codes.map(loadAudio));
      Promise.all(jobs).then(function (sets) {
        var items = [];
        sets.forEach(function (s) { items = items.concat(s); });
        if (state.type !== "all") items = items.filter(function (x) { return x.t === state.type; });
        if (state.cat) items = items.filter(function (x) { return String(x.c || "") === state.cat; });
        if (catSel) {
          var cats = {}, keep = catSel.value;
          items.forEach(function (x) { if (x.c) cats[x.c] = (cats[x.c] || 0) + 1; });
          var list = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; }).slice(0, 60);
          catSel.innerHTML = '<option value="">All sections</option>' + list.map(function (c) {
            return '<option value="' + esc(c) + '">' + esc(c) + " (" + cats[c] + ")</option>";
          }).join("");
          catSel.value = keep;
        }
        render(items, Q, raw);
      });
    }

    var t = null;
    input.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(run, 220);
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); run(); }
      if (e.key === "Escape") { input.value = ""; run(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== input) { e.preventDefault(); input.focus(); }
    });
    if (state.q) { input.value = state.q; run(); }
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
