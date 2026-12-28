"use strict";
/* Kararlar: bugün senden beklenen en çok üç karar, altında öteki bekleyenler ve cevap bekleyen ajanlar. uygulama.js'den önce yüklenir. */
let KR = null, krMesgul = false;
async function kararAl() {
  try {
    const r = await fetch("/api/kararlar"), j = await r.json().catch(() => ({}));
    KR = r.ok ? j : { hata: typeof j.detail === "string" ? j.detail : "Kararlar açılamadı" };
  } catch { KR = KR?.kart ? { ...KR, kopuk: true } : { hata: "Tospik'e ulaşılamıyor" }; }
  if (sayfa === "onaylar") ciz();
}
const krKanit = s => /^https:\/\/\S+$/.test(s) ? `<a href="${e(s)}" target="_blank" rel="noopener noreferrer">${e(s)}</a>` : e(s);
function krKart(k) {
  return `<section class="spano kkart"><div><p class="k" style="margin:0 0 4px">${e(k.proje)}, ${e(k.bugun)}</p><h2>${e(k.soru)}</h2></div>
    <dl><div><dt>Beklerse</dt><dd>${e(k.neden)}</dd></div><div><dt>Kanıt</dt><dd>${krKanit(k.kanit)}</dd></div></dl>
    <div class="sekme"><button type="button" class="dugme ana" data-krislem="bitti" data-id="${e(k.id)}">Hallettim</button><button type="button" class="dugme" data-krislem="yarin" data-id="${e(k.id)}">Yarına bırak</button></div></section>`;
}
const krSatir = (k, bugun) => `<details class="ynot"><summary><b>${e(k.soru)}</b><span class="k">${e(k.proje)}, ${k.ertele > bugun ? "yarına bırakıldı" : e(k.bugun)}</span></summary><p>Beklerse: ${e(k.neden)}\nKanıt: ${krKanit(k.kanit)}</p><div class="sekme"><button type="button" class="dugme" data-krislem="bitti" data-id="${e(k.id)}">Hallettim</button></div></details>`;
function onaylarCiz() {
  const s = $("#s-onaylar"), L = D.ajanlar.filter(a => a.durum === "onay"), bas = '<div class="bas"><h1>Kararlar</h1></div>';
  if (!$("#krust")) s.innerHTML = '<div id="krust"></div><div id="kralt"></div>';      // ayrı çizilir: "x dk önce" yazısı değişince açık satır kapanmaz
  const k = $("#krust");
  yaz($("#kralt"), `<h2 class="ara">Cevap bekleyen ajanlar</h2><p class="k sust">Senden onay ya da cevap bekliyorlar. Cevabı ajanın kendi penceresinde yazarsın.</p>` +
    (L.length ? `<div class="liste">${L.map(o => `<div class="satirk"><i class="im onay"></i><div class="ana"><b>${e(o.ad)}</b><br><span class="k">${o.gorev ? e(o.gorev) + ", " : ""}${once(o.gorev_bas)}</span></div></div>`).join("")}</div>` : '<p class="k">Bekleyen ajan yok.</p>'));
  if (!KR) return yaz(k, bas + '<p class="k">Yükleniyor</p>');
  if (KR.hata) return yaz(k, bas + `<p class="uyari-k">${e(KR.hata)}</p>`);
  const n = KR.kart.length, G = KR.geri;
  yaz(k, bas + (KR.kopuk ? `<p class="uyari-k sust">Tospik'e ulaşılamıyor, son gelen liste gösteriliyor.</p>` : "") +
    (G ? `<p class="uyari-k sust krgeri"><span>${G.durum === "bitti" ? "Listeden çıktı" : "Yarına kaldı"}: ${e(G.soru)}</span><button type="button" class="dugme" data-krislem="geri" data-id="${e(G.id)}">Geri al</button></p>` : "") +
    (n ? `<p class="k sust">Bugün senden beklenen ${n} karar${KR.bitti ? " kaldı" : " var"}. Kararını o projedeki ajana yaz; buradaki düğmeler yalnız listeyi düzenler, onay yerine geçmez.</p><div class="kkartlar">${KR.kart.map(krKart).join("")}</div>`
      : `<div class="bos"><b>${KR.ertelenen ? "Bugünlük bu kadar, kalanı yarına bıraktın" : KR.bitti ? "Bugünün kararları tamam" : "Bugün senden beklenen karar yok"}</b></div>`) +
    (KR.diger.length ? `<h2 class="ara">Öteki bekleyenler (${KR.diger.length})</h2><div class="yliste">${KR.diger.map(x => krSatir(x, KR.gun)).join("")}</div>` : ""));
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-krislem]"); if (!b || krMesgul) return;
  krMesgul = true; b.disabled = true;
  if (!await gonder(`/api/kararlar/${encodeURIComponent(b.dataset.id)}/${b.dataset.krislem}`)) b.disabled = false;
  krMesgul = false; await kararAl();
});
