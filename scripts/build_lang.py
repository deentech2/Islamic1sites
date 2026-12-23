#!/usr/bin/env python3
"""One-pass builder for a content language: pages/<lang>/<type>/*.html -> site/data/<lang>/.
Parallel reads, no per-item files. Usage: python3 build_lang.py --lang fr [--types article,book,question]
"""
import os, re, json, argparse, concurrent.futures as cf
from content_build import parse
from pack import slim
from relevel import level, dedupe

ROOT = "/workspace/islam1sites"


def SAFE(txt, n=170):
    """Excerpt that never cuts an HTML entity in half."""
    cut = re.sub(r'\s+', ' ', txt or '')[:n]
    return re.sub(r'&[a-zA-Z#0-9]*$', '', cut).strip()



def one(args):
    path, typ, slug = args
    try:
        rec = parse(path, typ)
    except Exception:
        return None
    rec["slug"] = slug
    if not rec.get("title"):
        return None
    txt = rec.get("text", "")
    if typ != "book" and len(txt) < 40:
        return None
    if typ == "book" and not rec.get("pdf"):
        return None
    rec["body"] = slim(rec.get("body", ""))
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", default="en")
    ap.add_argument("--types", default="article,book,question")
    ap.add_argument("--chunk", type=int, default=200)
    a = ap.parse_args()
    src = os.path.join(ROOT, "pages", a.lang)
    dst = os.path.join(ROOT, "site", "data", a.lang)
    cats = {}
    cp = os.path.join(ROOT, "data", a.lang, "cats.json")
    if os.path.exists(cp):
        try:
            cats = json.load(open(cp, encoding="utf-8"))
        except Exception:
            cats = {}
    summary = {}
    for typ in [t.strip() for t in a.types.split(",") if t.strip()]:
        d = os.path.join(src, typ)
        if not os.path.isdir(d):
            continue
        jobs = []
        for fn in os.listdir(d):
            if fn.endswith(".html"):
                jobs.append((os.path.join(d, fn), typ, fn[:-5]))
        recs = []
        with cf.ThreadPoolExecutor(max_workers=24) as ex:
            for r in ex.map(one, jobs):
                if r:
                    recs.append(r)
        recs = dedupe(recs, typ)
        cmap = cats.get(typ, {}) or {}
        seen = set()
        uniq = []
        for r in recs:
            if r["id"] in seen:
                continue
            seen.add(r["id"])
            r["c"] = cmap.get(str(r["id"]), "")
            r["lvl"], r["_len"] = level(r.get("title", ""), r.get("body", ""))
            uniq.append(r)
        uniq.sort(key=lambda r: (r["lvl"], r["_len"], (r.get("title") or "").lower()))
        dd = os.path.join(dst, typ)
        os.makedirs(dd, exist_ok=True)
        for old in os.listdir(dd):
            os.remove(os.path.join(dd, old))
        idx, n, idmap = [], 0, {}
        for i in range(0, len(uniq), a.chunk):
            part = uniq[i:i + a.chunk]
            for r in part:
                r.pop("_len", None)
                r.pop("text", None)
                r.pop("excerpt", None)
            json.dump(part, open(os.path.join(dd, "%03d.json" % n), "w", encoding="utf-8"), ensure_ascii=False)
            for r in part:
                idmap[r["id"]] = n
                txt = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', r.get("body") or ""))
                idx.append({"i": r["id"], "n": r.get("title", ""), "d": r.get("date", ""),
                            "x": SAFE(txt), "c": r["c"], "lvl": r["lvl"]})
            n += 1
        json.dump(idmap, open(os.path.join(dd, "map.json"), "w", encoding="utf-8"), ensure_ascii=False)
        json.dump(idx, open(os.path.join(dd, "index.json"), "w", encoding="utf-8"), ensure_ascii=False)
        summary[typ] = {"items": len(uniq), "chunks": n,
                        "mb": round(sum(os.path.getsize(os.path.join(dd, f)) for f in os.listdir(dd)) / 1e6, 1)}
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
