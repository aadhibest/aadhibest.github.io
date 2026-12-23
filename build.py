#!/usr/bin/env python3
"""Builds the website from your content. Needs only Python 3, no packages.

    python build.py            build all pages
    python build.py --serve    build, then open http://localhost:8000

personal/   your texts, pictures and character   (change these)
template/   engine, town, people, animals, fonts (shared, works for everybody)
index.html and projects/ are written by this script. Do not edit them by hand.
"""
import hashlib, html, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)
load = lambda f: json.load(open(f, encoding='utf-8'))
ME, PROJECTS, TOWN = load('personal/profile.json'), load('personal/projects.json'), load('template/world/town.json')
BY = {p['id']: p for p in PROJECTS}
ORDER = [i for i in ME['project_order'] if i in BY] + [i for i in BY if i not in ME['project_order']]

# every file is found by its name; a file in personal/ wins over one in template/
FILES = {}
for top in ('template', 'personal'):
    for d, _, names in os.walk(top):
        for n in names:
            FILES[n] = os.path.join(d, n).replace(os.sep, '/')

def path(name, up=''):
    if name not in FILES:
        sys.exit(f'Missing file: {name}. Put it anywhere inside personal/.')
    return up + FILES[name]

esc = html.escape
attr = lambda t: esc(re.sub('<[^>]+>', '', t), quote=True)

# ---------------------------------------------------------------- small pieces
def dots(items):
    return '<ul class="dots">' + ''.join(f'<li>{"<strong>" + i[0] + ".</strong> " + i[1] if isinstance(i, list) else i}</li>' for i in items) + '</ul>\n'

def film(p, up):
    a, sel = p['animation'], f".d-{p['id']}"
    url = lambda f: ver(path(f), up)
    if 'still' in a:   # an animated picture plays by itself; reduced motion gets the still one
        return (f"{sel}{{background-image:url({url(a['file'])});background-size:100% 100%}}"
                f"@media (prefers-reduced-motion:reduce){{{sel}{{background-image:url({url(a['still'])})}}}}")
    return f"{sel}{{background-image:url({url(a['file'])});background-size:{a['frames'] * 100}% 100%;animation:film {a['seconds']}s steps({a['frames']},jump-none) infinite}}"

def ver(path, up=''):
    # the address changes whenever the file does, so a browser never runs a saved older copy
    return up + path + '?v=' + hashlib.md5(open(path, 'rb').read()).hexdigest()[:8]

def head(title, text, up, rules, preload):
    boot = "(()=>{const s=document.currentScript.parentNode,c=Page.prototype.pick.call(Page.prototype);s.dataset.theme=c.theme;s.dataset.season=c.season;s.dataset.game=c.game?'on':'off';"
    if preload:
        boot += "const a=TOWN_FILES,m=new Date().getMonth()===11&&a.map.xmas_day&&c.season==='winter',f=(h)=>{const l=document.createElement('link');l.rel='preload';l.as='image';l.href=h;document.head.append(l)};[a.map[(m?'xmas':c.season)+'_'+c.theme]].concat(c.game?[a.hero[c.season],a.robot[c.season]]:[]).forEach(f);"
    boot += "})()"
    files = f'<script>const TOWN_FILES={json.dumps({k: assets(TOWN["assets"], up)[k] for k in ("map", "hero", "robot")}, separators=(",", ":"))}</script>\n' if preload else ''
    icon = path('head_spring.webp', up)
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{attr(text)}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{attr(text)}">
<link rel="icon" href="{icon}">
<link rel="preload" as="font" type="font/woff2" crossorigin href="{path('jersey-15.woff2', up)}">
<link rel="stylesheet" href="{ver('template/engine/site.css', up)}">
<style>{rules}</style>
<script src="{ver('template/engine/site.js', up)}"></script>
{files}</head>
<body>
<div class="site" data-theme="{{{{ theme }}}}" data-season="{{{{ season }}}}" data-game="{{{{ gameAttr }}}}" data-room="{{{{ room }}}}"><script>{boot}</script>
<div style="height: 12px"></div>
'''

def nav(home, up):
    links = f'<a class="l" href="{up}index.html">Home</a>\n<a class="l" href="mailto:{ME["email"]}">Email me</a>\n'
    menu = '' if home else f'{links}<details class="menu"><summary class="btn">Menu</summary><div class="pf rim" onClick="{{{{ shut }}}}">{links}</div></details>'
    return f'''<div class="nav wrap" style="padding-top: 4px">
