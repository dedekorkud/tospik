"use strict";
/* Ana ekran: 3B ofis (ofis3b.js) ve yanında iş listesi. 3B yalnız bu sayfa açıkken yüklenir; WebGL yoksa ya da düz görünüm seçilirse 2B masalar (uygulama.js ofisCiz) görünür. uygulama.js'den önce yüklenir. */
let O3 = null, o3Plan = null, o3Yon = "", o3Mod = null, o3Yuk = null, o3Tema = "", o3Oda = "", o3Bozuk = 0;
const o3Koyu = () => (document.documentElement.dataset.tema || (matchMedia("(prefers-color-scheme:dark)").matches ? "koyu" : "acik")) === "koyu" ? "koyu" : "acik";
const o3Istek = () => { try { return localStorage.getItem("ofis") !== "duz"; } catch { return true; } }, o3Olur = () => o3Istek() && o3Bozuk < 2;
const o3Oku = () => { $("#o3").hidden = !o3Olur(); $("#kat").hidden = o3Olur(); $("#o3duz").hidden = o3Olur(); return o3Olur(); };
/* Yeniden çizimde klavye odağı aynı düğmede kalır. */
function o3Yaz(k, h) {
  const a = document.activeElement, s = k.contains(a) && a !== k && (a.dataset.o3oda != null ? `[data-o3oda="${a.dataset.o3oda}"]` : a.dataset.o3 ? `[data-o3="${CSS.escape(a.dataset.o3)}"]` : ""), y = k.scrollLeft;
  yaz(k, h); k.scrollLeft = y; if (s && !k.contains(document.activeElement)) $(s, k)?.focus({ preventScroll: true });
}
function o3Birak() { O3?.yok(); O3 = null; }
async function o3Kur() {
  if (o3Yuk) return; o3Yuk = true;
  try {
    o3Mod ||= await import(`/web/ofis3b.js?v=${D.surum}`);
    if (sayfa !== "ofis" || !o3Olur()) return;
    const plan = o3Plan = o3Mod.planla(D); o3Yon = D.yonetici; o3Tema = o3Koyu();
    O3 = o3Mod.kur($("#o3sahne"), { plan, tema: o3Tema, telefon: telefon.matches, azHareket: azHareket.matches, renk: id => tip(id)[0], tikla: { robot: o3Robot, oda: o3Sec },
      uzerinde: id => document.querySelectorAll("#o3liste [data-o3]").forEach(x => x.classList.toggle("uzer", x.dataset.o3 === id)), bozuldu: () => { o3Bozuk++; o3Birak(); if (o3Bozuk > 1) duyur("3B görünüm bu cihazda açılamadı, düz görünüm gösteriliyor"); ciz(); } });
    O3.guncelle(D); O3.odaSec(o3Oda); if (!document.hidden) O3.basla(); if (!A) ayrintiAl();
  } catch (x) { console.error("3B ofis", x); o3Bozuk = 2; o3Birak(); duyur("3B görünüm bu cihazda açılamadı, düz görünüm gösteriliyor"); ciz(); }
  finally { o3Yuk = null; }
}
function o3Robot(id) {
  if (!id.startsWith("servis:")) return ajanAc(id);
  const s = D.servisler.find(x => "servis:" + x.id === id), p = $("#pencere"); if (!s) return;
  p.innerHTML = `<h1>${e(s.ad)}</h1><p class="k">Servis, ${e(odaAd(s.oda))}</p><p style="margin-top:16px"><b>${{ calisiyor: "Ayakta", durdu: "Durdu" }[s.durum] || "Bilgi gelmiyor"}</b>${s.ayrinti ? ": " + e(s.ayrinti) : ""}</p><div class="son"><button class="dugme" data-kapat>Kapat</button></div>`; p.showModal();
}
function o3Sec(id) { o3Oda = id; $("#o3sahne").classList.toggle("odada", !!id); O3?.odaSec(id); o3Odalar(); o3Liste(); }
/* ofisCiz her çağrıda buraya uğrar. true: 3B görünüyor, düz ekranın sığdırma hesabı atlanır. */
function o3Ciz() {
  if (!o3Oku()) { if (O3) o3Birak(); return false; }
  if (O3 && (o3Tema !== o3Koyu() || o3Yon !== D.yonetici || !o3Mod.sigar(o3Plan, D))) o3Birak();      // tema değişti ya da kadro plana sığmıyor: sahne yeniden kurulur
  if (!O3) o3Kur(); else { O3.guncelle(D); if (!document.hidden) O3.basla(); }
  o3Odalar(); o3Liste(); return true;
}
function o3Kadro() { return o3Mod ? o3Mod.kadro(D) : D.ajanlar.map(a => ({ ...a, yer: a.oda })); }
function o3Odalar() {
  const K = o3Kadro();
  o3Yaz($("#o3odalar"), [{ id: "", ad: "Bütün ofis" }, ...D.odalar].map(o => { const n = K.filter(a => a.durum === "calisiyor" && (!o.id || a.yer === o.id)).length;
    return `<button type="button" data-o3oda="${e(o.id)}" aria-pressed="${o3Oda === o.id}">${e(o.ad)}${n ? `<i aria-label="${n} çalışıyor">${n}</i>` : ""}</button>`; }).join("") + (telefon.matches ? '<button type="button" data-o3gor="duz">Düz görünüm</button>' : ""));
}
const o3Satir = (a, alt, sag) => `<button type="button" class="o3satir" data-o3="${e(a.id)}" data-d="${e(a.durum)}"><i class="im ${e(a.durum)}"></i><span><b>${e(a.ad)}</b><span class="k">${e(alt)}</span></span><span class="k">${sag}</span></button>`;
function o3Liste() {
  const K = o3Kadro().filter(a => !o3Oda || a.yer === o3Oda), ad = id => e(odaAd(id)), d = (...x) => K.filter(a => x.includes(a.durum)), is = d("calisiyor"), sor = d("onay", "bekliyor", "kapali"), nob = d("nobet"), mola = d("bosta").filter(a => a.son_is && D.zaman - a.son_is < 600), uy = d("bosta").filter(a => !mola.includes(a)), yok = d("bilinmiyor");
  const adlar = new Set(K.map(a => a.id)), bit = (A?.gecmis || []).filter(g => g.bit && adlar.has(g.ajan)).filter((g, i, T) => !T.slice(0, i).some(x => x.ajan === g.ajan && x.gorev === g.gorev)).slice(0, telefon.matches ? 6 : 10);
  o3Yaz($("#o3liste"), `<h2>Şu an yapılan işler</h2>${is.length ? is.map(a => o3Satir(a, a.gorev || "Çalışıyor", `${a.gorev_bas ? sure(simdi() - a.gorev_bas) : ""}${o3Oda ? "" : `<br>${ad(a.yer)}`}`)).join("") : '<p class="k">Şu an çalışan yok.</p>'}
    ${sor.length ? `<h2>İlgi bekleyen</h2>${sor.map(a => o3Satir(a, a.durum === "onay" ? "Senden cevap bekliyor" : a.durum === "bekliyor" ? "Sırada bekliyor" : a.servis ? "Servis durdu" : "Kapalı", ad(a.yer))).join("")}` : ""}
    <h2>Son bitenler</h2>${bit.length ? `<ol>${bit.map(g => `<li><b>${e(g.ad)}</b> ${e(g.gorev)}<span class="k">${once(g.bit)}, ${sure(g.bit - g.bas)} sürdü</span></li>`).join("")}</ol>` : `<p class="k">${A ? "Kayıt yok." : "Yükleniyor"}</p>`}
    ${nob.length ? `<h2>Ayaktaki servisler</h2>${nob.map(a => o3Satir(a, odaAd(a.yer), "")).join("")}` : ""}
    ${mola.length ? `<h2>Az önce bitirenler</h2><div class="o3uyu">${mola.map(a => `<button type="button" data-o3="${e(a.id)}" title="Son işini ${once(a.son_is)} bitirdi">${e(a.ad)}</button>`).join("")}</div>` : ""}
    ${uy.length ? `<h2>Uyuyanlar (${uy.length})</h2><div class="o3uyu">${uy.map(a => `<button type="button" data-o3="${e(a.id)}" title="${e(a.son_is ? "Son iş " + once(a.son_is) : "Boşta")}">${e(a.ad)}</button>`).join("")}</div>` : ""}
    ${yok.length ? `<h2>Bilgi gelmeyenler (${yok.length})</h2><div class="o3uyu">${yok.map(a => `<button type="button" data-o3="${e(a.id)}">${e(a.ad)}</button>`).join("")}</div>` : ""}`);
}
matchMedia("(max-width:760px)").addEventListener("change", () => { if (O3) { o3Birak(); if (sayfa === "ofis" && D) ciz(); } });      // etiket ve gölge ayarı ekran boyuna göre kurulur
function o3Dur() { O3?.dur(); }                                   // başka sayfa ya da gizli sekme: hiç çizilmez
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-o3],[data-o3oda],[data-o3gor]"); if (!b) return; const s = b.dataset;
  if ("o3" in s) o3Robot(s.o3); else if ("o3oda" in s) o3Sec(s.o3oda);
  else { try { s.o3gor === "duz" ? localStorage.setItem("ofis", "duz") : localStorage.removeItem("ofis"); } catch { } if (s.o3gor !== "duz") o3Bozuk = 0; sigdi = ""; $("#s-ofis").removeAttribute("style"); ciz(); }
});
document.addEventListener("pointerover", ev => { const b = ev.pointerType === "mouse" && ev.target.closest?.("#o3liste [data-o3]"); if (b) O3?.vurgula(b.dataset.o3); else if (ev.target.closest?.("#o3liste")) O3?.vurgula(""); });
document.addEventListener("visibilitychange", () => { if (document.hidden) o3Dur(); else if (sayfa === "ofis") O3?.basla(); });
setInterval(() => { if (!document.hidden && sayfa === "ofis" && O3) ayrintiAl(); }, 60000);
