"""Демо-манга «Оқу», глава 2: «図書館の猫 第二話» (Кот из библиотеки.
Глава 2). Страницы БЕЗ готового перевода — их переводит ИИ прямо на сайте
(для показа на защите: видно, как перевод появляется и запоминается).

Запуск (Windows, нужны Pillow и шрифт Yu Gothic):
    python tools/make_manga2.py app/demo/manga2
"""
import json
import sys
from pathlib import Path

from PIL import ImageDraw

from manga_art import (INK, PAPER, BOXES, G, H, M, W, book, bubble, caption,
                       cat, clip, girl, new_page, rider, sfx, shelves,
                       speed_lines, steppe, tone)

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)


def yurt(img, cx, cy, s=1.0):
    """Юрта: купол, дверь, орнамент-полоса."""
    d = ImageDraw.Draw(img)
    def S(v): return v * s
    d.rectangle((cx - S(120), cy - S(60), cx + S(120), cy + S(60)),
                fill=PAPER, outline=INK, width=3)
    d.chord((cx - S(130), cy - S(150), cx + S(130), cy + S(30)), 180, 360,
            fill=(225, 225, 225), outline=INK, width=3)
    d.line((cx - S(120), cy - S(30), cx + S(120), cy - S(30)), fill=INK,
           width=int(S(10)))
    for k in range(-5, 6):
        d.line((cx + k * S(20), cy - S(25), cx + k * S(20) + S(8), cy - S(35)),
               fill=PAPER, width=2)
    d.rectangle((cx - S(26), cy - S(10), cx + S(26), cy + S(60)),
                fill=(70, 70, 70), outline=INK, width=3)
    d.ellipse((cx - S(18), cy - S(158), cx + S(18), cy - S(142)), fill=INK)


# ===================== Страница 1 =====================
p = new_page()
A = (M, M, W - M, 600)
B = (M, 600 + G, W * .5, H - M)
C = (W * .5 + G, 600 + G, W - M, H - M)
def pA(im, w, h):
    hz = steppe(im, (0, 0, w, h))
    rider(im, w * .62, hz + 40, 1.25)
clip(p, A, pA)
caption(p, 1, "c1", A[2] - 120, A[1] + 22, ["第二話", "草原の約束"], 30)
bubble(p, 1, "b1", A[0] + 150, A[1] + 200, ["よく来た、", "小さな", "読者よ。"],
       32, tail=(A[0] + 330, A[1] + 230))
sfx(p, 1, "s1", A[0] + 360, A[3] - 150, "ヒヒーン", 52, angle=8)
clip(p, B, lambda im, w, h: (speed_lines(im, (0, 0, w, h), (w * .5, h * .4),
                                         n=50, color=(190, 190, 190)),
                             girl(im, w * .5, h * .42, 1.15, "happy")))
bubble(p, 1, "b2", B[0] + 110, B[1] + 140, ["あなたは", "誰？"], 32,
       tail=(B[0] + 200, B[1] + 300))
clip(p, C, lambda im, w, h: (tone(im, (0, 0, w, h), step=7,
                                  fill=(200, 200, 200)),
                             cat(im, w * .55, h * .62, 1.2)))
bubble(p, 1, "b3", C[0] + 120, C[1] + 160, ["この物語の", "主人公さ。"], 28,
       tail=(C[0] + 220, C[1] + 360))
p.save(OUT / "p1.png", optimize=True)

# ===================== Страница 2 =====================
p = new_page()
A = (M, M, W - M, 560)
B = (M, 560 + G, W * .55, H - M)
C = (W * .55 + G, 560 + G, W - M, H - M)
def pA2(im, w, h):
    hz = steppe(im, (0, 0, w, h))
    yurt(im, w * .55, hz + 10, 1.1)
clip(p, A, pA2)
caption(p, 2, "c1", A[0] + 24, A[1] + 22, ["夕暮れ、", "ユルトの前で。"], 26)
def pB2(im, w, h):
    tone(im, (0, 0, w, h), step=8, fill=(170, 170, 170))
    rider(im, w * .55, h * .78, .9)
clip(p, B, pB2)
bubble(p, 2, "b1", B[0] + 130, B[1] + 170, ["この物語は", "まだ", "終わって", "いない。"],
       30, tail=(B[0] + 270, B[1] + 380))
