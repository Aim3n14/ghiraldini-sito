#!/usr/bin/env python3
"""Costruisce il sito dai file in contenuti/ (scritti dal pannello).
Uso: costruisci.py            scrive index.html, privacy.html e progetti/ in questa cartella
     costruisci.py --in X     scrive il sito completo, pronto da pubblicare, nella cartella X
     costruisci.py --prova    controlla soltanto
Se un contenuto non va bene si ferma e non scrive nulla: online resta la versione di prima."""
import hashlib, html, json, os, re, shutil, sys, unicodedata
from pathlib import Path
import yaml
from PIL import Image, ImageOps

QUI = Path(__file__).resolve().parent
SITO = Path(os.environ.get('SITO', QUI.parent))
USCITA = Path(sys.argv[sys.argv.index('--in') + 1]).resolve() if '--in' in sys.argv else SITO
PROVA = '--prova' in sys.argv
ONLINE = json.loads((SITO / 'costruttore/online.json').read_text('utf-8'))
ERRORI = []
Image.MAX_IMAGE_PIXELS = 120_000_000

# ---------- lettura e controlli: le regole sono quelle di .pages.yml ----------
def controlla(v, c, dove):
    nome = dove + [str(c.get('label') or c['name'])]
    if 'list' in c and c['list']:
        L = c['list'] if isinstance(c['list'], dict) else {}
        v = v or []
        if not isinstance(v, list): return ERRORI.append((nome, 'deve essere un elenco'))
        if len(v) < L.get('min', 0): ERRORI.append((nome, f"servono almeno {L['min']} elementi, ce ne sono {len(v)}"))
        if len(v) > L.get('max', 999): ERRORI.append((nome, f"al massimo {L['max']} elementi, ce ne sono {len(v)}"))
        for i, x in enumerate(v): controlla(x, {**{k: y for k, y in c.items() if k != 'list'}, 'label': f'{nome[-1]} {i + 1}'}, dove)
        return
    vuoto = v is None or v == '' or v == {}
    if vuoto:
        if c.get('required'): ERRORI.append((nome, 'manca'))
        return
    t, o = c['type'], c.get('options') or {}
    if t == 'object':
        if not isinstance(v, dict): return ERRORI.append((nome, 'formato non valido'))
        for f in c['fields']: controlla(v.get(f['name']), f, nome)
    elif t in ('string', 'text'):
        if not isinstance(v, str): return ERRORI.append((nome, 'deve essere un testo'))
        if len(v) > o.get('maxlength', 1e9): ERRORI.append((nome, f"è lungo {len(v)} caratteri, il massimo è {o['maxlength']}"))
        r = c.get('pattern'); r = r.get('regex') if isinstance(r, dict) else r
        if r and not re.search(r, v): ERRORI.append((nome, 'non è scritto nel formato giusto'))
    elif t == 'number':
        if isinstance(v, bool) or not isinstance(v, (int, float)): return ERRORI.append((nome, 'deve essere un numero'))
        if not o.get('min', -1e9) <= v <= o.get('max', 1e9): ERRORI.append((nome, f"deve stare tra {o.get('min')} e {o.get('max')}"))
    elif t == 'select':
        if v not in [x['value'] if isinstance(x, dict) else x for x in o['values']]: ERRORI.append((nome, 'scelta non valida'))
    elif t == 'image':
        p = (SITO / v).resolve()
        if SITO.resolve() not in p.parents or not p.is_file(): ERRORI.append((nome, f'non trovo il file «{v}»'))
        elif p.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.webp', '.svg'): ERRORI.append((nome, 'usa un’immagine JPG, PNG o WebP'))

