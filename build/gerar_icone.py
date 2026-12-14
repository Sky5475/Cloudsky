# Génère assets/icon.png (512) et assets/icon.ico (16 à 256) pour CloudSky.
# Design assorti à l'interface : carré arrondi bleu nuit, nuage bleu ciel lumineux
# et flèche de sauvegarde jaune soleil. Lisible même en 16 px.
import os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

S = 1024
AQUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(AQUI, '..', 'assets')
os.makedirs(OUT, exist_ok=True)

# Couleurs de l'interface (renderer/style.css)
FOND_HAUT = (11, 26, 46)
FOND_BAS = (5, 11, 22)
BLEU = (56, 189, 248)
BLEU_CLAIR = (125, 211, 252)
BLEU_PROFOND = (37, 99, 235)
JAUNE = (250, 204, 21)
JAUNE_CLAIR = (253, 240, 138)
AMBRE = (245, 158, 11)


def melange(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


def degrade_vertical(size, stops):
    """stops = [(position 0..1, couleur RGB), ...]"""
    w, h = size
    img = Image.new('RGBA', size)
    d = ImageDraw.Draw(img)
    stops = sorted(stops)
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            p0, c0 = stops[i]
            p1, c1 = stops[i + 1]
            if p0 <= t <= p1:
                k = (t - p0) / max(1e-6, p1 - p0)
                c = melange(c0, c1, k)
                break
        else:
            c = stops[-1][1]
        d.line([(0, y), (w, y)], fill=c + (255,))
    return img


def halo(mask, couleur, flou, alpha):
    """Lueur douce à partir d'un masque (blanc = opaque)."""
    a = mask.filter(ImageFilter.GaussianBlur(flou))
    if alpha < 255:
        a = a.point(lambda v: v * alpha // 255)
    g = Image.new('RGBA', mask.size, couleur + (255,))
    g.putalpha(a)
    return g


def masque_ellipse(box):
    m = Image.new('L', (S, S), 0)
    ImageDraw.Draw(m).ellipse(box, fill=255)
    return m


def masque_nuage():
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle((196, 500, 828, 700), 100, fill=255)
    d.ellipse((218, 408, 442, 632), fill=255)   # gauche
    d.ellipse((335, 275, 675, 615), fill=255)   # centre (le plus gros)
    d.ellipse((558, 373, 822, 637), fill=255)   # droite
    return m


def masque_fleche():
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    # pointe de la flèche (vers le haut, dans le nuage)
    d.polygon([(512, 462), (614, 604), (410, 604)], fill=255)
    # hampe arrondie qui descend sous le nuage
    d.rounded_rectangle((474, 574, 550, 806), 26, fill=255)
    return m


# ---------- fond : carré arrondi bleu nuit ----------
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
squircle = Image.new('L', (S, S), 0)
ImageDraw.Draw(squircle).rounded_rectangle((36, 36, S - 36, S - 36), 232, fill=255)

fond = degrade_vertical((S, S), [(0.0, FOND_HAUT), (1.0, FOND_BAS)])
# lueurs discrètes, comme le fond de l'application
fond.alpha_composite(halo(masque_ellipse((40, 10, 760, 560)), BLEU, 170, 34))
fond.alpha_composite(halo(masque_ellipse((600, 620, 1020, 1040)), JAUNE, 180, 26))
img.paste(fond, (0, 0), squircle)

# contour fin du carré
bord = Image.new('RGBA', (S, S), (0, 0, 0, 0))
ImageDraw.Draw(bord).rounded_rectangle((40, 40, S - 40, S - 40), 228, outline=(35, 64, 95, 170), width=7)
img.alpha_composite(bord)

# ---------- nuage ----------
nuage = masque_nuage()
img.alpha_composite(halo(nuage, BLEU, 54, 92))                    # lueur extérieure
corps = degrade_vertical((S, S), [(0.26, BLEU_CLAIR), (0.52, BLEU), (0.72, BLEU_PROFOND)])
img.paste(corps, (0, 0), nuage)

# reflet lumineux en haut du nuage
reflet = Image.new('L', (S, S), 0)
ImageDraw.Draw(reflet).ellipse((360, 300, 650, 470), fill=255)
reflet = reflet.filter(ImageFilter.GaussianBlur(34))
reflet = ImageChops.multiply(reflet, nuage)
if reflet.getextrema()[1] > 0:
    reflet = reflet.point(lambda v: v * 90 // 255)
blanc = Image.new('RGBA', (S, S), (235, 250, 255, 255))
blanc.putalpha(reflet)
img.alpha_composite(blanc)

# ---------- flèche de sauvegarde ----------
fleche = masque_fleche()
ombre = Image.new('L', (S, S), 0)
ombre.paste(fleche, (0, 18))
img.alpha_composite(halo(ombre, (3, 8, 18), 16, 120))             # ombre portée
img.alpha_composite(halo(fleche, JAUNE, 34, 70))                  # lueur jaune
cor_fleche = degrade_vertical((S, S), [(0.44, JAUNE_CLAIR), (0.62, JAUNE), (0.80, AMBRE)])
img.paste(cor_fleche, (0, 0), fleche)

# petit reflet sur la hampe
brilho = Image.new('L', (S, S), 0)
ImageDraw.Draw(brilho).rounded_rectangle((490, 590, 507, 770), 9, fill=255)
brilho = brilho.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * 110 // 255)
reflexo = Image.new('RGBA', (S, S), (255, 250, 220, 255))
reflexo.putalpha(brilho)
img.alpha_composite(reflexo)

# ---------- export ----------
png = img.resize((512, 512), Image.LANCZOS)
png.save(os.path.join(OUT, 'icon.png'))
img.save(os.path.join(OUT, 'icon.ico'),
         sizes=[(16, 16), (20, 20), (24, 24), (32, 32), (40, 40), (48, 48), (64, 64), (96, 96), (128, 128), (256, 256)])
print('icône générée : assets/icon.png (512) et assets/icon.ico (16–256)')
