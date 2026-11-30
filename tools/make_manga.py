"""Демо-манга «Оқу»: «図書館の猫» (Кот из библиотеки) — своя история и
рисунки (Pillow). Японский оригинал, вертикальный текст в облачках.
Пишет PNG-страницы и manga.json с рамками реплик и переводами ru/kk/en.

Запуск (Windows, нужны Pillow и шрифт Yu Gothic):
    python tools/make_manga.py app/demo/manga
"""
import json
import sys
from pathlib import Path

from manga_art import *  # noqa: F401,F403 — рисовалка
from manga_art import BOXES, H, W

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

# ===================== Страница 1 =====================
p = new_page()
A = (M, M, W - M, 470)
B = (M, 470 + G, 470, H - M)
C = (470 + G, 470 + G, W - M, H - M)
clip(p, A, lambda im, w, h: (shelves(im, (0, 0, w, h)),
                             tone(im, (0, h - 60, w, h), step=6, fill=(120, 120, 120))))
caption(p, 1, "c1", A[2] - 120, A[1] + 22, ["放課後の", "図書館。"], 30)
clip(p, B, lambda im, w, h: (shelves(im, (0, 0, w, h * .55)), girl(im, w * .5, h * .55, 1.25, "calm", arm_up=True)))
bubble(p, 1, "b1", B[0] + 110, B[1] + 150, ["あれ？", "この本、", "見たことない…"], 30, tail=(B[0] + 210, B[1] + 330))
clip(p, C, lambda im, w, h: (tone(im, (0, 0, w, h), step=8, fill=(205, 205, 205)),
                             shelves(im, (0, h * .45, w, h)), cat(im, w * .52, h * .30, 1.35)))
bubble(p, 1, "b2", C[0] + 105, C[3] - 210, ["やっと", "来たね、", "アヤ。"], 32, tail=(C[0] + 190, C[1] + 330))
sfx(p, 1, "s1", C[2] - 190, C[1] + 20, "ニャ", 64)
p.save(OUT / "p1.png", optimize=True)

# ===================== Страница 2 =====================
p = new_page()
A = (M, M, W - M, 560)
B = (M, 560 + G, W * .48, H - M)
C = (W * .48 + G, 560 + G, W - M, H - M)
def pA(im, w, h):
    speed_lines(im, (0, 0, w, h), (w * .5, h * .55))
    girl(im, w * .5, h * .38, 1.45, "shock")
clip(p, A, pA)
bubble(p, 2, "b1", A[0] + 140, A[1] + 200, ["ね、猫が", "しゃべった", "！？"], 40, shout=True)
clip(p, B, lambda im, w, h: (tone(im, (0, 0, w, h), step=7, fill=(170, 170, 170)), cat(im, w * .5, h * .55, 1.5, wink=True)))
bubble(p, 2, "b2", B[0] + 110, B[1] + 160, ["驚くのは", "まだ早い。"], 32, tail=(B[0] + 190, B[1] + 380))
def pC(im, w, h):
    shelves(im, (0, 0, w, h * .4))
    book(im, w * .45, h * .62, 1.5)
    cat(im, w * .78, h * .72, .8)
clip(p, C, pC)
bubble(p, 2, "b3", C[0] + 120, C[1] + 150, ["その本を", "開いて", "ごらん。"], 30, tail=(C[0] + 330, C[1] + 470))
p.save(OUT / "p2.png", optimize=True)

# ===================== Страница 3 =====================
p = new_page()
A = (M, M, W - M, 520)
B = (M, 520 + G, W - M, 1000)
C = (M, 1000 + G, W - M, H - M)
def pA3(im, w, h):
    speed_lines(im, (0, 0, w, h), (w * .5, h * .55), n=140, color=(110, 110, 110))
    book(im, w * .5, h * .6, 1.7, open_=True, glow=True)
clip(p, A, pA3)
caption(p, 3, "c1", A[2] - 125, A[1] + 22, ["ページから", "風が吹いた。"], 28)
sfx(p, 3, "s1", A[0] + 40, A[1] + 30, "パァッ", 74)
def pB3(im, w, h):
    hz = steppe(im, (0, 0, w, h))
    rider(im, w * .72, hz + 10, .55)
    girl(im, w * .2, h * .32, 1.05, "shock")
clip(p, B, pB3)
bubble(p, 3, "b1", B[0] + 330, B[1] + 140, ["ここは…", "草原？"], 34, tail=(B[0] + 210, B[1] + 220))
def pC3(im, w, h):
    steppe(im, (0, 0, w, h), sun=False)
    cat(im, w * .3, h * .45, 1.15)
clip(p, C, pC3)
bubble(p, 3, "b2", C[0] + 560, C[1] + 160, ["読んだ", "物語の", "中だよ。"], 32, tail=(C[0] + 380, C[1] + 170))
p.save(OUT / "p3.png", optimize=True)

# ===================== Страница 4 =====================
p = new_page()
A = (M, M, W - M, 600)
B = (M, 600 + G, W * .5, 1080)
C = (W * .5 + G, 600 + G, W - M, 1080)
D = (M, 1080 + G, W - M, H - M)
def pA4(im, w, h):
    hz = steppe(im, (0, 0, w, h))
    speed_lines(im, (0, 0, w, h), (w * .1, h * .6), n=50, color=(160, 160, 160))
    rider(im, w * .55, hz + 70, 1.5)