def leggi():
    conf = yaml.safe_load((SITO / '.pages.yml').read_text('utf-8')); comp = conf.get('components') or {}
    def completa(c):
        if 'component' in c: c = {**comp[c['component']], **{k: v for k, v in c.items() if k != 'component'}}
        if 'fields' in c: c = {**c, 'fields': [completa(f) for f in c['fields']]}
        return c
    def voci(l):
        for e in l: yield from voci(e['items']) if e.get('type') == 'group' else [e]
    D = {}
    for e in voci(conf['content']):
        e = completa(e)
        for p in ([SITO / e['path']] if e['type'] == 'file' else sorted((SITO / e['path']).glob('*.json'))):
            try: d = json.loads(p.read_text('utf-8'))
            except Exception: ERRORI.append(([e['label'], p.name], 'il file è rovinato')); continue
            chi = [e['label']] + ([d.get('titolo') or p.stem] if e['type'] != 'file' else [])
            for f in e['fields']: controlla(d.get(f['name']), f, chi)
            if e['type'] == 'file': D[e['name']] = d
            else: d['_file'] = p.stem; D.setdefault(e['name'], []).append(d)
    return D

# ---------- testi ----------
def pulito(s):
    s = unicodedata.normalize('NFC', str(s or '')).replace('\r', '').strip()
    return re.sub(r"(?<=\w)'", '’', s)
def t(s): return html.escape(pulito(s), quote=False).replace('\u00a0', '&nbsp;')           # testo in pagina
def r(s): return re.sub(r'\n+', '<br>', t(s))                                                 # con gli a capo
def a(s): return html.escape(re.sub(r'\s+', ' ', pulito(s)), quote=True)                     # dentro un attributo
def par(s): return ''.join(f'<p>{r(x)}</p>' for x in re.split(r'\n\s*\n', pulito(s)) if x.strip())
def collega(s): return re.sub(r'\[([^\]]+)\]\((https://[^\s)]+)\)', r'<a href="\2" target="_blank" rel="noopener">\1</a>', t(s))
def slug(s): return re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()).strip('-')

# ---------- immagini ----------
FATTE = {}
def misure(p):
    if p.suffix.lower() == '.svg': return None
    with Image.open(p) as im: return ImageOps.exif_transpose(im).size
def prepara(src, largo=2800):
    """restituisce (immagine grande, larghezza, immagine leggera); quelle caricate dal pannello diventano WebP, senza dati di posizione"""
    if src in FATTE: return FATTE[src]
    p = SITO / src; leggera = SITO / 'foto-piccole' / p.name
    if p.suffix.lower() == '.webp' and leggera.is_file(): FATTE[src] = (src, misure(p)[0], f'foto-piccole/{p.name}'); return FATTE[src]
    n = f"{slug(p.stem)[:40] or 'foto'}-{hashlib.sha1(p.read_bytes()).hexdigest()[:8]}"; g, m = f'foto-web/{n}.webp', f'foto-web/{n}-m.webp'
    with Image.open(p) as im:
        im = ImageOps.exif_transpose(im); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'); w = min(largo, im.width)
        if not PROVA and not ((USCITA / g).is_file() and (USCITA / m).is_file()):
            (USCITA / 'foto-web').mkdir(parents=True, exist_ok=True)
            for dest, l, q in ((g, w, 82), (m, min(1280, im.width), 78)): im.resize((l, round(im.height * l / im.width)), Image.LANCZOS).save(USCITA / dest, 'WEBP', quality=q, method=5)
    FATTE[src] = (g, w, m); return FATTE[src]
def foto(d, classe='', su='', alt=None, sizes='100vw'):
    g, w, m = prepara(d['foto']); x, y = d.get('orizzontale'), d.get('verticale')
    stile = '' if x is None and y is None else f' style="object-position:{50 if x is None else x}% {50 if y is None else y}%"'
    return f'<img{classe} src="{su}{g}" srcset="{su}{m} 1280w, {su}{g} {w}w" sizes="{sizes}" alt="{a(d.get("descrizione") if alt is None else alt)}" loading="lazy"{stile}>'
def logo(src, nome, su=''):
    s = misure(SITO / src); return f'<img src="{su}{src}"' + (f' width="{s[0]}" height="{s[1]}"' if s else '') + f' alt="{a(nome)}" loading="lazy">'

