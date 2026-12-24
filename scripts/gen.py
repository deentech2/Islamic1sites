#!/usr/bin/env python3
"""Generate the remaining shell pages with a shared header/footer."""
import os, json, re
OUT = "/workspace/islam1sites/site"

THEME_SNIPPET = """<script>/* set theme and interface language before first paint */
(function(){try{var p=new URLSearchParams(location.search).get("theme");
var t=p||localStorage.getItem("im-theme")||"light";
document.documentElement.setAttribute("data-theme",t);
var q=new URLSearchParams(location.search).get("ui");
if(q){localStorage.setItem("im-ui-lang",q);}
var ul=localStorage.getItem("im-ui-lang");
if(!ul){var n=(navigator.language||"en").slice(0,2).toLowerCase();ul=(n==="ar")?"ar":"en";}
if(ul==="ar"){document.documentElement.setAttribute("lang","ar");document.documentElement.setAttribute("dir","rtl");document.documentElement.setAttribute("data-i18n-pending","");}
var CR=__IM_READY__;window.IM_LANG_READY=CR;
var seg=(location.pathname.split("/")[1]||"").toLowerCase();
if(CR.indexOf(seg)>=0){localStorage.setItem("im-content-lang",seg);}
else if(seg===""&&!localStorage.getItem("im-content-lang")&&!sessionStorage.getItem("im-lang-auto")){
var nm={es:"sp",ja:"jp",fil:"ph",tl:"ph",in:"id",iw:"he",zh:"zh",pt:"pt",no:"nr",tn:"nr",sr:"bs",hr:"bs",ms:"id",fa:"",ur:""};
var nl=(navigator.language||"").slice(0,2).toLowerCase();
var c=nm.hasOwnProperty(nl)?nm[nl]:nl;
if(c&&c!=="en"&&c!=="ar"&&CR.indexOf(c)>=0){try{sessionStorage.setItem("im-lang-auto","1");}catch(e2){}location.replace("/"+c+"/");}
}
}catch(e){}})();
</script>"""

MARK = '<span class="brand__mark" aria-hidden="true"><svg viewBox="0 0 40 40" role="presentation"><circle cx="20" cy="20" r="19" fill="currentColor" opacity=".1"/><text x="20" y="27.5" text-anchor="middle" font-family="Cormorant, Georgia, serif" font-size="19" font-weight="600" fill="currentColor">IM</text></svg></span>'

LANGS = [("en","English","English"),("fr","French","Français"),("sp","Spanish","Español"),("de","German","Deutsch"),
 ("ru","Russian","Русский"),("pt","Portuguese","Português"),("it","Italian","Italiano"),("nl","Dutch","Nederlands"),
 ("sv","Swedish","Svenska"),("da","Danish","Dansk"),("fi","Finnish","Suomi"),("el","Greek","Ελληνικά"),
 ("pl","Polish","Polski"),("ro","Romanian","Română"),("sq","Albanian","Shqip"),("bs","Bosnian","Bosanski"),
 ("bg","Bulgarian","Български"),("tr","Turkish","Türkçe"),("sw","Swahili","Kiswahili"),("ha","Hausa","Hausa"),
 ("am","Amharic","አማርኛ"),("af","Afrikaans","Afrikaans"),("id","Indonesian","Bahasa Indonesia"),("ph","Filipino","Tagalog"),
 ("hi","Hindi","हिन्दी"),("th","Thai","ไทย"),("zh","Chinese","中文"),("jp","Japanese","日本語"),("ko","Korean","한국어"),
 ("as","Asian languages","Multi"),("eu","European languages","Multi"),("nr","Tswana","Setswana"),("la","Tswana","Setswana")]

