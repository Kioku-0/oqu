"""Картинки манги: страницы из PDF и «лёгкие» версии для слабого интернета.

* :func:`pdf_to_pages` — каждая страница PDF становится картинкой JPEG
  (библиотека pypdfium2 — движок PDF из браузера Chrome). Дальше это
  обычные страницы манги: на них работает перевод поверх рисунка.
* :func:`make_lite` — уменьшенная копия страницы (ширина 720 px, JPEG):
  в 3–6 раз легче, её отдаёт режим «Экономия трафика».

Обе функции необязательны: если пакетов нет, сайт работает, просто без
загрузки PDF-манги и без лёгких копий (тогда читается оригинал).
"""

from __future__ import annotations

import io
from typing import Iterator, Optional

PAGE_WIDTH = 1200      # ширина страницы, полученной из PDF
LITE_WIDTH = 720       # ширина лёгкой копии
JPEG_QUALITY = 86
LITE_QUALITY = 72


class ImagingUnavailableError(RuntimeError):
    """Нужный пакет (Pillow / pypdfium2) не установлен на сервере."""


def _pillow():
    try:
        from PIL import Image
    except ImportError:
        raise ImagingUnavailableError("не установлен Pillow") from None
    return Image


def _jpeg(img, quality: int) -> bytes:
    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=quality, optimize=True, progressive=True)
    return buf.getvalue()


def make_lite(data: bytes) -> Optional[bytes]:
    """Лёгкая копия картинки или ``None`` (нет Pillow / не вышло / уже
    маленькая — тогда смысла нет)."""
    try:
        image_mod = _pillow()
        with image_mod.open(io.BytesIO(data)) as img:
            if img.width <= LITE_WIDTH and len(data) < 250_000:
                return None
            img = img.copy()
            img.thumbnail((LITE_WIDTH, LITE_WIDTH * 4))
            return _jpeg(img, LITE_QUALITY)
    except (ImagingUnavailableError, OSError, ValueError):
        return None


def pdf_page_count(data: bytes) -> int:
    pdfium = _pdfium()
    try:
        pdf = pdfium.PdfDocument(data)
    except Exception as exc:  # noqa: BLE001 — сломанный PDF
        raise ValueError("Не удалось открыть PDF") from exc
    try:
        return len(pdf)
    finally:
        pdf.close()


def _pdfium():
    _pillow()
    try:
        import pypdfium2
    except ImportError:
        raise ImagingUnavailableError("не установлен pypdfium2") from None
    return pypdfium2


def pdf_to_pages(data: bytes, max_pages: int, start: int = 0
                 ) -> Iterator[tuple[bytes, int, int]]:
    """Страницы PDF по одной: ``(jpeg, ширина, высота)``, начиная со
    страницы ``start`` (с нуля), не больше ``max_pages`` штук.

    Генератор: страница рисуется, отдаётся и сразу освобождается — так
    большой PDF не занимает всю память маленького сервера."""
    pdfium = _pdfium()
    try:
        pdf = pdfium.PdfDocument(data)
    except Exception as exc:  # noqa: BLE001
        raise ValueError("Не удалось открыть PDF") from exc
    try:
        for i in range(max(0, start), min(len(pdf), start + max_pages)):
            page = pdf[i]
            try:
                width = page.get_width() or 1
                bitmap = page.render(scale=PAGE_WIDTH / width)
                img = bitmap.to_pil()
                yield _jpeg(img, JPEG_QUALITY), img.width, img.height
            finally:
                page.close()
    finally:
        pdf.close()