clip(p, C, lambda im, w, h: girl(im, w * .5, h * .5, 1.0, "shock"))
bubble(p, 2, "b2", C[0] + 105, C[1] + 130, ["どういう", "こと？"], 30,
       tail=(C[0] + 170, C[1] + 290))
# Шёпот мелким шрифтом — проверка, что ИИ видит и маленький текст.
bubble(p, 2, "b3", C[0] + 250, C[3] - 120, ["ページが", "白い…"], 18, think=True)
p.save(OUT / "p2.png", optimize=True)

# ===================== Страница 3 =====================
p = new_page()
A = (M, M, W - M, 600)
B = (M, 600 + G, W * .48, H - M)
C = (W * .48 + G, 600 + G, W - M, H - M)
def pA3(im, w, h):
    tone(im, (0, 0, w, h), step=6, fill=(90, 90, 90))
    book(im, w * .5, h * .55, 1.9, open_=True, glow=True)
clip(p, A, pA3)
caption(p, 3, "c1", A[2] - 110, A[1] + 22, ["白い", "ページ。"], 30)
clip(p, B, lambda im, w, h: (shelves(im, (0, 0, w, h * .5)),
                             cat(im, w * .5, h * .62, 1.3)))
bubble(p, 3, "b1", B[0] + 115, B[1] + 150, ["誰も", "最後まで", "読まなかった", "んだ。"],
       28, tail=(B[0] + 200, B[1] + 400))
def pC3(im, w, h):
    speed_lines(im, (0, 0, w, h), (w * .5, h * .45), n=120)
    girl(im, w * .45, h * .42, 1.15, "happy", arm_up=True)
clip(p, C, pC3)
bubble(p, 3, "b2", C[0] + 120, C[1] + 140, ["じゃあ、", "わたしが", "読む！"], 34,
       shout=True)
sfx(p, 3, "s1", C[2] - 170, C[3] - 170, "ドキッ", 56, angle=-10)
p.save(OUT / "p3.png", optimize=True)

# ===================== Страница 4 =====================
p = new_page()
A = (M, M, W - M, 520)
B = (M, 520 + G, W * .5, 1050)
C = (W * .5 + G, 520 + G, W - M, 1050)
D = (M, 1050 + G, W - M, H - M)
def pA4(im, w, h):
    speed_lines(im, (0, 0, w, h), (w * .5, h * .5), n=160,
                color=(120, 120, 120))
    book(im, w * .5, h * .55, 1.4, open_=True, glow=True)
clip(p, A, pA4)
sfx(p, 4, "s1", A[0] + 40, A[1] + 40, "シュウウ", 64)
caption(p, 4, "c1", A[2] - 125, A[1] + 22, ["気がつくと…"], 30)
clip(p, B, lambda im, w, h: (shelves(im, (0, 0, w, h * .6)),
                             girl(im, w * .5, h * .5, 1.05, "shock")))
bubble(p, 4, "b1", B[0] + 110, B[1] + 140, ["戻って", "きた…！"], 32,
       tail=(B[0] + 200, B[1] + 290))
clip(p, C, lambda im, w, h: (tone(im, (0, 0, w, h), step=7,
                                  fill=(205, 205, 205)),
                             cat(im, w * .6, h * .62, 1.15, wink=True)))
bubble(p, 4, "b2", C[0] + 115, C[1] + 150, ["明日は、", "別の本", "だよ。"], 30,
       tail=(C[0] + 230, C[1] + 320))
def pD4(im, w, h):
    tone(im, (0, 0, w, h), step=6, fill=(60, 60, 60))
    book(im, w * .5, h * .55, 1.0)
clip(p, D, pD4)
caption(p, 4, "c2", D[0] + 30, D[1] + 40, ["第二話", "おわり"], 28)
p.save(OUT / "p4.png", optimize=True)

# Рамки не сохраняем: перевод этой главы делает ИИ на сайте.
(OUT / "manga.json").write_text(json.dumps({
    "title": "Кот из библиотеки. Глава 2",
    "original_title": "図書館の猫 第二話", "author": "Команда «Оқу»",
    "language": "ja",
    "pages": [{"file": f"p{n}.png", "boxes": []} for n in range(1, 5)],
}, ensure_ascii=False, indent=1), encoding="utf-8")
print("ok", {k: len(v) for k, v in BOXES.items()})
