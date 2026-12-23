#!/usr/bin/env python3
"""
Move heavy media to archive.org with a checkpoint.

For now: books (PDFs). Each language gets one archive.org item
(islamic1sites-books-<lang>); each book is a file inside it.

State: media/books_<lang>.json  {bookid: {file, size, status, at}}
"""
import argparse, json, os, sys, time, urllib.request, urllib.error, importlib.util, re

ROOT = "/workspace/islam1sites"
BASE = "https://islammessage.org"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120"
spec = importlib.util.spec_from_file_location("ia", os.path.join(ROOT, "ia_upload.py"))
ia = importlib.util.module_from_spec(spec); spec.loader.exec_module(ia)

def load_inv(lang):
    p = os.path.join(ROOT, "inventory", "%s.json" % lang)
    return json.load(open(p)) if os.path.exists(p) else {}

def state_path(lang):
    return os.path.join(ROOT, "media", "books_%s.json" % lang)

def load_state(lang):
    p = state_path(lang)
    return json.load(open(p)) if os.path.exists(p) else {}

def save_state(lang, st):
    os.makedirs(os.path.join(ROOT, "media"), exist_ok=True)
    tmp = state_path(lang) + ".tmp"
    json.dump(st, open(tmp, "w"), ensure_ascii=False)
    os.replace(tmp, state_path(lang))

def slug(s, n=60):
    s = re.sub(r"[^A-Za-z0-9\-]+", "-", s or "").strip("-").lower()
    return s[:n] or "book"

def download(url, dest, tries=3):
    for t in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=300) as r, open(dest, "wb") as f:
                while True:
                    chunk = r.read(1 << 20)
                    if not chunk: break
                    f.write(chunk)
            return os.path.getsize(dest)
        except Exception as e:
            if t == tries - 1:
                raise
            time.sleep(2 + t)

def upload_one(args):
    lang, b, item, access, secret = args
    bid = b["id"]
    name = "%s-%s.pdf" % (bid, slug(b.get("url", "").rsplit("/", 1)[-1]))
    tmp = "/tmp/ia_%s_%s.pdf" % (lang, bid)
    try:
        size = download("%s/book_file/%s.pdf" % (BASE, bid), tmp)
    except Exception as e:
        return (bid, {"status": "download_failed", "err": str(e)[:120]}, 0)
    meta = {"title": "Islamic Message - %s books" % lang, "mediatype": "texts",
            "collection": "opensource", "creator": "islammessage.org", "language": lang,
            "description": "Books mirrored from islammessage.org with the owner's permission."}
    status, body = ia.put_file(item, tmp, name, meta, access, secret)
    ok = (status == 200)
    rec = {"status": "ok" if ok else "upload_failed", "file": name, "size": size,
           "url": "https://archive.org/download/%s/%s" % (item, name) if ok else None,
           "at": int(time.time())}
    if not ok:
        rec["err"] = str(body)[:160]
    try: os.remove(tmp)
    except OSError: pass
    return (bid, rec, size)

def main_parallel():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", required=True)
    ap.add_argument("--budget", type=int, default=90)
    ap.add_argument("--limit", type=int, default=12)
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args()
    start = time.time()
    inv = load_inv(a.lang)
    books = inv.get("books", {}).get("items", [])
    st = load_state(a.lang)
    item = "islamic1sites-books-%s" % a.lang
    access, secret = ia.load_keys()
    todo = [b for b in books if st.get(b["id"], {}).get("status") != "ok"][:a.limit]
    if not todo:
        print("nothing to do")
        return
    import concurrent.futures
    done = 0
    with concurrent.futures.ThreadPoolExecutor(a.workers) as ex:
        futs = {ex.submit(upload_one, (a.lang, b, item, access, secret)): b for b in todo}
        for f in concurrent.futures.as_completed(futs):
            if time.time() - start > a.budget:
                break
            try:
                bid, rec, size = f.result()
            except Exception as e:
                print("ERR", str(e)[:100], flush=True); continue
            st = load_state(a.lang)
            st[bid] = rec
            save_state(a.lang, st)
            done += 1
            print("%s %s %.1fMB" % (rec["status"], bid, (size or 0) / 1e6), flush=True)
    ok = sum(1 for v in load_state(a.lang).values() if v.get("status") == "ok")
    print("books_%s: ok=%d/%d this_run=%d elapsed=%.0fs" % (a.lang, ok, len(books), done, time.time() - start))

if __name__ == "__main__":
    main_parallel()
