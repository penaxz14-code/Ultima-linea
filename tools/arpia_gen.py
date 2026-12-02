#!/usr/bin/env python3
"""Generador de pixel-art para el ZOMBIE ARPIA (oleada 40).
Dibuja cuerpo y ala por separado (para poder animar el aleteo),
y arma un preview compuesto para revisar."""
import math
from PIL import Image

PAL = {
    '.': None,
    'K': (14, 11, 10),      # pelo negro profundo
    'k': (30, 25, 22),      # pelo medio
    'j': (52, 44, 38),      # brillo del pelo
    'S': (183, 178, 160),   # piel clara
    's': (146, 140, 122),   # piel media
    'x': (104, 99, 84),     # piel sombra
    'X': (66, 62, 52),      # piel sombra profunda
    'M': (34, 12, 11),      # boca fondo
    'm': (92, 26, 26),      # boca carne
    'T': (226, 219, 196),   # dientes
    'E': (12, 9, 8),        # cuenca ocular
    'F': (176, 162, 138),   # pluma clara
    'f': (137, 126, 104),   # pluma media
    'e': (95, 87, 71),      # pluma oscura
    'g': (60, 55, 44),      # pluma borde
    'R': (117, 97, 72),     # harapo claro
    'r': (86, 70, 49),      # harapo medio
    'v': (58, 47, 32),      # harapo oscuro
    'V': (36, 29, 20),      # harapo borde
    'B': (196, 187, 165),   # venda
    'b': (150, 143, 124),   # venda sombra
    'C': (198, 132, 66),    # garra clara
    'c': (138, 85, 37),     # garra oscura
    'o': (110, 26, 22),     # sangre
}


class Grid:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.g = [['.'] * w for _ in range(h)]

    def put(self, x, y, c, only_empty=False):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            if only_empty and self.g[y][x] != '.':
                return
            self.g[y][x] = c

    def get(self, x, y):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.g[y][x]
        return '.'

    def ellipse(self, cx, cy, rx, ry, c, only_empty=False):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (x - cx) / max(rx, .0001)
                dy = (y - cy) / max(ry, .0001)
                if dx * dx + dy * dy <= 1.0:
                    self.put(x, y, c, only_empty)

    def taper(self, x0, y0, x1, y1, c, w0, w1, only_empty=False, bow=0.0):
        """linea con grosor variable; bow curva la trayectoria"""
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 3) + 2
        nx, ny = -(y1 - y0), (x1 - x0)
        ln = math.hypot(nx, ny) or 1
        nx, ny = nx / ln, ny / ln
        for i in range(n + 1):
            t = i / n
            curve = math.sin(t * math.pi) * bow
            x = x0 + (x1 - x0) * t + nx * curve
            y = y0 + (y1 - y0) * t + ny * curve
            w = w0 + (w1 - w0) * t
            self.ellipse(x, y, w, w, c, only_empty)

    def poly(self, pts, c, only_empty=False):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for i in range(len(pts)):
                x0, y0 = pts[i]
                x1, y1 = pts[(i + 1) % len(pts)]
                if (y0 <= y < y1) or (y1 <= y < y0):
                    xs.append(x0 + (y - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(math.floor(xs[i])), int(math.ceil(xs[i + 1])) + 1):
                    self.put(x, y, c, only_empty)

    def outline_bottom(self, colors, c):
        """oscurece el borde inferior de las zonas dadas"""
        for y in range(self.h - 1, 0, -1):
            for x in range(self.w):
                if self.g[y][x] in colors and self.get(x, y + 1) == '.':
                    self.g[y][x] = c

    def rows(self):
        return [''.join(r) for r in self.g]


# ---------------------------------------------------------------- ALA
WING_W, WING_H = 42, 36
# raiz del ala (donde pega al hombro): abajo a la derecha
WING_ROOT = (38, 31)


def wing_spine(t):
    """borde de ataque: sube desde el hombro y barre hacia afuera hasta la punta"""
    rx, ry = WING_ROOT
    p0 = (rx, ry)
    p1 = (rx - 9, ry - 24)
    p2 = (rx - 33, ry - 25)
    x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0]
    y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
    return x, y