<div class="pf rim bar" style="padding: 8px 18px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 24px">
<a href="{up}index.html" aria-label="{ME['first_name']}, home" style="display: flex; align-items: center; gap: 12px"><span class="ava pix" aria-hidden="true" style="width: 48px; height: 48px"></span><span class="px-t nm" style="font-size: 24px">{ME['first_name']}</span></a>
<nav aria-label="Main" style="display: flex; flex-wrap: wrap; align-items: center; gap: 0 24px">
{menu}<span class="sw-row" style="display: flex; gap: 6px"><button type="button" class="btn game" onClick="{{{{ toggleGame }}}}" aria-pressed="{{{{ gameOn }}}}">Game<span class="wide"> mode</span><span class="knob" aria-hidden="true"></span><span class="st">{{{{ gameLabel }}}}</span></button>
<button type="button" class="btn" onClick="{{{{ nextSeason }}}}" aria-label="{{{{ seasonAria }}}}"><span class="sic pix" aria-hidden="true" style="width: 32px; height: 32px"></span><span class="sl">{{{{ seasonLabel }}}}</span></button>
<button type="button" class="btn" onClick="{{{{ toggle }}}}" aria-label="{{{{ themeAria }}}}"><span class="ico pix" aria-hidden="true" style="width: 28px; height: 28px; background-position: {{{{ icoPos }}}} 0"></span><span class="tl">{{{{ themeLabel }}}}</span></button></span>
</nav>
</div>
</div>
'''

def media(items, up):
    out = []
    for m in items:
        cap = m.get('caption', '')
        if 'image' in m:
            out.append(f'<figure class="fig" style="max-width: {m.get("width", "100%")}"><div class="pf"><img src="{path(m["image"], up)}" alt="{attr(cap)}" loading="lazy" decoding="async"></div><figcaption>{cap}</figcaption></figure>')
        elif 'video' in m:
            out.append(f'<figure class="fig"><div class="pf"><video controls muted loop playsinline preload="none" poster="{path(m["poster"], up)}" src="{path(m["video"], up)}" aria-label="{attr(cap)}"></video></div><figcaption>{cap}</figcaption></figure>')
        elif 'note' in m:
            out.append(f'<p style="max-width: 760px">{m["note"]}</p>')
        elif 'gallery' in m:
            g = m['gallery']
            shots = ''.join(f'<figure class="shot"><div class="pf"><img src="{path(f, up)}" alt="{attr(c)}" loading="lazy" decoding="async"></div><figcaption><strong>{i + 1} of {len(g)}.</strong> {c}</figcaption></figure>' for i, (f, c) in enumerate(g))
            out.append(f'<div class="gal" style="max-width: {m.get("width", "860px")}"><div class="strip" tabindex="0" aria-label="Pictures, scroll sideways">{shots}</div><div style="display: flex; align-items: center; gap: 12px; margin-top: 14px"><button type="button" class="btn" onClick="{{{{ galPrev }}}}" aria-label="Previous picture">&#9664;</button><button type="button" class="btn gold" onClick="{{{{ galNext }}}}" aria-label="Next picture">&#9654;</button><p class="soft" style="font-size: 16px">{cap}</p></div></div>')
    return '<div class="col" style="margin-top: 48px; gap: 32px">' + '\n'.join(out) + '</div>\n' if out else ''

# ---------------------------------------------------------------- {{ value }} -> attributes that template/engine/site.js fills
START = dict(theme='day', season='spring', gameAttr='off', gameOn='false', gameLabel='Off', room='none', themeLabel='Day', seasonLabel='Spring', themeAria='Switch between day and night', seasonAria='Switch the season', icoPos='0%', stageH='max(600px, 100vh)', farLabel='Whole town', flipHint='Flip the card to see my skills', gName=ME['badges'][0][0], gText=ME['badges'][0][1])
START.update({f'gc{i}': 'off' if i else 'on' for i in range(9)}, **{f'gp{i}': 'false' if i else 'true' for i in range(9)})

def bind(page):
    def tag(m):
        t = m.group(0)
        if '{{' not in t:
            return t
        on, binds, ref = [], [], None
        def a(n):
            nonlocal ref
            k, v = n.group(1), n.group(2)
            one = re.fullmatch(r'\{\{ (\w+) \}\}', v)
            if '{{' not in v:
                return n.group(0)
            if k == 'ref':
                ref = one.group(1); return ''
            if k.startswith('on'):
                on.append([k[2:].lower().replace('doubleclick', 'dblclick'), one.group(1)]); return ''
            if k == 'style':
                for d in v.split(';'):
                    q = re.match(r'\s*([\w-]+):\s*(.*?)\{\{ (\w+) \}\}(.*)$', d)
                    if q: binds.append(['style', q.group(1), q.group(2), q.group(3), q.group(4)])
            else:
                q = re.fullmatch(r'(.*?)\{\{ (\w+) \}\}(.*)', v, re.S); binds.append(['attr', k, q.group(1), q.group(2), q.group(3)])
            return f' {k}="' + re.sub(r'\{\{ (\w+) \}\}', lambda z: esc(str(START.get(z.group(1), '')), quote=True), v) + '"'
        t = re.sub(r'\s([\w-]+)="([^"]*)"', a, t)
        more = (f' data-ref="{ref}"' if ref else '') + (f" data-on='{json.dumps(on)}'" if on else '') + (f" data-bind='{json.dumps(binds)}'" if binds else '')
        return t[:-1] + more + '>'
    page = re.sub(r'<[a-zA-Z][^>]*>', tag, page)
    return re.sub(r'\{\{ (\w+) \}\}', lambda m: f'<span data-text="{m.group(1)}">{esc(START.get(m.group(1), ""))}</span>', page)

def assets(v, up=''):
    return {k: assets(q, up) for k, q in v.items()} if isinstance(v, dict) else path(v, up)

def write(file, page):
    os.makedirs(os.path.dirname(file) or '.', exist_ok=True)
    open(file, 'w', encoding='utf-8', newline='\n').write(bind(page)); print('wrote', file)

# ---------------------------------------------------------------- project pages
def project(p):
    up, i = '../', ORDER.index(p['id'])
    before, after = BY[ORDER[i - 1]], BY[ORDER[(i + 1) % len(ORDER)]]
    facts = ''.join(f'<div class="col" style="gap: 2px"><dt class="soft" style="font-size: 16px">{a}</dt><dd style="margin: 0; font-weight: 600">{b}</dd></div>' for a, b in p['facts'])
    links = ''.join(f'<a class="btn{"" if n else " gold"}" href="{b}">{a}</a>' for n, (a, b) in enumerate(p['links']))
    foot = ''.join(f'<a href="{h}" style="padding: 9px 0">{n}</a>' for n, h in [['Email', 'mailto:' + ME['email']]] + ME['links'][:2])
    step = lambda label, q, c: f'<div class="col" style="align-items: flex-start; gap: 12px"><p class="soft">{label}</p><a class="btn{c}" href="{q["id"]}.html" style="font-size: 20px">{q["title"]}</a></div>'
    write(f'projects/{p["id"]}.html', head(f'{p["title"]}, {ME["name"]}', p['intro'][:150], up, film(p, up), False) + nav(False, up) + f'''<main class="wrap" style="max-width: 1056px">