def head(title, desc, active, body_attrs=""):
    nav = [("index.html","Home","home"),("articles.html","Articles","articles"),("books.html","Books","books"),
           ("qa.html","Q&amp;A","qa"),("quran.html","Qur'an","quran")]
    navhtml = "\n".join(
        '      <a class="nav__link" href="%s"%s>%s</a>' % (h, ' aria-current="page"' if k==active else '', t)
        for h,t,k in nav)
    return f'''<!doctype html>
<html lang="__IMLANG__" dir="ltr" data-im-lang="__IMLANG__">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Islamic Message">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://islammessage1.pages.dev/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="https://islammessage1.pages.dev/assets/og.png">
<meta name="theme-color" content="#14432f">
<meta name="color-scheme" content="light dark">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
<link rel="icon" href="/assets/icons/favicon-32.png" sizes="32x32">
<meta name="application-name" content="Islamic Message">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Islamic Message">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="mobile-web-app-capable" content="yes">
<link rel="stylesheet" href="assets/fonts/fonts.css">
<link rel="stylesheet" href="assets/style.css">
<link rel="stylesheet" href="assets/covers.css">
{THEME_SNIPPET}
</head>
<body {body_attrs}>
<div class="sheet" data-menu role="dialog" aria-modal="true" aria-label="Menu">
  <div class="sheet__scrim" data-menu-close></div>
  <div class="sheet__panel menu-panel">
    <div class="sheet__head"><h2>Menu</h2><button class="icon-btn" data-menu-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
    <nav class="menu-nav" aria-label="Sections">
      <a class="nav__link" href="index.html">Home</a>
      <a class="nav__link" href="articles.html">Articles</a>
      <a class="nav__link" href="books.html">Books</a>
      <a class="nav__link" href="qa.html">Questions &amp; answers</a>
      <a class="nav__link" href="search.html">Search everything</a>
    </nav>
    <button class="btn btn--ghost" data-lang-open style="width:100%;justify-content:center;margin-top:.5rem">Language settings</button>
  </div>
</div>


<header class="header">
  <div class="container header__inner">
    <a class="brand" href="index.html">
      {MARK}
      <span><span class="brand__name">Islamic Message</span><span class="brand__sub">Knowledge · Clarity · Invitation</span></span>
    </a>
    <nav class="nav" aria-label="Main">
{navhtml}
    </nav>
    <div class="header__tools">
      <button class="radio radio-btn" data-radio aria-pressed="false" aria-label="Qur'an radio: play" title="Qur'an radio">
        <span class="radio__bars" aria-hidden="true"><i></i><i></i><i></i></span>
        <svg class="radio__ico radio__ico--off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18 6a8.5 8.5 0 0 1 0 12"/></svg>
        <svg class="radio__ico radio__ico--muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/></svg>
        <span class="radio__label">Qur'an radio</span>
      </button>
      <button class="icon-btn menu-btn" data-menu-open aria-label="Menu" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <a class="icon-btn" href="search.html" aria-label="Search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg></a>
      <button class="lang-btn" data-lang-open aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z"/></svg>English</button>
      <button class="icon-btn" data-theme-toggle aria-pressed="false" aria-label="Switch to dark mode"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z"/></svg></button>
    </div>
  </div>
</header>
<audio id="quran-radio" preload="none" playsinline aria-hidden="true"></audio>
<div class="radio-toast" data-radio-toast role="status" aria-live="polite" hidden></div>
'''

def langhref(code):
    """English lives at the site root; every other language has its own folder."""
    return "/" if code == "en" else "/%s/" % code


