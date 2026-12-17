"""Papel couché para las páginas de un libro: textura lisa (casi sin grano) + sombra del lomo.

Uso: python papel_couche.py carpeta_origen carpeta_destino [espejo=0]
  · páginas pares van a la izquierda del lector (lomo a su derecha), impares a la derecha (lomo a su izquierda)
  · las páginas en la lista ESPEJO se muestran volteadas en el lector, así que su lomo va al otro lado
  · guarda también papel.jpg (la textura sola) en la carpeta destino
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
ESPEJO = {int(x) for x in sys.argv[3].split(",")} if len(sys.argv) > 3 else set()
dst.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)


def papel(w, h):
    """Blanco couché: manchas muy suaves y un brillo leve, sin fibras marcadas."""
    def ruido(escala, radio):
        n = Image.fromarray((rng.random((max(2, h // escala), max(2, w // escala))) * 255).astype(np.uint8))
        n = n.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(radio))
        a = np.asarray(n, float) / 255
        return (a - a.mean()) / (a.std() + 1e-6)
    base = 1 + 0.005 * ruido(60, 30) + 0.004 * ruido(8, 2) + 0.003 * ruido(2, 0.6)
    # leve brillo diagonal del estucado
    yy, xx = np.mgrid[0:h, 0:w] / max(w, h)
    base += 0.012 * np.cos((xx * 0.8 + yy) * 2.2)
    return base


def lomo(w, h, lado):
    """Sombra hacia el lomo: cae rápido junto a la costura y se abre suave hacia la página."""
    x = np.arange(w) / w
    d = x if lado == "izq" else 1 - x  # distancia al lomo, 0..1
    s = 1 - 0.20 * np.exp(-d / 0.018) - 0.07 * np.exp(-d / 0.09)
    return np.tile(s, (h, 1))


paper_cache = {}
for f in sorted(src.iterdir(), key=lambda p: (len(p.stem), p.stem)):
    if f.suffix.lower() not in (".jpg", ".png") or not f.stem.isdigit():
        continue
    n = int(f.stem)
    im = Image.open(f)
    rgba = im.convert("RGBA")
    w, h = rgba.size
    if (w, h) not in paper_cache:
        paper_cache[(w, h)] = papel(w, h)
    lado = "der" if n % 2 == 0 else "izq"
    if n in ESPEJO:
        lado = "izq" if lado == "der" else "der"
    k = paper_cache[(w, h)] * lomo(w, h, lado)
    a = np.asarray(rgba, float)
    # tono del couché: blanco apenas cálido
    tono = np.array([0.992, 0.988, 0.978])
    a[..., :3] = np.clip(a[..., :3] * k[..., None] * tono, 0, 255)
    out = Image.fromarray(a.astype(np.uint8), "RGBA")
    if f.suffix.lower() == ".png":
        out.save(dst / f.name, optimize=True)
    else:
        out.convert("RGB").save(dst / f.name, quality=86, optimize=True)
    print(f.name, lado)

tex = papel(1024, 1024)
Image.fromarray(np.clip(tex * 247, 0, 255).astype(np.uint8)).convert("RGB").save(dst / "papel.jpg", quality=90)