def build_wing():
    g = Grid(WING_W, WING_H)

    # largo de pluma segun posicion: corto en el hombro, maximo al medio, fino en la punta
    def chord(t):
        return (3.2 + 11.5 * math.sin(math.pi * t ** 0.62)) * (1 - 0.5 * t)

    # --- plumas: cuelgan del borde de ataque, abriendose hacia la punta ---
    NF = 16
    for i in range(NF):
        t = i / (NF - 1)
        sx, sy = wing_spine(t)
        ln = chord(t)
        ang = math.radians(88 + 58 * t)          # de "abajo" a "abajo-afuera"
        tipx = sx + math.cos(ang) * ln
        tipy = sy + math.sin(ang) * ln
        tone = ('F', 'f')[i % 2]
        w0, w1 = 2.1 - .5 * t, 1.5 - .45 * t
        g.taper(sx - .8, sy + .3, tipx - 1.1, tipy + .5, 'g', w0 + .7, w1 + .6, bow=.9)
        g.taper(sx, sy, tipx, tipy, tone, w0, w1, bow=.9)
        g.taper(sx, sy, tipx * .85 + sx * .15, tipy * .85 + sy * .15,
                'F' if tone == 'f' else 'f', w0 * .38, w1 * .32, bow=.9)

    # --- coberteras: banda solida pegada al borde de ataque ---
    for i in range(13):
        t = i / 12
        sx, sy = wing_spine(t)
        ln = (2.6 + 5.2 * math.sin(math.pi * t ** .6)) * (1 - .45 * t)
        ang = math.radians(86 + 46 * t)
        tipx = sx + math.cos(ang) * ln
        tipy = sy + math.sin(ang) * ln
        g.taper(sx, sy, tipx, tipy, 'e', 2.4, 1.8, bow=.5)
        g.taper(sx, sy, tipx * .88 + sx * .12, tipy * .88 + sy * .12, 'f', 1.6, 1.1, bow=.5)
        g.taper(sx, sy, tipx * .45 + sx * .55, tipy * .45 + sy * .55, 'F', .85, .6, bow=.5)

    # --- borde de ataque marcado ---
    prev = None
    for i in range(81):
        t = i / 80
        sx, sy = wing_spine(t)
        if prev:
            g.taper(prev[0], prev[1] + .6, sx, sy + .6, 'e', 1.3, 1.3)
            g.taper(prev[0], prev[1] - .5, sx, sy - .5, 'F', .95, .8)
        prev = (sx, sy)

    # --- hombro emplumado (encastre) ---
    rx, ry = WING_ROOT
    g.ellipse(rx - 2, ry - 4, 4.4, 4.8, 'e')
    g.ellipse(rx - 2.5, ry - 5, 3.2, 3.4, 'f')
    return g


# -------------------------------------------------------------- CUERPO
BODY_W, BODY_H = 50, 80
CX = 25
SH_L, SH_R = (18, 36), (32, 36)   # hombros
WAIST_Y = 47


