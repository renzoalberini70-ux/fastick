"""Genera los SVG de marca de FastTick (isotipo, logotipo en trazos, horizontal, monocromos, favicon).

Requiere: pip install fonttools brotli
Uso (desde la raíz):
  python scripts/generar-marca.py node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2 public
"""
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FUENTE, PUBLIC = Path(sys.argv[1]), Path(sys.argv[2])
VIOLETA, BLANCO, NEGRO, FONDO = '#7C3AED', '#F8FAFC', '#09090F', '#09090F'

# Isotipo (idéntico a src/components/Logo.tsx). viewBox "4 10 92 80".
MARCA_D = 'M10 14H90V34H58V46H80V64H58V86H36V61A6 6 0 0 0 36 49V34H10Z'
MARCA_T = 'translate(5 0) skewX(-12)'

font = TTFont(FUENTE)
ejes = {a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in font['fvar'].axes}
print('ejes:', ejes)
pos = {'wght': 800}
if 'opsz' in ejes:
    pos['opsz'] = 48
font = instancer.instantiateVariableFont(font, pos)
upm = font['head'].unitsPerEm
cmap = font.getBestCmap()
gs = font.getGlyphSet()
hmtx = font['hmtx']

TEXTO = 'FastTick'
TRACKING = -0.035 * upm


def logotipo():
    """Devuelve (d, ancho, alto_mayúscula) del texto en unidades de la fuente, con baseline en y=0 (y hacia abajo)."""
    pen = SVGPathPen(gs)
    total = BoundsPen(gs)
    x = 0.0
    for i, ch in enumerate(TEXTO):
        g = cmap[ord(ch)]
        gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        gs[g].draw(TransformPen(total, (1, 0, 0, -1, x, 0)))
        x += hmtx[g][0] + (TRACKING if i < len(TEXTO) - 1 else 0)
    bp = BoundsPen(gs)
    gs[cmap[ord('F')]].draw(bp)
    cap = bp.bounds[3]
    return pen.getCommands(), total.bounds, cap


d_txt, (x0, y0, x1, y1), cap = logotipo()
print('bounds', (x0, y0, x1, y1), 'cap', cap, 'upm', upm)

brand = PUBLIC / 'brand'
brand.mkdir(exist_ok=True)


def svg(vb, cuerpo, w=None, h=None):
    size = f' width="{w}" height="{h}"' if w else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{size}>{cuerpo}</svg>\n'


def marca(color):
    return f'<path fill="{color}" transform="{MARCA_T}" d="{MARCA_D}"/>'


# 1) Isotipo: lima, blanco, negro (fondo transparente)
for nombre, color in [('isotipo', VIOLETA), ('isotipo-blanco', BLANCO), ('isotipo-negro', NEGRO)]:
    (brand / f'fasttick-{nombre}.svg').write_text(svg('4 10 92 80', marca(color)), encoding='utf-8')

# 2) Logotipo en trazos: el texto se escala para que la altura de mayúscula sea 100 unidades
#    (baseline en y=100). El viewBox usa los límites reales del texto (la k y la i superan la mayúscula).
esc = 100 / cap
tx0, tx1 = x0 * esc, x1 * esc
ty0, ty1 = 100 + y0 * esc, 100 + y1 * esc   # y0/y1 ya vienen con el eje y invertido
w_txt = tx1 - tx0
for nombre, color in [('logotipo', BLANCO), ('logotipo-negro', NEGRO)]:
    cuerpo = f'<path fill="{color}" transform="translate(0 100) scale({esc:.5f})" d="{d_txt}"/>'
    vb = f'{tx0:.1f} {ty0:.1f} {w_txt:.1f} {ty1 - ty0:.1f}'
    (brand / f'fasttick-{nombre}.svg').write_text(svg(vb, cuerpo), encoding='utf-8')

# 3) Horizontal: isotipo (alto = 1.25 × mayúscula, centrado sobre la mayúscula y 0..100) + logotipo.
#    El isotipo mide 80 de alto en su viewBox; se escala a 125.
#    Proporción compartida con Logo.tsx: el trazo visible del isotipo (72 de alto) mide 1.3 × mayúscula,
#    centrado verticalmente sobre la mayúscula. Separación ≈ 0.55 × mayúscula.
k = 130 / 72
ty = 50 - 40 * k
gap = 55
x_txt = 92 * k + gap - tx0


def horizontal(c_marca, c_txt):
    m = f'<g transform="translate(0 {ty:.2f}) scale({k:.4f}) translate(-4 -10)">{marca(c_marca)}</g>'
    t = f'<path fill="{c_txt}" transform="translate({x_txt:.1f} 100) scale({esc:.5f})" d="{d_txt}"/>'
    top = min(ty, ty0)
    bottom = max(ty + 80 * k, ty1)
    return svg(f'0 {top:.1f} {x_txt + tx1:.1f} {bottom - top:.1f}', m + t)


for nombre, cm, ct in [('horizontal', VIOLETA, BLANCO), ('horizontal-blanco', BLANCO, BLANCO), ('horizontal-negro', NEGRO, NEGRO)]:
    (brand / f'fasttick-{nombre}.svg').write_text(horizontal(cm, ct), encoding='utf-8')

# 4) Favicon / avatar: isotipo violeta sobre baldosa oscura (se ve en pestañas claras y oscuras).
fav = (
    f'<rect width="64" height="64" rx="14" fill="{FONDO}"/>'
    f'<svg x="10" y="13" width="44" height="38" viewBox="4 10 92 80">{marca(VIOLETA)}</svg>'
)
(PUBLIC / 'favicon.svg').write_text(svg('0 0 64 64', fav), encoding='utf-8')
(brand / 'fasttick-avatar.svg').write_text(svg('0 0 64 64', fav), encoding='utf-8')

for p in sorted(brand.iterdir()):
    print(p.name, p.stat().st_size)