<p style="padding-top: 48px; font-size: 16px"><a href="{up}index.html">Home</a> / <a href="{up}index.html#{p['section']}">{p['section_title']}</a> / {p['title']}</p>
<div class="pf cap big" style="margin-top: 28px"><div style="overflow: hidden"><div class="dio d-{p['id']}" role="img" aria-label="Pixel animation for {attr(p['title'])}"></div></div></div>
<h1 style="margin-top: 48px; max-width: 16em">{p['title']}</h1>
<dl style="margin: 28px 0 0; padding: 20px 0; border-top: 4px solid var(--tint); border-bottom: 4px solid var(--tint); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 16px 32px">{facts}</dl>
<div class="col" style="gap: 24px; margin-top: 40px; max-width: 44em">
<p style="font-size: 20px">{p['intro']}</p>
<h3 style="margin-top: 16px">What I did</h3>
{dots(p['what_i_did'])}<h3 style="margin-top: 16px">Outcome</h3>
<p>{p['outcome']}</p>
</div>
{media(p['media'], up)}<div style="margin-top: 56px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); gap: 40px"><div class="col" style="gap: 16px"><h3>Technologies</h3><div class="tags">{''.join(f'<span class="tag">{t}</span>' for t in p['technologies'])}</div></div>
<div class="col" style="gap: 16px"><h3>Explore the work</h3><div style="display: flex; flex-wrap: wrap; gap: 12px">{links}</div></div></div>
</main>
<footer class="wrap" style="max-width: 1056px; padding-top: 88px; padding-bottom: 72px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 32px"><div style="display: flex; flex-wrap: wrap; gap: 24px 40px; flex: 1 1 520px">{step('Previous project', before, '')}{step('Next project', after, ' gold')}</div>
<div style="display: flex; flex-wrap: wrap; gap: 8px 24px; font-size: 17px">{foot}</div></footer>
</div>
<script>new Page().mount()</script>
</body>
</html>
''')

# ---------------------------------------------------------------- home page
def home():
    ink = '#1c2a55'
    edge = lambda r: ','.join(f'{a}px {b}px 0 {ink}' for a in (-r, 0, r) for b in (-r, 0, r) if a or b)
    labels = [('about', 'About me')] + [(s['id'], s['title']) for s in ME['home_sections']] + [('research', 'Research'), ('resume', 'Experience &amp; Education'), ('contact', 'Contact')]
    labs = ''.join(f'<a class="lab" ref="{{{{ tag_{k} }}}}" href="#{k}" onClick="{{{{ go_{k} }}}}">{n}</a>' for k, n in labels if k in TOWN['world']['buildings'])
    menu = ''.join(f'<a href="#{h}" class="pf rim lift col" style="gap: 6px; padding: 22px 24px; color: var(--ink); text-decoration: none"><span class="px-t" style="font-size: 20px; color: var(--link)">{i + 1:02d}</span><h3>{t}</h3><p class="soft" style="font-size: 17px">{d}</p></a>\n' for i, (t, d, h) in enumerate(ME['menu']))
    card = lambda c: f'<a href="projects/{c["project"]}.html" class="pf cap lift col" style="color: var(--ink); text-decoration: none"><div style="overflow: hidden"><div class="dio d-{c["project"]}" aria-hidden="true"></div></div><div class="col" style="border-top: 4px solid var(--ink); padding: 22px 24px 24px; gap: 10px; flex: 1"><h3>{c["title"]}</h3><p style="font-size: 16px; color: var(--link)">{c["subtitle"]}</p><p class="soft" style="padding-bottom: 10px">{c["text"]}</p><span class="go">View project</span></div></a>\n'
    sections = ''.join(f'<section id="{s["id"]}" class="wrap sec col" style="gap: 36px"><h2>{s["title"]}</h2><div class="grid{s["columns"]}">\n{"".join(map(card, s["cards"]))}</div></section>\n\n' for s in ME['home_sections'])
    job = lambda j: f'<li class="time col" style="gap: 8px"><p class="px-t" style="font-size: 19px; color: var(--link)">{j["when"]}</p><h3 style="font-size: 25px">{j["title"]}</h3><p style="font-weight: 600">{j["place"]}</p>{dots(j["points"]) if "points" in j else ""}{"<p class=soft>" + j["text"] + "</p>" if "text" in j else ""}</li>\n'
    panel = lambda i, t, L: f'<div class="pf rim col" style="padding: 32px 34px 36px; gap: 32px"><div style="display: flex; align-items: center; gap: 16px"><span class="pix ri" aria-hidden="true" style="background-position: -{i * 16}px 0"></span><h3 style="font-size: 32px">{t}</h3></div><ol style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 40px">{"".join(map(job, L))}</ol></div>\n'
    lang = lambda i, n, l: f'<li style="display: flex; align-items: center; gap: 12px"><span class="pix bd" aria-hidden="true" style="background-position: -{i % 3 * 44}px 0"></span><span class="col" style="gap: 1px; line-height: 1.3"><span class="px-t" style="font-size: 23px">{n}</span><span class="soft">{l}</span></span></li>\n'
    badges = ''.join(f'<button type="button" class="{{{{ gc{i} }}}}" onClick="{{{{ gb{i} }}}}" aria-pressed="{{{{ gp{i} }}}}" aria-label="{b[0]}"><span class="pix gym" aria-hidden="true" style="background-position: -{i * 34}px 0"></span><span class="bn">{b[0].removesuffix(" badge")}</span></button>' for i, b in enumerate(ME['badges']))
    paper = lambda r: f'<div class="pf rim col" style="padding: 30px; align-items: flex-start; gap: 14px"><span class="tag">{r["tag"]}</span><h3>{r["title"]}</h3><p class="soft" style="padding-bottom: 6px">{r["text"]}</p><a class="btn" href="{r["link"][1]}" style="margin-top: auto">{r["link"][0]}</a></div>\n'
    A, T = ME['about'], ME['trainer_card']
    data = dict(TOWN, assets=assets(TOWN['assets']), name=ME['first_name'], badges=ME['badges'])
    rules = '\n'.join(film(p, '') for p in PROJECTS)
    titles = {s['id']: s['title'] for s in ME['home_sections']}
    bar = [('top', 'Home', 'Top'), ('about', 'About me', 'About'), ('skills', 'Skills', 'Skills'), ('resume', 'Experience &amp; Education', 'Experience')] + [(s['id'], s['title'], s['id'].capitalize()) for s in ME['home_sections']] + [('research', 'Research', 'Research'), ('contact', 'Contact', 'Contact')]
    side = '<nav class="side pf rim" aria-label="Sections">' + ''.join(f'<a href="#{i}" data-to="{i}" onClick="{{{{ go{g} }}}}">{n}</a>' for i, n, g in bar) + '</nav>\n'
    write('index.html', head(ME['page_title'], ME['page_description'], '', rules, True) + nav(True, '') + side + f'''<button type="button" class="btn gold back" onClick="{{{{ back }}}}">&#9664; Back to town</button>
