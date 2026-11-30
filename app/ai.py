"""ИИ-функции «Оқу»: трейлеры книг и перевод манги.

* :func:`generate_trailer` — сценарий трейлера книги: 5–6 сцен из готового
  каталога анимаций и интригующие подписи без спойлеров концовки;
* :func:`translate_page` — перевод страницы манги/комикса с любого языка:
  модель находит на картинке реплики (облачка, подписи, звуки) и возвращает
  их рамки и перевод; сайт рисует перевод поверх картинки.

Провайдеры (выбираются по тому, какой ключ задан в окружении):

1. **Google Gemini — бесплатный тариф** (``GEMINI_API_KEY``, ключ бесплатно
   выдаёт Google AI Studio, банковская карта не нужна). Основной вариант:
   запросы идут через стандартный ``urllib``, лишних пакетов не нужно.
   Модель — ``OQU_GEMINI_MODEL``, по умолчанию облегчённая Flash-Lite:
   у неё самый большой бесплатный дневной лимит.
2. **Claude (Anthropic)** — платный, запасной вариант
   (``ANTHROPIC_API_KEY`` + пакет ``anthropic``).

Ключей в коде нет. Если ни одного ключа нет, функции выбрасывают
:class:`app.service.AIUnavailableError` — сайт работает дальше, а готовые
(демо и ранее сделанные) трейлеры и переводы показываются как обычно.
"""

from __future__ import annotations

import base64
import json
import os
import re
import urllib.error
import urllib.request
from typing import Any, Optional

from app import service, svg_safe

GEMINI_MODEL = os.environ.get("OQU_GEMINI_MODEL", "gemini-flash-lite-latest")
# Рисует сцены трейлеров модель посильнее (у неё меньше бесплатных запросов
# в день, но рисунок нужен один раз на книгу). Не вышло — берём основную.
GEMINI_DRAW_MODEL = os.environ.get("OQU_GEMINI_DRAW_MODEL", GEMINI_MODEL)
# Сколько ждать рисунки. Не успел — сцены из каталога (проверка 29.11:
# модель посильнее на бесплатном тарифе иногда думала больше 5 минут).
DRAW_TIMEOUT = int(os.environ.get("OQU_GEMINI_DRAW_TIMEOUT", "120"))
GEMINI_URL = ("https://generativelanguage.googleapis.com/v1beta/models/"
              "{model}:generateContent")
CLAUDE_MODEL = os.environ.get("OQU_AI_MODEL", "claude-opus-5-5")
LANG_NAMES = {"ru": "Russian", "kk": "Kazakh", "ky": "Kyrgyz",
              "en": "English"}
# Самоназвание языка: без него облегчённые модели иногда переводят
# «на казахский» по-английски.
LANG_NATIVE = {"ru": "русский язык", "kk": "қазақ тілі (кириллица)",
               "ky": "кыргыз тили (кириллица)", "en": "English"}

# Часть «запроса»: текст или картинка — одинаково для всех провайдеров.
Part = tuple  # ("text", str) | ("image", bytes, media_type)


def provider() -> str:
    """Какой ИИ будет работать: ``gemini``, ``claude`` или ``""``."""
    if os.environ.get("GEMINI_API_KEY"):
        return "gemini"
    if os.environ.get("ANTHROPIC_API_KEY"):
        try:
            import anthropic  # noqa: F401
        except ImportError:
            return ""
        return "claude"
    return ""


def is_configured() -> bool:
    return bool(provider())


def model_name() -> str:
    return {"gemini": GEMINI_MODEL, "claude": CLAUDE_MODEL}.get(provider(),
                                                               "")


def _ask(parts: list[Part], system: str, max_tokens: int,
         schema: dict | None = None, model: str | None = None) -> str:
    """Один запрос к ИИ; возвращает текст ответа (в нём JSON).

    ``schema`` — схема ответа для Gemini (structured output): с ней модель
    не может прислать сломанный JSON. ``model`` — другая модель Gemini."""
    which = provider()
    if which == "gemini":
        return _ask_gemini(parts, system, max_tokens, schema, model)
    if which == "claude":
        return _ask_claude(parts, system, max_tokens)
    raise service.AIUnavailableError(
        "ИИ не настроен: на сервере не задан GEMINI_API_KEY "
        "(бесплатный ключ Google AI Studio)")