def build_body():
    g = Grid(BODY_W, BODY_H)

    # ================= PELO TRASERO (capa de atras) =================
    g.ellipse(CX, 19, 10.5, 10.0, 'K')
    g.poly([(14, 17), (36, 17), (38, 34), (36, 44), (14, 44), (12, 34)], 'K')
    for hx, hy, hl, w in [(13.5, 30, 52, 2.6), (15.5, 32, 57, 2.8), (17.5, 34, 49, 2.3),
                          (34.5, 32, 57, 2.8), (36.5, 30, 51, 2.6), (32.5, 34, 48, 2.3)]:
        g.taper(hx, hy, hx + (hx - CX) * .10, hl, 'K', w, .8,
                bow=(1 if hx > CX else -1) * 1.2)

    # ================= CUELLO Y TORSO =================
    g.poly([(22, 30), (28, 30), (29.5, 38), (20.5, 38)], 'x')   # cuello fino
    g.ellipse(CX, 31.5, 3.2, 2.6, 'X')               # sombra bajo la mandibula
    g.taper(22.4, 32, 22.0, 37, 'X', .6, .6)         # tendones del cuello
    g.taper(27.6, 32, 28.0, 37, 'X', .6, .6)
    g.ellipse(CX, 40, 7.2, 5.4, 'x')                 # pecho (mayormente tapado por la tunica)
    g.ellipse(CX, 39.5, 6.2, 4.4, 'x')
    g.ellipse(CX - .5, 38.5, 4.2, 2.6, 's')
    g.ellipse(CX, 45, 6.0, 5.0, 'x')                 # vientre hundido
    g.ellipse(CX, 44.5, 5.0, 4.0, 's')
    # clavicula y costillas
    g.taper(20, 36.5, CX - .5, 38, 'X', .7, .5)
    g.taper(30, 36.5, CX + .5, 38, 'X', .7, .5)
    for yy in (41, 43.5):
        g.taper(CX - 5.2, yy, CX - 1.6, yy + .8, 'x', .6, .5)
        g.taper(CX + 5.2, yy, CX + 1.6, yy + .8, 'x', .6, .5)

    # ================= BRAZOS =================
    def arm(sx, sy, side, bandage=False):
        ex, ey = sx + side * 10, sy + 10           # codo
        wx, wy = sx + side * 12.5, sy + 20         # muneca
        g.taper(sx, sy, ex, ey, 'X', 2.7, 2.0, bow=side * 1.5)
        g.taper(sx, sy, ex, ey, 'x', 2.1, 1.5, bow=side * 1.5)
        g.taper(sx - side * .5, sy, ex - side * .5, ey, 's', 1.2, .85, bow=side * 1.5)
        g.taper(ex, ey, wx, wy, 'X', 2.0, 1.6, bow=-side * 1.7)
        g.taper(ex, ey, wx, wy, 'x', 1.5, 1.15, bow=-side * 1.7)
        g.taper(ex - side * .4, ey, wx - side * .4, wy, 's', .85, .6, bow=-side * 1.7)
        if bandage:
            b0 = (sx + side * 4, sy + 4.5)
            b1 = (ex + side * 1.2, ey + 1.5)
            g.taper(b0[0], b0[1], b1[0], b1[1], 'b', 2.9, 2.5, bow=side * 1.1)
            g.taper(b0[0], b0[1], b1[0], b1[1], 'B', 2.2, 1.8, bow=side * 1.1)
            for k in range(3):
                t = .2 + k * .3
                bx = b0[0] + (b1[0] - b0[0]) * t
                by = b0[1] + (b1[1] - b0[1]) * t
                g.taper(bx - 2.4, by - .8, bx + 2.4, by + 1.0, 'b', .5, .5)
            g.ellipse(b1[0] + side * .5, b1[1] + 1, 1.3, 1.0, 'o')
        # mano huesuda + dedos largos con garras
        g.ellipse(wx, wy + 1.5, 3.0, 2.6, 'X')
        g.ellipse(wx, wy + 1.2, 2.3, 2.0, 'x')
        g.ellipse(wx - side * .4, wy + .6, 1.5, 1.2, 's')
        for (fa, fl) in [(52, 8.0), (72, 10.0), (92, 10.5), (112, 8.5), (133, 6.0)]:
            a = math.radians(fa if side > 0 else 180 - fa)
            fx = wx + math.cos(a) * fl
            fy = wy + 1.5 + math.sin(a) * fl
            g.taper(wx, wy + 1.5, fx, fy, 'X', 1.25, .85, bow=side * .9)
            g.taper(wx, wy + 1.5, wx + (fx - wx) * .8, wy + 1.5 + (fy - wy - 1.5) * .8,
                    'x', .8, .6, bow=side * .9)
            g.taper(wx + (fx - wx) * .3, wy + 1.5 + (fy - wy - 1.5) * .3,
                    wx + (fx - wx) * .7, wy + 1.5 + (fy - wy - 1.5) * .7, 's', .45, .4,
                    bow=side * .9)
            # garra
            cx2, cy2 = wx + (fx - wx) * 1.02, wy + 1.5 + (fy - wy - 1.5) * 1.02
            g.taper(wx + (fx - wx) * .88, wy + 1.5 + (fy - wy - 1.5) * .88, cx2, cy2,
                    'c', .95, .55)
            g.put(cx2, cy2, 'C')
            g.put(cx2, cy2 + 1, 'c')

    arm(SH_L[0], SH_L[1], -1, bandage=True)
    arm(SH_R[0], SH_R[1], 1)

    # ================= HARAPOS =================
    # tunica: tela que cruza el torso en diagonal (un hombro descubierto)
    g.poly([(18.5, 38), (25, 42), (31.5, 36.5), (32.5, WAIST_Y + 1), (17.5, WAIST_Y + 1)], 'r')
    g.poly([(18.5, 38), (25, 42), (31.5, 36.5), (31.5, 38.5), (25, 44), (18.5, 40)], 'v')
    g.poly([(24, 42), (32.5, 37.5), (32.5, 41), (25.5, 45.5)], 'R')   # banda diagonal clara
    g.taper(19.5, 42, 21.5, WAIST_Y, 'v', .8, 1.0, bow=.5)            # pliegues
    g.taper(29.5, 43, 28.0, WAIST_Y, 'v', .8, 1.0, bow=-.5)
    # cinto de cuerda
    g.taper(17.0, WAIST_Y, 33.0, WAIST_Y, 'V', 1.3, 1.3, bow=-.5)
    g.taper(17.5, WAIST_Y - .9, 32.5, WAIST_Y - .9, 'R', .6, .6, bow=-.5)
    # falda de tela: cae casi recta y se abre en tiras rasgadas con huecos entre medio
    g.poly([(17.5, WAIST_Y), (32.5, WAIST_Y), (34, 56), (16, 56)], 'r')
    g.poly([(17.5, WAIST_Y), (24, WAIST_Y), (24.5, 56), (16, 56)], 'v')
    g.taper(20.5, WAIST_Y + 1, 19.8, 55, 'V', .6, .6)     # pliegues de la tela
    g.taper(25.2, WAIST_Y + 1, 25.6, 55, 'V', .6, .6)
    g.taper(29.6, WAIST_Y + 1, 30.2, 55, 'V', .6, .6)
    # tiras: separadas entre si, con el fondo visible en los huecos
    strips = [(16.6, 2.6, 63, 'v'), (19.6, 2.8, 71, 'r'), (22.4, 2.4, 66, 'V'),
              (25.2, 2.9, 74, 'r'), (28.0, 2.5, 64, 'v'), (30.8, 2.7, 70, 'r'),
              (33.2, 2.3, 61, 'v')]
    for i, (sx, wdt, end, tone) in enumerate(strips):
        drift = (sx - CX) * .16 + (0.9 if i % 2 else -0.7)
        hw = wdt / 2
        g.poly([(sx - hw, 54), (sx + hw, 54),
                (sx + hw * .8 + drift, end - 4),
                (sx + drift, end),
                (sx - hw * .8 + drift, end - 5)], tone)
        # borde oscuro a un costado para despegar la tira de la de al lado
        g.poly([(sx - hw, 54), (sx - hw + .9, 54),
                (sx - hw * .8 + drift + .9, end - 5),
                (sx - hw * .8 + drift, end - 5)], 'V')
        # punta deshilachada
        g.taper(sx + drift, end - 2, sx + drift + (1 if i % 2 else -1) * .8, end + 3,
                'V', .7, .35)
    # manchas de sangre irregulares
    for (bx, by, rr) in ((22.0, 49, 1.4), (28.5, 55, 1.0), (19.8, 60, 1.0)):
        g.ellipse(bx, by, rr, rr * .8, 'o')
        g.put(bx + rr, by + 1, 'o')

    # ================= PELO DELANTERO =================
    # corona y flequillo: enmarca la cara sin taparla
    g.poly([(14, 13), (36, 13), (37, 20), (33, 16), (30.5, 13.5),
            (19.5, 13.5), (17, 16), (13, 20)], 'K')
    g.ellipse(CX, 14.5, 10.2, 5.2, 'K')
    g.taper(17.5, 15, 15.0, 46, 'K', 3.0, 2.4, bow=-2.0)     # mechon lateral izq
    g.taper(32.5, 15, 35.0, 47, 'K', 3.0, 2.4, bow=2.0)      # mechon lateral der
    g.taper(19.5, 14, 17.6, 30, 'K', 1.7, 1.1, bow=-.8)      # mechon sobre la sien
    g.taper(30.5, 14, 32.6, 31, 'K', 1.7, 1.1, bow=.8)
    g.taper(22.0, 13.5, 20.6, 19.5, 'K', 1.3, .7, bow=-.5)   # mechones sobre la frente
    g.taper(28.0, 13.5, 29.4, 20.0, 'K', 1.3, .7, bow=.5)
    g.taper(25.4, 13.0, 26.4, 17.5, 'K', 1.0, .5, bow=.3)
    # brillos
    g.taper(18.5, 17, 16.4, 42, 'k', 1.0, 1.0, bow=-1.6)
    g.taper(31.5, 17, 33.8, 43, 'k', 1.0, 1.0, bow=1.6)
    g.taper(21, 12.2, 29, 12.2, 'j', .8, .8, bow=-1.1)
    g.taper(19.6, 14.5, 17.8, 26, 'k', .6, .6, bow=-.7)
    # puntas irregulares del pelo largo
    for (hx, hy, hl, w) in [(14.6, 34, 53, 2.1), (16.4, 36, 58, 2.3), (18.2, 38, 50, 1.8),
                            (35.4, 34, 53, 2.1), (33.6, 36, 58, 2.3), (31.8, 38, 49, 1.8)]:
        g.taper(hx, hy, hx + (hx - CX) * .12, hl, 'K', w, .7,
                bow=(1 if hx > CX else -1) * 1.0)
    # ================= CARA =================
    g.ellipse(CX, 22, 8.0, 9.6, 'x')                  # craneo
    g.ellipse(CX, 22, 7.0, 8.6, 's')
    g.ellipse(CX - .6, 20.5, 5.6, 6.6, 'S')           # luz frontal
    g.ellipse(CX, 27.5, 5.4, 5.0, 's')                # mandibula
    g.ellipse(CX, 29.5, 3.8, 3.2, 'x')
    # pomulos hundidos
    g.ellipse(CX - 5.6, 24, 1.9, 2.6, 'x')
    g.ellipse(CX + 5.6, 24, 1.9, 2.6, 'x')
    # ceja/frente en sombra
    g.ellipse(CX, 17.6, 6.2, 2.0, 'x')
    # cuencas: grandes y negras, se leen de lejos
    for ex in (CX - 3.4, CX + 3.4):
        g.ellipse(ex, 20.2, 2.7, 2.5, 'X')
        g.ellipse(ex, 20.4, 2.0, 1.9, 'E')
    g.put(CX - 4.2, 19.4, 'o')
    g.put(CX + 4.4, 19.6, 'o')
    # nariz consumida
    g.taper(CX, 22.6, CX - .4, 24.4, 'X', .55, .9)
    g.put(CX + 1, 24.4, 'X')
    # boca abierta gritando
    g.ellipse(CX, 28.4, 4.3, 4.8, 'X')
    g.ellipse(CX, 28.6, 3.5, 4.0, 'M')
    g.ellipse(CX, 29.4, 2.4, 2.8, 'm')
    for dx in (-2, -1, 0, 1, 2):
        g.put(CX + dx, 25.0, 'T')
        g.put(CX + dx, 32.2, 'T')
    for dx in (-2.6, 2.6):
        g.put(CX + dx, 26.0, 'T')
        g.put(CX + dx, 31.2, 'T')
    g.put(CX - 1.5, 26.0, 'T')
    g.put(CX + 1.5, 26.0, 'T')
    # desgarro en la mejilla
    g.taper(CX + 5.0, 25.5, CX + 6.2, 28.5, 'X', .7, .6)
    g.put(CX + 5.6, 27, 'o')

    return g