<main>
<section class="stage" ref="{{{{ stageRef }}}}" onClick="{{{{ onStage }}}}" onKeyDown="{{{{ keyDown }}}}" onKeyUp="{{{{ keyUp }}}}" onBlur="{{{{ blur }}}}" aria-label="A small seaside town" style="position: relative; height: {{{{ stageH }}}}; overflow: hidden; cursor: pointer; background-color: var(--tint)">
<canvas ref="{{{{ cvRef }}}}" tabindex="0" aria-label="Seaside town. Tap or click to walk, or use the arrow keys." style="position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block"></canvas>
<div ref="{{{{ textRef }}}}" class="intro" style="position: relative; pointer-events: none; padding: 98px 28px 0; max-width: 1300px; margin: 0 auto; text-align: center; color: #ffffff">
<h1 style="font-size: clamp(42px, 6vw, 84px); text-shadow: {edge(3)},0 7px 0 {ink}">{ME['headline']}</h1>
<p class="pf rim" style="display: inline-block; font-size: clamp(16px, 1.35vw, 19px); font-weight: 600; margin: 16px auto 0; padding: 10px 20px; color: var(--ink); line-height: 1.45">{ME['tagline']}</p>
<div class="off-game"><button type="button" class="btn gold" onClick="{{{{ play }}}}" style="pointer-events: auto">Explore the town (game mode)</button></div>
</div>
{labs}
<div ref="{{{{ padRef }}}}" class="pad" role="group" aria-label="Walk" data-dir=""><i></i><i></i><i></i><i></i></div>
<button type="button" class="btn gold talk" onClick="{{{{ talk }}}}">Talk</button>
<button type="button" ref="{{{{ farRef }}}}" class="btn far" onClick="{{{{ farTap }}}}">{{{{ farLabel }}}}</button>
<button type="button" ref="{{{{ botRef }}}}" onClick="{{{{ robot }}}}" aria-label="High five with the robot" style="position: absolute; left: 0; top: 0; z-index: 4; background: none; border: 0; padding: 0; cursor: pointer"></button>
<div ref="{{{{ askRef }}}}" class="pf rim" role="dialog" aria-label="Question" style="position: absolute; left: 0; top: 0; z-index: 7; padding: 14px 18px; visibility: hidden; text-align: center"><p class="px-t" style="font-size: 21px; font-weight: 500">Wanna swim?</p><div style="display: flex; gap: 8px; justify-content: center; margin-top: 10px"><button type="button" class="btn gold" onClick="{{{{ swimYes }}}}" style="min-height: 44px; padding: 8px 20px">Yes</button><button type="button" class="btn" onClick="{{{{ swimNo }}}}" style="min-height: 44px; padding: 8px 20px">No</button></div></div>
<p ref="{{{{ hoRef }}}}" class="pf rim px-t ho" aria-hidden="true">Ho ho ho!</p>
<p ref="{{{{ bubRef }}}}" class="pf rim px-t" style="position: absolute; left: 0; top: 0; z-index: 6; margin: 0; font-size: 20px; padding: 12px 18px; max-width: min(320px, calc(100vw - 48px)); font-weight: 500; line-height: 1.25; visibility: hidden; pointer-events: none"><span></span><span style="opacity: 0"></span></p>
</section>