def foot():
    langs = "".join('\n          <li><a href="%s">%s</a></li>' % (langhref(c), n) for c,n,_ in LANGS[:3])
    langcells = ""
    for c,n,native in LANGS:
        cur = ' aria-current="true"' if c == "en" else ""
        langcells += '      <a href="%s" data-lang="%s"%s><span>%s</span><span class="native">%s</span></a>\n' % (langhref(c), c, cur, n, native)
    return f'''
<footer class="footer">
  <div class="container">
    <div class="footer__grid">
      <div>
        <a class="brand" href="index.html" style="margin-bottom:.75rem">{MARK}<span class="brand__name">Islamic Message</span></a>
        <p class="muted" style="font-size:.9rem;max-width:34ch">An introduction to Islam for anyone who wants to understand it — in their own language, without an account.</p>
      </div>
      <div><h4>Learn</h4><ul>
        <li><a href="articles.html">Articles</a></li><li><a href="books.html">Books</a></li>
        <li><a href="qa.html">Questions &amp; answers</a></li><li><a href="article.html">How to become a Muslim</a></li></ul></div>
      <div><h4>Explore</h4><ul>
        <li><a href="quran.html">Qur'an &amp; recitations</a></li><li><a href="audio.html">Audio &amp; video</a></li>
        <li><a href="centres.html">Islamic centres</a></li><li><a href="gallery.html">Gallery</a></li></ul></div>
      <div><h4>Languages</h4><ul>{langs}
        <li><a href="#" data-lang-open>All 33 →</a></li></ul></div>
    </div>
    <div class="footer__bottom">
      <span>© 2026 Islamic Message. Qur'an translation: Marmaduke Pickthall (1930), public domain.</span>
      <span>Content imported from the original library, in 33 languages.</span>
    </div>
  </div>
</footer>

<div class="sheet" data-lang-sheet role="dialog" aria-modal="true" aria-label="Choose a language">
  <div class="sheet__scrim"></div>
  <div class="sheet__panel">
    <div class="sheet__head">
            <h2>Language settings</h2>
      <button class="icon-btn" data-lang-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    </div>
        <section class="lang-sec">
      <h3 class="lang-sec__title">Site language</h3>
      <p class="muted lang-sec__note">Menus, buttons and labels. Choosing Arabic also flips the layout right to left.</p>
      <div class="ui-lang-row" data-ui-langs>
        <button class="ui-lang" type="button" data-ui-lang="en" aria-pressed="true">English</button>
        <button class="ui-lang" type="button" data-ui-lang="ar" aria-pressed="false" lang="ar">العربية</button>
      </div>
    </section>
    <section class="lang-sec">
      <h3 class="lang-sec__title">Content language</h3>
      <p class="muted lang-sec__note">Articles, books and questions. Every language is a complete site, not a machine translation. English is the default.</p>
    </section>
    <div class="lang-grid" data-content-langs>
    <div class="lang-grid" data-content-langs>
{langcells}    </div>
  </div>
</div>


<script src="assets/content.js" defer></script>
<script src="assets/app.js"></script>
<script src="assets/router.js" defer></script>
<script src="assets/sections.js" defer></script>
</body>
</html>
'''

# ---------------------------------------------------------------- articles list
articles = head("Articles — Islamic Message", "Articles on belief, the Prophet, the Qur'an and practice.", "articles")
articles += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <span class="eyebrow">Library</span>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin-top:.5rem">Articles</h1>
    <p class="lede" style="margin-top:.75rem">Short, readable pieces grouped by subject. Every article is a page of its own, with reading tools built in.</p>
    <div class="filters" style="margin-top:1.5rem">
      <button class="chip" aria-pressed="true">All</button>
      <button class="chip" aria-pressed="false">Beliefs</button>
      <button class="chip" aria-pressed="false">The Qur'an</button>
      <button class="chip" aria-pressed="false">The Prophet</button>
      <button class="chip" aria-pressed="false">New Muslim</button>
      <button class="chip" aria-pressed="false">Comparative religion</button>
      <button class="chip" aria-pressed="false">Family</button>
      <button class="chip" aria-pressed="false">The Hereafter</button>
    </div>
    <div class="grid grid--3">
