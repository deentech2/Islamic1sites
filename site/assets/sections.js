/* Section pages: centres, audio, video — rendered from data/en/sections/*.json */
(function () {
  "use strict";
  var host = document.querySelector("[data-section]");
  if (!host) return;
  var kind = host.getAttribute("data-section");
  var L = document.documentElement.getAttribute("data-im-lang") ||
    localStorage.getItem("im-content-lang") || "en";
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };

  function cards(list, render, per) {
    var shown = per || 60, q = "";
    var bar = document.createElement("div");
    bar.className = "filters";
    bar.style.cssText = "margin:0 0 1.2rem;display:flex;gap:.75rem;flex-wrap:wrap;align-items:center";
    var ph = (window.__imI18n && window.__imI18n.text && window.__imI18n.text["Search…"]) || "Search…";
    bar.innerHTML = '<input type="search" data-sec-q dir="ltr" placeholder="' + ph +
      '" aria-label="' + ((window.__imI18n && window.__imI18n.text && window.__imI18n.text["Search"]) || "Search") +
      '" style="flex:1 1 240px;min-width:0;padding:.65rem .9rem;border:1px solid var(--border);border-radius:10px;font:inherit;background:var(--card);color:inherit">' +
      '<span class="muted" data-sec-count style="font-size:.85rem"></span>';
    host.parentNode.insertBefore(bar, host);
    var more = document.createElement("div");
    more.style.cssText = "display:flex;justify-content:center;margin-top:1.5rem";
    more.innerHTML = '<button class="btn btn--ghost" data-sec-more hidden>Load more</button>';
    host.parentNode.insertBefore(more, host.nextSibling);

    function paint() {
      var view = list.filter(function (x) {
        return !q || ((x.n || "") + " " + (x.a || "") + " " + (x.c || "") + " " + (x.d || "")).toLowerCase().indexOf(q) !== -1;
      });
      host.innerHTML = view.slice(0, shown).map(render).join("") ||
        '<p class="muted" style="grid-column:1/-1">Nothing matches that search.</p>';
      bar.querySelector("[data-sec-count]").textContent = view.length + " items";
      more.querySelector("[data-sec-more]").hidden = view.length <= shown;
    }
    bar.querySelector("[data-sec-q]").addEventListener("input", function (e) {
      q = e.target.value.trim().toLowerCase(); shown = per || 60; paint();
    });
    more.querySelector("[data-sec-more]").addEventListener("click", function () {
      shown += (per || 60); paint();
    });
    paint();
  }

  function load(kind, lang) {
    return fetch("/data/" + lang + "/sections/" + kind + ".json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  /* a language without its own section data falls back to the English library */
  load(kind, L).catch(function () { return load(kind, "en"); })
    .then(function (data) { return data; })
    .then(function (data) {
      if (kind === "centers") {
        host.className = "sec-list";
        data = data.map(function (x) {
          var n = (x.n || "").trim(), a = (x.a || "").trim();
          /* the source repeats the name at the start of the address */
          if (n && a.indexOf(n) === 0) a = a.slice(n.length).replace(/^[\s·,-]+/, "");
          a = a.replace(/\s+/g, " ")
               .split(/We here to help|Contact Us|Call us|Kontaktnummer|Fale Conosco|Makipag-ugnayan|Contattaci|Cont\u00e1ctenos|Nous contacter|Bize ula\u015f/i)[0]
               .replace(/[\u1200-\u137F]+/g, "")          /* stray Ethiopic label from the source */
               .trim();
          if (a.length > 110) a = a.slice(0, 108).replace(/[\s,.-]+$/, "") + "…";
          if (!a) a = (x.a || "").trim();                 /* keep the raw address if the cleanup emptied it */
          if (!n && a) n = a.split("·")[0].trim();     /* no name: use the address line */
          return { n: n, a: a, t: x.t, e: x.e, w: x.w };
        }).filter(function (x) { return x.n.length > 1 && x.a.length > 1; });
        cards(data, function (x) {
          var tel = x.t ? '<a href="tel:' + esc(x.t.replace(/[^\d+]/g, "")) + '">' + esc(x.t) + "</a>" : "";
          var mail = x.e ? '<a href="mailto:' + esc(x.e) + '">' + esc(x.e) + "</a>" : "";
          var web = x.w ? '<a href="' + esc(x.w) + '" target="_blank" rel="noopener">Website</a>' : "";
          return '<article class="centre"><h3>' + esc(x.n) + "</h3><p>" + esc(x.a) + "</p>" +
            (tel || mail || web ? '<p class="centre__links">' + [tel, mail, web].filter(Boolean).join(" · ") + "</p>" : "") + "</article>";
        }, 40);
      } else if (kind === "audio") {
        host.className = "sec-grid";
        cards(data, function (x) {
          var play = x.f ? '<button class="btn btn--sm btn--primary" data-play="/audio/' + esc(x.f.split("/").pop()) + '">Play</button>' : "";
          return '<article class="media-card"><h3>' + esc(x.n) + "</h3>" + play + "</article>";
        }, 60);
      } else if (kind === "quran") {
        host.className = "sec-grid";
        var flat = (data.books || []).map(function (x) { x.t = "book"; return x; })
          .concat((data.articles || []).map(function (x) { x.t = "article"; return x; }));
        cards(flat, function (x) {
          var href = (x.t === "book" ? "book.html?id=" : "article.html?id=") + encodeURIComponent(x.i) + "&lang=" + L;
          return '<article class="media-card"><a href="' + href + '"><h3>' + esc(x.n) + '</h3><p class="muted" style="font-size:.85rem">' +
            (x.t === "book" ? "Book" : "Article") + '</p></a></article>';
        }, 60);
      } else if (kind === "gallery") {
        host.className = "gallery";
        cards(data, function (x) {
          var f = x.i.split("/").pop();
          return '<a class="gallery__item" href="/img/' + esc(f) + '" target="_blank" rel="noopener">' +
            '<img loading="lazy" src="/img/' + esc(f) + '" alt="' + esc(x.n || "Photo") + '"></a>';
        }, 60);
      } else {
        host.className = "sec-grid";
        cards(data, function (x) {
          var id = x.y || "";
          return '<article class="media-card"><a href="https://www.youtube.com/watch?v=' + esc(id) + '" target="_blank" rel="noopener">' +
            '<img loading="lazy" src="https://i.ytimg.com/vi/' + esc(id) + '/hqdefault.jpg" alt=""><span>' + esc(x.n) + "</span></a></article>";
        }, 60);
      }
    })
    .catch(function () { host.innerHTML = '<p class="muted">This section could not be loaded.</p>'; });

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-play]");
    if (!b) return;
    var audio = document.getElementById("sec-audio");
    if (!audio) {
      audio = document.createElement("audio");
      audio.id = "sec-audio";
      audio.controls = true;
      audio.style.cssText = "position:fixed;left:0;right:0;bottom:0;width:100%;z-index:120";
      document.body.appendChild(audio);
    }
    audio.src = b.getAttribute("data-play");
    audio.play();
  });
})();