clip(p, A, pA4)
bubble(p, 4, "b1", A[0] + 130, A[1] + 180, ["旅人よ、", "道に", "迷ったか？"], 32, tail=(A[0] + 330, A[1] + 200))
clip(p, B, lambda im, w, h: (speed_lines(im, (0, 0, w, h), (w * .5, h * .5), n=60, color=(180, 180, 180)),
                             girl(im, w * .5, h * .35, 1.1, "happy")))
bubble(p, 4, "b2", B[0] + 110, B[1] + 140, ["わたし、", "続きが", "知りたい！"], 30, tail=(B[0] + 200, B[1] + 260))
clip(p, C, lambda im, w, h: (tone(im, (0, 0, w, h), step=7, fill=(190, 190, 190)), cat(im, w * .66, h * .66, 1.1, wink=True)))
bubble(p, 4, "b3", C[0] + 105, C[1] + 150, ["しっかり", "つかまって！"], 28, tail=(C[0] + 215, C[1] + 300))
def pD(im, w, h):
    tone(im, (0, 0, w, h), step=6, fill=(60, 60, 60))
    d = ImageDraw.Draw(im)
    d.rectangle((0, h * .7, w, h), fill=(30, 30, 30))
    book(im, w * .5, h * .55, 1.1, open_=True)
clip(p, D, pD)
caption(p, 4, "c1", D[2] - 150, D[1] + 20, ["物語は、", "読む人を", "待っている。"], 26)
caption(p, 4, "c2", D[0] + 30, D[1] + 50, ["つづく"], 30)
p.save(OUT / "p4.png", optimize=True)

# ---------- Тексты: оригинал и переводы ----------
TEXT = {
    1: {"c1": ("放課後の図書館。", "Библиотека после уроков.", "Сабақтан кейінгі кітапхана.", "The library, after school."),
        "b1": ("あれ？この本、見たことない…", "Хм? Эту книгу я раньше не видела…", "Ой? Бұл кітапты бұрын көрмеппін…", "Huh? I've never seen this book before…"),
        "b2": ("やっと来たね、アヤ。", "Наконец-то ты пришла, Ая.", "Ақыры келдің бе, Ая.", "You finally came, Aya."),
        "s1": ("ニャ", "Мяу", "Мияу", "Meow")},
    2: {"b1": ("ね、猫がしゃべった！？", "К-кот заговорил?!", "М-мысық сөйледі ме?!", "Th-the cat talked?!"),
        "b2": ("驚くのはまだ早い。", "Удивляться ещё рано.", "Таңғалуға әлі ерте.", "Too early to be surprised."),
        "b3": ("その本を開いてごらん。", "Открой-ка эту книгу.", "Сол кітапты ашып көрші.", "Go on, open that book.")},
    3: {"c1": ("ページから風が吹いた。", "Из страниц подул ветер.", "Беттерден жел соқты.", "Wind blew out of the pages."),
        "s1": ("パァッ", "Вжух!", "Жарқ!", "Fwoosh!"),
        "b1": ("ここは…草原？", "Где это мы… степь?", "Бұл қай жер… дала ма?", "Where… is this the steppe?"),
        "b2": ("読んだ物語の中だよ。", "Мы внутри истории, которую ты читаешь.", "Біз сен оқыған әңгіменің ішіндеміз.", "We're inside the story you read.")},
    4: {"b1": ("旅人よ、道に迷ったか？", "Путник, ты сбился с дороги?", "Жолаушы, адасып қалдың ба?", "Traveller, have you lost your way?"),
        "b2": ("わたし、続きが知りたい！", "Я хочу узнать, что дальше!", "Мен әрі қарай не болатынын білгім келеді!", "I want to know what happens next!"),
        "b3": ("しっかりつかまって！", "Держись крепче!", "Мықтап ұста!", "Hold on tight!"),
        "c1": ("物語は、読む人を待っている。", "Истории ждут своих читателей.", "Әңгімелер өз оқырманын күтеді.", "Stories wait for their readers."),
        "c2": ("つづく", "Продолжение следует", "Жалғасы бар", "To be continued")},
}

pages = []
for n in range(1, 5):
    boxes = []
    for b in BOXES[n]:
        src, ru, kk, en = TEXT[n][b["key"]]
        boxes.append({"x": round(b["x"] / W * 100, 2), "y": round(b["y"] / H * 100, 2),
                      "w": round(b["w"] / W * 100, 2), "h": round(b["h"] / H * 100, 2),
                      "shape": "oval" if b["key"].startswith("b") else "rect",
                      "src": src, "ru": ru, "kk": kk, "en": en})
    pages.append({"file": f"p{n}.png", "boxes": boxes})
(OUT / "manga.json").write_text(json.dumps({
    "title": "Кот из библиотеки", "original_title": "図書館の猫", "author": "Команда «Оқу»",
    "language": "ja", "pages": pages}, ensure_ascii=False, indent=1), encoding="utf-8")
print("ok", [len(p["boxes"]) for p in pages])