<section class="wrap intro-cards" style="padding-top: 72px"><div style="display: flex; flex-wrap: wrap; gap: 28px; align-items: stretch">
<div class="idx" style="flex: 1 1 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 24px">
{menu}</div>

</div></section>

<section id="about" class="wrap sec">
<button type="button" class="btn gold flipbtn fliphint" onClick="{{{{ flipCard }}}}"><span>{{{{ flipHint }}}}</span><span class="arr" aria-hidden="true"></span></button>
<div class="flip {{{{ flipClass }}}}" onClick="{{{{ flipCard }}}}"><div class="flip-in">
<div class="pf rim cap face front"><div class="pf tcard fig-me" style="flex: 1 1 280px; max-width: 420px; display: flex; justify-content: center; align-items: flex-end; overflow: hidden; padding: 26px 18px 14px"><div class="me"><div class="fr" style="left:-12.71%;top:-0.50%;width:95.13%;height:100.99%"><img src="{path(T['figure'])}" alt="{attr(T['figure_text'])}" decoding="async"></div><div class="bot"><div class="fr" style="left:62.37%;top:3.09%;width:38.64%;height:27.74%"><img src="{path(T['companion'])}" alt="" decoding="async"></div></div></div></div>
<div class="prose" style="flex: 1.5 1 340px"><h3 style="font-size: 36px">{ME['name']}</h3>{''.join(f'<p>{t}</p>' for t in A['text'])}</div></div>
<div class="pf rim cap face back">
<div class="col" style="flex: 99 1 min(480px, 100%); min-width: 0; gap: 30px">
<div class="col" style="gap: 6px"><h3 style="font-size: 36px">{ME['name']}</h3><p>{T['subtitle']}</p></div>
<div class="col" style="gap: 14px"><h3 style="font-size: 24px">Languages</h3><ul style="list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 16px 36px">{''.join(lang(i, *l) for i, l in enumerate(T['languages']))}</ul></div>
<div class="col" style="gap: 14px"><h3 style="font-size: 24px">Skill badges</h3>
<div class="case">{badges}</div>
<div class="open" aria-live="polite"><h3 style="font-size: 25px">{{{{ gName }}}}</h3><p class="soft">{{{{ gText }}}}</p><div class="tags" style="margin-top: 6px" data-list="gList"></div></div></div>
</div></div>
</div></div></section>

