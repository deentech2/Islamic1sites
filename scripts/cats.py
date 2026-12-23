#!/usr/bin/env python3
"""Map every item id to its source category by walking the source listing pages."""
import re, json, sys, os, time, urllib.request, concurrent.futures

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/122 Safari/537.36"}
BASE = "https://www.islammessage.org"
OUT = "/workspace/islam1sites/data/{lang}/cats.json"

def fetch(url):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25)
        return r.read().decode("utf-8", "replace")
    except Exception:
        return ""

def listing(lang, kind, cat, page):
    url = "%s/%s/%s?category_id=%d&page=%d" % (BASE, lang, kind, cat, page)
    html = fetch(url)
    if not html:
        return cat, page, [], None
    ids = re.findall(r"/%s/%s/(\d+)" % (lang, kind[:-1] if kind.endswith("s") else kind), html)
    # category label from the filter list
    label = None
    m = re.search(r"category_id=%d[^>]*>\s*([^<]{2,40})" % cat, html)
    if m:
        label = m.group(1).strip()
    return cat, page, list(dict.fromkeys(ids)), label

def main():
    lang = sys.argv[1] if len(sys.argv) > 1 else "en"
    budget = int(sys.argv[2]) if len(sys.argv) > 2 else 150
    kinds = ["articles", "books", "questions"]
    t0 = time.time()
    out = {"article": {}, "book": {}, "question": {}}
    os.makedirs(os.path.dirname(OUT.format(lang=lang)), exist_ok=True)
    path = OUT.format(lang=lang)
    if os.path.exists(path):
        try:
            out = json.load(open(path))
        except Exception:
            pass
    jobs = []
    for kind in kinds:
        singular = {"articles": "article", "books": "book", "questions": "question"}[kind]
        for cat in range(1, 31):
            for page in range(1, 400):
                jobs.append((kind, singular, cat, page))
    # walk in category order, stop a category once a page yields nothing
    by_cat = {}
    for kind, singular, cat, page in jobs:
        by_cat.setdefault((kind, singular, cat), []).append(page)

    done_path = path.replace(".json", "_done.json")
    done = set()
    if os.path.exists(done_path):
        try:
            done = set(json.load(open(done_path)))
        except Exception:
            done = set()

    def run_cat(key):
        kind, singular, cat = key
        if "%s:%d" % (kind, cat) in done:
            return key, 0
        got = 0
        label = None
        for page in by_cat[key]:
            if time.time() - t0 > budget:
                break
            _, _, ids, lab = listing(lang, kind, cat, page)
            if lab:
                label = lab
            if not ids:
                break
            for i in ids:
                out[singular].setdefault(i, label or ("Category %d" % cat))
            got += len(ids)
            if len(ids) < 10:
                break
        done.add("%s:%d" % (kind, cat))
        return key, got

    with concurrent.futures.ThreadPoolExecutor(12) as ex:
        for key, got in ex.map(run_cat, list(by_cat.keys())):
            if got:
                pass
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(sorted(done), open(done_path, "w"))
    print(json.dumps({"lang": lang,
                      "article": len(out["article"]), "book": len(out["book"]),
                      "question": len(out["question"]),
                      "seconds": round(time.time() - t0, 1)}))

if __name__ == "__main__":
    main()