'''
cards = [
 ("Beliefs","Who is God in Islam?","The name Allah, the meaning of tawhid, and why Islam rejects both idols and intermediaries.","#0f5132","#06281c"),
 ("The Prophet","Muhammad, the final messenger","His life before and after revelation, and why his character is part of the evidence.","#14684a","#0a3a28"),
 ("The Qur'an","How the Qur'an was preserved","Oral and written transmission, the manuscripts, and what \u201cunchanged\u201d actually means.","#b8933a","#7d611c"),
 ("New Muslim","How to become a Muslim","The testimony, what it commits you to, and the first week after it.","#0f5132","#06281c"),
 ("Comparative religion","What Muslims believe about Jesus","A prophet of God, born of Mary — and why that is not the same as God incarnate.","#14684a","#0a3a28"),
 ("Family","Marriage and family in Islam","Rights, responsibilities, and the parts that are often misreported.","#b8933a","#7d611c"),
 ("The Hereafter","What happens after death?","The grave, the resurrection, and the language the Qur'an uses for both.","#0f5132","#06281c"),
 ("Practice","A beginner's guide to the five prayers","Times, movements, words, and how to start with one prayer a day.","#14684a","#0a3a28"),
 ("Beliefs","Why does God allow suffering?","Testing, mercy, and the difference between pain and punishment.","#b8933a","#7d611c"),
]
for i,(tag,title,text,c1,c2) in enumerate(cards):
    articles += f'''      <article class="card" data-no-i18n>
        <div class="thumb"><svg viewBox="0 0 400 225" aria-hidden="true"><defs><linearGradient id="a{i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs><rect width="400" height="225" fill="url(#a{i})"/><g transform="translate(200 112)" fill="none" stroke="#ffffff" stroke-opacity=".30"><rect x="-44" y="-44" width="88" height="88" stroke-width="1.2"/><rect x="-44" y="-44" width="88" height="88" stroke-width="1.2" transform="rotate(45)"/><circle r="70" stroke-opacity=".18"/><circle r="96" stroke-opacity=".10"/><path d="M-200 0h120M80 0h120M0 -113v34M0 79v34" stroke-opacity=".16"/></g></svg></div>
        <div class="card__body">
          <span class="tag{' tag--gold' if i%3==2 else ''}">{tag}</span>
          <h3 class="card__title"><a href="article.html">{title}</a></h3>
          <p class="card__text">{text}</p>
        </div>
      </article>
'''
articles += '''    </div>
    <nav aria-label="Pagination" style="display:flex;gap:.5rem;justify-content:center;margin-top:2.5rem">
      <button class="chip" aria-pressed="true">1</button><button class="chip">2</button><button class="chip">3</button>
      <button class="chip">Next →</button>
    </nav>
  </div>
</section>
''' + foot()

# ---------------------------------------------------------------- article reader
article = head("How to become a Muslim — Islamic Message", "The testimony of faith, what it commits you to, and the first steps after it.", "articles",
               'data-article-id="how-to-become-a-muslim"')
article += '''
<div class="progress"><div class="progress__bar" data-progress></div></div>

<main class="reader">
  <div class="container">
    <div class="container--narrow" style="padding-inline:0">
      <div class="reader__head">
        <span class="tag reader__cat">Article</span>
        <h1>&nbsp;</h1>
        <div class="reader__meta"></div>
      </div>

      <div class="toolbar" role="toolbar" aria-label="Reading tools">
        <div class="toolbar__group">
          <button class="tool-btn tool-btn--icon" data-font="down" aria-label="Decrease text size"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg></button>
          <button class="tool-btn tool-btn--icon" data-font="up" aria-label="Increase text size"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg></button>
        </div>
        <span class="muted" data-font-size style="font-size:.72rem;min-width:34px;text-align:center">17px</span>
        <div class="toolbar__sep"></div>
        <button class="tool-btn" data-fav aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 3 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.9 9.1 9Z"/></svg><span data-fav-label>Save</span></button>
        <button class="tool-btn" data-copy-link><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/></svg><span>Copy</span></button>
        <button class="tool-btn" data-share><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg><span>Share</span></button>
        <button class="tool-btn" data-print><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/></svg><span>Print</span></button>
        <div class="toolbar__sep"></div>
        <button class="tool-btn tool-btn--icon" data-theme-toggle aria-label="Toggle dark mode"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z"/></svg></button>
      </div>

      <div class="resume" data-resume hidden>
        <span>You left this article part-way through — <strong data-resume-label></strong>.</span>
        <span class="resume__actions">
          <button class="btn btn--sm btn--primary" data-resume-go>Continue from here</button>
          <button class="btn btn--sm btn--ghost" data-resume-restart>Start over</button>
        </span>
      </div>

      <div class="prose" data-prose data-no-i18n>
        <p class="muted">Loading the article…</p>
      </div>

      <div class="reader__foot">
        <span class="muted" style="font-size:.9rem">Published in 33 languages · no account needed</span>
        <span style="display:flex;gap:.5rem">
          <button class="btn btn--sm btn--ghost" data-share>Share</button>
          <a class="btn btn--sm btn--primary" href="article.html">Next: the five prayers →</a>
        </span>
      </div>
    </div>
  </div>
</main>
''' + foot()

# ---------------------------------------------------------------- books list
books = head("Books — Islamic Message", "The full library: Qur'an translations, hadith, history and introductory works.", "books")
titles = [
 ("The Meaning of the Glorious Qur'an","Marmaduke Pickthall","Qur'an translation","gold"),
 ("The Sayings of Muhammad","Abdullah al-Mamun al-Suhrawardy","Hadith",""),
 ("The Preaching of Islam","T. W. Arnold","History",""),
 ("A Short History of the Saracens","Syed Ameer Ali","History","gold"),
 ("The Qur'an: A New Translation","M. A. S. Abdel Haleem","Qur'an translation",""),
 ("Muhammad: A Biography of the Prophet","Karen Armstrong","Biography","gold"),
 ("The Sealed Nectar","Safi-ur-Rahman al-Mubarakpuri","Biography",""),
 ("Islam: Its Meaning and Message","Khurshid Ahmad","Introduction","gold"),
]
books += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <span class="eyebrow">Library</span>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin-top:.5rem">Books</h1>
    <p class="lede" style="margin-top:.75rem">Read online or download. Every book opens in the same reader, with the same tools.</p>
    <div class="searchbar" style="margin-top:1.5rem;max-width:520px">
      <input type="search" placeholder="Search the library…" aria-label="Search books">
    </div>
    <div class="grid grid--4" style="margin-top:2rem">
'''
for t,a,c,g in titles:
    books += f'''      <a class="book" href="book.html">
        <div class="book__cover{(' book__cover--gold') if g else ''}"><span>{t}</span></div>
        <div><div class="book__title">{t}</div><div class="book__author">{a} · {c}</div></div>
      </a>
'''
books += '''    </div>
  </div>
</section>
''' + foot()

# ---------------------------------------------------------------- book detail
book = head("The Meaning of the Glorious Qur'an — Islamic Message", "Read or download the translation by Marmaduke Pickthall.", "books")
book += '''
<section class="section section--tight" style="padding-top:2rem" data-book-detail>
  <div class="container">
    <div class="book-detail">
      <div class="book-detail__cover">
        <div class="book__cover" style="aspect-ratio:3/4.3" data-book-cover><span></span></div>
      </div>
      <div>
        <span class="tag tag--gold" data-book-tag>Book</span>
        <h1 data-book-title style="font-family:var(--font-display);font-size:var(--fs-2xl);margin-top:.75rem"></h1>
        <p class="muted" data-book-meta style="margin-top:.5rem"></p>
        <div data-book-desc style="margin-top:1.25rem;max-width:62ch"></div>
        <div style="display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.5rem">
          <a class="btn btn--primary" data-book-read target="_blank" rel="noopener" hidden>Read online</a>
          <a class="btn btn--gold" data-book-download download hidden>Download PDF</a>
          <button class="btn btn--ghost" data-fav aria-pressed="false"><span data-fav-label>Save</span></button>
        </div>
        <p class="muted" data-book-note style="margin-top:1rem;font-size:.85rem" hidden></p>
      </div>
    </div>
  </div>
</section>
''' + foot()

# ---------------------------------------------------------------- Q&A
qa = head("Questions &amp; answers — Islamic Message", "Direct answers to the questions people actually ask about Islam.", "qa")
qs = [
 ("Why does God allow suffering?","Beliefs"),
 ("What do Muslims believe about Jesus?","Comparative religion"),
 ("Do I have to change my name to become a Muslim?","New Muslim"),
 ("How does a new Muslim learn to pray?","Practice"),
 ("Is the Qur'an really unchanged?","The Qur'an"),
 ("What does Islam say about women?","Family"),
 ("Can I be a Muslim and keep my culture?","New Muslim"),
 ("What happens after death?","The Hereafter"),
 ("Why is pork forbidden?","Practice"),
 ("Who was Muhammad?","The Prophet"),
]
qa += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container container--narrow">
    <span class="eyebrow">Ask</span>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin-top:.5rem">Questions &amp; answers</h1>
    <p class="lede" style="margin-top:.75rem">Short, direct answers — written to be read in two minutes, with sources where sources matter.</p>
    <div class="qa-list" style="margin-top:2rem">
'''
for q,t in qs:
    qa += f'      <a class="qa-item" href="article.html"><span class="qa-item__mark">Q</span><span class="qa-item__q">{q}</span><span class="muted" style="font-size:.8rem">{t}</span><span class="qa-item__go">→</span></a>\n'
qa += '''    </div>
  </div>
</section>
''' + foot()

# ---------------------------------------------------------------- search
search = head("Search — Islamic Message", "Search articles, books, questions and the Qur'an.", "quran")
rows = [
 ("article","Who is God in Islam?","Article · Beliefs"),
 ("article","How the Qur'an was preserved","Article · The Qur'an"),
 ("article","How to become a Muslim","Article · New Muslim"),
 ("book","The Meaning of the Glorious Qur'an","Book · Marmaduke Pickthall"),
 ("book","The Sayings of Muhammad","Book · Hadith"),
 ("qa","What do Muslims believe about Jesus?","Question · Comparative religion"),
 ("qa","How does a new Muslim learn to pray?","Question · Practice"),
 ("quran","Surah Al-Fatihah — The Opening","Qur'an · 1:1-7"),
 ("quran","Surah Ar-Rahman — The Beneficent","Qur'an · 55:1-78"),
]
search += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container container--narrow">
    <span class="eyebrow">Search</span>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin-top:.5rem">Search everything</h1>
    <div class="searchbar" style="margin-top:1.5rem">
      <input type="search" placeholder="Try “mercy”, “prayer”, “Jesus”…" aria-label="Search" data-search-input>
      <button class="btn btn--primary">Search</button>
    </div>
    <div class="filters">
      <button class="chip" data-filter="all" aria-pressed="true">All</button>
      <button class="chip" data-filter="article" aria-pressed="false">Articles</button>
      <button class="chip" data-filter="book" aria-pressed="false">Books</button>
      <button class="chip" data-filter="qa" aria-pressed="false">Q&amp;A</button>
      <button class="chip" data-filter="quran" aria-pressed="false">Qur'an</button>
      <button class="chip" data-filter="audio" aria-pressed="false">Audio &amp; video</button>
    </div>
    <p class="muted" style="font-size:.85rem" data-search-count>9 results</p>
    <div style="margin-top:1rem">
'''
for typ,title,meta in rows:
    search += f'''      <a class="result" data-no-i18n href="article.html" data-result data-type="{typ}" data-title="{title}" data-text="{title} {meta}" style="display:block;text-decoration:none;color:inherit"><h3>{title}</h3><p>{meta}</p></a>
'''
search += '''    </div>
    <p class="muted" data-empty hidden style="padding:2rem 0">Nothing matches that search.</p>
  </div>
</section>
''' + foot()

centres = head("Islamic centres — Islamic Message", "Find a mosque or Islamic centre near you.", "sections")
centres += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <p class="kicker">Directory</p>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin:.5rem 0 1rem">Islamic centres</h1>
    <p class="lede" style="max-width:62ch;margin-bottom:2rem">A worldwide directory of mosques and Islamic centres, with addresses and contact details where the source lists them.</p>
    <div data-section="centers"></div>
  </div>
</section>
''' + foot()

audio = head("Audio — Islamic Message", "Listen to Qur'an recitation and lectures.", "sections")
audio += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <p class="kicker">Library</p>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin:.5rem 0 1rem">Audio</h1>
    <p class="lede" style="max-width:62ch;margin-bottom:2rem">Recitations and lectures from the site's audio library. Playback streams through this site.</p>
    <div data-section="audio"></div>
  </div>
</section>
''' + foot()

video = head("Video — Islamic Message", "Watch videos and series.", "sections")
video += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <p class="kicker">Library</p>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin:.5rem 0 1rem">Video</h1>
    <p class="lede" style="max-width:62ch;margin-bottom:2rem">Videos from the site's library, played from YouTube.</p>
    <div data-section="video"></div>
  </div>
</section>
''' + foot()

quran = head("Qur'an — Islamic Message", "Read the Qur'an, listen to recitation, and study it.", "quran")
quran += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <p class="kicker">The Qur'an</p>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin:.5rem 0 1rem">The Qur'an</h1>
    <p class="lede" style="max-width:62ch;margin-bottom:1.5rem">Translations, studies and recitation. The radio in the header plays recitation at any time; the list below plays a single surah or lecture.</p>
    <div data-section="quran"></div>
  </div>
</section>
''' + foot()

gallery = head("Gallery — Islamic Message", "Photographs from the Islamic Message library.", "gallery")
gallery += '''
<section class="section section--tight" style="padding-top:2rem">
  <div class="container">
    <p class="kicker">Gallery</p>
    <h1 style="font-family:var(--font-display);font-size:var(--fs-2xl);margin:.5rem 0 1rem">Gallery</h1>
    <p class="lede" style="max-width:62ch;margin-bottom:2rem">Photographs from the site's library. Open any picture for the full size.</p>
    <div data-section="gallery"></div>
  </div>
</section>
''' + foot()

def rd(path):
    return open(path, encoding="utf-8").read()


PAGES = [("articles.html",articles),("article.html",article),("books.html",books),
         ("book.html",book),("qa.html",qa),("search.html",search),
         ("centres.html",centres),("audio.html",audio),("video.html",video),
         ("quran.html",quran),("gallery.html",gallery)]

# which content languages actually have data built
READY = ["en"]
for code, _n, _x in LANGS:
    if code != "en" and os.path.exists(os.path.join(OUT, "data", code, "article", "index.json")):
        READY.append(code)

# translated <title> per language (keys come from site/i18n/<code>.json)
import html as _html
I18N = {}
for _c, _n, _x in LANGS:
    _p = os.path.join(OUT, "i18n", _c + ".json")
    if os.path.exists(_p):
        try:
            I18N[_c] = json.load(open(_p, encoding="utf-8")).get("text", {})
        except Exception:
            pass

def localize_title(content, code):
    t = I18N.get(code)
    if not t:
        return content
    def _sub(m):
        key = _html.unescape(m.group(1))
        return "<title>" + _html.escape(t.get(key, key), quote=False) + "</title>"
    content = re.sub(r"<title>(.*?)</title>", _sub, content, flags=re.S)
    def _sub2(m):
        key = _html.unescape(m.group(2))
        return m.group(1) + _html.escape(t.get(key, key), quote=True) + '"'
    content = re.sub(r'(<meta (?:property="og:title"|name="twitter:title") content=")([^"]*)"', _sub2, content)
    return content

# inject the ready list into every generated page
PAGES = [(n, c.replace("__IM_READY__", json.dumps(READY))) for n, c in PAGES]

for code, _n, _x in LANGS:
    d = OUT if code == "en" else os.path.join(OUT, code)
    os.makedirs(d, exist_ok=True)
    for name, content in PAGES:
        body = content.replace("__IMLANG__", code).replace('"assets/', '"/assets/')
        body = localize_title(body, code)
        open(os.path.join(d, name), "w", encoding="utf-8").write(body)
    print("wrote", code, len(PAGES), "pages")

# home page also lives in each language folder
idx = rd(os.path.join(OUT, "index.html"))
snip = THEME_SNIPPET.replace("__IM_READY__", json.dumps(READY))
m = re.search(r'<script>/\* set theme and interface language before first paint \*/.*?</script>', idx, re.S)
if m:
    idx = idx[:m.start()] + snip + idx[m.end():]
idx = idx.replace('"assets/', '"/assets/')
idx = idx.replace('href="/en/"', 'href="/" data-lang="en"')
idx = re.sub(r'<html lang="[a-z]*" dir="ltr"( data-im-lang="[a-z]*")?>',
             '<html lang="__IMLANG__" dir="ltr" data-im-lang="__IMLANG__">', idx, count=1)
assert "__IMLANG__" in idx, "home page html tag not tagged"
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(idx.replace("__IMLANG__", "en"))
for code, _n, _x in LANGS:
    if code == "en":
        continue
    d = os.path.join(OUT, code)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(localize_title(idx.replace("__IMLANG__", code), code))
print("home pages copied", len(LANGS), "languages; ready:", READY)
