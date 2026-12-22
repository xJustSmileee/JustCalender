"""Schneidet die Bilder aus projekt/bilder zu und schreibt assets/bilder.js und das App-Symbol. Braucht Pillow."""
import base64, io
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageChops

w = Path(__file__).resolve().parent
auf = lambda n: Image.open(w / f'bilder/{n}.webp').convert('RGBA')
rand = lambda i: i.crop(i.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
L = Image.LANCZOS
aus = {}
OBEN, UNTEN = 190, 270  # Höhe der Streifen in den Tablet-Bildern

pool = ThreadPoolExecutor(4)

def packen(bild, q):
    b = io.BytesIO()
    bild.save(b, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

def rein(name, bild, q=88):
    aus[name] = pool.submit(packen, bild.copy(), q)

def leer(maske, soll, spiel=36):
    """Senkrechte Schnittstelle nahe soll, an der am wenigsten Bild liegt."""
    dicht = lambda x: sum(maske.crop((x, 0, x + 1, maske.height)).histogram()[21:])
    return min(range(soll - spiel, soll + spiel), key=lambda x: (dicht(x), abs(x - soll)))

# Hintergründe: vier Ecken, die zur Mitte hin in die Grundfarbe auslaufen
for kurz, name in (('h', 'hintergrund-hell'), ('d', 'hintergrund-dunkel')):
    i = auf(name)
    print(name, '#%02x%02x%02x' % i.convert('RGB').crop((200, 600, 700, 1100)).resize((1, 1), Image.BOX).getpixel((0, 0)))
    b, h = i.size
    m, s, f = b // 2, 170, 36  # halbe Breite, Streifenhöhe, Auslauf
    for ecke, kasten in (('ol', (0, 0, m, s)), ('or', (b - m, 0, b, s)), ('ul', (0, h - s, m, h)), ('ur', (b - m, h - s, b, h))):
        t = i.crop(kasten)
        senk = Image.new('L', (1, s))
        for y in range(s):
            d = s - 1 - y if ecke[0] == 'o' else y
            senk.putpixel((0, y), min(255, d * 255 // f))
        waag = Image.new('L', (m, 1))
        for x in range(m):
            d = m - 1 - x if ecke[1] == 'l' else x
            waag.putpixel((x, 0), min(255, d * 255 // f))
        t.putalpha(ImageChops.multiply(senk.resize((m, s)), waag.resize((m, s))))
        rein(kurz + ecke, t)

# Tablet: obere Ecken und unten die Landschaft über die volle Breite, zur Mitte hin auslaufend
DESIGNS = [(f'{k}-{h[0]}', f'{k}-{h}') for k in ('meer', 'nord', 'stern') for h in ('dunkel', 'hell')]
for kurz, name in [('td', 'tablet-dunkel'), ('th', 'tablet-hell')] + DESIGNS:
    i = auf(name).resize((1536, 1024), L)
    print(name, '#%02x%02x%02x' % i.convert('RGB').crop((400, 350, 1100, 650)).resize((1, 1), Image.BOX).getpixel((0, 0)))
    for ecke, kasten in (('l', (0, 0, 620, OBEN)), ('r', (1536 - 620, 0, 1536, OBEN))):
        t = i.crop(kasten)
        waag = Image.new('L', (620, 1))
        waag.putdata([min(255, (619 - x if ecke == 'l' else x) * 255 // 60) for x in range(620)])
        senk = Image.new('L', (1, OBEN))
        senk.putdata([min(255, (OBEN - 1 - y) * 255 // 36) for y in range(OBEN)])
        t.putalpha(ImageChops.multiply(waag.resize(t.size), senk.resize(t.size)))
        rein(kurz + ecke, t, 84)
    t = i.crop((0, 1024 - UNTEN, 1536, 1024))
    m = Image.new('L', (1, UNTEN))
    for y in range(UNTEN):
        m.putpixel((0, y), min(255, y * 255 // 60))
    t.putalpha(m.resize(t.size))
    rein(kurz + 'u', t, 84)

# Knöpfe: zwei runde Enden, die über einer gedehnten Mitte auslaufen, damit keine Nähte sichtbar sind
for n in ('haupt', 'neben', 'plus'):
    i = rand(auf('knopf-' + n))
    i = i.resize((i.width * 140 // i.height, 140), L)
    b = i.width
    aus_l = Image.new('L', (120, 1))
    for x in range(120):
        aus_l.putpixel((x, 0), min(255, (119 - x) * 255 // 28))
    aus_l = aus_l.resize((120, 140))
    for seite, kasten, maske in (('l', (0, 0, 120, 140), aus_l), ('r', (b - 120, 0, b, 140), aus_l.transpose(Image.FLIP_LEFT_RIGHT))):
        t = i.crop(kasten)
        t.putalpha(ImageChops.multiply(t.getchannel('A'), maske))
        rein(f'k-{n}-{seite}', t, 92)
    rein(f'k-{n}-m', i.crop((120, 0, b - 120, 140)).resize((160, 140), L), 92)

# Symbole: Raster aus 3 x 3
s = auf('symbole')
f = s.width / 3
for nr, n in enumerate(('cal', 'task', 'star', 'list', 'fam', 'gift', 'korb', 'sonne', 'lock')):
    x, y = nr % 3, nr // 3
    t = rand(s.crop((round(x * f), round(y * f), round((x + 1) * f), round((y + 1) * f))))
    t.thumbnail((192, 192), L)
    q = Image.new('RGBA', (192, 192))
    q.paste(t, ((192 - t.width) // 2, (192 - t.height) // 2))
    rein('s-' + n, q)
    # Dasselbe Bild in klein für die Widgets
    if n in ('cal', 'task'):
        q.resize((96, 96), L).save(w / 'app/src/main/res/drawable-nodpi' / {'cal': 'w_termine.webp', 'task': 'w_aufgaben.webp'}[n], quality=92, method=6)

# Aufgaben: drei Raster aus 4 x 4, Reihenfolge wie TASKS in app.js
for blatt in range(3):
    s = auf(f'aufgaben-{blatt + 1}')
    a = s.getchannel('A')
    zeilen = [0] + [leer(a.transpose(Image.TRANSPOSE), s.height * k // 4) for k in (1, 2, 3)] + [s.height]
    for nr in range(16):
        x, y = nr % 4, nr // 4
        z = s.crop((0, zeilen[y], s.width, zeilen[y + 1]))
        if x == 0:
            spalten = [0] + [leer(z.getchannel('A'), s.width * k // 4) for k in (1, 2, 3)] + [s.width]
        t = rand(z.crop((spalten[x], 0, spalten[x + 1], z.height)))
        t = t.resize([max(1, round(v * 112 / max(t.size))) for v in t.size], L)
        q = Image.new('RGBA', (112, 112))
        q.paste(t, ((112 - t.width) // 2, (112 - t.height) // 2))
        rein(f'a-{blatt * 16 + nr}', q, 86)

t = rand(auf('familie'))
t.thumbnail((820, 820), L)
rein('familie', t)

aus = {k: v.result() for k, v in aus.items()}
js = '"use strict";\n// Erzeugt von bilder_bauen.py\nconst BILD={\n' + ',\n'.join(f'"{k}":"{v}"' for k, v in aus.items()) + '};\nfor(const k in BILD)document.documentElement.style.setProperty("--b-"+k,"url("+BILD[k]+")");\n'
(w / 'app/src/main/assets/bilder.js').write_text(js, 'utf-8', newline='\n')
r = w / 'app/src/main/res/drawable-nodpi'
r.mkdir(exist_ok=True)
auf('icon').convert('RGB').resize((432, 432), L).save(r / 'symbol.webp', quality=92, method=6)
print(len(js) // 1024, 'KB')