# ------------------------------------------------------------- RENDER
def render(rows_list, scale, bg=(16, 20, 18)):
    h = len(rows_list)
    w = len(rows_list[0])
    img = Image.new('RGB', (w * scale, h * scale), bg)
    px = img.load()
    for y, row in enumerate(rows_list):
        for x, ch in enumerate(row):
            col = PAL.get(ch)
            if col is None:
                continue
            for dy in range(scale):
                for dx in range(scale):
                    px[x * scale + dx, y * scale + dy] = col
    return img


def compose_preview():
    """cuerpo + dos alas, para revisar el conjunto"""
    body = build_body().rows()
    wing = build_wing().rows()
    PADX, PADY = 34, 10
    W = BODY_W + PADX * 2
    H = BODY_H + PADY + 6
    canvas = [['.'] * W for _ in range(H)]

    def blit(rows, ox, oy, mirror=False):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == '.':
                    continue
                xx = (len(row) - 1 - x) if mirror else x
                X, Y = ox + xx, oy + y
                if 0 <= X < W and 0 <= Y < H:
                    canvas[Y][X] = ch

    wrx, wry = WING_ROOT
    # ala izquierda: raiz sobre el hombro izquierdo
    blit(wing, PADX + SH_L[0] - wrx, PADY + SH_L[1] - wry)
    # ala derecha: espejada
    blit(wing, PADX + SH_R[0] - (WING_W - 1 - wrx), PADY + SH_R[1] - wry, mirror=True)
    blit(body, PADX, PADY)
    return [''.join(r) for r in canvas]