# ---------- pezzi di pagina ----------
SISTEMI = ('bitume', 'sintetico', 'terrazze', 'fondazioni'); FASI = dict(bitume=5, sintetico=3, terrazze=4, fondazioni=3)
FRECCIA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>'
def casa(C):
    b = lambda g, h, extra='': f'<div class="blocco alto" data-g="{g}"><{h}>{r(C[g]["titolo"])}</{h}><p>{r(C[g]["testo"])}</p>{extra}</div>'
    o = b('inizio', 'h1', f'<p class="dono">{t(C["inizio"]["nota"])}</p>' if C['inizio'].get('nota') else '') + b('dove', 'h2') + b('problema', 'h2') + b('risultato', 'h2')
    for g in SISTEMI:
        s = C[g]; fasi = ''.join(f'<li data-i="{i}"><button type="button"><b>{i + 1}</b>{t(f["nome"])}</button><div><p>{r(f["testo"])}</p></div></li>' for i, f in enumerate(s['fasi']))
        o += f'<div class="blocco lato{" tre" if FASI[g] == 3 else ""}" data-g="{g}"><h2>{r(s["titolo"])}</h2><p>{r(s["testo"])}</p><ol class="fasi">{fasi}</ol><div class="fatti"><div><b>{t(s.get("vantaggio"))}</b></div><div>{t(s.get("uso"))}</div></div>'
        if s.get('marchio_logo'): o += f'<div class="marca"><span>{t(s.get("marchio_testo"))}</span>{logo(s["marchio_logo"], s.get("marchio_nome"))}</div>'
        o += '</div>'
    return o
def punti(C): return ''.join(f'<div class="punto {"dx" if i else "su"}"><i>{i + 1}</i><a href="#{g}" data-vai="{g}" data-n="{i + 1}">{t(C[g]["etichetta"])}<small>{t(C[g]["materiale"])}</small></a></div>' for i, g in enumerate(SISTEMI))
def sistemi(S):
    o = ''
    for i, s in enumerate(S['sistemi']):
        g = s.get('fasi'); via = f'<a class="va" href="#{g}" data-vai="{g}">Le fasi di posa</a>' if g in SISTEMI else ''
        o += f'<article{"" if i else " class=on"}><button type="button" aria-expanded="{"false" if i else "true"}"><h3>{t(s["nome"])}</h3></button><div><p>{r(s["testo"])}</p>{via}</div><figure>{foto(s)}</figure></article>'
    return o
def giostra(F):
    o = ''.join(f'<figure{"" if i else " class=on"}>{foto(f, su=SU)}<figcaption>{t(f.get("didascalia"))}</figcaption></figure>' for i, f in enumerate(F))
    pal = ''.join(f'<button type="button" aria-label="Foto {i + 1} di {len(F)}: {a(f.get("didascalia"))}"{"" if i else " aria-current=true"}></button>' for i, f in enumerate(F))
    return f'<div class="giostra" id="giostra">{o}<div class="pallini"{" hidden" if len(F) < 2 else ""}><button type="button" class="pausa" id="pausa" aria-label="Ferma le foto" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p1" d="M9 6v12M15 6v12"/><path class="p2" d="M9 6l9 6-9 6z"/></svg></button>{pal}</div></div>'
