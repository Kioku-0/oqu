/* =====================================================================
   Оқу — «живые» книги:
   * трейлер книги: книга стоит вертикально, обложка распахивается,
     страницы перелистываются, на каждой — анимированная сцена и
     интригующая подпись (пишет автор или генерирует ИИ);
   * лента трейлеров #/trailers — «книжный TikTok»: листаешь вниз,
     трейлеры играют сами, «Читать» — в один тап;
   * читалка манги с переводом поверх картинки на ru/kk/ky/en
     (готовый перевод или ИИ-перевод страницы с любого языка);
   * анимация открытия книги перед чтением;
   * блоки редактора: тип издания, трейлер, страницы манги.
   ===================================================================== */
"use strict";

(() => {
const { $, $$, esc, icon, t, api, can, store, toast, toastError, openModal, closeModal, confirmDialog,
    setTitle, emptyState, cover, fmtNum } = Oqu;
const route = (p, h, o) => Oqu.router.add(p, h, o);
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ======================================================================
   Сцены трейлера: маленькие анимированные иллюстрации (SVG + CSS).
   Каталог тот же, что на сервере (service.TRAILER_SCENES).
   ====================================================================== */
const SKY = {
    day: ["#9fd3e6", "#e9f4ea"], dusk: ["#f1a66a", "#f7dcb4"], night: ["#16213e", "#3b3f6b"],
    sea: ["#8cc3d8", "#d9eef2"], storm: ["#3a4150", "#6c7383"], wonder: ["#c9b6e8", "#f5e6f0"],
};
const sky = (id, k) => `<defs><linearGradient id="sk-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[k][0]}"/><stop offset="1" stop-color="${SKY[k][1]}"/></linearGradient></defs>
    <rect width="320" height="200" fill="url(#sk-${id})"/>`;
const stars = (n = 18) => Array.from({ length: n }, (_, i) =>
    `<circle class="tr-twinkle" style="animation-delay:${(i * 0.37) % 3}s" cx="${(i * 71) % 320}" cy="${(i * 37) % 90 + 6}" r="${i % 3 ? 1.2 : 1.8}" fill="#fff"/>`).join("");

const SCENES = {
    rider: (id) => `${sky(id, "dusk")}<circle cx="250" cy="70" r="26" fill="#ffe2a8"/>
        <g class="tr-drift"><path d="M-40 150 Q 40 120 120 150 T 280 150 T 440 150 V200 H-40z" fill="#c9a46a"/></g>
        <path d="M0 165 Q 80 150 160 165 T 320 165 V200 H0z" fill="#a37b44"/>
        <g class="tr-dust">${[0, 1, 2, 3].map((i) => `<circle cx="${70 - i * 14}" cy="${150 + (i % 2) * 4}" r="${5 - i}" fill="#e8d2a6" opacity=".8"/>`).join("")}</g>
        <g class="tr-gallop" transform="translate(150 118)">
          <path d="M-46 -2 Q -20 -22 24 -20 L40 -40 L52 -42 L58 -32 L48 -28 L40 -12 L30 4 L-40 6z" fill="#3b2a1d"/>
          <path class="tr-leg-a" d="M-34 4 L-46 30 M-22 4 L-12 30 M20 2 L34 28 M28 2 L16 30" stroke="#3b2a1d" stroke-width="5" stroke-linecap="round"/>
          <path d="M-46 -2 L-66 -10 L-60 6z" fill="#3b2a1d"/>
          <path d="M-6 -20 L-12 -46 L4 -52 L10 -22z" fill="#7a2e2e"/><circle cx="-2" cy="-58" r="7" fill="#e7c9a2"/>
          <path d="M-10 -60 L-2 -74 L8 -60z" fill="#1f5f4a"/><path class="tr-cape" d="M-10 -44 L-36 -36 L-30 -26 L-8 -34z" fill="#c8902e"/>
        </g>`,
    ship: (id) => `${sky(id, "sea")}<g class="tr-drift"><ellipse cx="60" cy="40" rx="30" ry="9" fill="#fff" opacity=".8"/><ellipse cx="230" cy="30" rx="38" ry="10" fill="#fff" opacity=".7"/></g>
        <g class="tr-bob" transform="translate(160 120)">
          <path d="M-60 0 L60 0 L46 22 L-46 22z" fill="#5c3a21"/><rect x="-3" y="-70" width="5" height="70" fill="#3b2a1d"/>
          <path d="M3 -66 Q 40 -40 3 -6z" fill="#f4efe2"/><path d="M-4 -60 Q -36 -36 -4 -10z" fill="#ece5d3"/><path d="M2 -70 l16 5 -16 5z" fill="#b42318"/>
        </g>
        <g class="tr-wave"><path d="M-320 150 q 20 -10 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 V200 H-320z" fill="#2f7f8f"/></g>
        <g class="tr-wave slow"><path d="M-320 165 q 20 -8 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 V200 H-320z" fill="#1b5a68"/></g>`,
    city: (id) => `${sky(id, "night")}${stars(12)}<circle cx="268" cy="34" r="14" fill="#f5efd6"/>
        ${[[10, 70, 40], [54, 50, 60], [118, 80, 50], [172, 40, 70], [246, 64, 60]].map(([x, h, w], i) =>
            `<rect x="${x}" y="${200 - h - 40}" width="${w}" height="${h + 40}" fill="${i % 2 ? "#232a45" : "#1b2138"}"/>` +
            Array.from({ length: 6 }, (_, k) => `<rect class="tr-window" style="animation-delay:${(i * 0.7 + k * 0.45) % 4}s" x="${x + 6 + (k % 3) * (w / 3.4)}" y="${200 - h - 30 + Math.floor(k / 3) * 22}" width="7" height="10" fill="#ffd77a"/>`).join("")).join("")}
        <rect x="0" y="186" width="320" height="14" fill="#11162a"/><g class="tr-walk"><circle cx="0" cy="168" r="4" fill="#0b0e1c"/><rect x="-3" y="172" width="6" height="14" fill="#0b0e1c"/></g>`,
    castle: (id) => `${sky(id, "dusk")}<g class="tr-drift"><ellipse cx="80" cy="46" rx="34" ry="8" fill="#fff" opacity=".6"/></g>
        <path d="M0 170 Q 160 110 320 170 V200 H0z" fill="#6b8f5a"/>
        <g transform="translate(160 86)" fill="#8a8f99"><rect x="-50" y="10" width="100" height="56"/><rect x="-62" y="-6" width="22" height="72"/><rect x="40" y="-6" width="22" height="72"/>
          <rect x="-12" y="-30" width="24" height="96"/>${[-62, -55, -48, 40, 47, 54].map((x) => `<rect x="${x}" y="-12" width="5" height="7"/>`).join("")}
          <path d="M-12 -30 L0 -46 L12 -30z" fill="#7a2e2e"/><path d="M-14 66 V40 a14 14 0 0 1 28 0 V66z" fill="#3b2a1d"/>
          <path class="tr-flag" d="M0 -46 V-62 l18 4 -18 5" fill="#c8902e" stroke="#3b2a1d"/></g>`,
    forest: (id) => `${sky(id, "night")}${stars(8)}
        ${[20, 70, 130, 200, 260, 300].map((x, i) => `<path d="M${x} 200 L${x - 26} 200 L${x} ${90 + (i % 3) * 18} L${x + 26} 200z" fill="${i % 2 ? "#13301f" : "#1c3f2a"}"/>`).join("")}
        ${Array.from({ length: 14 }, (_, i) => `<circle class="tr-firefly" style="animation-delay:${(i * 0.53) % 4}s;--dx:${(i % 5) * 6 - 12}px" cx="${(i * 47) % 300 + 10}" cy="${120 + (i * 29) % 70}" r="2" fill="#f4f19a"/>`).join("")}`,
    yurt: (id) => `${sky(id, "day")}<circle cx="60" cy="44" r="20" fill="#fff3c4"/>
        <path d="M0 160 Q 160 136 320 160 V200 H0z" fill="#c9b27a"/><path d="M0 178 Q 160 160 320 178 V200 H0z" fill="#b39a5f"/>
        <g transform="translate(170 150)"><path d="M-46 0 V-24 Q 0 -60 46 -24 V0z" fill="#f4efe2" stroke="#8a5a35" stroke-width="2"/>
          <path d="M-46 -24 Q 0 -60 46 -24" fill="none" stroke="#b42318" stroke-width="5"/><rect x="-9" y="-22" width="18" height="22" fill="#b0532c"/>
          <path d="M-36 -8 h72" stroke="#c8902e" stroke-width="3" stroke-dasharray="6 4"/></g>
        <g class="tr-soar"><path d="M0 0 q 14 -10 26 0 q 12 -10 26 0 q -12 -4 -26 4 q -14 -8 -26 -4z" fill="#3b2a1d"/></g>`,
    train: (id) => `${sky(id, "dusk")}<path d="M0 150 Q 120 120 320 150 V200 H0z" fill="#7d8f6a"/>
        <rect x="0" y="172" width="320" height="4" fill="#3b2a1d"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 21}" y="176" width="10" height="4" fill="#5c3a21"/>`).join("")}
        <g class="tr-rumble" transform="translate(120 128)"><rect x="0" y="0" width="90" height="36" rx="4" fill="#1f5f4a"/><rect x="62" y="-20" width="28" height="22" fill="#174a3a"/>
          <rect x="10" y="-14" width="14" height="16" fill="#174a3a"/><rect x="66" y="-14" width="10" height="9" fill="#ffd77a"/><path d="M90 26 l14 10 h-14z" fill="#b42318"/>
          ${[16, 44, 74].map((x) => `<g class="tr-wheel" style="transform-origin:${x}px 40px"><circle cx="${x}" cy="40" r="8" fill="#222"/><path d="M${x - 7} 40 h14" stroke="#888" stroke-width="2"/></g>`).join("")}
          <rect x="-70" y="6" width="64" height="30" rx="3" fill="#7a2e2e"/>${[-62, -44, -26].map((x) => `<rect x="${x}" y="12" width="12" height="10" fill="#ffd77a"/>`).join("")}</g>
        <g class="tr-steam">${[0, 1, 2].map((i) => `<circle style="animation-delay:${i * 0.6}s" cx="137" cy="100" r="${8 + i * 3}" fill="#fff" opacity=".85"/>`).join("")}</g>`,
    letter: (id) => `<rect width="320" height="200" fill="#3a2a1e"/><rect x="0" y="130" width="320" height="70" fill="#6b4a2e"/>
        <g class="tr-glow"><circle cx="230" cy="70" r="70" fill="#ffd77a" opacity=".18"/></g>
        <g transform="translate(110 128) rotate(-6)"><rect x="-60" y="-34" width="120" height="70" fill="#f4efe2"/>
          ${[0, 1, 2, 3].map((k) => `<path class="tr-write" style="animation-delay:${k * 0.8}s" d="M-48 ${-20 + k * 13} h${90 - k * 12}" stroke="#1b221f" stroke-width="2"/>`).join("")}
          <circle cx="40" cy="26" r="8" fill="#b42318"/></g>
        <g transform="translate(230 120)"><rect x="-8" y="-30" width="16" height="40" fill="#f4efe2"/><path class="tr-flame" d="M0 -48 q 9 10 0 18 q -9 -8 0 -18z" fill="#ffb347"/></g>
        <path class="tr-quill" d="M150 96 L 196 40 L 200 44 Z" fill="#e7e2d4" stroke="#8a8f99"/>`,
    duel: (id) => `${sky(id, "storm")}<path d="M0 160 H320 V200 H0z" fill="#3d3d3d"/>
        <g class="tr-lunge-l" transform="translate(96 120)"><circle cx="0" cy="-34" r="9" fill="#111"/><path d="M-8 -24 h16 l4 30 h-24z" fill="#111"/><path d="M-6 6 l-6 34 M6 6 l6 34" stroke="#111" stroke-width="6"/><path d="M8 -16 L 56 -30" stroke="#ddd" stroke-width="3"/></g>
        <g class="tr-lunge-r" transform="translate(224 120)"><circle cx="0" cy="-34" r="9" fill="#111"/><path d="M-8 -24 h16 l4 30 h-24z" fill="#111"/><path d="M-6 6 l-6 34 M6 6 l6 34" stroke="#111" stroke-width="6"/><path d="M-8 -16 L -56 -30" stroke="#ddd" stroke-width="3"/></g>
        <circle class="tr-spark" cx="160" cy="88" r="10" fill="#ffe27a"/>`,
    ball: (id) => `<rect width="320" height="200" fill="#5a1f2f"/>${[40, 120, 200, 280].map((x) => `<path d="M${x} 0 v40" stroke="#c8902e"/><circle class="tr-twinkle" cx="${x}" cy="46" r="8" fill="#ffe7a3"/>`).join("")}
        <rect y="150" width="320" height="50" fill="#3a1520"/>
        ${[[90, "#f4efe2"], [220, "#c9b6e8"]].map(([x, dress], i) => `<g class="tr-waltz" style="animation-delay:${i * 0.8}s;transform-origin:${x}px 150px">
          <circle cx="${x - 8}" cy="88" r="7" fill="#e7c9a2"/><path d="M${x - 15} 96 h14 l14 54 h-42z" fill="${dress}"/>
          <circle cx="${x + 10}" cy="84" r="7" fill="#e7c9a2"/><rect x="${x + 4}" y="92" width="12" height="58" fill="#111"/></g>`).join("")}`,
    robot: (id) => `<rect width="320" height="200" fill="#e2efe9"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${12 + i * 38}" y="${20 + (i % 3) * 8}" width="${14 + (i % 4) * 5}" height="${60 - (i % 3) * 8}" fill="${["#1f5f4a", "#0f4c81", "#7a2e2e", "#c8902e"][i % 4]}"/>`).join("")}
        <rect x="0" y="84" width="320" height="6" fill="#8a5a35"/><rect y="170" width="320" height="30" fill="#c9d8cf"/>
        <g class="tr-bob" transform="translate(160 130)"><rect x="-26" y="-30" width="52" height="46" rx="8" fill="#9aa4b2"/><rect x="-18" y="-60" width="36" height="28" rx="6" fill="#b9c2cf"/>
          <circle class="tr-blink" cx="-8" cy="-46" r="4" fill="#0f6e5a"/><circle class="tr-blink" cx="8" cy="-46" r="4" fill="#0f6e5a"/><path d="M0 -60 v-10" stroke="#555" stroke-width="2"/><circle class="tr-twinkle" cx="0" cy="-72" r="3" fill="#b42318"/>
          <g class="tr-arm"><rect x="24" y="-26" width="34" height="8" rx="4" fill="#9aa4b2"/><rect x="54" y="-40" width="10" height="26" fill="#7a2e2e"/></g>
          <rect x="-20" y="16" width="12" height="22" fill="#7d8796"/><rect x="8" y="16" width="12" height="22" fill="#7d8796"/></g>`,
    rabbit: (id) => `${sky(id, "wonder")}<circle cx="70" cy="60" r="30" fill="#fff" opacity=".5"/>
        ${[30, 280, 250].map((x, i) => `<g class="tr-float" style="animation-delay:${i}s"><rect x="${x}" y="${40 + i * 30}" width="18" height="22" rx="3" fill="${["#b42318", "#0f4c81", "#c8902e"][i]}" transform="rotate(${i * 20 - 15} ${x} ${50 + i * 30})"/></g>`).join("")}
        <path d="M0 170 Q 160 150 320 170 V200 H0z" fill="#8fc48a"/>
        <g class="tr-hop" transform="translate(150 140)"><ellipse cx="0" cy="0" rx="20" ry="24" fill="#fff" stroke="#bbb"/><circle cx="0" cy="-30" r="14" fill="#fff" stroke="#bbb"/>
          <path d="M-6 -40 q -6 -30 2 -34 q 6 6 4 34z M6 -40 q 4 -30 12 -32 q 4 8 -6 34z" fill="#fff" stroke="#bbb"/><circle cx="-5" cy="-32" r="2" fill="#b42318"/>
          <path d="M-16 -8 h32 v16 h-32z" fill="#b42318"/><circle class="tr-tick" cx="24" cy="-2" r="9" fill="#ffe27a" stroke="#8a5a35" stroke-width="2"/><path class="tr-hand" d="M24 -2 v-6" stroke="#3b2a1d" stroke-width="2" style="transform-origin:24px -2px"/></g>`,
    storm: (id) => `${sky(id, "storm")}<g class="tr-drift"><ellipse cx="90" cy="40" rx="70" ry="22" fill="#2a2f3a"/><ellipse cx="230" cy="36" rx="80" ry="24" fill="#23272f"/></g>
        <path class="tr-bolt" d="M180 50 l-20 46 h16 l-14 44 l34 -56 h-18 l14 -34z" fill="#ffe27a"/>
        <g class="tr-rain">${Array.from({ length: 30 }, (_, i) => `<path d="M${(i * 23) % 330} ${(i * 31) % 200} l-6 14" stroke="#aeb7c8" stroke-width="1.5"/>`).join("")}</g>
        <path d="M0 175 H320 V200 H0z" fill="#22262e"/><rect class="tr-flash" width="320" height="200" fill="#fff"/>`,
    road: (id) => `${sky(id, "dusk")}<circle cx="160" cy="112" r="34" fill="#ffd98a"/>
        <path d="M0 120 H320 V200 H0z" fill="#8a7a55"/><path d="M150 120 L170 120 L250 200 L70 200z" fill="#c9b27a"/>
        <g class="tr-walk-up" transform="translate(160 176)"><circle cx="0" cy="-30" r="6" fill="#2b2118"/><path d="M-6 -24 h12 l3 22 h-18z" fill="#2b2118"/><path d="M8 -20 l10 -20" stroke="#2b2118" stroke-width="2"/></g>`,
    books: (id) => `<rect width="320" height="200" fill="#f2f5f1"/><g class="tr-glow"><circle cx="200" cy="60" r="70" fill="#ffd77a" opacity=".25"/></g>
        <path d="M200 30 v30 M178 66 h44 l-10 -16 h-24z" stroke="#3b3d3c" stroke-width="3" fill="#c8902e"/>
        <rect y="168" width="320" height="32" fill="#8a5a35"/>
        ${[["#1f5f4a", 20], ["#0f4c81", 16], ["#7a2e2e", 18], ["#c8902e", 14]].map(([c, h], i) => `<rect x="${80 - i * 4}" y="${168 - 18 * (i + 1)}" width="${120 + i * 6}" height="${h}" rx="2" fill="${c}"/>`).join("")}
        <g class="tr-float"><path d="M232 130 q 20 -10 40 0 v24 q -20 -10 -40 0z M272 130 q 20 -10 40 0 v24 q -20 -10 -40 0z" fill="#fff" stroke="#8a8f99"/></g>`,
    space: (id) => `<rect width="320" height="200" fill="#0b1026"/>${stars(30)}
        <g class="tr-spin-slow" style="transform-origin:220px 100px"><circle cx="220" cy="100" r="40" fill="#3fb68f"/><ellipse cx="220" cy="100" rx="66" ry="14" fill="none" stroke="#c8902e" stroke-width="4"/></g>
        <path class="tr-comet" d="M0 0 l-40 -10" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <g class="tr-float"><circle cx="70" cy="140" r="12" fill="#f4efe2"/><path d="M62 152 h16 v22 h-16z" fill="#f4efe2"/></g>`,
};
/** Сцена страницы трейлера: рисунок ИИ (если есть) или сцена каталога.
 *  Рисунок ИИ показывается как <img> из data:-адреса: так браузер не
 *  выполняет в нём скрипты и не пускает его стили на сайт, а анимация
 *  (CSS/SMIL внутри SVG) работает. Сервер его ещё и очищает. */
function sceneHtml(s) {
    if (s.svg && s.svg.startsWith("<svg")) {
        return `<img class="tr-scene tr-ai" alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}">`;
    }
    return sceneSvg(s.scene);
}

