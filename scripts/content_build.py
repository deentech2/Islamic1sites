#!/usr/bin/env python3
"""Parse mirrored source pages into site data shards.

Usage: python3 content_build.py --lang en [--limit N] [--budget SECONDS] [--types article,book,question]
Writes site/data/<lang>/<type>.json and site/data/<lang>/index.json
"""
import os, re, json, html, sys, time, argparse

ROOT = "/workspace/islam1sites"
OUT = os.path.join(ROOT, "site", "data")

def find_block(s, open_idx):
    depth = 0
    for m in re.finditer(r'<(/?)div\b[^>]*>', s[open_idx:]):
        if m.group(1) == '':
            depth += 1
        else:
            depth -= 1
            if depth == 0:
                return s[open_idx: open_idx + m.end()]
    return ""

def text_of(h):
    h = re.sub(r'(?is)<(script|style).*?</\1>', '', h)
    t = re.sub(r'(?s)<[^>]+>', ' ', h)
    t = html.unescape(t)
    return re.sub(r'\s+', ' ', t).strip()

def clean_body(h):
    h = re.sub(r'(?is)<(script|style|form|iframe|noscript|input|button).*?</\1>', '', h)
    h = re.sub(r'(?is)<figure.*?</figure>', '', h)
    h = re.sub(r'(?is)<ul class="kode_meta.*?</ul>', '', h)
    h = re.sub(r'(?is)<div class="kode_blog_detail_text".*?</div>', '', h)
    h = re.sub(r'(?is)<div class="siderbar_categories.*?</div>\s*</div>', '', h)
    h = re.sub(r'(?is)<div class="kode_search.*?</form>\s*</div>', '', h)
    h = re.sub(r'\s(on\w+)="[^"]*"', '', h)
    h = re.sub(r'(?is)<(div|span)[^>]*>\s*</\1>', '', h)
    return h.strip()

def parse(path, typ):
    s = open(path, encoding='utf-8', errors='replace').read()
    out = {"id": os.path.basename(path).rsplit('.', 1)[0], "type": typ}
    m = re.search(r'<meta property="og:title" content="([^"]*)"', s)
    if m:
        out["title"] = html.unescape(m.group(1)).strip()
    i = s.find('<div class="kode_blog_detail_des">')
    if i >= 0:
        blk = find_block(s, i)
        h3 = re.search(r'<h3[^>]*>(.*?)</h3>', blk, re.S)
        if h3:
            out["title"] = text_of(h3.group(1))
        d = re.search(r'fa-clock-o"></i>\s*([^<]+)', blk)
        if d:
            out["date"] = d.group(1).strip()
        img = re.search(r'<img src="(/object_image/[^"]+)"', blk)
        if img:
            out["image"] = html.unescape(img.group(1))
        out["body"] = clean_body(blk)
    else:
        b = re.search(r'<div class="sab_banner_text">.*?</div>\s*</div>', s, re.S)
        if b:
            h2 = re.search(r'<h2[^>]*>(.*?)</h2>', b.group(0), re.S)
            if h2:
                out["title"] = text_of(h2.group(1))
        j = s.find('<div class="kode_blog_madium_wrap"')
        if j >= 0:
            out["body"] = clean_body(find_block(s, j))
    pdf = re.search(r'href="(/book_file/[^"]+)"', s)
    if pdf:
        out["pdf"] = html.unescape(pdf.group(1))
    body = out.get("body", "")
    out["text"] = text_of(body)
    if len(out["text"]) > 20000:
        out["text"] = out["text"][:20000]
    if not out.get("title"):
        out["title"] = ""
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", default="en")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--budget", type=int, default=300)
    ap.add_argument("--types", default="article,book,question")
    a = ap.parse_args()
    types = [t.strip() for t in a.types.split(",") if t.strip()]
    inv_path = os.path.join(ROOT, "inventory", a.lang + ".json")
    items = []
    if os.path.exists(inv_path):
        inv = json.load(open(inv_path))
        for key, val in inv.items():
            for it in val.get("items", []):
                if it.get("type") in types:
                    items.append(it)
    if not items:
        for t in types:
            d = os.path.join(ROOT, "pages", a.lang, t)
            if os.path.isdir(d):
                for fn in sorted(os.listdir(d)):
                    if fn.endswith(".html"):
                        items.append({"id": fn[:-5], "type": t})
    if a.limit:
        items = items[:a.limit]
    t0 = time.time()
    by_type = {t: [] for t in types}
    donedir = os.path.join(ROOT, "data", a.lang)
    known = {}
    for t in types:
        d = os.path.join(donedir, t)
        known[t] = set(os.listdir(d)) if os.path.isdir(d) else set()
    done = 0
    for it in items:
        if time.time() - t0 > a.budget:
            break
        if (str(it["id"]) + ".json") in known.get(it["type"], set()):
            continue
        p = os.path.join(ROOT, "pages", a.lang, it["type"], str(it["id"]) + ".html")
        if not os.path.exists(p):
            continue
        try:
            rec = parse(p, it["type"])
        except Exception:
            continue
        rec["slug"] = it.get("url", "").rstrip("/").split("/")[-1]
        if not rec.get("title"):
            continue
        if it["type"] != "book" and len(rec.get("text", "")) < 40:
            continue
        if it["type"] == "book" and not rec.get("pdf"):
            continue
        rec["excerpt"] = rec["text"][:180]
        by_type[it["type"]].append(rec)
        done += 1
    outdir = os.path.join(ROOT, "data", a.lang)
    for t in types:
        os.makedirs(os.path.join(outdir, t), exist_ok=True)
    written = 0
    for t, recs in by_type.items():
        for r in recs:
            fp = os.path.join(outdir, t, str(r["id"]) + ".json")
            if os.path.exists(fp):
                continue
            json.dump(r, open(fp, 'w', encoding='utf-8'), ensure_ascii=False)
            written += 1
    print(json.dumps({"lang": a.lang, "parsed": done, "written": written,
                      "counts": {t: len(v) for t, v in by_type.items()},
                      "seconds": round(time.time() - t0, 1)}))

if __name__ == "__main__":
    main()
