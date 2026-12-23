/* Islamic Message — same-document navigation.
   Swaps the page body in place so the header, the Qur'an radio element and its
   stream survive every internal link. Falls back to a normal page load on any
   error. */
(function () {
  "use strict";
  if (!window.fetch || !window.DOMParser || !window.history || !history.pushState) return;
  if (location.protocol === "file:") return;

  var KEEP_TAGS = { HEADER: 1, FOOTER: 1, SCRIPT: 1, AUDIO: 1 };
  var SKIP_PATH = /^\/(books|read|files)\//;
  var busy = false;

  function isKept(el) {
    if (KEEP_TAGS[el.tagName]) return true;
    return el.hasAttribute && el.hasAttribute("data-radio-toast");
  }

  function navCurrent(doc) {
    var here = location.pathname.replace(/\/$/, "/index.html");
    document.querySelectorAll(".nav__link, .menu-nav a").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      var path = new URL(href, location.origin + "/").pathname.replace(/\/$/, "/index.html");
      if (path === here) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function syncMeta(doc) {
    document.title = doc.title;
    var nd = doc.querySelector('meta[name="description"]');
    var cd = document.querySelector('meta[name="description"]');
    if (nd && cd) cd.setAttribute("content", nd.getAttribute("content") || "");
    var nh = doc.querySelector("html");
    if (nh) {
      if (nh.getAttribute("lang")) document.documentElement.setAttribute("lang", nh.getAttribute("lang"));
      if (nh.getAttribute("dir")) document.documentElement.setAttribute("dir", nh.getAttribute("dir"));
    }
    document.body.className = doc.body.className || "";
    ["data-article-id", "data-page"].forEach(function (attr) {
      if (doc.body.hasAttribute(attr)) document.body.setAttribute(attr, doc.body.getAttribute(attr));
      else document.body.removeAttribute(attr);
    });
  }

  function swap(html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var footer = document.querySelector(".footer");
    if (!doc.body || !footer) throw new Error("no body");

    Array.prototype.slice.call(document.body.children).forEach(function (el) {
      if (!isKept(el)) el.remove();
    });

    var frag = document.createDocumentFragment();
    Array.prototype.slice.call(doc.body.children).forEach(function (el) {
      if (isKept(el)) return;
      frag.appendChild(document.importNode(el, true));
    });
    document.body.insertBefore(frag, footer);

    syncMeta(doc);
    navCurrent(doc);
    if (window.imBoot) window.imBoot();
    if (window.imContentInit) window.imContentInit();
    window.scrollTo(0, 0);
  }

  function load(url, push) {
    if (busy) return;
    busy = true;
    document.documentElement.classList.add("is-navigating");
    fetch(url, { credentials: "same-origin", headers: { "X-Requested-With": "im-router" } })
      .then(function (r) {
        if (!r.ok) throw new Error(String(r.status));
        var ct = r.headers.get("content-type") || "";
        if (ct.indexOf("text/html") === -1) throw new Error("not html");
        if (r.url && r.url.indexOf(location.origin) === 0) url = r.url;  /* follow .html -> clean URL redirects */
        return r.text();
      })
      .then(function (html) {
        /* the page scripts read location, so the URL has to move first */
        if (push) history.pushState({ im: 1 }, "", url);
        swap(html);
        document.documentElement.classList.remove("is-navigating");
        busy = false;
      })
      .catch(function () {
        document.documentElement.classList.remove("is-navigating");
        busy = false;
        location.href = url;
      });
  }

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    if (a.target && a.target !== "_self") return;
    if (a.hasAttribute("download")) return;
    var href = a.getAttribute("href");
    if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (SKIP_PATH.test(url.pathname)) return;
    /* a different language folder is a different document: do a real page load,
       so <html data-im-lang> and the content data switch cleanly */
    var segOf = function (p) { var m = p.split("/")[1] || ""; return /^[a-z]{2}$/.test(m) ? m : "en"; };
    if (segOf(url.pathname) !== segOf(location.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    e.preventDefault();
    if (url.href === location.href) return;
    load(url.href, true);
  });

  window.addEventListener("popstate", function () {
    load(location.href, false);
  });

  /* mark the current section in the header and the mobile menu on first paint */
  try { navCurrent(document); } catch (e) {}
})();