let sceneSeq = 0;
function sceneSvg(name) {
    const draw = SCENES[name] || SCENES.books;
    const id = "s" + (++sceneSeq);
    return `<svg class="tr-scene sc-${esc(name)}" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${draw(id)}</svg>`;
}

/* ======================================================================
   Плеер трейлера: вертикальная книга, обложка распахивается,
   страницы перелистываются. Используется в окне, в ленте и в редакторе.
   ====================================================================== */
const PAGE_MS = 4300;

function pageHtml(scene, i, n) {
    return `<div class="tr-page">${sceneHtml(scene)}${scene.svg ? `<span class="tr-ai-badge">${icon("spark", "i-sm")}${esc(t("media.ai_drawn"))}</span>` : ""}
        <p class="tr-caption">${esc(scene.text)}</p><span class="tr-num">${i + 1} / ${n}</span></div>`;
}
function endHtml(b) {
    return `<div class="tr-page tr-end"><div class="tr-end-cover">${cover(b)}</div>
        <a class="btn primary" href="#/${b.kind === "manga" || b.has_text || !b.has_file ? "read" : "book"}/${b.id}" data-tr-read>${icon("book")}${esc(t(b.kind === "manga" ? "media.read_manga" : "media.read_now"))}</a></div>`;
}

class TrailerPlayer {
    constructor(host, book, scenes, { loop = false, onEnd = null } = {}) {
        this.host = host; this.b = book; this.scenes = scenes; this.loop = loop; this.onEnd = onEnd;
        this.i = -1; this.timer = null; this.playing = false;
        host.innerHTML = `<div class="tr-stage">
            <div class="tr-book closed"><div class="tr-under"></div><div class="tr-cover-leaf">${cover(book)}</div></div>
            <div class="tr-dots">${scenes.map(() => "<i></i>").join("")}<i></i></div></div>`;
        this.book = $(".tr-book", host);
        this.under = $(".tr-under", host);
        this.dots = $$(".tr-dots i", host);
        this.book.addEventListener("click", (e) => { if (!e.target.closest("[data-tr-read]")) this.next(); });
    }
    play() {
        if (this.playing) return;
        this.playing = true;
        if (this.i < 0) {
            this.under.innerHTML = pageHtml(this.scenes[0], 0, this.scenes.length);
            setTimeout(() => { this.book.classList.remove("closed"); this.book.classList.add("open"); this.i = 0; this.mark(); this.schedule(); },
                reduceMotion() ? 0 : 500);
        } else this.schedule();
    }
    pause() { this.playing = false; clearTimeout(this.timer); }
    schedule() { clearTimeout(this.timer); if (this.playing) this.timer = setTimeout(() => this.next(true), PAGE_MS); }
    mark() { this.dots.forEach((d, k) => d.classList.toggle("on", k === this.i)); }
    next(auto = false) {
        if (this.i < 0) { this.play(); return; }
        const n = this.scenes.length;
        if (this.i >= n) {                      // последняя страница «Читать»
            if (!this.loop) { this.pause(); this.onEnd?.(); return; }
            this.i = -1; this.book.classList.add("closed"); this.book.classList.remove("open");
            this.playing = false; setTimeout(() => this.play(), 600); return;
        }
        const old = this.under.innerHTML;
        this.i += 1;
        this.under.innerHTML = this.i < n ? pageHtml(this.scenes[this.i], this.i, n) : endHtml(this.b);
        if (!reduceMotion()) {
            const leaf = document.createElement("div");
            leaf.className = "tr-leaf";
            leaf.innerHTML = old;
            this.book.appendChild(leaf);
            leaf.addEventListener("animationend", () => leaf.remove(), { once: true });
            setTimeout(() => leaf.remove(), 1200);
        }
        this.mark();
        if (this.i >= n && !this.loop) { this.pause(); return; }
        if (auto || this.playing) this.schedule();
    }
    destroy() { this.pause(); }
}

