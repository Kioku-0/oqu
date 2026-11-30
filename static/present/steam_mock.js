// Рисунок «капсулы»: полка с корешками, книга для кликов и логотип.
const COL = ["#1f5f4a","#0f4c81","#7a2e2e","#c8902e","#3d6b5a","#5a3e7a","#8a5a35","#b0532c"];
function capsule(el, big) {
  const h = el.clientHeight, w = el.clientWidth;
  const shelves = big ? [h * .36, h * .74] : [h * .62];
  let html = "";
  shelves.forEach((y, k) => {
    let spines = "";
    for (let i = 0; i < Math.floor(w / 26); i++) {
      const hh = 40 + ((i * 37 + k * 11) % 34) * (big ? 1.4 : .9);
      spines += `<i style="width:${16 + (i * 7) % 12}px;height:${hh}px;background:${COL[(i + k * 3) % COL.length]}"></i>`;
    }
    html += `<div class="spines" style="top:${y - 120}px;height:120px">${spines}</div><div class="shelf" style="top:${y}px"></div>`;
  });
  const s = big ? 1 : .6;
  html += `<div class="clickbook" style="right:${big ? 90 : 30}px;top:${h * .18}px;transform:scale(${s}) rotate(-8deg)"></div>`;
  html += `<div class="logo" style="left:${big ? 40 : 18}px;top:${big ? h * .44 : h * .2}px;font-size:${big ? 64 : 34}px"><svg width="${big ? 90 : 48}" height="${big ? 90 : 48}"><use href="#q"/></svg><div>Парақ<small>КНИЖНЫЙ КЛИКЕР</small></div></div>`;
  el.innerHTML = html;
}
["cap1", "cap3"].forEach((id) => capsule(document.getElementById(id), true));
["cap2"].forEach((id) => capsule(document.getElementById(id), false));
const v = location.hash.slice(1) || "store";
document.body.dataset.v = v;
document.querySelectorAll(".v").forEach((x) => { if (x.style.display !== "none") {} });
// После показа нужной секции перерисовать её капсулы (у скрытых нулевой размер).
["cap1", "cap3"].forEach((id) => capsule(document.getElementById(id), true));
capsule(document.getElementById("cap2"), false);