if __name__ == '__main__':
    render(compose_preview(), 5).save('/home/claude/w/arpia_preview.png')
    render(build_body().rows(), 6).save('/home/claude/w/arpia_body.png')
    render(build_wing().rows(), 6).save('/home/claude/w/arpia_wing.png')
    print('ok')


# ==================================================================
#  MARCA DE BUFF: alas rojas que aparecen sobre el zombie potenciado
# ==================================================================
MARK_PAL = {
    '.': None,
    'W': (255, 70, 52),     # rojo brillante
    'w': (188, 28, 24),     # rojo medio
    'q': (120, 14, 14),     # rojo oscuro
    'L': (255, 168, 140),   # luz
}

MARK_W, MARK_H = 33, 15


def build_mark():
    """par de alas rojas abiertas: sigilo sobre el zombie potenciado"""
    g = Grid(MARK_W, MARK_H)
    cx, cy = MARK_W // 2, MARK_H // 2 + 1

    def half(sign):
        # plumas abriendose hacia afuera: la del medio es la mas larga
        plumas = [((6.5, -4.4), 1.25, 'w'),
                  ((9.8, -2.8), 1.35, 'W'),
                  ((12.0, -0.7), 1.40, 'W'),
                  ((10.4, 1.3), 1.25, 'w'),
                  ((7.2, 2.8), 1.10, 'w')]
        for (dx, dy), w0, tone in plumas:
            bx, by = cx + sign * 1.6, cy - .2
            tx, ty = cx + sign * dx, cy + dy
            g.taper(bx, by + .9, tx, ty + 1.1, 'q', w0 + .75, .95, bow=sign * .55)
            g.taper(bx, by, tx, ty, tone, w0, .5, bow=sign * .55)
        # hombro del ala
        g.ellipse(cx + sign * 2.2, cy - .2, 2.3, 2.5, 'q')
        g.ellipse(cx + sign * 2.0, cy - .6, 1.6, 1.7, 'w')

    half(1)
    half(-1)
    # nucleo
    g.ellipse(cx, cy - .3, 1.7, 2.4, 'q')
    g.ellipse(cx, cy - .4, 1.1, 1.7, 'w')
    g.ellipse(cx, cy - .7, .7, 1.1, 'W')
    g.put(cx, cy - 1.6, 'L')
    return g


