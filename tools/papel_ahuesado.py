"""Páginas de un PDF para el lector, sobre papel ahuesado (como la primera página escaneada de Veo Leo).

Las páginas se guardan limpias (pesan poco); el papel se aplica en la web: books.js multiplica cada
página por papel.jpg (tono hueso + grano de papel sin estucar) y oscurece el lado del lomo.

Uso: python papel_ahuesado.py libro.pdf carpeta_destino primera_pagina [alto=1110]
  · la página 1 del PDF se guarda como primera_pagina.webp, la 2 como primera_pagina+1.webp …
    (WebP en escala de grises si la página no tiene color: la mitad de peso que un JPG, texto nítido)
  · papel.jpg: la textura del papel, del tamaño de una página
  · modelo.jpg: la primera página ya impresa sobre el papel, con su sombra de lomo, para el modelo 3D
  · blanca.jpg: una página sin impresión
Necesita pdftoppm (poppler), numpy y Pillow.
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

pdf, dst, first = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])
alto = int(sys.argv[4]) if len(sys.argv) > 4 else 1110
dst.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(11)

# tono del papel: blanco hueso, apenas más cálido que el escaneo de la primera página
TONO = np.array([1.0, 0.988, 0.948])


def ruido(w, h, escala, radio):
    n = Image.fromarray((rng.random((max(2, h // escala), max(2, w // escala))) * 255).astype(np.uint8))
    n = n.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(radio))
    a = np.asarray(n, float) / 255
    return (a - a.mean()) / (a.std() + 1e-6)


def papel(w, h):
    """Papel sin estucar: nubes suaves, fibra fina y alguna mota."""
    base = 1 + 0.010 * ruido(w, h, 50, 25) + 0.007 * ruido(w, h, 6, 1.5) + 0.006 * ruido(w, h, 2, 0.5)
    base[rng.random((h, w)) < 0.00025] -= 0.18
    return base[..., None] * TONO


def lomo(w, h, lado):
    """La misma curva que usa books.js en el shader."""
    x = np.arange(w) / w
    d = x if lado == "izq" else 1 - x
    return np.tile(1 - 0.16 * np.exp(-d / 0.018) - 0.06 * np.exp(-d / 0.09), (h, 1))[..., None]


def jpg(a, ruta, q):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(ruta, quality=q, optimize=True, progressive=True)


with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(["pdftoppm", "-scale-to-y", str(alto), "-scale-to-x", "-1", "-png", str(pdf), f"{tmp}/p"],
                   check=True, stderr=subprocess.DEVNULL)
    pags = sorted(Path(tmp).glob("p-*.png"), key=lambda p: int(p.stem.split("-")[1]))
    for i, f in enumerate(pags):
        im = Image.open(f).convert("RGB")
        # pdftoppm redondea el ancho y rellena la última columna de blanco: se copia la vecina
        a = np.asarray(im).copy()
        a[:, -1] = a[:, -2]
        im = Image.fromarray(a)
        a = a.astype(int)
        gris = (np.abs(a[..., 0] - a[..., 1]) + np.abs(a[..., 1] - a[..., 2])).max() < 24
        (im.convert("L") if gris else im).save(dst / f"{first + i}.webp", quality=65, method=6)
    w, h = Image.open(pags[0]).size
    p = papel(w, h)
    jpg(255 * p, dst / "papel.jpg", 88)
    jpg(np.full((h, w, 3), 255.0), dst / "blanca.jpg", 80)
    lado = "der" if first % 2 == 0 else "izq"
    jpg(np.asarray(Image.open(pags[0]).convert("RGB"), float) * p * lomo(w, h, lado), dst / "modelo.jpg", 85)
    print(f"{len(pags)} páginas → {dst} ({first}…{first + len(pags) - 1}), {w}×{h}")