<section id="resume" class="wrap sec col" style="gap: 32px"><h2>Experience &amp; Education</h2><div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(460px, 100%), 1fr)); gap: 36px; align-items: start">
{panel(0, 'Work experience', ME['work'])}{panel(1, 'Education', ME['education'])}</div></section>

{sections}<section id="research" class="wrap sec col" style="gap: 36px"><h2>Research</h2><div class="grid2">
{''.join(map(paper, ME['research']))}</div></section>

<section id="contact" style="margin-top: 120px"><div style="position: relative; padding: 80px 0 300px; color: #ffffff; overflow: hidden; background: #3f6fb0"><canvas ref="{{{{ endRef }}}}" aria-hidden="true" width="1440" height="420" style="position: absolute; left: 50%; bottom: 0; width: max(100%, 1200px); min-height: 100%; object-fit: cover; object-position: 50% 100%; transform: translateX(-50%)"></canvas><div class="wrap col" style="position: relative; align-items: center; text-align: center; gap: 24px"><h2 style="font-size: clamp(40px, 6vw, 76px); text-shadow: {edge(3)}">{ME['contact_title']}</h2><a class="btn gold" href="mailto:{ME['email']}" style="font-size: clamp(19px, 2.4vw, 27px)">{ME['email']}</a>
<div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 10px">{''.join(f'<a class="btn" href="{h}">{n}</a>' for n, h in ME['links'])}</div></div></div></section>
</main>
</div>
<script>const TOWN=TOWN_DATA_HERE</script>
<script src="TOWN_SCRIPT_HERE"></script>
</body>
</html>
''')
    page = open('index.html', encoding='utf-8').read().replace('TOWN_SCRIPT_HERE', ver('template/engine/town.js')).replace('TOWN_DATA_HERE', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
    open('index.html', 'w', encoding='utf-8', newline='\n').write(page)

for f in os.listdir('projects') if os.path.isdir('projects') else []:
    if f.endswith('.html') and f[:-5] not in BY:
        os.remove('projects/' + f)
for p in PROJECTS:
    project(p)
home()
if '--serve' in sys.argv:
    import http.server, webbrowser
    webbrowser.open('http://localhost:8000')
    http.server.ThreadingHTTPServer(('', 8000), http.server.SimpleHTTPRequestHandler).serve_forever()
