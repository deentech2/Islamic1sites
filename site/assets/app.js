/* Islamic Message — shell behaviour: theme, language, reader tools, search, resume reading */
function imBoot() {
  "use strict";
  var __first = !window.__imBooted;
  window.__imBooted = true;
  var LS = window.localStorage, SS = window.sessionStorage;
  var UI_KEY = "im-ui-lang", CL_KEY = "im-content-lang";

  /* shell strings, translated by i18n/<code>.json */
  function t(s) {
    var d = window.__imI18n;
    return (d && d.text && d.text[s]) || s;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function contentNotice() {
    var ui = (window.__imI18n && window.__imI18n.lang) || "";
    var content = (document.documentElement.getAttribute("data-im-lang") || "en").toLowerCase();
    var miss = window.__imContentFallback || ((ui && ui !== "en" && content === "en") ? "en" : "");
    if (!miss || document.querySelector("[data-content-notice]")) return;
    var h1 = document.querySelector("h1");
    var host = (h1 && h1.closest(".container")) || document.querySelector("main .container") ||
      document.querySelector(".container");
    if (!host) return;
    var el = document.createElement("p");
    el.setAttribute("data-content-notice", "");
    el.setAttribute("data-no-i18n", "");
    el.style.cssText = "display:inline-block;margin:0 0 1rem;padding:.35rem .7rem;border:1px solid var(--border);border-radius:8px;font-size:.82rem;color:inherit;background:var(--card)";
    el.textContent = t("Content in English");
    if (h1 && h1.parentElement === host) host.insertBefore(el, h1);
    else host.insertBefore(el, host.firstChild);
  }
  window.imContentNotice = contentNotice;

  /* Inside an RTL page, any leaf text that is plain Latin must render LTR or its
     punctuation flips ("…rituals?" became "?…rituals"). */
  function refreshChrome() {
    var inp = document.querySelector("[data-list-filter]");
    if (inp) {
      var kind = (location.pathname.indexOf("books") >= 0) ? "books"
        : (location.pathname.indexOf("qa") >= 0) ? "questions" : "articles";
      inp.placeholder = t("Filter " + kind + "…");
    }
    var qinp = document.querySelector("[data-qa-filter]");
    if (qinp) qinp.placeholder = t("Filter questions…");
    var sortMap = { easy: "Easiest first", az: "A to Z", new: "Newest first" };
    Array.prototype.forEach.call(document.querySelectorAll("[data-list-sort] option"), function (o) {
      o.textContent = t(sortMap[o.value] || o.textContent);
    });
    if (window.__imRepaint) { try { window.__imRepaint(); } catch (e) {} }
  }
  window.imRefreshChrome = refreshChrome;

  function fixLatinDirection() {
    refreshChrome();
    if (root.getAttribute("dir") !== "rtl") return;
    var els = document.querySelectorAll("h1,h2,h3,h4,p,li,span,em,strong,small,time,cite,label,option");
    Array.prototype.forEach.call(els, function (el) {
      if (el.hasAttribute("dir") || el.children.length) return;
      var s = (el.textContent || "").trim();
      if (!s) return;
      var head = s.slice(0, 60);
      if (/^[\x20-\x7E\s]+$/.test(head) && /[A-Za-z]/.test(head)) el.setAttribute("dir", "ltr");
    });
  }
  window.imFixLatinDirection = fixLatinDirection;

  /* ---------- Matching: ignore accents, apostrophes, hyphens, Arabic marks ---------- */
  var STRIP = /[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200c\u200d]/g;
  function normText(s) {
    var out = "", map = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), base = ch;
      if (ch.normalize) base = ch.normalize("NFD").replace(STRIP, "");
      for (var j = 0; j < base.length; j++) {
        var c = base.charAt(j).toLowerCase();
        if (/[\p{L}\p{N}\s]/u.test(c)) { out += (/\s/.test(c) ? " " : c); map.push(i); }
      }
    }
    return { n: out, map: map };
  }
  function normQuery(q) { return normText(q || "").n.replace(/\s+/g, " ").trim(); }
  function wrapMatchesInNode(node, nq) {
    if (!nq) return [];
    var info = normText(node.nodeValue), n = info.n;
    if (n.indexOf(nq) === -1) return [];
    var ranges = [], from = 0, idx;
    while ((idx = n.indexOf(nq, from)) !== -1) {
      ranges.push([info.map[idx], info.map[idx + nq.length - 1] + 1]);
      from = idx + nq.length;
    }
    var marks = [];
    for (var k = ranges.length - 1; k >= 0; k--) {
      try {
        var r = document.createRange();
        r.setStart(node, ranges[k][0]);
        r.setEnd(node, ranges[k][1]);
        var m = document.createElement("mark");
        m.className = "hl";
        r.surroundContents(m);
        marks.unshift(m);
      } catch (e) {}
    }
    return marks;
  }
  function highlightTree(el, nq) {
    if (!nq) return [];
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), t, list = [];
    while ((t = w.nextNode())) list.push(t);
    var marks = [];
    list.forEach(function (nd) { marks = marks.concat(wrapMatchesInNode(nd, nq)); });
    return marks;
  }

  /* ---------- Theme: LIGHT by default, manual toggle persists ---------- */
  var root = document.documentElement;
  function applyTheme(t) {
    root.setAttribute("data-theme", t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#0a1310" : "#fbf9f4");
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.setAttribute("aria-pressed", t === "dark" ? "true" : "false");
      b.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
    });
  }
  function initTheme() {
    var forced = new URLSearchParams(location.search).get("theme");
    if (forced === "dark" || forced === "light") { applyTheme(forced); return; }
    applyTheme(LS.getItem("im-theme") || "light");
  }
  if (__first) document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-theme-toggle]");
    if (!btn) return;
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    LS.setItem("im-theme", next);
    applyTheme(next);
  });
  initTheme();

  /* ---------- Language sheet ---------- */
  var sheet = document.querySelector("[data-lang-sheet]");
  function openSheet(open) {
    if (!sheet) return;
    if (open) {
      sheet.setAttribute("open", "");
      document.body.style.overflow = "hidden";
      var f = sheet.querySelector("a, button");
      if (f) f.focus();
    } else {
      sheet.removeAttribute("open");
      document.body.style.overflow = "";
    }
  }
  if (__first) document.addEventListener("click", function (e) {
    if (e.target.closest("[data-lang-open]")) { e.preventDefault(); openSheet(true); }
    if (e.target.closest("[data-lang-close]") || e.target.classList.contains("sheet__scrim")) openSheet(false);
  });
  if (__first) document.addEventListener("keydown", function (e) { if (e.key === "Escape") openSheet(false); });

  /* ---------- Mobile menu ---------- */
  function menuEl() { return document.querySelector("[data-menu]"); }
  function openMenu(open) {
    var m = menuEl();
    if (!m) return;
    if (open) { m.setAttribute("open", ""); document.body.style.overflow = "hidden"; var f = m.querySelector("a, button"); if (f) f.focus(); }
    else { m.removeAttribute("open"); document.body.style.overflow = ""; }
    document.querySelectorAll("[data-menu-open]").forEach(function (b) {
      b.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  if (__first) {
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-menu-open]")) { e.preventDefault(); openMenu(true); return; }
      if (e.target.closest("[data-menu-close]")) { openMenu(false); return; }
      if (e.target.closest("[data-menu] .menu-nav a")) openMenu(false);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") openMenu(false); });
  }

  /* ---------- Device-language suggestion ---------- */
  (function suggestLanguage() {
    var map = { ar: "ar", es: "sp", fr: "fr", de: "de", ru: "ru", pt: "pt", it: "it", tr: "tr",
      id: "id", sw: "sw", nl: "nl", pl: "pl", sv: "sv", da: "da", fi: "fi", el: "el",
      hi: "hi", ko: "ko", zh: "zh", ja: "jp", th: "th", am: "am", sq: "sq", bs: "bs", bg: "bg",
      ha: "ha", af: "af", ro: "ro", fil: "ph" };
    var bar = document.querySelector("[data-lang-suggest]");
    if (!bar || LS.getItem("im-lang-dismissed")) return;
    var code = (navigator.language || "").toLowerCase().split("-")[0];
    var target = map[code];
    if (!target || target === "en") return;
    var link = bar.querySelector("[data-suggest-link]");
    var name = bar.getAttribute("data-name-" + target);
    if (!link || !name) return;
    link.textContent = name;
    link.setAttribute("href", "/" + target + "/");
    bar.hidden = false;
    bar.querySelector("[data-suggest-dismiss]").addEventListener("click", function () {
      bar.hidden = true; LS.setItem("im-lang-dismissed", "1");
    });
  })();

  /* ---------- Toast ---------- */
  function toast(msg) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--brand-800);color:#fff;padding:.6rem 1rem;border-radius:999px;font-size:.85rem;z-index:200;box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .2s ease;max-width:calc(100vw - 2rem);text-align:center";
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.style.opacity = "1"; });
    setTimeout(function () { t.style.opacity = "0"; setTimeout(function () { t.remove(); }, 250); }, 1800);
  }

  /* ---------- Reader: font size (inline style — always applied) ---------- */
  var SIZES = [15, 17, 19, 21, 23];
  (function reader() {
    var prose = document.querySelector("[data-prose]");
    if (!prose) return;
    var idx = parseInt(LS.getItem("im-fontsize") || "1", 10);
    if (isNaN(idx) || idx < 0 || idx > SIZES.length - 1) idx = 1;
    function apply() {
      prose.style.fontSize = SIZES[idx] + "px";
      LS.setItem("im-fontsize", String(idx));
      document.querySelectorAll("[data-font]").forEach(function (b) {
        var d = b.getAttribute("data-font");
        b.disabled = (d === "down" && idx === 0) || (d === "up" && idx === SIZES.length - 1);
        b.setAttribute("aria-label", (d === "up" ? "Increase" : "Decrease") + " text size (" + SIZES[idx] + "px)");
      });
      var out = document.querySelector("[data-font-size]");
      if (out) out.textContent = SIZES[idx] + "px";
    }
    document.querySelectorAll("[data-font]").forEach(function (b) {
      b.addEventListener("click", function () {
        idx += b.getAttribute("data-font") === "up" ? 1 : -1;
        idx = Math.max(0, Math.min(SIZES.length - 1, idx));
        apply();
      });
    });
    apply();

    /* Progress + resume */
    var bar = document.querySelector("[data-progress]");
    var key = "im-pos:" + (document.body.getAttribute("data-article-id") || location.pathname);
    var resumeBox = document.querySelector("[data-resume]");
    var savedPct = parseFloat(LS.getItem(key) || "0");
    if (resumeBox && savedPct > 6 && savedPct < 96) {
      resumeBox.hidden = false;
      var label = resumeBox.querySelector("[data-resume-label]");
      if (label) label.textContent = Math.round(savedPct) + "% read";
      resumeBox.querySelector("[data-resume-go]").addEventListener("click", function () {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: max * (savedPct / 100), behavior: "smooth" });
        resumeBox.hidden = true;
      });
      var restart = resumeBox.querySelector("[data-resume-restart]");
      if (restart) restart.addEventListener("click", function () {
        LS.removeItem(key); resumeBox.hidden = true; window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    var last = 0;
    function onScroll() {
      var live = document.querySelector("[data-progress]");
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      if (live) live.style.width = pct + "%";
      var now = Date.now();
      if (now - last > 700) { last = now; if (pct > 2) LS.setItem(key, pct.toFixed(1)); }
    }
    if (__first) window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    /* Favourite */
    var favBtn = document.querySelector("[data-fav]");
    if (favBtn) {
      var id = document.body.getAttribute("data-article-id") || location.pathname;
      var favs = JSON.parse(LS.getItem("im-favs") || "[]");
      function sync() {
        var on = favs.indexOf(id) !== -1;
        favBtn.setAttribute("aria-pressed", on ? "true" : "false");
        var t = favBtn.querySelector("[data-fav-label]");
        if (t) t.textContent = on ? "Saved" : "Save";
      }
      sync();
      favBtn.addEventListener("click", function () {
        var i = favs.indexOf(id);
        if (i === -1) favs.push(id); else favs.splice(i, 1);
        LS.setItem("im-favs", JSON.stringify(favs));
        sync();
        toast(favs.indexOf(id) !== -1 ? "Saved to favourites" : "Removed from favourites");
      });
    }

    /* Jump to the search term inside the article (retries until the body renders) */
    (function jumpToMatch() {
      var _sp = new URLSearchParams(location.search);
      var q = _sp.get("q") || _sp.get("h");
      var nq = normQuery(q || "");
      if (!nq) return;
      var tries = 30;
      function attempt() {
        var first = null;
        var walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT, null);
        var nodes = [], node;
        while ((node = walker.nextNode())) { if (node.nodeValue.trim()) nodes.push(node); }
        nodes.forEach(function (nd) {
          var marks = wrapMatchesInNode(nd, nq);
          if (marks.length && !first) { first = marks[0]; first.id = "match"; }
        });
        if (!first) { if (--tries > 0) setTimeout(attempt, 400); return; }
        setTimeout(function () {
          var y = first.getBoundingClientRect().top + window.scrollY - (window.innerHeight / 3);
          window.scrollTo({ top: Math.max(0, y), behavior: "instant" });
        }, 60);
      }
      attempt();
    })();
  })();

  /* ---------- Search: rank, highlight, remember position ---------- */
  (function search() {
    var input = document.querySelector("[data-search-input]");
    if (!input) {
      /* returning to the results page: restore scroll */
      var saved = SS.getItem("im-search-scroll");
      if (saved !== null && location.search.indexOf("q=") !== -1) {
        if ("scrollRestoration" in history) history.scrollRestoration = "manual";
        setTimeout(function () { window.scrollTo({ top: parseInt(saved, 10) || 0, behavior: "instant" }); }, 80);
      }
      return;
    }
    var items = Array.prototype.slice.call(document.querySelectorAll("[data-result]"));
    var chips = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
    var empty = document.querySelector("[data-empty]");
    var count = document.querySelector("[data-search-count]");
    var activeFilter = "all";
    var original = items.map(function (el) { return el.innerHTML; });
    if (__first) document.addEventListener("im:i18n", function () {
      original = items.map(function (el) { return el.innerHTML; });
      run(false);
    });

    function run(push) {
      var q = input.value.trim();
      var nq = normQuery(q);
      var shown = 0;
      items.forEach(function (el, i) {
        var text = normText(el.getAttribute("data-text") || "").n;
        var title = normText(el.getAttribute("data-title") || "").n;
        var type = el.getAttribute("data-type");
        var score = 0;
        if (!nq) score = 1;
        else if (title === nq) score = 100;
        else if (title.indexOf(nq) === 0) score = 80;
        else if (title.indexOf(nq) !== -1) score = 60;
        else if (text.indexOf(nq) !== -1) score = 30;
        var ok = score > 0 && (activeFilter === "all" || type === activeFilter);
        el.hidden = !ok;
        el.setAttribute("data-score", String(score));
        el.innerHTML = original[i];
        if (ok) {
          shown++;
          el.querySelectorAll("h3, p").forEach(function (n) { highlightTree(n, nq); });
        }
      });
      var visible = items.filter(function (el) { return !el.hidden; });
      visible.sort(function (a, b) { return (+b.getAttribute("data-score")) - (+a.getAttribute("data-score")); });
      var parent = visible.length ? visible[0].parentNode : null;
      if (parent) visible.forEach(function (el) { parent.appendChild(el); });
      if (empty) empty.hidden = shown !== 0;
      if (count) count.textContent = uiLang() === "ar" ? (shown === 1 ? "نتيجة واحدة" : shown + " نتيجة") : shown + (shown === 1 ? " result" : " results");
      if (push) {
        var url = new URL(location.href);
        if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
        history.replaceState(null, "", url);
      }
    }
    input.addEventListener("input", function () { run(true); });
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        activeFilter = c.getAttribute("data-filter");
        chips.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
        run(true);
      });
    });
    items.forEach(function (el) {
      el.addEventListener("click", function () {
        SS.setItem("im-search-scroll", String(window.scrollY));
        var qv = input.value.trim();
        if (qv) el.setAttribute("href", "article.html?q=" + encodeURIComponent(qv));
      });
    });
    var q0 = new URLSearchParams(location.search).get("q");
    if (q0) { input.value = q0; run(false); } else { run(false); }
    /* back from an article: put the results page back where it was */
    var savedScroll = SS.getItem("im-search-scroll");
    if (savedScroll !== null && location.search.indexOf("q=") !== -1) {
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      setTimeout(function () { window.scrollTo({ top: parseInt(savedScroll, 10) || 0, behavior: "instant" }); }, 140);
    }
  })();

  /* ---------- Copy / share / print ---------- */
  if (__first) document.addEventListener("click", function (e) {
    var copyBtn = e.target.closest("[data-copy-link]");
    if (copyBtn) {
      var url = location.href.split("#")[0];
      var sel = window.getSelection().toString();
      var payload = sel && sel.length > 12 ? sel : url;
      navigator.clipboard.writeText(payload).then(function () {
        toast(sel && sel.length > 12 ? "Selected text copied" : "Link copied");
      });
    }
    var shareBtn = e.target.closest("[data-share]");
    if (shareBtn) {
      var data = { title: document.title, url: location.href.split("#")[0] };
      if (navigator.share) { navigator.share(data).catch(function () {}); }
      else { navigator.clipboard.writeText(data.url).then(function () { toast("Link copied"); }); }
    }
    var printBtn = e.target.closest("[data-print]");
    if (printBtn) window.print();
  });


  /* ---------- Interface language (separate from content language) ---------- */
  var CONTENT_READY = false;   /* set true once per-language content pages exist */
  var RTL = { ar: 1, fa: 1, he: 1, ur: 1, ps: 1, sd: 1, ug: 1, yi: 1 };
  function uiCode(v) {
    v = String(v || "").toLowerCase().slice(0, 2);
    return /^[a-z]{2}$/.test(v) ? v : "";
  }
  function uiLang() {
    var q = uiCode(new URLSearchParams(location.search).get("ui"));
    if (q) { LS.setItem(UI_KEY, q); return q; }
    var v = uiCode(LS.getItem(UI_KEY));
    if (v) return v;
    var n = uiCode(navigator.language);
    return n === "ar" ? "ar" : "en";
  }
  function applyDir(lang) {
    root.setAttribute("lang", lang === "en" ? "en" : lang);
    root.setAttribute("dir", RTL[lang] ? "rtl" : "ltr");
  }
  function normKey(v) {
    return v.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim();
  }
  function indexDict(obj) {
    var out = {};
    Object.keys(obj || {}).forEach(function (k) { out[normKey(k)] = obj[k]; });
    return out;
  }
  function translatePage(dict) {
    var T = indexDict(dict.text), A = indexDict(dict.attrs);
    var skip = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || skip[p.nodeName]) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest("[data-no-i18n]")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (nd) {
      var raw = nd.nodeValue, key = normKey(raw);
      if (!key || !T[key]) return;
      var lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
      nd.nodeValue = lead + T[key] + trail;
    });
    ["placeholder", "aria-label", "title", "alt"].forEach(function (attr) {
      document.querySelectorAll("[" + attr + "]").forEach(function (el) {
        var v = el.getAttribute(attr);
        var tv = v ? (A[normKey(v)] || T[normKey(v)]) : null;
        if (tv) el.setAttribute(attr, tv);
      });
    });
  }
  function updateLangButton(lang) {
    var label = (window.__imI18n && window.__imI18n.text && window.__imI18n.text["Language settings"]) ?
      (RTL[lang] ? lang.toUpperCase() : "English") : (lang === "ar" ? "العربية" : "English");
    document.querySelectorAll(".lang-btn").forEach(function (b) {
      var t = null;
      Array.prototype.forEach.call(b.childNodes, function (c) {
        if (c.nodeType === 3 && c.nodeValue.trim()) t = c;
      });
      if (t) t.nodeValue = label; else b.appendChild(document.createTextNode(label));
    });
  }
  (function initI18n() {
    var lang = uiLang();
    applyDir(lang);
    document.querySelectorAll("[data-ui-lang]").forEach(function (b) {
      var on = b.getAttribute("data-ui-lang") === lang;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () {
        LS.setItem(UI_KEY, b.getAttribute("data-ui-lang"));
        location.reload();
      });
    });
    var cl = document.documentElement.getAttribute("data-im-lang") || LS.getItem(CL_KEY) || "en";
    document.querySelectorAll("[data-content-langs] a").forEach(function (a) {
      var code = a.getAttribute("data-lang") || (a.getAttribute("href") || "").replace(/\//g, "");
      if (code === cl) a.setAttribute("aria-current", "true");
      a.addEventListener("click", function (e) {
        LS.setItem(CL_KEY, code);
        document.querySelectorAll("[data-content-langs] a").forEach(function (x) { x.setAttribute("aria-current", "false"); });
        a.setAttribute("aria-current", "true");
        var ready = window.IM_LANG_READY || ["en"];
        if (!CONTENT_READY && ready.indexOf(code) < 0) {
          e.preventDefault();
          var name = a.querySelector("span") ? a.querySelector("span").textContent : code;
          toast(lang === "ar" ? "لغة المحتوى: " + name + " (تصل مع استيراد المحتوى)" : "Content language: " + name + " (arrives with the content build)");
        }
      });
    });
    updateLangButton(lang);
    /* Shell copy follows the page's own language file (i18n/<code>.json); the
       Arabic interface file stays as the fallback for the RTL layout. */
    var pageLang = (document.documentElement.getAttribute("data-im-lang") || "").toLowerCase();
    var uiCode = String(lang || "").toLowerCase();
    var i18nCode = (uiCode && uiCode !== "en") ? uiCode : pageLang;
    var done = function () { root.removeAttribute("data-i18n-pending"); };
    if (!i18nCode || i18nCode === "en") { fixLatinDirection(); contentNotice(); done(); return; }
    fetch("/i18n/" + i18nCode + ".json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (d) {
        window.__imI18n = d;
        translatePage(d);
        if (d && d.dir === "rtl") {
          document.documentElement.setAttribute("dir", "rtl");
          document.documentElement.setAttribute("lang", i18nCode);
        }
        /* the tab title follows the interface language too */
        try {
          var tk = (document.title || "").replace(/\s+/g, " ").trim();
          if (tk && d.text && d.text[tk]) document.title = d.text[tk];
        } catch (e2) {}
        document.dispatchEvent(new Event("im:i18n"));
      })
      .catch(function () {})
      .then(function () { fixLatinDirection(); contentNotice(); })
      .then(done, done);
    setTimeout(done, 1200);
  })();

  window.imToast = toast;
}
window.imBoot = imBoot;
imBoot();