/** Трейлер в окне поверх страницы (кнопка «Трейлер», первое открытие книги). */
async function openTrailer(b, scenes) {
    if (!scenes) {
        try { scenes = (await api(`/api/books/${b.id}/trailer`)).scenes; }
        catch (e) { toastError(e); return; }
    }
    const card = openModal(`<div class="tr-modal"><div class="tr-modal-head"><b>${esc(b.title)}</b><span class="muted small">${esc(b.author)}</span></div>
        <div id="tr-host"></div><div class="btn-row" style="justify-content:center">
        <button class="btn sm ghost" data-close>${esc(t("media.skip"))}</button></div></div>`, { wide: true, onClose: () => player.destroy() });
    card.classList.add("tr-modal-card");
    const player = new TrailerPlayer($("#tr-host", card), b, scenes);
    player.play();
    $("[data-tr-read]", card)?.addEventListener("click", closeModal);
    card.addEventListener("click", (e) => { if (e.target.closest("[data-tr-read]")) closeModal(); });
}

// Ушли на другую страницу (в том числе по команде пульта презентации) —
// закрыть окно трейлера.
window.addEventListener("hashchange", () => { if ($("#modal-card.tr-modal-card") && !$("#modal").hidden) closeModal(); });

/** На странице книги: кнопка «Трейлер» и автопоказ при первом открытии. */
function bookPageHooks(b, force = false) {
    if (!b.has_trailer) return "";
    setTimeout(() => {
        $("#tr-open")?.addEventListener("click", () => openTrailer(b));
        const key = "trailer.seen." + b.id;
        if (force || (!store.get(key) && !reduceMotion())) { store.set(key, 1); openTrailer(b); }
    }, 0);
    return `<button class="btn lg block tr-btn" id="tr-open">${icon("play")}${esc(t("media.trailer"))}</button>`;
}

/* ======================================================================
   Лента трейлеров — «книжный TikTok»
   ====================================================================== */
