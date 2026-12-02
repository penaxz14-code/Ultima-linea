#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
RIFLE DE PRECISIÓN — generador de pixel art para ÚLTIMA LÍNEA
==============================================================

Misma filosofía que arpia_gen.py: el dibujo se define acá, en Python, y de
acá salen la paleta y la rejilla que consume el juego. Este archivo es la
fuente de la verdad del sprite; si hay que retocar el arma se retoca aquí y
se vuelve a emitir, nunca se edita la rejilla a mano dentro del .js.

GRANO FINO
----------
Las tres armas viejas usan rejillas de 12x6 dibujadas a GUN_PX = 2.7.
El rifle usa el DOBLE de densidad: 38x12 dibujado a 1.35 px.

    12 filas * 1.35 px  ==  6 filas * 2.7 px  ==  16.2 px de alto

O sea: exactamente la misma altura en pantalla que las demás armas (el arma
sigue calzando con la mano del personaje sin tocar nada del render), pero con
cuatro veces más píxeles para detalle. Es largo a propósito — es un rifle.
"""

W, H = 38, 12

PAL = {
    'D': (30, 33, 38),      # sombra profunda / huecos
    'A': (71, 78, 87),      # acero del cajón de mecanismos
    'a': (52, 58, 66),      # acero en sombra
    'S': (139, 148, 160),   # brillo de acero
    'W': (82, 76, 48),      # polímero oliva (culata y empuñadura)
    'w': (58, 54, 35),      # polímero en sombra
    'V': (112, 105, 70),    # polímero iluminado
    'L': (168, 240, 255),   # cristal de la mira
    'l': (52, 122, 146),    # borde del cristal
    'B': (78, 85, 94),      # cañón
    'b': (55, 60, 68),      # cañón en sombra
    'R': (38, 41, 46),      # freno de boca
    'C': (166, 133, 66),    # latón del cerrojo
}


# ---------------------------------------------------------------- utilidades
def blank():
    return [['.' for _ in range(W)] for _ in range(H)]


def px(g, x, y, c):
    if 0 <= x < W and 0 <= y < H:
        g[y][x] = c


def rect(g, x0, y0, x1, y1, c):
    """Rectángulo relleno, extremos incluidos."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px(g, x, y, c)


def hline(g, x0, x1, y, c):
    rect(g, x0, y, x1, y, c)


def vline(g, x, y0, y1, c):
    rect(g, x, y0, x, y1, c)


