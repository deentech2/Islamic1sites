import re, urllib.request, os
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
fams = {
 "Inter":"Inter:wght@400;500;600;700",
 "NotoKufiArabic":"Noto+Kufi+Arabic:wght@400;500;700",
 "NotoNaskhArabic":"Noto+Naskh+Arabic:wght@400;600",
 "Amiri":"Amiri:ital,wght@0,400;0,700;1,400",
 "Cormorant":"Cormorant+Garamond:wght@400;500;600",
}
css_out=[]
for name,q in fams.items():
    url="https://fonts.googleapis.com/css2?family=%s&display=swap"%q
    req=urllib.request.Request(url, headers={'User-Agent':UA})
    css=urllib.request.urlopen(req, timeout=30).read().decode('utf-8')
    blocks=re.split(r'/\*\s*([a-z0-9\-\[\] ]+)\s*\*/', css)
    # blocks: ['', subset, block, subset, block...]
    for i in range(1,len(blocks),2):
        subset=blocks[i].strip(); block=blocks[i+1]
        m=re.search(r"font-family:\s*'([^']+)'", block); fam=m.group(1)
        w=re.search(r'font-weight:\s*(\d+)', block); weight=w.group(1) if w else '400'
        st=re.search(r'font-style:\s*(\w+)', block); style=st.group(1) if st else 'normal'
        u=re.search(r'url\((https://[^)]+)\)', block)
        if not u: continue
        if subset not in ('latin','arabic','latin-ext'): continue
        fn="%s-%s-%s-%s.woff2"%(name,weight,style,subset)
        if not os.path.exists(fn):
            urllib.request.urlretrieve(u.group(1), fn)
        ur=re.search(r'unicode-range:\s*([^;]+);', block)
        css_out.append("@font-face{font-family:'%s';font-style:%s;font-weight:%s;font-display:swap;src:url('assets/fonts/%s') format('woff2');%s}"%(fam,style,weight,fn, ("unicode-range:%s;"%ur.group(1)) if ur else ""))
open('fonts.css','w').write("\n".join(css_out)+"\n")
print(len(css_out),'faces'); print(os.listdir('.'))