// Как в TikTok: на экране один трейлер во всю высоту, листаешь — следующий
// встаёт на место (scroll-snap). Порядок «Для вас» сервер подбирает по
// тому, что человек читает, оценивает и лайкает; «Популярное» — по
// числу прочтений. Лайк, «Читать» и быстрый пропуск — сигналы для ленты.
route(/^\/trailers$/, async (view, _m, params) => {
    setTitle(t("media.feed"));
    view.classList.add("wide", "tt-view");
    document.body.classList.add("tt-mode");
    let mode = params.get("mode") === "popular" ? "popular" : store.get("feed.mode", "for_you");
    const seed = Math.random().toString(36).slice(2, 10);   // сеанс ленты
    const u = Oqu.state.user;
    view.innerHTML = `<div class="tt-wrap">
        <div class="tt-tabs" role="tablist">
          <button role="tab" data-mode="for_you">${esc(t("media.feed_for_you"))}</button>
          <button role="tab" data-mode="popular">${esc(t("media.feed_popular"))}</button></div>
        <div class="tt-feed" id="feed" tabindex="0" aria-label="${esc(t("media.feed"))}"></div></div>`;
    const feed = $("#feed");
    // Лента занимает экран от шапки до нижнего меню (на телефоне).
    const fit = () => {
        const top = feed.getBoundingClientRect().top + window.scrollY;
        const bottom = $("#tabbar")?.offsetHeight || 0;
        feed.style.height = `calc(100dvh - ${Math.round(top)}px - ${bottom}px)`;
    };
    const players = new Map();
    let page = 1, pages = 1, loading = false, active = null, activeSince = 0;
    const signal = (b, s) => { if (u) api(`/api/trailers/${b.id}/signal`, { method: "POST", body: { signal: s } }).catch(() => {}); };
    const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
            const it = players.get(e.target);
            if (!it) continue;
            if (e.isIntersecting && e.intersectionRatio > 0.65) {
                if (active && active !== e.target) leave(active);
                active = e.target; activeSince = Date.now();
                it.player.play();
                if (e.target === feed.lastElementChild) load().catch(() => {});
            } else it.player.pause();
        }
    }, { root: feed, threshold: [0, 0.65, 1] });
    // Пролистал трейлер быстрее чем за 2,5 с — значит, не зацепило.
    function leave(el) {
        const it = players.get(el);
        if (it && !it.opened && Date.now() - activeSince < 2500 && !it.skipped) { it.skipped = true; signal(it.b, "skip"); }
    }
    const readHref = (b) => `#/${b.kind === "manga" || b.has_text || !b.has_file ? "read" : "book"}/${b.id}`;
    function item(b) {
        const el = document.createElement("article");
        el.className = "tt-item";
        el.innerHTML = `<div class="tt-player"></div>
          <div class="tt-info">
            ${b.reason ? `<span class="tt-reason">${icon("spark", "i-sm")}${esc(t("media.because", { t: b.reason }))}</span>` : ""}
            <h2><a href="#/book/${b.id}">${esc(b.title)}</a></h2>
            <div class="tt-meta">${esc(b.author)} · ${esc(t(b.kind === "manga" ? "media.kind_manga" : "media.kind_book"))}${b.genre ? " · " + esc(Oqu.genreName(b.genre)) : ""}</div>
            <a class="btn primary tt-read" href="${readHref(b)}">${icon("book")}${esc(t(b.kind === "manga" ? "media.read_manga" : "media.read_now"))}</a></div>
          <div class="tt-rail">
            <button class="tt-act" data-act="like" aria-pressed="${!!b.liked}" aria-label="${esc(t("media.like"))}">${icon("heart")}<span>${esc(t("media.like"))}</span></button>
            <button class="tt-act" data-act="shelf" aria-label="${esc(t("media.to_shelf"))}">${icon("bookmark")}<span>${esc(t("media.to_shelf"))}</span></button>
            <a class="tt-act" href="#/book/${b.id}" aria-label="${esc(t("media.comments"))}">${icon("chat")}<span>${fmtNum(b.rating_count || 0)}</span></a>
            <button class="tt-act" data-act="share" aria-label="${esc(t("media.share"))}">${icon("share")}<span>${esc(t("media.share"))}</span></button></div>`;
        const it = { b, player: new TrailerPlayer($(".tt-player", el), b, b.trailer.scenes, { loop: true }) };
        players.set(el, it);
        $(".tt-read", el).addEventListener("click", () => { it.opened = true; signal(b, "open"); });
        $(".tt-player", el).addEventListener("click", (e) => { if (e.target.closest("[data-tr-read]")) { it.opened = true; signal(b, "open"); } });
        $("[data-act=like]", el).addEventListener("click", (e) => {
            if (!Oqu.requireLogin()) return;
            const btn = e.currentTarget, on = btn.getAttribute("aria-pressed") !== "true";
            btn.setAttribute("aria-pressed", String(on));
            btn.classList.remove("pop"); void btn.offsetWidth; if (on) btn.classList.add("pop");
            signal(b, on ? "like" : "unlike");
        });
        $("[data-act=shelf]", el).addEventListener("click", async (e) => {
            if (!Oqu.requireLogin()) return;
            try { await api(`/api/me/shelf/${b.id}`, { method: "PUT", body: { status: "want" } }); e.currentTarget.setAttribute("aria-pressed", "true"); toast(t("media.shelved"), "ok"); }
            catch (err) { toastError(err); }
        });
        $("[data-act=share]", el).addEventListener("click", async () => {
            const url = `${location.origin}/#/book/${b.id}?trailer=1`;
            try { if (navigator.share) await navigator.share({ title: b.title, url }); else { await navigator.clipboard.writeText(url); toast(t("media.link_copied"), "ok"); } }
            catch { /* отменили */ }
        });
        return el;
    }
    async function load() {
        if (loading || page > pages) return;
        loading = true;
        try {
            const d = await api(`/api/trailers?page=${page}&page_size=6&mode=${mode}&seed=${seed}`);
            pages = d.pages; page += 1;
            if (!d.items.length && page === 2) feed.innerHTML = emptyState("play", t("media.feed_empty"));
            for (const b of d.items) { const el = item(b); feed.appendChild(el); io.observe(el); }
        } finally { loading = false; }
    }
    function reset() {
        players.forEach((it) => it.player.destroy()); players.clear();
        feed.innerHTML = ""; page = 1; pages = 1; active = null;
        $$(".tt-tabs [data-mode]").forEach((x) => x.setAttribute("aria-selected", String(x.dataset.mode === mode)));
        feed.scrollTop = 0;
        return load();
    }
    $$(".tt-tabs [data-mode]").forEach((x) => x.addEventListener("click", () => {
        if (mode === x.dataset.mode) return;
        mode = x.dataset.mode; store.set("feed.mode", mode); reset();
    }));
    // Стрелки и пробел — следующий / предыдущий трейлер.
    const onKey = (e) => {
        if (e.target.closest("input, textarea, select")) return;
        const step = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        feed.scrollBy({ top: step * feed.clientHeight, behavior: "smooth" });
    };
    document.addEventListener("keydown", onKey);
    fit();
    window.addEventListener("resize", fit);
    await reset();
    feed.focus({ preventScroll: true });
    const stop = () => {
        if (active) leave(active);
        players.forEach((it) => it.player.destroy()); io.disconnect();
        document.body.classList.remove("tt-mode");
        document.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", fit);
        window.removeEventListener("hashchange", stop);
    };
    window.addEventListener("hashchange", stop);
});

/* ======================================================================
   Анимация открытия книги перед чтением
   ====================================================================== */
function openingAnimation(b) {
    if (reduceMotion() || store.get("opening.off")) return;
    const el = document.createElement("div");
    el.className = "book-opening";
    el.innerHTML = `<div class="bo-book"><div class="bo-pages"><span></span><span></span><span></span></div><div class="bo-cover">${cover(b)}</div></div>`;
    document.body.appendChild(el);
    el.addEventListener("click", () => el.remove());
    setTimeout(() => el.classList.add("done"), 1250);
    setTimeout(() => el.remove(), 1700);
}

/* ======================================================================
   Читалка манги: страницы-картинки и перевод поверх них
   ====================================================================== */
const TR_LANGS = ["ru", "kk", "ky", "en"];