SU = ''
def progetto(p, A, sfoglia=True, h='h2'):
    """la pagina di un progetto; sfoglia: con la giostra e le foto affiancate (dentro il sito), senza: tutto in fila (pagina singola)"""
    k = 'h3' if h == 'h2' else 'h2'
    o = f'  <div class="apre"><img src="{SU}{A["logo"]}" alt="" width="50" height="56"><{h} id="titolo-progetti">{r(p["titolo"])}</{h}><p>{r(p["presentazione"])}</p></div>\n'
    if sfoglia: o += '  ' + giostra(p['foto']) + '\n'
    else: o += '  <figure class="prima-foto">' + foto(p['foto'][0], su=SU).replace(' loading="lazy"', '') + (f'<figcaption>{t(p["foto"][0].get("didascalia"))}</figcaption>' if p['foto'][0].get('didascalia') else '') + '</figure>\n'
    if p.get('intro_titolo') or p.get('intro_testo'): o += f'  <div class="duo"><{k}>{r(p.get("intro_titolo"))}</{k}><div>{par(p.get("intro_testo"))}</div></div>\n'
    c = ''
    for x in p.get('capitoli') or []:
        dati = ''.join(f'<div><dt>{t(y["voce"])}</dt><dd>{t(y["valore"])}</dd></div>' for y in x.get('dati') or [])
        fig = f'<figure>{foto(x, su=SU)}<figcaption>{t(x.get("didascalia"))}</figcaption></figure>' if x.get('foto') else ''
        c += f'<article>{fig}<{k}>{r(x["titolo"])}</{k}>{par(x.get("testo"))}{f"<dl>{dati}</dl>" if dati else ""}</article>'
    o += f'  <div class="racconto" id="racconto"{"" if c else " hidden"}><div class="colonna">{c}</div>' + ('<div class="cornice" id="cornice" aria-hidden="true"></div>' if sfoglia else '') + '</div>\n'
    if not sfoglia and len(p['foto']) > 1: o += '  <div class="altre-foto">' + ''.join(f'<figure>{foto(f, su=SU)}<figcaption>{t(f.get("didascalia"))}</figcaption></figure>' for f in p['foto'][1:]) + '</div>\n'
    return o
def luogo(p): return ', '.join(t(x) for x in (p.get('luogo'), p.get('anno')) if x)
def altri(P):
    if not P: return ''
    return '  <div class="altri"><h3>Altri progetti</h3><ul>' + ''.join(f'<li><a href="{SU}progetti/{p["_slug"]}.html">{foto({**p["foto"][0], "descrizione": ""}, su=SU, sizes="(max-width:760px) 100vw, 50vw")}<strong>{t(p["titolo"])}</strong><span>{luogo(p)}</span></a></li>' for p in P) + '</ul></div>\n'

