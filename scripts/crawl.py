#!/usr/bin/env python3
"""Inventory + mirror crawler for islammessage.org"""
import sys, re, os, json, gzip, time, threading, urllib.request, urllib.error, concurrent.futures, hashlib

ROOT='/workspace/islam1sites'
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
BASE="https://islammessage.org"
LANGS=['en','fr','sp','af','as','eu','de','ru','it','pt','zh','jp','ro','ph','id','pl','sq','am','bs','bg','da','nl','fi','el','ha','hi','ko','nr','sw','sv','th','tr','la']
TYPE_OF={'books':'book','articles':'article','questions':'question','centers':'center','voice_lists':'voice_list',
         'video_lists':'video_list','photo_albums':'photo_album','tv_channels':'tv_channel','friend-sites':'friend-site',
         'reciters/audio':'reciter','reciters/video':'reciter'}
LISTINGS=list(TYPE_OF)
lock=threading.Lock()

def fetch(path, tries=3, timeout=45):
    url = path if path.startswith('http') else BASE+path
    for t in range(tries):
        try:
            req=urllib.request.Request(url, headers={'User-Agent':UA,'Accept':'text/html,*/*','Accept-Encoding':'gzip','Accept-Language':'en'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data=r.read()
                if r.headers.get('Content-Encoding')=='gzip':
                    data=gzip.decompress(data)
                return data
        except urllib.error.HTTPError as e:
            if e.code==429: time.sleep(3*(t+1)); continue
            if e.code>=500: time.sleep(1+t); continue
            return None
        except Exception:
            time.sleep(1+t)
    return None

def text(path, **kw):
    d=fetch(path,**kw)
    return None if d is None else d.decode('utf-8','replace')

def nxt(html):
    m=re.search(r'<a rel="next" class="next" href="([^"]+)"', html)
    return m.group(1).replace('&amp;','&') if m else None

def parse_items(html, lang, typ):
    cut=html.find('siderbar_categories recent_news')
    if cut<0: cut=html.find('sidebar-widget')
    main=html[:cut] if cut>0 else html
    out={}
    for m in re.finditer(r'/[a-z]{2}/%s/(\d+)(?:/([^"\'#?]*))?'%typ, main):
        iid=m.group(1)
        if iid not in out:
            out[iid]={'id':iid,'url':'/%s/%s/%s'%(lang,typ,iid)+('/'+m.group(2) if m.group(2) else '')}
    return out

def crawl_listing(lang, lst):
    typ=TYPE_OF[lst]; url='/%s/%s'%(lang,lst); pages=0; items={}
    while url and pages<1200:
        h=text(url); pages+=1
        if not h: break
        got=parse_items(h,lang,typ)
        new=0
        for k,v in got.items():
            if k not in items: items[k]=v; new+=1
        if pages==1 and not got: break
        if pages>1 and new==0: break
        url=nxt(h)
    return {'pages':pages,'type':typ,'items':list(items.values())}

def do_lang(lang):
    out={}
    for lst in LISTINGS:
        try:
            r=crawl_listing(lang,lst)
        except Exception as e:
            r={'pages':-1,'type':TYPE_OF[lst],'items':[],'error':str(e)}
        out[lst]=r
        print('%s %-14s pages=%3d items=%d'%(lang,lst,r['pages'],len(r['items'])), flush=True)
    with lock:
        json.dump(out, open('%s/inventory/%s.json'%(ROOT,lang),'w'), ensure_ascii=False)
    print('== DONE %s total=%d'%(lang,sum(len(v['items']) for v in out.values())), flush=True)

if __name__=='__main__':
    langs=sys.argv[1:] or LANGS
    todo=[l for l in langs if not os.path.exists('%s/inventory/%s.json'%(ROOT,l))]
    print('to crawl:', todo, flush=True)
    with concurrent.futures.ThreadPoolExecutor(10) as ex:
        list(ex.map(do_lang, todo))
    print('ALL DONE', flush=True)