async function mangaReader(view, b, params) {
    setTitle(b.title);
    let pages;
    try { pages = await api(`/api/books/${b.id}/pages`); }
    catch (err) {
        if (err.status !== 403) throw err;
        view.innerHTML = emptyState("lock", t("book.paid_title"), Oqu.errorText(err), `<a class="btn primary" href="#/book/${b.id}">${esc(t("book.details"))}</a>`);
        return;
    }
    const u = Oqu.state.user;
    const aiOn = await api("/api/ai/status").then((s) => s.enabled).catch(() => false);
    let lang = store.get("manga.lang", TR_LANGS.includes(Oqu.state.lang) ? Oqu.state.lang : "ru");
    // Медленный интернет (или «экономия данных» в телефоне) — по умолчанию
    // по одной странице и лёгкие копии картинок.
    const net = navigator.connection || {};
    const slowNet = !!net.saveData || /(^|-)2g|3g/.test(net.effectiveType || "");
    let mode = store.get("manga.mode", slowNet ? "page" : "scroll");
    let lite = store.get("manga.lite", slowNet);
    const total = pages.length;
    let current = Math.min(total, Math.max(1, Number(params.get("page")) || b.position || store.get("progress." + b.id + ".manga", 1)));
    view.classList.add("wide");
    document.body.classList.add("reading");
    view.innerHTML = `<div class="manga">
      <div class="reader-bar manga-bar">
        <a class="icon-btn" href="#/book/${b.id}" aria-label="${esc(t("common.back"))}">${icon("left")}</a>
        <div class="title">${esc(b.title)} <span class="muted small" id="mg-pos"></span></div>
        <div class="seg mg-mode" role="group" aria-label="${esc(t("media.mode"))}">
          <button data-mode="page" title="${esc(t("media.mode_page_hint"))}">${icon("book")}<span>${esc(t("media.mode_page"))}</span></button>
          <button data-mode="scroll" title="${esc(t("media.mode_scroll_hint"))}">${icon("list")}<span>${esc(t("media.mode_scroll"))}</span></button></div>
        <button class="btn sm ghost mg-lite" id="mg-lite" title="${esc(t("media.lite_hint"))}">${icon("download")}<span>${esc(t("media.lite"))}</span></button>
        <button class="icon-btn" id="mg-marks" title="${esc(t("reader.bookmarks"))}" aria-label="${esc(t("reader.bookmarks"))}">${icon("bookmark")}</button>
        <label class="mg-lang">${icon("translate")}<select class="select" id="mg-lang" aria-label="${esc(t("media.translation"))}">
          <option value="orig">${esc(t("media.original"))}</option>${TR_LANGS.map((l) => `<option value="${l}" ${l === lang ? "selected" : ""}>${esc(t("lang." + l))}</option>`).join("")}</select></label>
        <span class="mg-ai-group" id="mg-ai-group" hidden>
          <button class="btn sm primary" id="mg-ai" title="${esc(t("media.ai_visible_hint"))}">${icon("spark")}<span>${esc(t("media.ai_visible"))}</span></button>
          <button class="btn sm" id="mg-ai-all" title="${esc(t("media.ai_all_hint"))}">${esc(t("media.ai_all"))}</button>
          <button class="btn sm ghost" id="mg-ai-redo" title="${esc(t("media.ai_redo_hint"))}">↻ <span>${esc(t("media.ai_redo"))}</span></button>
        </span>
        <div class="reader-progress" id="mg-progress"></div>
      </div>
      <div class="mg-note small muted" id="mg-note"></div>
      <div id="mg-body">${total ? "" : emptyState("image", t("media.no_pages"))}</div>
      <div class="mg-end" id="mg-end" hidden>${esc(t("media.manga_end"))} <a href="#/book/${b.id}">${esc(t("book.details"))}</a></div></div>`;
    if (!total) return;
    const body = $("#mg-body");
    let translations = {};
    const byIdx = (i) => pages[i - 1];

    const src = (p) => (lite && p.lite_url ? p.lite_url : p.url);
    const figHtml = (p, lazy) => `<figure class="mg-page" data-pid="${p.id}" data-idx="${p.idx}" style="aspect-ratio:${p.width}/${p.height}">
        <img src="${esc(src(p))}" alt="${esc(t("reader.page_n", { n: p.idx }))}" ${lazy ? 'loading="lazy"' : ""} decoding="async" width="${p.width}" height="${p.height}">
        <div class="mg-layer"></div></figure>`;
    // ИИ обводит сам текст чуть теснее облачка — подложку немного
    // расширяем (овал сильнее), чтобы края оригинала не выглядывали.
    const grow = (x) => {
        const k = x.shape === "oval" ? 0.14 : 0.06;
        const dw = x.w * k, dh = x.h * k;
        const nx = Math.max(0, x.x - dw / 2), ny = Math.max(0, x.y - dh / 2);
        return { x: nx, y: ny, w: Math.min(100 - nx, x.w + dw), h: Math.min(100 - ny, x.h + dh) };
    };
    const boxesHtml = (boxes) => (boxes || []).map((x) => {
        const g = grow(x);
        return `<div class="mg-box ${x.shape === "oval" ? "oval" : "rect"}" style="left:${g.x}%;top:${g.y}%;width:${g.w}%;height:${g.h}%" title="${esc(x.src)}"><span>${esc(x.text)}</span></div>`;
    }).join("");
    const fitAll = () => $$(".mg-box").forEach(fitBox);

    /** Перевод поверх всех страниц, что сейчас на экране + подсказка. */
    function paint() {
        const sel = $("#mg-lang").value;
        $$(".mg-page", body).forEach((fig) => {
            $(".mg-layer", fig).innerHTML = sel === "orig" ? "" : boxesHtml(translations[fig.dataset.pid]);
        });
        requestAnimationFrame(fitAll);
        setTimeout(fitAll, 120);     // на случай, если вкладка не рисует кадры
        const missing = sel === "orig" ? 0 : pages.filter((p) => !translations[p.id]).length;
        const visibleMissing = sel === "orig" ? 0 : visiblePages().filter((p) => !translations[p.id]).length;
        $("#mg-ai-group").hidden = sel === "orig";
        if (!busy) {
            $("#mg-ai").disabled = !aiOn || !u || !visibleMissing;
            $("#mg-ai-all").disabled = !aiOn || !u || !missing;
            $("#mg-ai-redo").disabled = !aiOn || !u;
            $("span", $("#mg-ai")).textContent = visibleMissing ? t("media.ai_visible_n", { n: visibleMissing }) : t("media.ai_visible_done");
        }
        $("#mg-note").textContent = sel === "orig" ? t("media.orig_hint")
            : missing ? (aiOn ? t("media.missing_ai", { n: missing }) : t("media.missing_noai", { n: missing })) : t("media.tr_ready");
    }
    // Страницы, которые сейчас на экране: в режиме «По странице» — одна,
    // в ленте — загруженная порция (например, 5 штук).
    function visiblePages() {
        return mode === "page" ? [byIdx(current)].filter(Boolean)
            : $$(".mg-page", body).map((f) => pages.find((p) => p.id === Number(f.dataset.pid))).filter(Boolean);
    }
    let busy = false;

    // Прогресс и сохранение места.
    const saveProgress = Oqu.debounce(() => {
        store.set("progress." + b.id + ".manga", current);
        if (u) api(`/api/me/progress/${b.id}`, { method: "PUT", body: { position: current } }).catch(() => {});
    }, 1200);
    function setCurrent(k) {
        current = k;
        $("#mg-pos").textContent = t("media.page_of", { k, n: total });
        $("#mg-progress").style.setProperty("--p", (k / total) * 100 + "%");
        if (mode === "page") $("#mg-end").hidden = k !== total;
        saveProgress();
    }

    /* ----- Режим «По одной странице»: грузится только текущая страница
       (и следующая про запас) — быстро даже на медленном интернете. ----- */
    function showPage(k, dir = 0) {
        k = Math.min(total, Math.max(1, k));
        const stage = $(".mg-stage", body);
        stage.innerHTML = figHtml(byIdx(k), false);
        if (dir) { stage.classList.remove("flip-next", "flip-prev"); void stage.offsetWidth; stage.classList.add(dir > 0 ? "flip-next" : "flip-prev"); }
        $("#mg-count").textContent = `${k} / ${total}`;
        $("#mg-prev").disabled = k === 1;
        $("#mg-next").disabled = k === total;
        setCurrent(k);
        paint();
        // Заранее скачать следующую страницу, чтобы перелистывание было мгновенным.
        const next = byIdx(k + 1);
        if (next) new Image().src = src(next);
    }
    // Свой масштаб страницы: 100% = по ширине читалки (до 860 px). Он не
    // зависит от высоты окна, поэтому масштаб браузера (Ctrl +) теперь
    // увеличивает страницу, а не уменьшает, как раньше.
    let zoom = store.get("manga.zoom", 100);
    const ZOOMS = [60, 75, 90, 100, 125, 150, 175, 200];
    function applyZoom() {
        const stage = $("#mg-stage");
        if (!stage) return;
        stage.style.setProperty("--z", zoom / 100);
        $("#mg-zoom-val").textContent = zoom + "%";
        $("#mg-zoom-out").disabled = zoom <= ZOOMS[0];
        $("#mg-zoom-in").disabled = zoom >= ZOOMS[ZOOMS.length - 1];
        requestAnimationFrame(fitAll);
    }
    function setZoom(step) {
        const i = ZOOMS.indexOf(zoom);
        zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? 3 : i) + step))];
        store.set("manga.zoom", zoom);
        applyZoom();
    }
    function pageMode() {
        body.innerHTML = `<div class="mg-reader-page">
            <div class="mg-stage-wrap"><div class="mg-stage" id="mg-stage"></div></div>
            <div class="mg-pager"><button class="btn" id="mg-prev">${icon("left")}<span>${esc(t("media.prev"))}</span></button>
              <span class="mg-count" id="mg-count"></span>
              <button class="btn primary" id="mg-next"><span>${esc(t("media.next"))}</span>${icon("right")}</button>
              <span class="mg-zoom" role="group" aria-label="${esc(t("media.zoom"))}">
                <button class="icon-btn" id="mg-zoom-out" title="${esc(t("media.zoom_out"))}">${icon("minus")}</button>
                <button class="mg-zoom-val" id="mg-zoom-val" title="${esc(t("media.zoom_reset"))}"></button>
                <button class="icon-btn" id="mg-zoom-in" title="${esc(t("media.zoom_in"))}">${icon("plus")}</button></span></div>
            <p class="small muted mg-tip">${esc(t("media.page_tip"))}</p></div>`;
        $("#mg-prev").addEventListener("click", () => showPage(current - 1, -1));
        $("#mg-next").addEventListener("click", () => showPage(current + 1, 1));
        $("#mg-zoom-out").addEventListener("click", () => setZoom(-1));
        $("#mg-zoom-in").addEventListener("click", () => setZoom(1));
        $("#mg-zoom-val").addEventListener("click", () => { zoom = 100; store.set("manga.zoom", 100); applyZoom(); });
        applyZoom();
        // Нажатие по правой половине картинки — вперёд, по левой — назад.
        $("#mg-stage").addEventListener("click", (e) => {
            const box = e.target.closest(".mg-box");
            if (box) { box.classList.toggle("peek"); return; }
            const r = e.currentTarget.getBoundingClientRect();
            showPage(current + (e.clientX - r.left > r.width / 2 ? 1 : -1), e.clientX - r.left > r.width / 2 ? 1 : -1);
        });
        // Свайп на телефоне.
        let x0 = null;
        $("#mg-stage").addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
        $("#mg-stage").addEventListener("touchend", (e) => {
            if (x0 === null) return;
            const dx = e.changedTouches[0].clientX - x0; x0 = null;
            if (Math.abs(dx) > 60) showPage(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        });
        showPage(current);
    }

    /* ----- Режим «Лентой»: страницы порциями (по 5). На экране всегда
       одна порция; «Следующие 5» заменяет её на следующую, а не дописывает
       ниже — так «Перевести эти» переводит ровно ту порцию, что видно. ----- */
    // Сколько страниц ленты показывать за раз: 5 по умолчанию, читатель
    // может вписать своё число (1–50), оно запоминается.
    let chunk = Math.min(50, Math.max(1, Number(store.get("manga.chunk", 5)) || 5));
    let from = 1, io = null;
    const portionStart = (k) => Math.floor((k - 1) / chunk) * chunk + 1;
    function showPortion(start, focus) {
        from = Math.min(total, Math.max(1, start));
        const to = Math.min(total, from + chunk - 1);
        io?.disconnect();
        const list = $(".mg-pages", body);
        list.innerHTML = pages.slice(from - 1, to).map((p, i) => figHtml(p, i > 1)).join("");
        $$(".mg-page", list).forEach((f) => io.observe(f));
        const range = t("media.chunk_range", { a: from, b: to, n: total });
        $$(".mg-range", body).forEach((x) => { x.textContent = range; });
        $$("[data-portion='prev']", body).forEach((x) => { x.disabled = from <= 1; });
        $$("[data-portion='next']", body).forEach((x) => { x.disabled = to >= total; });
        $("#mg-end").hidden = to < total;
        setCurrent(focus && focus >= from && focus <= to ? focus : from);
        paint();
        const target = focus && focus > from ? $(`.mg-page[data-idx="${focus}"]`, body) : $(".mg-portion-nav", body);
        setTimeout(() => (target ? target.scrollIntoView() : window.scrollTo(0, 0)), 40);
        // Заранее скачать первую страницу следующей порции.
        const next = byIdx(to + 1);
        if (next) new Image().src = src(next);
    }
    const portionNav = (top) => `<div class="mg-portion-nav${top ? " top" : ""}">
        <button class="btn" data-portion="prev">${icon("left")}<span>${esc(t("media.prev_chunk", { n: chunk }))}</span></button>
        <span class="mg-range muted small"></span>
        <button class="btn primary" data-portion="next"><span>${esc(t("media.next_chunk", { n: chunk }))}</span>${icon("right")}</button></div>`;
    function scrollMode() {
        body.innerHTML = `${portionNav(true)}<div class="mg-pages"></div>${portionNav(false)}
            <div class="mg-more-row mg-chunk-row"><label class="mg-chunk">${esc(t("media.chunk"))}
              <input class="input" type="number" id="mg-chunk" min="1" max="50" value="${chunk}"></label></div>`;
        io = new IntersectionObserver((entries) => {
            for (const e of entries) if (e.isIntersecting) setCurrent(Number(e.target.dataset.idx));
        }, { rootMargin: "-45% 0px -45% 0px" });
        $$("[data-portion]", body).forEach((x) => x.addEventListener("click", () =>
            showPortion(x.dataset.portion === "next" ? from + chunk : from - chunk)));
        $("#mg-chunk").addEventListener("change", (e) => {
            chunk = Math.min(50, Math.max(1, Math.round(Number(e.target.value)) || 5));
            e.target.value = chunk;
            store.set("manga.chunk", chunk);
            toast(t("media.chunk_set", { n: chunk }), "ok");
            const keep = current;
            scrollMode();
            showPortion(portionStart(keep), keep);
        });
        $(".mg-pages", body).addEventListener("click", (e) => { const box = e.target.closest(".mg-box"); if (box) box.classList.toggle("peek"); });
    }

    function applyMode() {
        io?.disconnect(); io = null;
        $$(".mg-mode [data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mode === mode)));
        $(".manga").classList.toggle("is-page", mode === "page");
        if (mode === "page") pageMode();
        else { scrollMode(); showPortion(portionStart(current), current); }
    }
    $$(".mg-mode [data-mode]").forEach((x) => x.addEventListener("click", () => {
        if (mode === x.dataset.mode) return;
        mode = x.dataset.mode; store.set("manga.mode", mode); applyMode(); window.scrollTo(0, 0);
    }));
    const liteBtn = () => $("#mg-lite").setAttribute("aria-pressed", String(lite));
    liteBtn();
    $("#mg-lite").addEventListener("click", () => {
        lite = !lite; store.set("manga.lite", lite); liteBtn();
        toast(t(lite ? "media.lite_on" : "media.lite_off"), "ok");
        applyMode();
    });
    /* ----- Закладки: страница + заметка; хранятся на сервере, видны и
       в профиле. Позиция закладки манги — номер страницы. ----- */
    function goToPage(k) {
        k = Math.min(total, Math.max(1, k));
        if (mode === "page") { showPage(k); window.scrollTo(0, 0); return; }
        showPortion(portionStart(k), k);
    }
    async function openMarks() {
        if (!Oqu.requireLogin()) return;
        const marks = await api(`/api/me/bookmarks?book_id=${b.id}`).catch(() => []);
        const card = openModal(`<h2>${icon("bookmark")} ${esc(t("reader.bookmarks"))}</h2>
            <form class="mg-mark-add" id="mg-mark-form">
              <input class="input" name="note" maxlength="500" placeholder="${esc(t("media.mark_note_ph"))}">
              <button class="btn primary">${icon("plus")}${esc(t("media.mark_add", { n: current }))}</button></form>
            <div class="mark-list">${marks.length ? marks.sort((a, c) => a.position - c.position).map((m) => `<div class="mark-item">
              <button class="go" data-go="${m.position}"><b>${esc(t("media.page_of", { k: m.position, n: total }))}</b>
                <span class="small muted">${esc(Oqu.fmtAgo(m.created_at))}</span><div class="small">${esc(m.note || "—")}</div></button>
              <button class="icon-btn" data-mdel="${m.id}" aria-label="${esc(t("common.delete"))}">${icon("trash", "i-sm")}</button></div>`).join("")
                : `<p class="small muted">${esc(t("reader.no_marks"))}</p>`}</div>`);
        $("#mg-mark-form", card).addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                await api(`/api/me/bookmarks/${b.id}`, { method: "POST", body: { position: current, note: e.target.note.value.trim() } });
                toast(t("media.mark_added", { n: current }), "ok");
                closeModal();
            } catch (err) { toastError(err); }
        });
        $$("[data-go]", card).forEach((x) => x.addEventListener("click", () => { closeModal(); goToPage(Number(x.dataset.go)); }));
        $$("[data-mdel]", card).forEach((x) => x.addEventListener("click", async () => {
            try { await api(`/api/me/bookmarks/${x.dataset.mdel}`, { method: "DELETE" }); x.closest(".mark-item").remove(); }
            catch (err) { toastError(err); }
        }));
    }
    $("#mg-marks").addEventListener("click", openMarks);

    const onKey = (e) => {
        if (mode !== "page" || e.target.closest("input, select, textarea")) return;
        if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); showPage(current + 1, 1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); showPage(current - 1, -1); }
    };
    document.addEventListener("keydown", onKey);

    async function loadLang() {
        const sel = $("#mg-lang").value;
        if (sel !== "orig") {
            lang = sel; store.set("manga.lang", lang);
            translations = await api(`/api/books/${b.id}/translations?lang=${lang}`).catch(() => ({}));
        }
        paint();
    }
    $("#mg-lang").value = store.get("manga.view", "tr") === "orig" ? "orig" : lang;
    $("#mg-lang").addEventListener("change", () => { store.set("manga.view", $("#mg-lang").value === "orig" ? "orig" : "tr"); loadLang(); });
    /** Перевести список страниц по одной (force — заново, даже если перевод
     *  уже есть). Надпись о ходе работы — на нажатой кнопке. */
    async function translatePages(todo, btn, force = false) {
        if (!Oqu.requireLogin() || !todo.length || busy) return;
        busy = true;
        const label = btn.innerHTML;
        $$("#mg-ai-group button").forEach((x) => { x.disabled = true; });
        const say = (text) => { btn.innerHTML = `${icon("spark")}<span>${esc(text)}</span>`; };
        let k = 0;
        for (const p of todo) {
            k += 1;
            say(t("media.translating", { k, n: todo.length }));
            const fig = $(`.mg-page[data-pid="${p.id}"]`, body);
            fig?.classList.add("mg-busy");
            let tries = 0, failed = false;
            while (true) {
                try {
                    translations[p.id] = await api(`/api/manga/pages/${p.id}/translate`, { method: "POST", body: { lang, force } });
                    paint();
                    break;
                } catch (e) {
                    // Google попросил паузу (лимит запросов в минуту): ждём
                    // столько, сколько сказали, и повторяем ту же страницу.
                    const wait = e.status === 429 ? Number(e.data.retry_after) || 0 : 0;
                    if (wait > 0 && wait <= 90 && tries++ < 5) {
                        for (let s = wait; s > 0; s--) {
                            say(t("media.ai_pause", { s, k, n: todo.length }));
                            await new Promise((r) => setTimeout(r, 1000));
                        }
                        continue;
                    }
                    toastError(e); failed = true; break;
                }
            }
            $(`.mg-page[data-pid="${p.id}"]`, body)?.classList.remove("mg-busy");
            if (failed) break;
        }
        busy = false;
        btn.innerHTML = label;
        paint();
    }
    // «Перевести эти» — только то, что сейчас на экране (одна страница или
    // загруженная порция ленты). Листаете дальше — нажимаете снова.
    $("#mg-ai").addEventListener("click", () =>
        translatePages(visiblePages().filter((p) => !translations[p.id]), $("#mg-ai")));
    // «Перевести всё» — все страницы без перевода, начиная с текущей.
    $("#mg-ai-all").addEventListener("click", async () => {
        const todo = pages.filter((p) => !translations[p.id]);
        const ordered = [...todo.filter((p) => p.idx >= current), ...todo.filter((p) => p.idx < current)];
        if (ordered.length > 20 && !await confirmDialog({ title: t("media.ai_all_q", { n: ordered.length }), text: t("media.ai_all_text"), ok: t("media.ai_all") })) return;
        translatePages(ordered, $("#mg-ai-all"));
    });
    // «Заново» — текущая страница ещё раз (если ИИ пропустил реплику).
    $("#mg-ai-redo").addEventListener("click", () =>
        translatePages([byIdx(current)].filter(Boolean), $("#mg-ai-redo"), true));
    window.addEventListener("resize", fitAll);
    applyMode();
    await loadLang();
    const stop = () => {
        io?.disconnect(); more?.disconnect();
        window.removeEventListener("resize", fitAll); document.removeEventListener("keydown", onKey);
        window.removeEventListener("hashchange", stop);
    };
    window.addEventListener("hashchange", stop);
}