# ---------- costruzione ----------
def ora(x): h, m = x.split(':'); return f'{int(h):02d}:{m}'
GIORNI = {'Da lunedì a venerdì': 5, 'Da lunedì a sabato': 6, 'Tutti i giorni': 7}
def costruisci(D):
    global SU
    A, C, G = D['azienda'], D['casa'], D['google']; base = ONLINE['indirizzo']; nascosto = ONLINE['nascosto_a_google']
    for g in SISTEMI:
        if len(C[g]['fasi']) != FASI[g]: ERRORI.append((['Casa', C[g]['titolo'], 'Fasi'], f'devono restare {FASI[g]}, come le immagini della casa'))
    P = sorted((p for p in D.get('progetti', []) if p.get('visibile')), key=lambda p: (p.get('posizione') or 99, p['_file']))
    if not P: ERRORI.append((['Progetti'], 'serve almeno un progetto visibile'))
    visti = set()
    for p in P:
        p['_slug'] = s = slug(p['_file']) or 'progetto'
        if s in visti: ERRORI.append((['Progetti', p.get('titolo', s)], 'c’è un altro progetto con lo stesso nome di file'))
        visti.add(s)
    if ERRORI: return None
    tel = '+39' + re.sub(r'\D', '', A['telefono']); via = f'{A["via"]}, {A["cap"]} {A["comune"]} {A["provincia"]}'; from urllib.parse import quote
    orari = A['mattina'] + (f' e {A["pomeriggio"]}' if A.get('pomeriggio') else ''); giorni = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][:GIORNI[A['giorni']]]
    dati = {'@context': 'https://schema.org', '@type': 'RoofingContractor', 'name': A['nome'], 'url': base, 'image': base + 'img/anteprima.jpg', 'telephone': '+39 ' + A['telefono'], 'email': A['email'], 'foundingDate': str(A['anno']), 'vatID': 'IT' + A['partita_iva'], 'address': {'@type': 'PostalAddress', 'streetAddress': A['via'], 'postalCode': A['cap'], 'addressLocality': A['comune'], 'addressRegion': A['provincia'], 'addressCountry': 'IT'}, **({'geo': {'@type': 'GeoCoordinates', 'latitude': ONLINE['sede']['lat'], 'longitude': ONLINE['sede']['lon']}} if ONLINE['sede']['via'] == via else {}), 'areaServed': ['Mantova', 'Brescia', 'Verona'], 'openingHoursSpecification': [{'@type': 'OpeningHoursSpecification', 'dayOfWeek': giorni, 'opens': ora(x.split('-')[0]), 'closes': ora(x.split('-')[1])} for x in (A['mattina'], A.get('pomeriggio')) if x]}
    impronta = lambda f: hashlib.sha1((SITO / f).read_bytes()).hexdigest()[:8]
    comuni = {
        'nome': t(A['nome']), 'nome_a': a(A['nome']), 'breve': t(A['nome_breve']), 'breve_a': a(A['nome_breve']), 'tel': tel, 'telefono': t(A['telefono']), 'email': a(A['email']), 'via': t(A['via']), 'cap': t(A['cap']), 'comune': t(A['comune']), 'provincia': t(A['provincia']), 'giorni': t(A['giorni']), 'orari': t(orari), 'piva': t(A['partita_iva']), 'anno': t(A['anno']), 'mappa': quote(via, safe=''), 'frase_finale': t(A['frase_finale']),
        'robots': '<meta name="robots" content="noindex">\n' if nascosto else '', 'v_stile': impronta('stile.css'), 'v_sito': impronta('sito.js'), 'freccia': FRECCIA, 'indirizzo': base,
        'menu_sistemi': None}
    S, M, T = D['sistemi'], D['metodo'], D['storia']
    def riempi(modello, su='', **v):
        v = {**comuni, 'su': su, 'logo': su + a(A['logo']), 'menu_sistemi': ''.join(f'<a href="{su and su + "index.html"}#{g}" data-vai="{g}">{t(C[g]["titolo"])}</a>' for g in SISTEMI), **v}
        def metti(m):
            if m[1] not in v: raise SystemExit(f'nel modello c’è {m[0]} ma nessuno lo riempie')
            return str(v[m[1]])
        return re.sub(r'\{\{(\w+)\}\}', metti, (SITO / 'costruttore' / modello).read_text('utf-8'))
    pagine = {}; SU = ''
    pagine['index.html'] = riempi('modello.html', titolo=t(G['titolo']), descrizione=a(G['descrizione']), social=a(G['descrizione_social']), dati=json.dumps(dati, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c'), canonico='' if nascosto else f'<link rel="canonical" href="{base}">\n',
        contatti_titolo=r(D['contatti']['pagina']['titolo']), contatti_testo=r(D['contatti']['pagina']['testo']), invito_titolo=r(D['contatti']['invito']['titolo']), invito_testo=r(D['contatti']['invito']['testo']), sede_titolo=t(D['contatti']['sede']['titolo']),
        progetto_titolo=a(', '.join(x for x in (P[0]['titolo'], P[0].get('luogo')) if x)), progetto=progetto(P[0], A), altri=altri(P[1:]), crediti=f'  <p class="crediti">{collega(P[0]["crediti"])}</p>\n' if P[0].get('crediti') else '',
        casa=casa(C), punti=punti(C), apertura=foto(S['apertura']), apertura_titolo=r(S['apertura']['titolo']).replace('<br>', ' <br>'), apertura_testo=r(S['apertura']['testo']), sistemi_titolo=r(S['titolo']), sistemi=sistemi(S),
        metodo_titolo=r(M['titolo']), quadri=''.join(f'<figure>{foto(x, alt="")}</figure>' for x in M['passi']), passi=''.join(f'<li><b>{i + 1}</b><h3>{t(x["nome"])}</h3><p>{r(x["testo"])}</p>{foto(x, alt="")}</li>' for i, x in enumerate(M['passi'])),
        storia_foto=foto(T['ieri']) + foto(T['oggi'], ' class="dopo"'), storia_titolo=r(T['titolo']), ieri=r(T['ieri']['testo']), oggi=r(T['oggi']['testo']),
        clienti_titolo=r(D['clienti']['titolo']), clienti=''.join(f'<li>{foto(x)}<div><strong>{t(x["nome"])}</strong><p>{r(x["testo"])}</p></div></li>' for x in D['clienti']['gruppi']), zone=t(D['clienti']['zone']),
        partner_titolo=r(D['partner']['titolo']), partner=''.join(f'<li>{logo(x["logo"], x["nome"])}</li>' for x in D['partner']['loghi']),
        cantiere_titolo=r(D['cantiere']['titolo']), cantiere=''.join('<figure>' + foto(x, alt='', sizes='(max-width:760px) 90vw, 70vw') + f'<figcaption><b>{t(x["titolo"])}</b> {t(x.get("testo"))}</figcaption></figure>' for x in D['cantiere']['foto']),
        domande_titolo=r(D['domande']['titolo']), domande=''.join(f'<details name="d"{"" if i else " open"}><summary>{t(x["domanda"])}</summary>{par(x["risposta"])}</details>' for i, x in enumerate(D['domande']['domande'])))
    pagine['privacy.html'] = riempi('modello-privacy.html')
    for p in P[1:]:
        SU = '../'; q = ', '.join(x for x in (p['titolo'], p.get('luogo')) if x)
        pagine[f'progetti/{p["_slug"]}.html'] = riempi('modello-progetto.html', SU, titolo=t(q), descrizione=a(p['presentazione'])[:300], canonico='' if nascosto else f'<link rel="canonical" href="{base}progetti/{p["_slug"]}.html">\n', immagine=base + prepara(p['foto'][0]['foto'])[0], pagina=f'progetti/{p["_slug"]}.html', luogo=luogo(p), progetto=progetto(p, A, False, 'h1'), crediti=f'  <p class="crediti">{collega(p["crediti"])}</p>\n' if p.get('crediti') else '', contatti_titolo=r(D['contatti']['pagina']['titolo']))
    SU = ''
    if not nascosto:
        pagine['robots.txt'] = f'User-agent: *\nAllow: /\nSitemap: {base}sitemap.xml\n'
        pagine['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{base}{"" if x == "index.html" else x}</loc></url>\n' for x in pagine if x.endswith('.html') and x != 'privacy.html') + '</urlset>\n'
    return pagine

def esci():
    print('Il sito non è stato aggiornato: resta online la versione di prima. Da correggere:')
    for dove, che in ERRORI: print(f'  - {" › ".join(dove)}: {che}'); os.environ.get('GITHUB_ACTIONS') and print(f'::error title={" › ".join(dove)}::{che}')
    sys.exit(1)
if __name__ == '__main__':
    D = leggi()
    if ERRORI: esci()
    if USCITA != SITO and not PROVA:
        for x in ('font', 'foto', 'foto-piccole', 'img', 'partner'): shutil.copytree(SITO / x, USCITA / x, dirs_exist_ok=True, ignore=lambda d, n: [f for f in n if f.startswith('.') or re.search(r' \d\.\w+$', f)])
        for x in ('sito.js', 'stile.css'): shutil.copy(SITO / x, USCITA / x)
    pagine = costruisci(D)
    if ERRORI: esci()
    if not PROVA:
        if (USCITA / 'progetti').is_dir():
            for f in (USCITA / 'progetti').glob('*.html'): f.unlink()
        for n, x in pagine.items(): (USCITA / n).parent.mkdir(parents=True, exist_ok=True); (USCITA / n).write_text(x, 'utf-8')
    print('Sito costruito:' if not PROVA else 'Contenuti a posto:', len(pagine), 'pagine,', len(FATTE), 'foto')
