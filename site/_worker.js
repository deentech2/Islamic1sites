/* Files from the site's own domain: /read/* opens inline, /books/* and /files/*
   download as attachments. Only these prefixes reach the worker (see _routes.json);
   every page view stays a plain static asset.

   URL shapes
     /read/<file>                inline, English books (shortcut)
     /read/<item>/<file>         inline, any archive item
     /books/<file>               attachment, English books (shortcut)
     /files/<item>/<file>        attachment, any archive item
*/
const BOOKS_EN = "islamic1sites-books-en";      /* the live item: every batch is uploaded here */
const BOOKS_EN_OLD = "islamic1sites-books-en3"; /* earlier item, kept only as a fallback */

const TYPES = {
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  webm: "video/webm",
  ogg: "audio/ogg",
  wav: "audio/wav",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  zip: "application/zip",
  txt: "text/plain; charset=utf-8",
};

function clean(seg) {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(seg);
}

function typeOf(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  return TYPES[ext] || "application/octet-stream";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const inline = path.startsWith("/read/");
    const isAudio = path.startsWith("/audio/");
    const routed = inline || isAudio || path.startsWith("/img/") || path.startsWith("/books/") || path.startsWith("/files/");
    if (!routed) return env.ASSETS.fetch(request);

    const parts = path.replace(/^\/(read|books|files)\//, "").split("/").filter(Boolean);
    if (!parts.length) return new Response("Not found", { status: 404 });

    if (path.startsWith("/img/")) {
      const name = path.replace(/^\/img\//, "");
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return new Response("Not found", { status: 404 });
      const r3 = await fetch("https://islammessage.org/object_image/photo_album/original/" + encodeURIComponent(name), {
        headers: { "user-agent": "islamic-message-site/1.0" }, cf: { cacheEverything: true }
      });
      if (!r3 || r3.status !== 200) return new Response("Image unavailable", { status: 502 });
      const h3 = new Headers(r3.headers);
      h3.set("cache-control", "public, max-age=604800");
      return new Response(r3.body, { status: 200, headers: h3 });
    }
    if (isAudio) {
      const name = path.replace(/^\/audio\//, "");
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return new Response("Not found", { status: 404 });
      const r2 = await fetch("https://islammessage.org/voice_file/" + encodeURIComponent(name), {
        headers: { "user-agent": "islamic-message-site/1.0" },
        cf: { cacheEverything: true }
      });
      if (!r2 || (r2.status !== 200 && r2.status !== 206)) return new Response("Audio unavailable", { status: 502 });
      const h2 = new Headers(r2.headers);
      h2.set("cache-control", "public, max-age=86400");
      return new Response(r2.body, { status: r2.status, headers: h2 });
    }
    const file = decodeURIComponent(parts[parts.length - 1]);
    const item = parts.length >= 2 ? decodeURIComponent(parts[parts.length - 2]) : BOOKS_EN;
    if (!clean(file) || !clean(item)) return new Response("Not found", { status: 404 });

    const up = new Headers();
    up.set("user-agent", "islamic-message-site/1.0");
    const range = request.headers.get("range");
    if (range) up.set("range", range);

    async function grab(target) {
      try {
        return await fetch(target, { headers: up, redirect: "follow", cf: { cacheEverything: true } });
      } catch (e) {
        return null;
      }
    }

    let res = await grab("https://archive.org/download/" + item + "/" + encodeURIComponent(file));
    if ((!res || (res.status !== 200 && res.status !== 206)) && item === BOOKS_EN) {
      res = await grab("https://archive.org/download/" + BOOKS_EN_OLD + "/" + encodeURIComponent(file));
    }
    if (!res || (res.status !== 200 && res.status !== 206)) {
      // not archived yet: serve the PDF straight from the source site
      const id = (file.match(/^\d+/) || [""])[0];
      if (id && /\.pdf$/i.test(file)) {
        res = await grab("https://islammessage.org/book_file/" + id + ".pdf");
      }
    }
    if (!res || (res.status !== 200 && res.status !== 206)) {
      return new Response("File temporarily unavailable", { status: 502 });
    }

    const out = new Headers();
    out.set("content-type", typeOf(file));
    out.set("content-disposition", (inline ? "inline" : "attachment") + '; filename="' + file + '"');
    out.set("accept-ranges", "bytes");
    out.set("cache-control", "public, max-age=86400");
    for (const h of ["content-length", "content-range"]) {
      const v = res.headers.get(h);
      if (v) out.set(h, v);
    }
    return new Response(res.body, { status: res.status, headers: out });
  },
};