/** Уменьшать шрифт реплики, пока текст не поместится в рамку облачка. */
const MIN_READABLE = 12;   // мельче читать трудно — тогда расширяем рамку

/** Самый крупный шрифт, при котором текст ещё влезает в рамку (подбор
 *  делением пополам — так размер не упирается в ширину узкой рамки). */
function bestSize(box, span) {
    const oval = box.classList.contains("oval");
    const h = box.clientHeight * (oval ? 0.84 : 0.96), w = box.clientWidth * (oval ? 0.8 : 0.94);
    const fits = (s) => { span.style.fontSize = s + "px"; return span.scrollHeight <= h && span.scrollWidth <= w; };
    let lo = 6, hi = Math.max(8, Math.min(30, h * 0.8));
    if (!fits(lo)) return lo;
    while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid; else hi = mid;
    }
    fits(lo);
    return lo;
}

function fitBox(box) {
    const span = box.firstElementChild;
    // Вернуть рамку к исходному размеру (после прошлого расширения/зума).
    if (box.dataset.w) { box.style.width = box.dataset.w + "%"; box.style.left = box.dataset.x + "%"; }
    // Слова не рвём посередине: шрифт уменьшается, пока самое длинное слово
    // не влезет в строку (раньше «кейіпкерімі-н» переносилось по буквам).
    span.classList.remove("squeeze");
    let size = bestSize(box, span);
    if (size >= MIN_READABLE) return;
    // Узкая высокая рамка (японский текст столбиком) — расширяем её в
    // обе стороны, пока текст не станет читаемым (не больше чем вдвое и
    // не за край страницы). Подложка белая, оригинал под ней не мешает.
    const x = parseFloat(box.style.left), w = parseFloat(box.style.width);
    if (!box.dataset.w) { box.dataset.w = w; box.dataset.x = x; }
    for (let k = 1.25; k <= 2.01 && size < MIN_READABLE; k += 0.25) {
        const nw = Math.min(100, w * k);
        const nx = Math.min(100 - nw, Math.max(0, x - (nw - w) / 2));
        box.style.width = nw + "%";
        box.style.left = nx + "%";
        size = bestSize(box, span);
    }
    if (span.scrollWidth > span.clientWidth + 1) { span.classList.add("squeeze"); bestSize(box, span); }
}

