"""Recorta as fontes do Fontsource para as letras do português e os pesos que o site usa.

O desenho das letras não muda. Quem escrever um nome com outra letra baixa o arquivo inteiro,
que continua em src/estilo/fontes.css com o resto do alfabeto.

    pip install fonttools brotli
    python scripts/fontes/enxugar.py
"""
import io
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "src/estilo/fontes"

# A mesma lista, em intervalos, está no unicode-range de src/estilo/fontes.css.
LETRAS = set(range(0x20, 0x7F)) | set(map(ord, "\u00a0ÀÁÂÃÇÉÊÍÑÓÔÕÚÜàáâãçéêíñóôõúüªº°·«»×“”‘’–—…"))
RECURSOS = ["kern", "liga", "lnum", "tnum", "pnum", "rvrn", "locl", "mark", "ccmp"]

FONTES = [
    ("@fontsource-variable/grenze-gotisch/files/grenze-gotisch-latin-wght-normal", (380, 700)),
    ("@fontsource-variable/alegreya/files/alegreya-latin-wght-normal", (400, 800)),
    ("@fontsource-variable/alegreya/files/alegreya-latin-wght-italic", (400, 800)),
    ("@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal", None),
    ("@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal", None),
    ("@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal", None),
]

# Letra que não muda com o peso não tem variação guardada, e o fontTools tropeça nela.
subset._dict_subset = lambda d, letras: {g: d[g] for g in letras if g in d}

for caminho, pesos in FONTES:
    origem = RAIZ / "node_modules" / f"{caminho}.woff2"
    fonte = TTFont(origem)
    fonte.flavor = None
    fonte["post"].formatType = 3.0
    crua = io.BytesIO()
    fonte.save(crua)
    crua.seek(0)
    fonte = TTFont(crua)
    if pesos:
        fonte = instancer.instantiateVariableFont(fonte, {"wght": pesos})
    opcoes = subset.Options(layout_features=RECURSOS, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14], notdef_outline=True)
    corte = subset.Subsetter(opcoes)
    corte.populate(unicodes=LETRAS)
    corte.subset(fonte)
    fonte.flavor = "woff2"
    destino = SAIDA / f"{Path(caminho).name.replace('latin', 'pt')}.woff2"
    fonte.save(destino)
    print(f"{destino.name}: {origem.stat().st_size} -> {destino.stat().st_size}")