# ==================================================================
#  ZOMBIE del juego (sprite real de enemies.js) para mostrar el buff
# ==================================================================
ZPAL = {
    '.': None,
    'H': (74, 51, 32), 'h': (107, 74, 47), 'g': (138, 106, 66),
    'S': (123, 191, 74), 's': (63, 107, 38), 'L': (168, 224, 112),
    'x': (90, 34, 19), 'D': (26, 16, 8), 'P': (224, 72, 58),
    'M': (90, 16, 16), 'm': (160, 40, 40), 'T': (216, 208, 184),
    'C': (58, 69, 80), 'c': (35, 44, 52), 'W': (194, 58, 58),
    'w': (122, 31, 31), 'B': (90, 63, 34), 'b': (63, 43, 22),
    'y': (138, 101, 64), 'N': (216, 216, 200),
}

ZOMBIE = [
    ".....HH.HH.HH.....",
    "....HHhHHHhHHH....",
    "...HHhHHHHhHHHH...",
    "..HhHHhHHhSSSSSs..",
    "..hHhSSSLSSSSSss..",
    "..hsSSSSSDDDDDss..",
    "..sSSSSSSDDPDDss..",
    "..SSSSSSsDDDDDss..",
    "..SSSSSSSsMMTmss..",
    "...SSsSSSsMmsSS...",
    "....SsSSSSSSsS....",
    "......sSSSSs......",
    "...SSsCCCcCCCCc...",
    ".sSCCcWwWCCCCCcSSN",
    ".sSCCcwWwCCCCcSSNN",
    ".sSCCcWwcCCCCcSSN.",
    ".sSCcCSSssSCCcsS..",
    "..sBBbBBBBBbBBb...",
    "...bBBBBBBBBBBb...",
    "....BbyB..BbyB....",
]