/* ======================================================================
   Редактор книги: тип издания, трейлер (вручную или ИИ), страницы манги
   ====================================================================== */
const SCENE_IDS = Object.keys(SCENES);

/** Загрузить мангу одним PDF. Сервер за раз делает до 80 страниц, поэтому
 *  тот же файл отправляется ещё раз с next_start, пока не кончится.
 *  onStep(готово, всего) — для надписи о прогрессе. */
async function uploadMangaPdf(bookId, file, onStep = () => {}) {
    let start = 1, res;
    do {
        const fd = new FormData(); fd.append("file", file);
        res = await api(`/api/books/${bookId}/pages/pdf?start=${start}`, { method: "POST", form: fd });
        onStep(res.total - res.left, res.total);
        start = res.next_start;
    } while (start);
    return res;
}

function editorHtml(book) {
    const head = (n, ic, title, hint) => `<header class="ed-step-head"><span class="ed-num ok">${n}</span>
        <div><h2>${icon(ic)} ${esc(t(title))}</h2><p class="muted small">${esc(t(hint))}</p></div></header>`;
    // Новая книга: трейлер можно сделать ИИ ещё до публикации (черновик),
    // он сохранится вместе с книгой.
    if (!book) return `<section class="card ed-step" id="ed-trailer">${head(6, "play", "media.editor_title", "media.draft_hint")}
        <div id="tr-rows"></div>
        <div class="btn-row" style="margin-top:10px">
          <button type="button" class="btn sm primary" id="tr-ai">${icon("spark")}${esc(t("media.ai_generate"))}</button>
          <button type="button" class="btn sm" id="tr-preview" hidden>${icon("play")}${esc(t("media.preview"))}</button>
          <button type="button" class="btn sm ghost" id="tr-del" hidden>${icon("trash")}${esc(t("common.delete"))}</button>
        </div><small class="hint" id="tr-ai-note"></small></section>`;
    return `${book.kind === "manga" ? `<section class="card ed-step" id="ed-manga">${head(3, "image", "media.pages_title", "media.pages_hint")}
        <div class="mg-thumbs" id="mg-thumbs"></div>
        <label class="drop drop-big" data-drop>${icon("upload")}<b id="mg-up-name">${esc(t("media.pages_drop"))}</b><small class="muted">${esc(t("media.pages_formats"))}</small>
          <input type="file" id="mg-files" accept="image/png,image/jpeg,image/webp,application/pdf" multiple></label></section>` : ""}
      <section class="card ed-step" id="ed-trailer">${head(5, "play", "media.editor_title", "media.editor_hint")}
        <div id="tr-rows"></div>
        <div class="btn-row" style="margin-top:10px">
          <button type="button" class="btn sm" id="tr-add">${icon("plus")}${esc(t("media.scene_add"))}</button>
          <button type="button" class="btn sm" id="tr-ai">${icon("spark")}${esc(t("media.ai_generate"))}</button>
          <button type="button" class="btn sm" id="tr-draw" ${book.has_trailer ? "" : "hidden"}>${icon("image")}${esc(t("media.ai_redraw"))}</button>
          <button type="button" class="btn sm" id="tr-preview">${icon("play")}${esc(t("media.preview"))}</button>
          <button type="button" class="btn sm primary" id="tr-save">${esc(t("media.trailer_save"))}</button>
          <button type="button" class="btn sm ghost" id="tr-del" ${book.has_trailer ? "" : "hidden"}>${icon("trash")}${esc(t("common.delete"))}</button>
        </div><small class="hint" id="tr-ai-note"></small></section>`;
}

/* Черновик трейлера для ещё не опубликованной книги. ``form`` — форма
   редактора: из неё берутся название, автор, описание и текст. */
let draftScenes = [];
const draftTrailer = () => draftScenes.filter((s) => s.text.trim());

async function bindDraft(form) {
    draftScenes = [];
    const rows = $("#tr-rows");
    const draw = () => {
        rows.innerHTML = draftScenes.length ? `<div class="tr-draft">${draftScenes.map((s, i) => `<div class="tr-row" data-i="${i}">
            <div class="tr-thumb">${sceneHtml(s)}</div>
            <div class="tr-row-fields"><textarea class="textarea" maxlength="160" rows="2">${esc(s.text)}</textarea></div></div>`).join("")}</div>`
            : `<p class="muted small">${esc(t("media.draft_empty"))}</p>`;
        $$(".tr-row textarea", rows).forEach((x) => x.addEventListener("input", (e) => {
            draftScenes[Number(e.target.closest(".tr-row").dataset.i)].text = e.target.value;
        }));
        $("#tr-preview").hidden = $("#tr-del").hidden = !draftScenes.length;
    };
    draw();
    const fakeBook = () => ({ id: 0, title: form.title.value.trim() || "…", author: form.author.value.trim(),
        cover_color: form.cover_color.value, cover_pattern: form.cover_pattern.value, kind: form.kind.value, has_text: true });
    $("#tr-preview").addEventListener("click", () => openTrailer(fakeBook(), draftTrailer()));
    $("#tr-del").addEventListener("click", () => { draftScenes = []; draw(); });
    const aiOn = await api("/api/ai/status").then((s) => s.enabled).catch(() => false);
    $("#tr-ai").disabled = !aiOn;
    $("#tr-ai-note").textContent = aiOn ? t("media.draft_note") : t("media.ai_off");
    $("#tr-ai").addEventListener("click", async () => {
        const btn = $("#tr-ai");
        if (!form.title.value.trim()) { toast(t("media.draft_need_title"), "error"); form.title.focus(); return; }
        const label = btn.innerHTML;
        btn.disabled = true; btn.classList.add("loading");
        try {
            await api("/api/trailer/draft", { method: "POST", body: {
                title: form.title.value.trim(), author: form.author.value.trim(), genre: form.genre.value.trim(),
                description: form.description.value.slice(0, 5000), language: form.language.value,
                text: (form.content?.value || "").slice(0, 60000) } });
            const started = Date.now();
            let job = { state: "working" };
            while (job.state === "working" && Date.now() - started < 6 * 60 * 1000) {
                btn.innerHTML = `${icon("spark")}${esc(t("media.ai_working"))} ${Math.round((Date.now() - started) / 1000)} с`;
                await new Promise((r) => setTimeout(r, 3000));
                job = await api("/api/trailer/draft");
            }
            if (job.state === "error") throw new Oqu.ApiError(503, { detail: job.error, code: "ai" });
            if (job.state !== "done") throw new Oqu.ApiError(503, { detail: t("media.ai_timeout"), code: "ai" });
            draftScenes = job.scenes;
            draw();
            toast(t("media.draft_done"), "ok");
            openTrailer(fakeBook(), draftTrailer());
        } catch (e) { toastError(e); }
        btn.disabled = false; btn.classList.remove("loading"); btn.innerHTML = label;
    });
}