/* ==========================================================================
   Header Qur'an radio — one stream at a time, mute toggle, autoplay fallback
   ========================================================================== */
(function () {
  "use strict";
  var btn = document.querySelector("[data-radio]");
  var audio = document.getElementById("quran-radio");
  if (!btn || !audio) return;

  var KEY = "im-radio";                      /* "on" | "muted" | "off" */
  /* verified live 23 Dec 2026: each returns 128 kbps MP3 that decodes to continuous audio */
  var STREAMS = [
    "https://qurango.net/radio/abdulbasit_abdulsamad",
    "https://qurango.net/radio/maher",
    "https://qurango.net/radio/fares_abbad",
    "https://qurango.net/radio/yasser_aldosari",
    "https://qurango.net/radio/ali_jaber",
    "https://qurango.net/radio/mustafa_ismail",
    "https://qurango.net/radio/ahmad_alajmy",
    "https://qurango.net/radio/tarateel"
  ];
  var idx = 0, tries = 0, state = "idle", armed = false, toastTimer = null;
  var toastEl = document.querySelector("[data-radio-toast]");
  var LS = window.localStorage;

  function toast(msg) {
    if (!toastEl) { if (window.imToast) window.imToast(msg); return; }
    var hdr = document.querySelector(".header");
    toastEl.style.top = ((hdr ? hdr.getBoundingClientRect().bottom : 60) + 10) + "px";
    toastEl.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(function () { toastEl.classList.add("is-on"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-on");
      setTimeout(function () { toastEl.hidden = true; }, 220);
    }, 2600);
  }

  function paint() {
    btn.classList.toggle("is-playing", state === "playing");
    btn.classList.toggle("is-loading", state === "loading");
    btn.classList.toggle("is-muted", state === "muted");
    var label = "Qur'an radio: play";
    if (state === "playing") label = "Qur'an radio: playing — tap to mute";
    else if (state === "loading") label = "Qur'an radio: connecting";
    else if (state === "muted") label = "Qur'an radio: muted — tap to unmute";
    else if (state === "error") label = "Qur'an radio: unavailable — tap to retry";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.setAttribute("aria-pressed", state === "playing" || state === "loading" || state === "muted" ? "true" : "false");
  }

  function setState(s) { state = s; paint(); }

  function silenceOthers() {
    document.querySelectorAll("video, audio").forEach(function (m) {
      if (m !== audio && !m.paused) { try { m.pause(); } catch (e) {} }
    });
  }

  function attempt(unmuted) {
    setState("loading");
    if (!audio.getAttribute("src")) audio.src = STREAMS[idx];
    audio.muted = !unmuted;
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function (err) {
        if (err && err.name === "NotAllowedError") { setState("idle"); armGesture(); }
        else { setState("idle"); }
      });
    }
  }

  function armGesture() {
    if (armed) return;
    armed = true;
    var go = function (ev) {
      document.removeEventListener("pointerdown", go, true);
      document.removeEventListener("keydown", go, true);
      document.removeEventListener("scroll", go, true);
      armed = false;
      /* a tap on the speaker itself is handled by its own click handler */
      if (ev && ev.target && btn.contains(ev.target)) return;
      if (state === "idle" && LS.getItem(KEY) !== "off") attempt(true);
    };
    document.addEventListener("pointerdown", go, true);
    document.addEventListener("keydown", go, true);
    document.addEventListener("scroll", go, { capture: true, passive: true });
  }

  audio.addEventListener("playing", function () {
    tries = 0;
    setState(audio.muted ? "muted" : "playing");
  });
  audio.addEventListener("waiting", function () {
    if (state === "playing") setState("loading");
  });
  audio.addEventListener("pause", function () {
    if (state === "playing" || state === "muted" || state === "loading") setState("idle");
  });
  audio.addEventListener("error", function () {
    if (tries < STREAMS.length - 1) {
      tries += 1; idx = (idx + 1) % STREAMS.length;
      audio.src = STREAMS[idx];
      attempt(!audio.muted);
    } else {
      setState("error");
      toast("Qur'an radio is not reachable right now");
    }
  });

  var lastClick = 0;
  btn.addEventListener("click", function () {
    var now = Date.now();
    if (now - lastClick < 400) return;          /* one tap, one action */
    lastClick = now;
    if (state === "loading") return;            /* still connecting — leave it alone */
    if (state === "idle" || state === "error") {
      LS.setItem(KEY, "on");
      attempt(true);
      toast("Qur'an radio: playing");
    } else if (state === "playing") {
      audio.muted = true;
      LS.setItem(KEY, "muted");
      setState("muted");
      toast("Qur'an radio: muted");
    } else if (state === "muted") {
      audio.muted = false;
      LS.setItem(KEY, "on");
      if (audio.paused) attempt(true); else setState("playing");
      toast("Qur'an radio: sound on");
    }
  });

  /* one stream at a time, and give way to any video the reader plays */
  document.addEventListener("play", function (e) {
    if (e.target === audio) { silenceOthers(); return; }
    if (e.target && /^(VIDEO|AUDIO)$/.test(e.target.tagName)) {
      if (!audio.paused) { audio.pause(); setState("idle"); toast("Radio paused for the video"); }
    }
  }, true);

  var pref = LS.getItem(KEY);
  if (pref === "off") { setState("idle"); }
  else if (pref === "muted") { attempt(false); }
  else { attempt(true); }
})();