# ------------------------------------------------------------------- montaje
def build_rifle():
    """
    Mapa de la pieza (x crece hacia el cañón: el arma apunta a la DERECHA).

        filas 5-7   EJE del arma — la línea que calza con la mano del soldado
                    y de la que sale la bala. Todo lo demás cuelga de acá.

        cols  0-11  culata de polímero con carrillera y hueco de esqueleto
        cols 10-22  cajón de mecanismos, cerrojo de latón, riel superior
        cols 14-26  mira telescópica sobre dos anillas
        cols 22-33  cañón estriado
        cols 33-37  freno de boca
        cols 12-19  empuñadura y cargador, colgando por debajo
        cols 26-28  bípode plegado

    Sin contorno automático: las otras armas del juego tampoco lo llevan, y
    sobre el fondo oscuro del hospital un borde negro sólo emborrona la
    silueta. El volumen se da con las tres tintas de cada material
    (iluminada / base / sombra), no con una línea.
    """
    g = blank()

    # ---- culata ------------------------------------------------------------
    rect(g, 1, 4, 11, 8, 'W')
    hline(g, 2, 11, 4, 'V')           # lomo iluminado
    hline(g, 1, 11, 8, 'w')           # panza en sombra
    # cantonera trasera, un pelo más oscura y desbordando hacia abajo
    rect(g, 0, 4, 1, 9, 'w')
    vline(g, 0, 5, 8, 'D')
    # carrillera: el apoyo de la mejilla, sube por encima de la culata
    rect(g, 5, 3, 11, 3, 'V')
    px(g, 4, 4, 'V')
    # hueco de esqueleto: el vacío que aligera la culata
    rect(g, 3, 6, 6, 7, 'D')
    px(g, 7, 7, 'w')

    # ---- cajón de mecanismos ----------------------------------------------
    rect(g, 10, 4, 22, 8, 'A')
    hline(g, 11, 22, 4, 'a')          # riel superior, donde monta la mira
    hline(g, 11, 14, 4, 'S')          # sólo el tramo trasero coge luz
    hline(g, 10, 22, 8, 'a')
    # ventana de expulsión
    rect(g, 16, 6, 18, 6, 'D')
    # cerrojo de latón con la palanca hacia abajo y atrás
    rect(g, 19, 5, 21, 5, 'C')
    px(g, 21, 6, 'C')

    # ---- mira telescópica --------------------------------------------------
    # anillas de montaje: unen tubo y riel
    vline(g, 16, 3, 3, 'a')
    vline(g, 23, 3, 3, 'a')
    # tubo
    rect(g, 15, 1, 24, 2, 'A')
    hline(g, 16, 23, 1, 'S')          # reflejo largo del tubo
    # torreta de ajuste
    rect(g, 19, 0, 20, 0, 'a')
    # ocular trasero y objetivo delantero: la lente es lo único que brilla
    vline(g, 14, 1, 2, 'l')
    vline(g, 25, 1, 2, 'l')
    px(g, 26, 1, 'L')
    px(g, 26, 2, 'l')

    # ---- cañón -------------------------------------------------------------
    # DOS filas nada más, contra las cinco del cajón: ese escalón es lo que
    # hace que la silueta se lea como un rifle y no como un tubo largo.
    rect(g, 22, 5, 33, 6, 'B')
    hline(g, 23, 33, 5, 'S')          # filo de arriba, donde pega la luz
    hline(g, 22, 33, 6, 'b')          # sombra de abajo
    # estrías de refrigeración
    for x in range(28, 33, 2):
        px(g, x, 5, 'b')

    # ---- guardamanos: polímero bajo el primer tramo de cañón ---------------
    rect(g, 22, 7, 27, 7, 'W')
    px(g, 22, 7, 'w')
    px(g, 27, 7, 'w')

    # ---- freno de boca -----------------------------------------------------
    # sobresale por arriba y por abajo del cañón: remata la silueta con un
    # bloque, que a tamaño real es lo único que se distingue en la punta
    rect(g, 33, 4, 36, 7, 'R')
    hline(g, 34, 36, 4, 'A')
    px(g, 34, 6, 'a')                 # ranura de escape
    px(g, 36, 6, 'a')

    # ---- empuñadura --------------------------------------------------------
    rect(g, 12, 9, 15, 11, 'W')
    vline(g, 12, 9, 11, 'w')
    px(g, 15, 11, 'w')
    hline(g, 13, 15, 9, 'V')

    # ---- cargador ----------------------------------------------------------
    rect(g, 17, 9, 20, 11, 'a')
    vline(g, 20, 9, 10, 'A')
    hline(g, 18, 19, 11, 'D')         # ranura testigo de munición

    # ---- bípode plegado, colgando del guardamanos --------------------------
    vline(g, 26, 8, 10, 'a')
    px(g, 27, 8, 'a')
    px(g, 26, 10, 'S')                # la pata coge luz en la punta

    return [''.join(row) for row in g]


# --------------------------------------------------------------------- salida
def to_js(rows, pal):
    """Emite el fragmento JavaScript listo para pegar en weapons.js."""
    orden = ['D', 'A', 'a', 'S', 'W', 'w', 'V', 'L', 'l', 'B', 'b', 'R', 'C']
    notas = {
        'D': 'contorno y sombra profunda', 'A': 'acero del cajón',
        'a': 'acero en sombra', 'S': 'brillo de acero',
        'W': 'polímero oliva', 'w': 'polímero en sombra',
        'V': 'polímero iluminado', 'L': 'cristal de la mira',
        'l': 'borde del cristal', 'B': 'cañón', 'b': 'cañón en sombra',
        'R': 'freno de boca', 'C': 'latón del cerrojo',
    }
    out = ['  const RIFLE_PALETTE = {']
    for k in orden:
        r, g_, b = pal[k]
        out.append(f"    {k}:'#{r:02x}{g_:02x}{b:02x}',   // {notas[k]}")
    out.append('  };')
    out.append('')
    out.append('  const RIFLE_GRID = [')
    for i, row in enumerate(rows):
        coma = '' if i == len(rows) - 1 else ','
        out.append(f'    "{row}"{coma}')
    out.append('  ];')
    return '\n'.join(out)


def to_png(rows, pal, path, esc=14):
    """Vista previa ampliada, sobre un fondo parecido al del juego."""
    from PIL import Image
    img = Image.new('RGB', (W * esc, H * esc), (24, 28, 24))
    p = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            c = pal[ch]
            for dy in range(esc):
                for dx in range(esc):
                    p[x * esc + dx, y * esc + dy] = c
    img.save(path)


if __name__ == '__main__':
    filas = build_rifle()
    print(to_js(filas, PAL))
    to_png(filas, PAL, '/home/claude/w/rifle_preview.png')
    with open('/home/claude/w/rifle_js.txt', 'w') as f:
        f.write(to_js(filas, PAL) + '\n')