async function bindEditor(book, form) {
    if (!book) return bindDraft(form);
    let scenes = [];
    if (book.has_trailer) scenes = (await api(`/api/books/${book.id}/trailer`).catch(() => ({ scenes: [] }))).scenes;
    if (!scenes.length) scenes = [{ scene: "books", text: "" }, { scene: "road", text: "" }, { scene: "space", text: "" }];
    const rows = $("#tr-rows");
    const draw = () => {
        rows.innerHTML = scenes.map((s, i) => `<div class="tr-row" data-i="${i}">
            <div class="tr-thumb">${sceneHtml(s)}</div>
            <div class="tr-row-fields"><select class="select" data-k="scene">${SCENE_IDS.map((id) => `<option value="${id}" ${id === s.scene ? "selected" : ""}>${esc(t("scene." + id))}</option>`).join("")}</select>
            <textarea class="textarea" data-k="text" maxlength="160" rows="2" placeholder="${esc(t("media.scene_ph"))}">${esc(s.text)}</textarea></div>
            <button type="button" class="icon-btn" data-rm aria-label="${esc(t("common.delete"))}">${icon("x")}</button></div>`).join("");
        $$(".tr-row", rows).forEach((row) => {
            const i = Number(row.dataset.i);
            $("[data-k=scene]", row).addEventListener("change", (e) => { scenes[i].scene = e.target.value; delete scenes[i].svg; draw(); });
            $("[data-k=text]", row).addEventListener("input", (e) => { scenes[i].text = e.target.value; });
            $("[data-rm]", row).addEventListener("click", () => { if (scenes.length > 3) { scenes.splice(i, 1); draw(); } });
        });
        $("#tr-add").disabled = scenes.length >= 8;
    };
    draw();
    $("#tr-add").addEventListener("click", () => { scenes.push({ scene: "books", text: "" }); draw(); });
    $("#tr-preview").addEventListener("click", () => {
        const ready = scenes.filter((s) => s.text.trim());
        if (ready.length < 3) return toast(t("media.need3"), "error");
        openTrailer(book, ready);
    });
    $("#tr-save").addEventListener("click", async () => {
        try {
            await api(`/api/books/${book.id}/trailer`, { method: "PUT", body: { scenes: scenes.filter((s) => s.text.trim()) } });
            $("#tr-del").hidden = false; $("#tr-draw").hidden = false;
            toast(t("media.trailer_saved"), "ok");
        } catch (e) { toastError(e); }
    });
    $("#tr-del").addEventListener("click", async () => {
        if (!await confirmDialog({ title: t("media.trailer_del_q"), ok: t("common.delete"), danger: true })) return;
        try { await api(`/api/books/${book.id}/trailer`, { method: "DELETE" }); $("#tr-del").hidden = true; toast(t("common.saved"), "ok"); }
        catch (e) { toastError(e); }
    });
    const aiOn = await api("/api/ai/status").then((s) => s.enabled).catch(() => false);
    $("#tr-ai").disabled = $("#tr-draw").disabled = !aiOn;
    $("#tr-ai-note").textContent = aiOn ? t("media.ai_note") : t("media.ai_off");
    // Обе ИИ-кнопки: показать «работаю…» (рисование идёт до минуты).
    const aiRun = async (btn, path, doneKey) => {
        const label = btn.innerHTML;
        btn.disabled = true; btn.classList.add("loading");
        btn.innerHTML = `${icon("spark")}${esc(t("media.ai_working"))}`;
        try {
            // Работа идёт на сервере в фоне; спрашиваем состояние раз в 4 с.
            await api(`/api/books/${book.id}/trailer/${path}`, { method: "POST" });
            const started = Date.now();
            let job = { state: "working" };
            while (job.state === "working" && Date.now() - started < 6 * 60 * 1000) {
                await new Promise((r) => setTimeout(r, 4000));
                job = await api(`/api/books/${book.id}/trailer/job`);
                const sec = Math.round((Date.now() - started) / 1000);
                btn.innerHTML = `${icon("spark")}${esc(t("media.ai_working"))} ${sec} с`;
            }
            if (job.state === "error") throw new Oqu.ApiError(503, { detail: job.error, code: "ai" });
            if (job.state !== "done") throw new Oqu.ApiError(503, { detail: t("media.ai_timeout"), code: "ai" });
            scenes = (await api(`/api/books/${book.id}/trailer`)).scenes;
            draw(); $("#tr-del").hidden = false; $("#tr-draw").hidden = false;
            toast(t(doneKey), "ok");
            openTrailer(book, scenes);
        } catch (e) { toastError(e); }
        btn.disabled = false; btn.classList.remove("loading"); btn.innerHTML = label;
    };
    $("#tr-ai").addEventListener("click", () => aiRun($("#tr-ai"), "generate", "media.ai_done"));
    $("#tr-draw").addEventListener("click", async () => {
        // Рисует к сохранённым подписям — сначала сохраним правки.
        try { await api(`/api/books/${book.id}/trailer`, { method: "PUT", body: { scenes: scenes.filter((s) => s.text.trim()) } }); }
        catch (e) { toastError(e); return; }
        aiRun($("#tr-draw"), "draw", "media.ai_drawn_done");
    });

    if (book.kind !== "manga") return;
    const thumbs = async () => {
        const pages = await api(`/api/books/${book.id}/pages`).catch(() => []);
        $("#mg-thumbs").innerHTML = pages.length ? pages.map((p) => `<div class="mg-thumb"><img src="${esc(p.url)}" alt="" loading="lazy">
            <span>${p.idx}${p.langs.length ? " · " + p.langs.join(", ") : ""}</span><button type="button" class="icon-btn" data-pdel="${p.id}" aria-label="${esc(t("common.delete"))}">${icon("trash", "i-sm")}</button></div>`).join("")
            : `<p class="muted small">${esc(t("media.no_pages"))}</p>`;
        $$("[data-pdel]").forEach((x) => x.addEventListener("click", async () => {
            if (!await confirmDialog({ title: t("media.page_del_q"), ok: t("common.delete"), danger: true })) return;
            try { await api(`/api/manga/pages/${x.dataset.pdel}`, { method: "DELETE" }); thumbs(); }
            catch (e) { toastError(e); }
        }));
    };
    thumbs();
    $("#mg-files").addEventListener("change", async (e) => {
        // Файлы загружаются по порядку имён: 001.png, 002.png, …
        const files = [...e.target.files].sort((a, c) => a.name.localeCompare(c.name, undefined, { numeric: true }));
        e.target.value = "";
        // PDF целиком: сервер сам превратит каждую страницу в картинку.
        const pdf = files.find((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
        if (pdf) {
            $("#mg-up-name").textContent = t("media.pdf_converting");
            try {
                const res = await uploadMangaPdf(book.id, pdf, (k, n) => { $("#mg-up-name").textContent = t("media.pdf_progress", { k, n }); thumbs(); });
                toast(t("media.pdf_done", { n: res.total }), "ok");
            } catch (err) { toastError(err); }
            $("#mg-up-name").textContent = t("media.pages_drop");
            thumbs();
            return;
        }
        let k = 0;
        for (const f of files) {
            k += 1;
            $("#mg-up-name").textContent = t("media.uploading", { k, n: files.length });
            if (f.size > 8 * 1024 * 1024) { toast(t("media.page_big", { name: f.name }), "error"); continue; }
            const fd = new FormData(); fd.append("file", f);
            try { await api(`/api/books/${book.id}/pages`, { method: "POST", form: fd }); }
            catch (err) { toastError(err); break; }
        }
        $("#mg-up-name").textContent = t("media.pages_drop");
        toast(t("media.pages_done"), "ok");
        thumbs();
    });
}

Oqu.media = { uploadMangaPdf, TrailerPlayer, openTrailer, bookPageHooks, openingAnimation, mangaReader, editorHtml, bindEditor, draftTrailer, sceneSvg, SCENES };
})();