# --- Google Gemini (бесплатный тариф) ----------------------------------------
def _ask_gemini(parts: list[Part], system: str, max_tokens: int,
                schema: dict | None = None,
                model: str | None = None) -> str:
    body = {
        "system_instruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [
            {"text": p[1]} if p[0] == "text" else
            {"inline_data": {"mime_type": p[2], "data": base64.b64encode(
                p[1]).decode("ascii")}} for p in parts]}],
        "generationConfig": {"responseMimeType": "application/json",
                             "maxOutputTokens": max_tokens,
                             "temperature": 0.5},
    }
    if schema:
        body["generationConfig"]["responseSchema"] = schema
    request = urllib.request.Request(
        GEMINI_URL.format(model=model or GEMINI_MODEL),
        data=json.dumps(body).encode("utf-8"), method="POST",
        # Ключ — в заголовке, а не в адресе: адреса попадают в логи.
        headers={"Content-Type": "application/json",
                 "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    try:
        # Рисование (большой ответ) идёт минуты; оно работает в фоне.
        wait = DRAW_TIMEOUT if max_tokens > 20000 else 90
        with urllib.request.urlopen(request, timeout=wait) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 429:
            _raise_quota(exc)
        raise service.AIUnavailableError(
            f"ИИ временно недоступен (код {exc.code})") from None
    except (urllib.error.URLError, TimeoutError):
        raise service.AIUnavailableError("Нет связи с сервисом ИИ") from None
    candidates = data.get("candidates") or []
    if not candidates:
        raise service.AIUnavailableError("ИИ отказался обработать запрос")
    content = candidates[0].get("content") or {}
    return "".join(p.get("text", "") for p in content.get("parts", []))


def _raise_quota(exc: urllib.error.HTTPError) -> None:
    """Google отказал по лимиту бесплатного тарифа. Различаем два случая:

    * лимит в минуту (около 15 запросов) — просим подождать столько
      секунд, сколько сказал Google; сайт сам подождёт и повторит;
    * лимит в день — он обновляется в полночь по тихоокеанскому времени,
      это 13:00 по Казахстану (UTC+5).
    """
    try:
        err = json.loads(exc.read() or b"{}").get("error", {})
    except (ValueError, OSError):
        err = {}
    details = err.get("details") or []
    quotas = " ".join(str(v.get("quotaId", "")) for d in details
                      for v in d.get("violations", []) or [])
    if "PerDay" in quotas:
        raise service.AIUnavailableError(
            "Бесплатный дневной лимит ИИ исчерпан. Он обновится в 13:00 по "
            "времени Казахстана; готовые переводы и трейлеры работают") \
            from None
    delay = next((d.get("retryDelay") for d in details
                  if d.get("retryDelay")), "") or "30s"
    seconds = int(float(re.sub(r"[^0-9.]", "", delay) or 30)) + 1
    raise service.AccountLockedError(
        f"ИИ просит паузу {seconds} с (лимит запросов в минуту)",
        retry_after=min(seconds, 90)) from None


# --- Claude (платный, запасной) ----------------------------------------------
def _ask_claude(parts: list[Part], system: str, max_tokens: int) -> str:
    import anthropic
    client = anthropic.Anthropic(timeout=120.0, max_retries=2)
    content = [{"type": "text", "text": p[1]} if p[0] == "text" else
               {"type": "image", "source": {
                   "type": "base64", "media_type": p[2],
                   "data": base64.standard_b64encode(p[1]).decode("ascii")}}
               for p in parts]
    try:
        # fallbacks="default": если основная модель откажет по правилам
        # безопасности, сервер Anthropic сам повторит запрос на запасной.
        response = client.beta.messages.create(
            # Без стриминга SDK не разрешает очень большой max_tokens.
            model=CLAUDE_MODEL, max_tokens=min(max_tokens, 16000),
            system=system,
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            output_config={"effort": "medium"},
            messages=[{"role": "user", "content": content}])
    except anthropic.RateLimitError:
        raise service.AIUnavailableError(
            "ИИ перегружен, попробуйте через минуту") from None
    except anthropic.APIStatusError as exc:
        raise service.AIUnavailableError(
            f"ИИ временно недоступен (код {exc.status_code})") from None
    except anthropic.APIConnectionError:
        raise service.AIUnavailableError(
            "Нет связи с сервисом ИИ") from None
    if response.stop_reason == "refusal":
        raise service.AIUnavailableError("ИИ отказался обработать запрос")
    return "".join(b.text for b in response.content if b.type == "text")


def _json(text: str) -> Any:
    """Достать JSON из ответа (модель иногда оборачивает его в ```)."""
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.M)
    start = min([i for i in (text.find("{"), text.find("[")) if i >= 0],
                default=-1)
    if start < 0:
        raise service.AIUnavailableError("ИИ вернул ответ не в том формате")
    try:
        return json.JSONDecoder().raw_decode(text[start:])[0]
    except json.JSONDecodeError:
        salvaged = _salvage_boxes(text)
        if salvaged:
            return {"boxes": salvaged}
        raise service.AIUnavailableError(
            "ИИ вернул ответ не в том формате") from None


_STR = r'"((?:[^"\\]|\\.)*)"'
_BOX_RE = re.compile(
    r'"(?:box_2d|bbox|box)"\s*:\s*\[([^\]]*)\]'
    r'(?:(?!"(?:box_2d|bbox|box)")[\s\S])*?"original"\s*:\s*' + _STR +
    r'(?:(?!"(?:box_2d|bbox|box)")[\s\S])*?"translation"\s*:\s*' + _STR)
_SHAPE_RE = re.compile(r'"shape"\s*:\s*"(oval|rect)"')


def _salvage_boxes(text: str) -> list[dict]:
    """Запасной разбор, если модель прислала сломанный JSON (лишняя
    скобка и т. п.): вытаскиваем рамки и реплики регулярным выражением."""
    result = []
    for m in _BOX_RE.finditer(text):
        try:
            coords = [float(v) for v in m.group(1).split(",")]
            original = json.loads(f'"{m.group(2)}"')
            translation = json.loads(f'"{m.group(3)}"')
        except ValueError:
            continue
        shape = _SHAPE_RE.search(m.group(0))
        result.append({"box_2d": coords, "original": original,
                       "translation": translation,
                       "shape": shape.group(1) if shape else "rect"})
    return result


# Схемы ответов для Gemini (structured output, формат OpenAPI).
_BOXES_SCHEMA = {
    "type": "OBJECT", "required": ["boxes"],
    "properties": {"boxes": {"type": "ARRAY", "items": {
        "type": "OBJECT",
        "required": ["box_2d", "shape", "original", "translation"],
        "properties": {
            "box_2d": {"type": "ARRAY", "items": {"type": "INTEGER"}},
            "shape": {"type": "STRING", "enum": ["oval", "rect"]},
            "original": {"type": "STRING"},
            "translation": {"type": "STRING"}}}}}}


# --- Трейлер книги -----------------------------------------------------------
SCENE_HINTS = {
    "rider": "a horseman galloping across the steppe",
    "ship": "a ship on a rolling sea",
    "city": "a city street at night with lit windows",
    "castle": "a castle or palace on a hill",
    "forest": "a dark forest with fireflies",
    "yurt": "a yurt in the steppe with an eagle above",
    "train": "a steam train in motion",
    "letter": "a letter and a candle on a desk (secrets, love, news)",
    "duel": "two figures facing each other (conflict, duel, argument)",
    "ball": "a ballroom with dancing couples (society, love)",
    "robot": "a robot (technology, the future)",
    "rabbit": "a white rabbit with a pocket watch (fairy tale, wonder)",
    "storm": "a storm with lightning (danger, turning point)",
    "road": "a lonely traveller on a road (journey, choice)",
    "books": "a stack of books and a lamp (knowledge, study)",
    "space": "stars and a planet (dreams, space, philosophy)",
}

TRAILER_SYSTEM = (
    "You write short animated 'book trailers' for an e-library used by "
    "school and university students in Kazakhstan. A trailer is a sequence "
    "of pages; each page shows one ready-made animated scene and a caption. "
    "Captions must make a teenager want to open the book: concrete, vivid, "
    "a question or a hook, no clichés, and never reveal the ending. "
    "Reply with JSON only.")


def _image_parts(images) -> list[Part]:
    return [("image", data, mime) for data, mime in list(images)[:4]]


MANGA_NOTE = (
    "Pages from the beginning, middle and end of this manga/comic are "
    "attached: base everything on what you actually see in them (setting, "
    "characters, mood), not on guesses from the title. ")


def generate_trailer(book: dict[str, Any], sample: str,
                     images=()) -> list[dict]:
    """Сценарий трейлера: список ``{"scene", "text"}`` (5–6 сцен).

    ``images`` — несколько страниц манги ``(байты, тип)``: у манги нет
    текста, поэтому ИИ смотрит на сами страницы."""
    lang = LANG_NAMES.get(book.get("language", "ru"), "Russian")
    catalog = "\n".join(f"- {k}: {v}" for k, v in SCENE_HINTS.items())
    prompt = (
        (MANGA_NOTE if images else "") +
        f"Book: «{book['title']}» by {book['author']}.\n"
        f"Description: {book.get('description') or '-'}\n"
        f"Opening of the text (may be empty):\n{sample[:6000]}\n\n"
        f"Available scenes (use only these ids):\n{catalog}\n\n"
        f"Write a trailer of 5 or 6 pages in {lang}. Each caption is at most "
        f"{service.MAX_SCENE_TEXT} characters. The last page invites the "
        "reader to open the book. Return exactly: "
        '{"scenes": [{"scene": "<id>", "text": "<caption>"}]}')
    schema = {"type": "OBJECT", "required": ["scenes"], "properties": {
        "scenes": {"type": "ARRAY", "items": {
            "type": "OBJECT", "required": ["scene", "text"],
            "properties": {
                "scene": {"type": "STRING", "enum": list(SCENE_HINTS)},
                "text": {"type": "STRING"}}}}}}
    data = _json(_ask(_image_parts(images) + [("text", prompt)],
                      TRAILER_SYSTEM, 4000, schema))
    scenes = data.get("scenes") if isinstance(data, dict) else data
    if isinstance(scenes, list):
        # Модель могла написать подпись чуть длиннее лимита — подрежем.
        scenes = [{**s, "text": str(s.get("text", ""))[
            :service.MAX_SCENE_TEXT]} if isinstance(s, dict) else s
            for s in scenes[:service.MAX_TRAILER_SCENES]]
    return service.clean_trailer(scenes)


# --- ИИ рисует сцены трейлера (анимированный SVG) --------------------------
DRAW_SYSTEM = (
    "You are an illustrator and motion designer who draws with SVG code. "
    "You make small looping animated illustrations for book trailers seen "
    "by teenagers: flat vector style, bold readable shapes, a clear focal "
    "subject, a mood that matches the caption, rich but harmonious colors. "
    "Reply with JSON only.")

DRAW_RULES = (
    "Quality bar: like a polished flat-design illustration from a "
    "children's encyclopedia, not a doodle. First plan the picture in the "
    '"plan" field (setting, main subject, colors, what moves), then draw.\n'
    "Rules for every SVG:\n"
    '- root: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">'
    ";\n"
    "- layered depth: a sky or wall with a <linearGradient>, a far layer "
    "(mountains, city skyline, horizon), a middle layer, a foreground "
    "(ground, grass, floor, waves);\n"
    "- the main subject from the caption is large (about a third of the "
    "frame), built from 8 or more shapes so it is clearly recognisable: "
    "a horse has a head, ears, mane, four legs and a tail and a rider sits "
    "on it; a person has a head, hair, body, arms, legs and clothes; a "
    "ship has a hull, masts and sails; a fortress has walls, towers and a "
    "gate. Use <path> curves, not only circles and rectangles;\n"
    "- light and shade: a darker shade on one side of objects, a glow "
    "for lamps, fire, the moon or the sun;\n"
    "- 2 to 4 smooth looping animations made with <animate>, "
    "<animateTransform> or CSS @keyframes in a <style> element (the horse "
    "gallops, snow falls, waves roll, a flag waves, a candle flickers, "
    "stars twinkle), dur 1-6s, infinite;\n"
    "- the audience is schoolchildren: show danger and drama through "
    "weather, light, distance and posture, NEVER through violence: no "
    "blood, wounds, corpses, skulls, gallows, nooses, executions, "
    "weapons pointed at a person, no frightening faces; swords may only "
    "be held up or crossed;\n"
    "- NO text or letters, NO <script>, NO <image>, NO <foreignObject>, "
    "NO external links or fonts;\n"
    "- 2500 to 6000 characters per SVG.")


def draw_scenes(book: dict[str, Any], scenes: list[dict],
                images=()) -> list[Optional[str]]:
    """Нарисовать анимированный SVG для каждой сцены трейлера.

    Возвращает список той же длины: очищенный SVG или ``None`` (тогда
    останется сцена из каталога). Один запрос к ИИ на весь трейлер."""
    captions = "\n".join(f"{i + 1}. {s['text']}"
                         for i, s in enumerate(scenes))
    prompt = (
        f"Book: «{book['title']}» by {book['author']}.\n"
        f"Description: {book.get('description') or '-'}\n\n"
        f"Trailer pages (captions):\n{captions}\n\n"
        "Draw one animated SVG illustration for each page, in the same "
        f"order ({len(scenes)} in total). Each picture must show what its "
        "caption is about, in the setting of this book.\n\n"
        f"{DRAW_RULES}\n\n"
        'Return exactly: {"scenes": [{"index": 1, "plan": "<composition>", '
        '"svg": "<svg ...>"}]}')
    # «plan» перед «svg»: модель сначала продумывает композицию, а потом
    # рисует — так рисунки заметно лучше. Сам план нигде не сохраняется.
    schema = {"type": "OBJECT", "required": ["scenes"], "properties": {
        "scenes": {"type": "ARRAY", "items": {
            "type": "OBJECT", "required": ["index", "plan", "svg"],
            "propertyOrdering": ["index", "plan", "svg"],
            "properties": {"index": {"type": "INTEGER"},
                           "plan": {"type": "STRING"},
                           "svg": {"type": "STRING"}}}}}}
    # Страницы манги — чтобы рисунки были в её обстановке и с её героями.
    parts = _image_parts(images)[:2] + [
        ("text", ("Match the setting and characters of the attached "
                  "pages, in your own flat style. " if images else "")
         + prompt)]
    try:
        raw = _ask(parts, DRAW_SYSTEM, 60000, schema, GEMINI_DRAW_MODEL)
    except service.AIUnavailableError:
        if provider() != "gemini" or GEMINI_DRAW_MODEL == GEMINI_MODEL:
            raise
        raw = _ask(parts, DRAW_SYSTEM, 60000, schema)   # запасная модель
    data = _json(raw)
    items = data.get("scenes") if isinstance(data, dict) else data
    result: list[Optional[str]] = [None] * len(scenes)
    for k, item in enumerate(items if isinstance(items, list) else []):
        if not isinstance(item, dict):
            continue
        try:
            i = int(item.get("index", k + 1)) - 1
        except (TypeError, ValueError):
            i = k
        if 0 <= i < len(scenes):
            result[i] = svg_safe.sanitize_svg(item.get("svg"))
    return result


def generate_drawn_trailer(book: dict[str, Any], sample: str,
                           images=()) -> list[dict]:
    """Полный трейлер от ИИ: сначала подписи, потом рисунки к ним.

    Если рисование не удалось (лимит, ошибка, не успел за DRAW_TIMEOUT),
    трейлер всё равно получается — со сценами из каталога."""
    scenes = generate_trailer(book, sample, images)
    try:
        drawings = draw_scenes(book, scenes, images)
    except service.AIUnavailableError:
        return scenes
    return [{**s, "svg": svg} if svg else s
            for s, svg in zip(scenes, drawings)]


# --- Перевод страницы манги -----------------------------------------------
TRANSLATE_SYSTEM = (
    "You are a professional manga and comics translator and letterer. You "
    "find every piece of text on a page (speech balloons, thought bubbles, "
    "captions, signs, sound effects) and translate it naturally, keeping "
    "the tone of each character. Missing a line is the worst mistake: scan "
    "the whole page panel by panel — corners, gutters between panels, small "
    "text, vertical text, text on dark backgrounds, white text without a "
    "balloon, text across several balloons. Reply with JSON only.")


def _box_from_gemini(b: dict) -> dict | None:
    """Gemini отдаёт рамку как box_2d = [ymin, xmin, ymax, xmax] в долях
    0–1000 — переводим в проценты x, y, w, h. Модель называет поле
    по-разному (box_2d, bbox, box), принимаем любое; без рамки — None."""
    raw = next((b[k] for k in ("box_2d", "bbox", "box", "bounding_box")
                if k in b), None)
    try:
        y0, x0, y1, x1 = (float(v) / 10 for v in raw)
    except (TypeError, ValueError):
        return None
    return {**b, "x": min(x0, x1), "y": min(y0, y1), "w": abs(x1 - x0),
            "h": abs(y1 - y0)}


def _normalize_box(b: dict, gemini: bool) -> dict | None:
    """Привести ответ модели к виду ``{x, y, w, h, shape, src, text}``."""
    if not isinstance(b, dict):
        return None
    if gemini:
        b = _box_from_gemini(b)
        if b is None:
            return None
    text = b.get("translation", b.get("text", ""))
    src = b.get("original", b.get("src", ""))
    if not all(isinstance(b.get(k), (int, float)) for k in "xywh"):
        return None          # рамку без координат пропускаем, а не падаем
    return {**b, "text": text, "src": src}


def translate_page(image: bytes, media_type: str, lang: str) -> list[dict]:
    """Найти реплики на странице и перевести их на язык ``lang``.

    Возвращает рамки ``{"x", "y", "w", "h", "shape", "src", "text"}``:
    координаты левого верхнего угла, ширина и высота в процентах.
    """
    if lang not in LANG_NAMES:
        raise service.ValidationError("Перевод возможен на ru, kk, ky, en")
    gemini = provider() == "gemini"
    box_format = (
        'give its bounding box as "box_2d": [ymin, xmin, ymax, xmax] '
        "normalized to 0-1000" if gemini else
        "give its bounding box as percentages of the image width and height "
        "(x and y of the top-left corner, w, h)")
    example = ('"box_2d": [0, 0, 0, 0]' if gemini
               else '"x": 0, "y": 0, "w": 0, "h": 0')
    target = f"{LANG_NAMES[lang]} ({LANG_NATIVE[lang]})"
    prompt = (
        f"TARGET LANGUAGE: {target}.\n"
        f"Translate all text on this page into {target}. Every "
        f'"translation" value MUST be written in {LANG_NAMES[lang]}'
        + ("" if lang == "en" else ", not in English") + ". "
        f"For each text region {box_format}, covering the whole balloon "
        "interior so the translation can be drawn over the original. Use "
        'shape "oval" for round speech balloons and "rect" for captions, '
        "signs and sound effects. Before answering, go over the page once "
        "more and add any text you skipped (small, vertical, white on dark, "
        "outside balloons). Each separate balloon or caption is its own "
        "item. Keep reading order. Return exactly: "
        f'{{"boxes": [{{{example}, "shape": "oval", '
        '"original": "<original text>", '
        f'"translation": "<text in {LANG_NAMES[lang]}>"}}]}}')
    data = _json(_ask([("image", image, media_type), ("text", prompt)],
                      TRANSLATE_SYSTEM, 8000,
                      _BOXES_SCHEMA if gemini else None))
    boxes = data.get("boxes") if isinstance(data, dict) else data
    if not isinstance(boxes, list):
        raise service.AIUnavailableError("ИИ вернул ответ не в том формате")
    clean = [b for b in (_normalize_box(x, gemini) for x in boxes) if b]
    if boxes and not clean:
        raise service.AIUnavailableError(
            "ИИ не смог разметить реплики, попробуйте ещё раз")
    return service.clean_boxes(clean)


NEWS_SYSTEM = ("You translate short news posts of a school e-library website. "
               "Keep the meaning, names, numbers, dates, prices and quotes "
               "style; write naturally, like a native speaker. Do not add "
               "anything.")


def translate_news(fields: dict[str, str],
                   langs=("kk", "ky", "en")) -> dict[str, dict[str, str]]:
    """Перевести поля новости (title, body, prize) на языки ``langs``.

    Возвращает ``{"kk": {"title": ..., "body": ..., "prize": ...}, ...}``;
    пустые поля не переводятся и остаются пустыми.
    """
    langs = [x for x in langs if x in LANG_NAMES]
    keys = [k for k in ("title", "body", "prize") if fields.get(k)]
    if not langs or not keys:
        return {}
    targets = ", ".join(f'"{x}" = {LANG_NAMES[x]} ({LANG_NATIVE[x]})'
                        for x in langs)
    prompt = (
        f"Translate this JSON into these languages: {targets}. Answer with "
        "a JSON object whose keys are the language codes and whose values "
        f"have the same keys ({', '.join(keys)}). Kazakh and Kyrgyz in "
        "Cyrillic.\n" + json.dumps({k: fields[k] for k in keys},
                                    ensure_ascii=False))
    schema = None
    if provider() == "gemini":
        item = {"type": "OBJECT",
                "properties": {k: {"type": "STRING"} for k in keys},
                "required": keys}
        schema = {"type": "OBJECT",
                  "properties": {x: item for x in langs}, "required": langs}
    data = _json(_ask([("text", prompt)], NEWS_SYSTEM, 4000, schema))
    if not isinstance(data, dict):
        raise service.AIUnavailableError("ИИ вернул ответ не в том формате")
    out = {}
    for x in langs:
        tr = data.get(x)
        if isinstance(tr, dict):
            out[x] = {k: str(tr.get(k) or "").strip() for k in keys}
    return out