/* ==========================================================================
   PWA: service worker + Android install prompt
   ========================================================================== */
(function () {
  "use strict";
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(function () {});
    });
  }

  var deferred = null, bar = null, KEY = "im-install-dismissed";

  function buildBar() {
    bar = document.createElement("div");
    bar.className = "install-bar";
    bar.innerHTML = '<p><strong>' + esc(t("Install Islamic Message")) + '</strong><br>' +
      esc(t("Keep it on your home screen and read offline.")) + '</p>' +
      '<button class="btn btn--primary btn--sm" data-install-go>' + esc(t("Install")) + '</button>' +
      '<button class="btn btn--ghost btn--sm" data-install-no aria-label="' + esc(t("Not now")) + '">' +
      esc(t("Later")) + '</button>';
    document.body.appendChild(bar);
    bar.querySelector("[data-install-go]").addEventListener("click", function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; bar.classList.remove("is-on"); });
    });
    bar.querySelector("[data-install-no]").addEventListener("click", function () {
      try { localStorage.setItem(KEY, "1"); } catch (e) {}
      bar.classList.remove("is-on");
    });
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    try { if (localStorage.getItem(KEY)) return; } catch (err) {}
    if (!bar) buildBar();
    setTimeout(function () { bar.classList.add("is-on"); }, 4000);
  });
  window.addEventListener("appinstalled", function () {
    if (bar) bar.classList.remove("is-on");
    deferred = null;
  });
})();
