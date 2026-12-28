"use strict";
const $ = (s, k = document) => k.querySelector(s);
const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let D = null, A = null, sayfa = "ofis", suzgec = "acik", kayma = 0;

const odaAd = id => D.odalar.find(o => o.id === id)?.ad || "";
const DURUM = { calisiyor: "Çalışıyor", bekliyor: "Bekliyor", onay: "Senden cevap bekliyor", bosta: "Boşta", kapali: "Kapalı", bilinmiyor: "Bilgi gelmiyor", durdu: "Durdu" };
// renk, saç biçimi, ten; tanınmayan ajan id'sinden türetilir
const TIP = {
  claude: ["#e8895c", 1, "#f2c9a4"], codex: ["#58c9a7", 2, "#e7b48c"], gemini: ["#7aa7ff", 3, "#f2c9a4"], copilot: ["#a9b8d8", 3, "#e7b48c"],
  hermes: ["#ffd166", 1, "#c98f66"], perplexity: ["#4fc3d9", 5, "#f2c9a4"], yerel: ["#c7d36f", 4, "#f2c9a4"],
};
const SAC = {
  1: '<path d="M74 62q-2-34 26-34t26 34q-6-14-16-17-16 8-36 17z"/>',
  2: '<path d="M75 60q-3-31 25-31t25 31q-3-12-8-15H83q-5 3-8 15z"/>',
  3: '<path d="M73 78q-6-50 27-50t27 50q-5 4-7-2 1-20-6-30-18 6-28 2-8 10-6 28-2 6-7 2z"/>',
  4: '<path d="M76 58q-2-28 24-28t24 28q-2-9-6-12H82q-4 3-6 12z"/><circle cx="100" cy="26" r="9"/>',
  5: '<path d="M74 60q-6-10 2-16 0-12 12-12 6-8 16-3 12-2 14 8 10 4 6 14 2 5-2 9-3-12-10-15-16 6-30 0-5 5-8 15z"/>',
};
function tip(id) {
  if (Object.hasOwn(TIP, id)) return TIP[id];
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [`hsl(${h % 360} 62% 66%)`, 1 + h % 5, ["#f2c9a4", "#e7b48c", "#c98f66"][h % 3]];
}
// Çalışma döngüsü (--tur) ve başlangıç anı (--gec) id'den türer; masalar aynı anda kıpırdamaz.
const kol = (r, d) => `<path d="${d}" fill="none" stroke="#0c1322" stroke-opacity=".28" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${r}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
function cizim(id) {
  let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [r, s, t] = tip(id), tur = 10 + h % 5, gec = -(h % 997 / 997 * tur).toFixed(2);
  return `<svg viewBox="0 0 200 168" aria-hidden="true" style="--renk:${r};--tur:${tur}s;--gec:${gec}s">
  <rect class="hale" x="8" y="80" width="70" height="56" rx="14" fill="${r}"/>
  <path d="M70 84q30-14 60 0l6 60H64z" fill="#131c31"/>
  <g class="kisi">
    <path d="M62 142q0-46 38-46t38 46z" fill="${r}"/>
    <path d="M91 88h18v12q-9 8-18 0z" fill="${t}"/>
    <g class="bas">
      <rect x="77" y="38" width="46" height="54" rx="22" fill="${t}"/>
      <path class="yansi" d="M99 38q-22 0-22 22v10q0 22 22 22-9-10-9-27t9-27z" fill="${r}"/>
      <g fill="#33231c">${SAC[s]}</g>
      <g class="yuz"><g class="goz" fill="#241a16"><circle cx="91" cy="67" r="3"/><circle cx="109" cy="67" r="3"/></g>
      <path d="M94 79q6 4 12 0" fill="none" stroke="#8a4f38" stroke-width="2.5" stroke-linecap="round"/></g>
    </g>
  </g>
  <path class="isik" d="M34 136L70 60h60l36 76z" fill="${r}"/>
  <rect x="12" y="134" width="176" height="12" rx="6" fill="#7b5a43"/>
  <path d="M24 146h10v22H24zM166 146h10v22h-10z" fill="#5c4231"/>
  <rect x="80" y="130" width="40" height="6" rx="3" fill="#2b3754"/>
  <g><rect x="18" y="90" width="50" height="36" rx="5" fill="#2b3754"/><path d="M39 126h8v8h-8z" fill="#2b3754"/><rect class="ekran" x="22" y="94" width="42" height="28" rx="2"/>
    <g stroke="#0c1322" stroke-width="3" stroke-linecap="round"><path class="satir" d="M27 119h22"/><path class="satir" d="M31 119h27"/><path class="satir" d="M31 119h14"/><path class="satir" d="M27 119h31"/></g></g>
  <g class="kahve"><path d="M144 120h16v14h-16z" fill="#eef2fb"/><path d="M160 123q7 0 7 4t-7 4" fill="none" stroke="#eef2fb" stroke-width="3"/><path class="buhar" d="M149 115q-3-4 0-7M155 115q-3-4 0-7" fill="none" stroke="#b3bfd9" stroke-width="2" stroke-linecap="round"/></g>
  <g class="kollar">
    <g class="yazan"><g class="elsol">${kol(r, "M70 114q-4 12 12 15")}<circle cx="86" cy="129" r="7" fill="${t}"/></g><g class="elsag">${kol(r, "M130 114q4 12-12 15")}<circle cx="114" cy="129" r="7" fill="${t}"/></g></g>
    <g class="duran">${kol(r, "M70 114q-4 12 12 15")}<circle cx="86" cy="129" r="7" fill="${t}"/></g>
    <g class="dusun">${kol(r, "M130 114l7 14-22-24")}<circle cx="111" cy="97" r="7" fill="${t}"/><g class="balon"><path d="M140 20h34a8 8 0 018 8v8a8 8 0 01-8 8h-34a8 8 0 01-8-8v-8a8 8 0 018-8z" fill="#eef2fb"/><circle cx="131" cy="50" r="3.500" fill="#eef2fb"/><g fill="#2b3754"><circle cx="146" cy="32" r="3.500"/><circle cx="157" cy="32" r="3.500"/><circle cx="168" cy="32" r="3.500"/></g></g></g>
    <g class="yudum">${kol(r, "M130 114l5 11-20-32")}<path d="M91 78h16v14H91z" fill="#eef2fb"/><circle cx="111" cy="88" r="7" fill="${t}"/></g>
  </g>
  <g fill="none" stroke="${r}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path class="parca" d="M26 78l-6 6 6 6M38 78l6 6-6 6"/><path class="parca" d="M56 78v12M50 84h12"/><path class="parca" d="M22 84h.1M32 84h.1M42 84h.1"/><path class="parca" d="M50 78q-5 0-4 4t-4 3q5 0 4 4t4 3M60 78q5 0 4 4t4 3q-5 0-4 4t-4 3"/></g>
  <g class="tik"><circle cx="150" cy="38" r="16" fill="#4fd1a1"/><path d="M142 38l6 6 10-11" fill="none" stroke="#0c2a20" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/></g>
  <g class="unlem"><path d="M134 22h34a6 6 0 016 6v20a6 6 0 01-6 6h-22l-10 9v-9a6 6 0 01-6-6V28a6 6 0 014-6z" fill="#ffb547"/><path d="M151 29v12M151 47v1" stroke="#2a1a00" stroke-width="4" stroke-linecap="round"/></g>
  </svg>`;
}

const simdi = () => Date.now() / 1000 + kayma;
function once(t) {
  if (!t) return "hiç";
  const s = Math.max(0, simdi() - t);
  return s < 60 ? "az önce" : s < 3600 ? `${Math.floor(s / 60)} dk önce` : s < 86400 ? `${Math.floor(s / 3600)} sa önce` : `${Math.floor(s / 86400)} gün önce`;
}
const sure = s => s < 60 ? `${Math.max(0, Math.round(s))} sn` : s < 3600 ? `${Math.floor(s / 60)} dk` : `${Math.floor(s / 3600)} sa ${Math.floor(s % 3600 / 60)} dk`;
const sayi = n => Number(n || 0).toLocaleString("tr-TR");
function duyur(m) { const b = $("#bildirim"); b.textContent = m; b.classList.add("ac"); clearTimeout(duyur.z); duyur.z = setTimeout(() => b.classList.remove("ac"), 3500); }
// Değişmeyen bölüm yeniden çizilmez; böylece canlandırma ve kaydırma bozulmaz.
function yaz(k, h) { if (k._h !== h) { k._h = h; k.innerHTML = h; } }
async function gonder(yol) {
  try {
    const r = await fetch(yol, { method: "POST", headers: { "X-Tospik": "1" } }), j = await r.json().catch(() => ({}));
    if (r.status === 401) location.reload(); if (!r.ok) throw Error(typeof j.detail === "string" ? j.detail : "İşlem yapılamadı"); return j;
  } catch (x) { duyur(x.message); return null; }
}

/* ---------------- menü ---------------- */
const SIM = {
  ofis: '<path d="M3 19h18M5 19v-6h14v6M8 13V8h8v5M12 4v1"/>', hatalar: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>',
  servisler: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7h.5M8 17h.5"/>',
  gorevler: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 1.500-2M4 12l1 1 1.500-2M4 18l1 1 1.500-2"/>',
  onaylar: '<path d="M4 5h16v11H11l-4 4v-4H4zM9 10.500l2 2 4-4"/>',
  sistem: '<circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M6.500 6.500l3.300 3.300M17.500 6.500l-3.300 3.300M6.500 17.500l3.300-3.300M17.500 17.500l-3.300-3.300"/>',
  limitler: '<path d="M4 17a8 8 0 1 1 16 0M12 17l4-5"/>',
  ayarlar: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', daha: '<path d="M5 12h.5M12 12h.5M19 12h.5"/>',
};
const MENU = [["ofis", "Ofis"], ["sistem", "Sistem haritası"], ["onaylar", "Kararlar"], ["limitler", "Limitler", "genis"], ["gorevler", "Görevler", "genis"], ["hatalar", "Hatalar", "ayar"], ["servisler", "Servisler", "ayar"], ["ayarlar", "Ayarlar", "genis"], ["daha", "Daha", "yalniz-tel"]];
const AYAR_ALTI = MENU.filter(m => m[2] === "ayar").map(m => m[0]);      // menüde görünmez, Ayarlar'dan açılır
const KISA = { sistem: "Harita" };                  // telefonun alt menüsünde tek satıra sığan ad
const ikon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIM[k]}</svg>`;
const onemli = () => D ? D.hatalar.filter(h => h.acik && h.seviye !== "bilgi").length : 0;
function menuCiz() {
  const altta = MENU.some(m => m[0] === sayfa && ["genis", "ayar"].includes(m[2]));
  yaz($("#menu"), MENU.filter(m => m[2] !== "ayar").map(([k, a, c]) => {
    const n = k === "ayarlar" || k === "daha" && telefon.matches ? onemli() : k === "onaylar" ? D?.karar || 0 : 0;
    return `<a href="#${k}" class="${c || ""}" ${k === sayfa || (k === "daha" && altta) || (k === "ayarlar" && AYAR_ALTI.includes(sayfa)) ? 'aria-current="page"' : ""}>${ikon(k)}${KISA[k] ? `<span class="uzun">${a}</span><span class="kisa">${KISA[k]}</span>` : `<span>${a}</span>`}${n ? `<span class="say" aria-label="${n} ${k === "onaylar" ? "karar bekliyor" : "açık sorun"}">${n}</span>` : ""}</a>`;
  }).join(""));
}
function git() {
  const k = location.hash.slice(1).split("/")[0] || "ofis";
  sayfa = MENU.some(m => m[0] === k) ? k : "ofis";
  document.querySelectorAll("main>section").forEach(s => s.hidden = s.id !== "s-" + sayfa);
  $("#geriayar").hidden = !AYAR_ALTI.includes(sayfa);
  $("#icerik").scrollTop = 0; kuryeTemizle(); if (sayfa !== "ofis") o3Dur();
  if (sayfa === "limitler") limitAl();
  if (sayfa === "sistem") sistemAl();
  if (sayfa === "onaylar") kararAl();
  if (["gorevler", "ayarlar"].includes(sayfa)) ayrintiAl();
  ciz();
}

/* ---------------- ofis ---------------- */
function gecisBitti(ev) { const s = { basla: "basladi", bitir: "bitti" }[ev.animationName]; if (s) ev.currentTarget.classList.remove(s); }
const gorus = new IntersectionObserver(L => L.forEach(x => x.target.classList.toggle("uyku", !x.isIntersecting)), { rootMargin: "80px" }); // ekran dışındaki masa durur
function ofisCiz() {
  const kat = $("#kat");
  for (const x of [...kat.querySelectorAll(".oda")]) if (!D.odalar.some(o => o.id === x.dataset.oda)) x.remove();
  for (const x of [...kat.querySelectorAll(".masa")]) if (!D.ajanlar.some(a => "m-" + a.id === x.id && a.oda === x.closest(".oda").dataset.oda)) { gorus.unobserve(x); x.remove(); }
  const dolu = D.odalar.filter(o => D.ajanlar.some(a => a.oda === o.id));
  for (const { id: o, ad } of D.odalar) {
    let k = $(`.oda[data-oda="${o}"]`, kat);
    if (!k) { k = document.createElement("div"); k.className = "oda"; k.dataset.oda = o; k.innerHTML = `<header><h2>${KAPI}${e(ad)}</h2><span class="k"></span></header><div class="masalar"></div>`; kat.append(k); }
    const L = D.ajanlar.filter(a => a.oda === o), kay = D.kaynak[o];
    k.hidden = !L.length; k.classList.toggle("tek", dolu.length % 2 === 1 && dolu.at(-1).id === o);
    const n = L.filter(a => a.durum === "calisiyor").length;
    k.classList.toggle("isli", n > 0);
    $("header .k", k).textContent = [n ? `${n} çalışıyor` : "sakin", kay && D.zaman - kay.ts < 180 ? `işlemci %${kay.cpu}, bellek %${kay.ram}` : ""].filter(Boolean).join(" · ");
    for (const a of L) {
      let m = document.getElementById("m-" + a.id);
      if (!m) {
        m = document.createElement("button"); m.id = "m-" + a.id; m.className = "masa"; m.type = "button";
        m.innerHTML = cizim(a.id) + '<span class="veren"></span><span class="etiket"><b><i class="nokta"></i><span class="a"></span></b><span class="g"></span></span>';
        m.style.setProperty("--renk", tip(a.id)[0]);
        m.onclick = () => ajanAc(a.id); m.onanimationend = m.onanimationcancel = gecisBitti; $(".masalar", k).append(m); gorus.observe(m);
      }
      if (m.dataset.d !== a.durum) {
        const eski = m.dataset.d; m.dataset.d = a.durum; // ilk çizimde önceki durum yoktur, geçiş oynamaz
        m.classList.remove("basladi", "bitti");
        if (eski && a.durum === "calisiyor") m.classList.add("basladi");
        else if (eski === "calisiyor" && a.durum === "bosta") m.classList.add("bitti");
      }
      $(".a", m).textContent = a.ad;
      const g = a.durum === "calisiyor" ? `${a.gorev || "Çalışıyor"} (${sure(simdi() - a.gorev_bas)})` : a.durum === "bosta" ? (a.son_is ? `Boşta. Son iş ${once(a.son_is)}` : "Boşta") : a.durum === "bilinmiyor" && a.gorulme ? `Bilgi gelmiyor, son görülme ${once(a.gorulme)}` : DURUM[a.durum];
      if ($(".g", m).textContent !== g) $(".g", m).textContent = g;
      const w = a.durum === "calisiyor" && a.veren && a.veren !== a.id && D.ajanlar.find(x => x.id === a.veren);
      $(".veren", m).textContent = w ? `${w.ad} verdi` : "";
    }
  }
  const H = D.hatalar.filter(h => h.acik && h.seviye !== "bilgi");      // sunucu kritik olanı başa koyar
  $("#ofishata").hidden = !H.length; if (H.length) yaz($("#ofishata"), `<i class="im ${H[0].seviye}"></i><span><b>${e(H[0].baslik)}</b>${H.length > 1 ? ` ve ${H.length - 1} sorun daha` : H[0].ayrinti ? `, ${e(H[0].ayrinti)}` : ""}</span><span class="k">Gör ›</span>`); $("#ofishata").dataset.s = H[0]?.seviye || "";
  $("#ofiskarar").hidden = !D.karar; if (D.karar) yaz($("#ofiskarar"), `<i class="im onay"></i><span><b>${D.karar} karar seni bekliyor</b></span><span class="k">Gör ›</span>`);
  $("#s-ofis").style.setProperty("--serit", $("#ofishata").offsetHeight || $("#ofiskarar").offsetHeight ? Math.max($("#ofishata").offsetHeight, $("#ofiskarar").offsetHeight) + 12 + "px" : "0px");      // masaüstünde iki şerit yan yana
  if (!o3Ciz()) sigdir();
}
// Ofis ekranı kaydırmadan sığsın (dizüstü, tablet): sığan en büyük işçi boyunu ve oda düzenini arar. Telefonda liste kayar.
let sigdi = "";
const ofisUst = () => ["#o3duz", "#ofishata", "#ofiskarar"].reduce((t, k) => t + ($(k).offsetHeight ? $(k).offsetHeight + 12 : 0), 0);      // masaların üstündeki düğme ve hata şeridi
function sigdir() {
  const m = $("#icerik"), s = $("#s-ofis"), S = s.dataset;
  if (sayfa !== "ofis" || !D || !m.clientHeight || o3Olur()) return;
  if (telefon.matches) { delete S.sik; delete S.bol; s.removeAttribute("style"); sigdi = ""; return; }
  const anahtar = [innerWidth, innerHeight, D.ajanlar.length, D.odalar.length, $("#ofishata").offsetHeight].join();
  if (anahtar === sigdi && m.scrollHeight <= m.clientHeight + 1) return;
  sigdi = anahtar; s.style.removeProperty("--boy");
  const kur = (sik, bol, en) => { S.sik = sik; S.bol = bol; s.style.setProperty("--svg", en + "px"); };
  const ara = (sik, ust, alt, pay) => { // pay: sonradan çalışmaya başlayanın durum satırına yer
    let iyi = null;
    for (const bol of ["3", "2", "tam"]) for (let en = ust; en >= alt && en > (iyi?.en || 0); en -= 6) {
      kur(sik, bol, en);
      if (m.scrollHeight <= m.clientHeight + 1 && $("#kat").getBoundingClientRect().height + 24 + ofisUst() + pay <= m.clientHeight) { iyi = { sik, bol, en }; break; }
    }
    return iyi;
  };
  let c = ara("dikey", 240, 72, 0);
  if (!c || c.en < 130) { const k = ara("kisa", 240, 72, 20); if (k && k.en > (c?.en || 0) + 4) c = k; }
  c = c || ara("yatay", 90, 44, 0) || { sik: "yatay", bol: "tam", en: 44 };
  kur(c.sik, c.bol, c.en);
  s.style.setProperty("--boy", m.clientHeight - 24 - ofisUst() + "px"); // boş kalan yer odalara dağılır
  kuryeTemizle();
}
addEventListener("resize", sigdir);

/* ---------------- kurye ---------------- */
// İş başlayınca dosyayı verenin masasından alana, bitince sonucu geri taşır. Veren bilinmiyorsa odanın kapısını kullanır.
const KAPI = '<svg class="kapi" viewBox="0 0 16 20" aria-hidden="true"><path d="M1 20V3a2 2 0 012-2h10a2 2 0 012 2v17z" fill="#5c4231"/><path class="aralik" d="M3 20V4a1 1 0 011-1h8a1 1 0 011 1v16z"/><circle cx="10.500" cy="12" r="1.300" fill="#ffb547"/></svg>';
const DOSYA = '<path d="M23 19h4l1.500 2H33v9H23z" fill="#ff9d3c"/><path d="M25 24.500h6M25 27h4" stroke="#7a3d05" stroke-width="1.200" stroke-linecap="round"/>';
const ZARF = '<rect x="22" y="20" width="12" height="9" rx="1.500" fill="#4fd1a1"/><path d="M25 24.500l2.200 2.200 4-4.200" fill="none" stroke="#0c2a20" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>';
const kuryeSvg = donus => `<svg viewBox="0 0 34 40" aria-hidden="true"><ellipse cx="16" cy="38.500" rx="10" ry="1.500" fill="#070b16" opacity=".45"/>
  <path class="bacak" d="M12 29v8h4" fill="none" stroke="#4f9a63" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path class="bacak" d="M19 29v8h4" fill="none" stroke="#6cc07f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <g class="govde"><rect x="11" y="15" width="13" height="17" rx="6.500" fill="#f3e2b0"/><path d="M17 15q-13-1-13 9t11 8q4-8 2-17z" fill="#e2952f"/><path d="M8 20l5-1 2 5-3 4-5-2z" fill="#b56d1b"/>
  <circle cx="19" cy="10.500" r="7" fill="#6cc07f"/><circle cx="22.500" cy="11" r="1.300" fill="#14241a"/><path d="M21 14.500q2 1 3.500-.5" fill="none" stroke="#2f6a41" stroke-width="1.200" stroke-linecap="round"/>
  <path d="M11.500 8.500Q12 1 19 1t7 6.500z" fill="#3f6fd8"/><path d="M19 7h10q1.500 0 1 1.800H19z" fill="#2c50a6"/>
  <g class="evrak">${donus ? ZARF : DOSYA}</g><path d="M16 21q3 6 8 5" fill="none" stroke="#6cc07f" stroke-width="3.500" stroke-linecap="round"/></g></svg>`;
const azHareket = matchMedia("(prefers-reduced-motion:reduce)"), telefon = matchMedia("(max-width:760px)");
const kosan = new Set(); let sirada = [];
const masa = id => { const m = id && document.getElementById("m-" + id); return m && !m.closest(".oda").hidden ? m : null; };
function kuryeEkle(alan, veren, donus) {
  if (!masa(alan)) return;
  if (veren === alan || !masa(veren)) veren = "";
  const oda = i => masa(i).closest(".oda").dataset.oda, rota = [veren, oda(alan), !!donus].join("|"), ayni = sirada.find(x => x.rota === rota);
  if (ayni) { if (!ayni.alanlar.includes(alan)) ayni.alanlar.push(alan); } else sirada.push({ alanlar: [alan], veren, donus: !!donus, rota });
  sirada = sirada.slice(-6);
}
function kuryeYurut() { if (o3Olur()) { for (const s of sirada.splice(0)) for (const a of s.alanlar) O3?.devir(a, s.veren, s.donus); return; } while (kosan.size < 3 && sirada.length) kuryeKos(sirada.shift()); }
function kuryeTemizle() { sirada = []; for (const k of [...kosan]) k.bitir(); }
function kuryeKos(is) {
  if (is.alanlar.some(a => !masa(a))) return;
  const kat = $("#kat"), K = kat.getBoundingClientRect(), dar = telefon.matches;
  const kutu = n => { const r = n.getBoundingClientRect(); return { sol: r.left - K.left, sag: r.right - K.left, ust: r.top - K.top, alt: r.bottom - K.top }; };
  const yer = m => { // masanın önü: masaüstünde etiketin altındaki koridor, telefonda soldaki şerit
    const r = kutu(m), c = kutu($("svg", m)), x = dar ? 12 : (r.sol + r.sag) / 2, y = dar ? (r.ust + r.alt) / 2 : r.alt + 22;
    return { m, c, x, y, oda: kutu(m.closest(".oda")), dx: dar ? (c.sol + c.sag) / 2 - x : 0, dy: dar ? 0 : c.alt - (c.alt - c.ust) * .3 - y };
  };
  const kapi = m => { const o = m.closest(".oda"), r = kutu($(".kapi", o)); return { x: (r.sol + r.sag) / 2, y: (r.ust + r.alt) / 2, oda: kutu(o), kapi: true }; };
  const alan = yer(masa(is.alanlar[0])), vm = masa(is.veren), veren = vm ? yer(vm) : kapi(alan.m), [A, B] = is.donus ? [alan, veren] : [veren, alan];
  let katman = $(".yol", kat); if (!katman) { katman = document.createElement("div"); katman.className = "yol"; katman.setAttribute("aria-hidden", "true"); kat.append(katman); }
  const n = document.createElement("div"), canli = [], ek = [n];
  const k = { bas: is.donus ? is.alanlar[0] : is.veren || alan.m.id, bitir() { if (!kosan.delete(k)) return; clearTimeout(k.z); canli.forEach(a => { a.onfinish = a.oncancel = null; a.cancel(); }); ek.forEach(x => x.remove()); } };
  const es = [...kosan].filter(x => x.bas === k.bas).length;
  n.className = "kurye";
  if (azHareket.matches) { // koşu yok: masada kısa süre dosya simgesi durur
    const H = B.kapi ? A : B;
    n.className = "kurye durgun"; n.innerHTML = `<svg viewBox="20 17 16 15" aria-hidden="true">${is.donus ? ZARF : DOSYA}</svg>`;
    n.style.transform = `translate(${(H.c.sol + H.c.sag) / 2 - 14 + es * 20}px,${H.c.ust + 4}px)`;
    katman.append(n); kosan.add(k); k.z = setTimeout(() => { k.bitir(); kuryeYurut(); }, 1400); return;
  }
  const g = $("#icerik").getBoundingClientRect(), yol = kirp(guzergah(A, B, K.width, dar), g.top - K.top - 22, g.bottom - K.top + 22);
  const boylar = yol.slice(1).map((p, i) => Math.hypot(p.x - yol[i].x, p.y - yol[i].y)), L = boylar.reduce((a, b) => a + b, 0);
  if (L < 24) return; // yolun tamamı ekran dışında
  const son = yol.at(-1), teslim = !B.kapi && Math.hypot(son.x - B.x, son.y - B.y) < 1, dur = teslim ? 220 : 0;
  const T = Math.min(2800, Math.max(900, L / .32 + dur + 180)), kos = T - dur - 180, bekle = es * 260, zaman = { duration: T, delay: bekle, fill: "both" };
  const en = dar ? 28 : 34, boy = en * 40 / 34, konumla = p => `translate(${(p.x - en / 2).toFixed(1)}px,${(p.y - boy / 2).toFixed(1)}px)`;
  let t = 0, yon = 0; const iz = [{ transform: konumla(yol[0]), offset: 0 }], don = [];
  boylar.forEach((b, i) => {
    const dx = yol[i + 1].x - yol[i].x, o = t / L * kos / T; t += b;
    if (Math.abs(dx) > 2) { const y = Math.sign(dx); if (!yon) don.push({ transform: `scaleX(${y})`, offset: 0 }); else if (y !== yon) don.push({ transform: `scaleX(${yon})`, offset: o }, { transform: `scaleX(${y})`, offset: o }); yon = y; }
    iz.push({ transform: konumla(yol[i + 1]), offset: t / L * kos / T });
  });
  if (teslim && dar && yon < 0) don.push({ transform: "scaleX(-1)", offset: kos / T }, { transform: "scaleX(1)", offset: kos / T }), yon = 1;
  don.push({ transform: `scaleX(${yon || 1})`, offset: 1 }); iz.push({ transform: konumla(son), offset: 1 });
  n.innerHTML = `<div class="don">${kuryeSvg(is.donus)}</div>${is.alanlar.length > 1 ? `<b>+${is.alanlar.length - 1}</b>` : ""}`;
  katman.append(n); kosan.add(k);
  const oynat = (h, f, z) => { const a = h.animate(f, z); canli.push(a); return a; };
  const asil = oynat(n, iz, zaman);
  oynat(n, [{ opacity: 0 }, { opacity: 1, offset: 120 / T }, { opacity: 1, offset: 1 - 180 / T }, { opacity: 0 }], zaman);
  oynat($(".don", n), don.length > 1 ? don : [don[0], don[0]], zaman);
  if (teslim) {
    const o = en / 34, x = B.dx / o * (yon || 1), y = B.dy / o;
    oynat($(".evrak", n), [{ transform: "none", opacity: 1 }, { transform: `translate(${x * .6}px,${y * .75 - 6}px)`, opacity: 1, offset: .6 }, { transform: `translate(${x}px,${y}px)`, opacity: 0 }], { duration: 300, delay: bekle + kos, easing: "ease-out", fill: "forwards" });
    for (const m of is.donus ? [B.m] : is.alanlar.map(masa)) {
      const c = kutu($("svg", m)), p = document.createElement("i"); p.className = "parilti" + (is.donus ? " iyi" : "");
      p.style.cssText = `left:${c.sol}px;top:${c.ust}px;width:${c.sag - c.sol}px;height:${c.alt - c.ust}px`; katman.append(p); ek.push(p);
      oynat(p, [{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 400, delay: bekle + kos, fill: "both" });
      oynat($("svg", m), [{ transform: "none" }, { transform: "translateY(-7px)", offset: .4 }, { transform: "none" }], { duration: 300, delay: bekle + kos + 100, easing: "ease-out" });
    }
  }
  asil.onfinish = asil.oncancel = () => { k.bitir(); kuryeYurut(); };
}
// Koridordan gider: masa önü, oda kenarı, odalar arası, hedef oda kenarı, masa önü. Noktalar #kat'a göredir.
function guzergah(A, B, W, dar) {
  const kenar = (o, s) => dar ? 12 : s ? Math.min(o.sag + 12, W + 2) : Math.max(o.sol - 12, -4), N = (x, y) => ({ x, y }), yanlar = p => p.kapi ? [0] : [0, 1];
  const uz = P => P.slice(1).reduce((a, p, i) => a + Math.abs(p.x - P[i].x) + Math.abs(p.y - P[i].y), 0);
  const ayniOda = Math.abs(A.oda.ust - B.oda.ust) < 4 && Math.abs(A.oda.sol - B.oda.sol) < 4, aday = [];
  if (ayniOda && Math.abs(A.y - B.y) < 4) aday.push([A, B]);
  else if (ayniOda) for (const s of A.kapi || B.kapi ? [0] : [0, 1]) aday.push([A, N(kenar(A.oda, s), A.y), N(kenar(A.oda, s), B.y), B]);
  else if (Math.abs(A.oda.ust - B.oda.ust) < 4) { const x = kenar(A.oda, A.oda.sol < B.oda.sol); aday.push([A, N(x, A.y), N(x, B.y), B]); }
  else { const y = (A.oda.ust < B.oda.ust ? A : B).oda.alt + 6; for (const s of yanlar(A)) for (const h of yanlar(B)) { const a = kenar(A.oda, s), b = kenar(B.oda, h); aday.push([A, N(a, A.y), N(a, y), N(b, y), N(b, B.y), B]); } }
  return aday.sort((a, b) => uz(a) - uz(b))[0];
}
// Yolu görünür yüksekliğe kırpar; ekran dışındaki masa için kurye görünür alanın kenarından girer ya da çıkar.
function kirp(P, ust, alt) {
  const C = [], ekle = p => { const s = C.at(-1); if (!s || Math.abs(s.x - p.x) + Math.abs(s.y - p.y) > .5) C.push(p); };
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], ic = p => ({ x: p.x, y: Math.min(alt, Math.max(ust, p.y)) });
    if (Math.max(a.y, b.y) < ust || Math.min(a.y, b.y) > alt) continue;
    ekle(ic(a)); ekle(ic(b));
  }
  return C;
}
// Yalnız taze geçiş oynar: ilk veri, yeniden bağlanma, gizli sekme ve başka sayfa sırasında olanlar sonradan gösterilmez.
let taze = false;
function kuryeBak(eski) {
  if (!eski || !taze) { taze = true; return; }
  if (sayfa !== "ofis" || document.hidden) return;
  for (const a of D.ajanlar) {
    const o = eski.ajanlar.find(x => x.id === a.id);
    if (!o || o.durum === a.durum) continue;
    if (a.durum === "calisiyor" && ["bosta", "kapali", "bilinmiyor"].includes(o.durum)) kuryeEkle(a.id, a.veren, false);
    else if (o.durum === "calisiyor" && a.durum === "bosta") kuryeEkle(a.id, o.veren || a.veren, true);
  }
  kuryeYurut();
}
let katEn = 0;
new ResizeObserver(([x]) => { const w = Math.round(x.contentRect.width); if (w !== katEn) { katEn = w; kuryeTemizle(); } }).observe($("#kat"));

function ajanAc(id) {
  const a = D.ajanlar.find(x => x.id === id), p = $("#pencere"), v = a && D.ajanlar.find(x => x.id === a.veren); if (!a) return;
  const h = D.hatalar.filter(x => x.acik && [a.id, a.ad.split(" - ")[0].toLowerCase()].includes(x.kaynak.toLowerCase())).slice(0, 5);
  p.innerHTML = `<h1>${e(a.ad)}</h1><p class="k">${e(odaAd(a.oda))}</p>
    <p style="margin-top:16px"><b>${DURUM[a.durum]}</b>${a.gorev ? ": " + e(a.gorev) : ""}${v && a.durum === "calisiyor" ? ` (${e(v.ad)} verdi)` : ""}</p>${a.son_is ? `<p class="k">Son iş ${once(a.son_is)}</p>` : ""}
    ${h.length ? `<h2 class="ara">Açık sorunlar</h2>${h.map(x => `<p>${e(x.baslik)}<br><span class="k">${e(x.ayrinti)}</span></p>`).join("")}` : ""}
    <div class="son"><button class="dugme" data-kapat>Kapat</button></div>`;
  p.showModal();
}

/* ---------------- öteki sayfalar ---------------- */
function hatalarCiz() {
  const s = { acik: h => h.acik && h.seviye !== "bilgi", hepsi: h => h.acik, gecmis: h => !h.acik }, L = D.hatalar.filter(s[suzgec]);
  const bos = { acik: ["Önemli sorun yok", "Bilgi düzeyindeki kayıtlar Tümü altında durur."], hepsi: ["Kayıtlı hata yok", "Son 24 saatte hata gelmedi."], gecmis: ["Çözülen sorun yok", "Çözülenler 24 saat burada kalır."] }[suzgec];
  yaz($("#s-hatalar"), `<div class="bas"><h1>Hatalar</h1><div class="sekme">${[["acik", "Önemli"], ["hepsi", "Tümü"], ["gecmis", "Çözülen"]].map(([k, a]) => `<button type="button" data-suz="${k}" aria-pressed="${k === suzgec}">${a} ${D.hatalar.filter(s[k]).length}</button>`).join("")}</div></div>` +
    (L.length ? `<div class="liste">${L.map(h => `<article class="satirk ${h.acik ? "" : "kapali"}"><i class="im ${h.seviye}" title="${{ kritik: "Kritik", uyari: "Uyarı", bilgi: "Bilgi" }[h.seviye]}"></i><div class="ana"><b>${e(h.baslik)}</b>${h.ayrinti ? `<br><span class="k">${e(h.ayrinti)}</span>` : ""}<br><span class="k">${e(h.kaynak)} · ${once(h.son)}${h.sayi > 1 ? ` · ${sayi(h.sayi)} kez` : ""}${h.bildirim ? " · telefona bildirildi" : ""}</span></div>${h.acik ? `<div class="sag"><button type="button" class="dugme" data-hata="${h.iz}">Kapat</button></div>` : ""}</article>`).join("")}</div>`
      : `<div class="bos"><b>${bos[0]}</b>${bos[1]}</div>`));
}
function servislerCiz() {
  const L = D.servisler, dur = L.filter(s => s.durum === "durdu").length, bil = L.filter(s => s.durum === "bilinmiyor").length;
  yaz($("#s-servisler"), !L.length ? '<div class="bas"><h1>Servisler</h1></div><div class="bos"><b>Tanımlı servis yok</b>ayar.json içindeki servisler listesine adres eklersen dakikada bir denenir.</div>' : `<div class="bas"><h1>${dur ? `${dur} servis durdu` : bil ? `${bil} servisten bilgi gelmiyor` : "Bütün servisler çalışıyor"}</h1></div>
    <div class="liste">${L.map(s => `<div class="satirk"><i class="im ${s.durum}"></i><div class="ana"><b>${e(s.ad)}</b><br><span class="k">${DURUM[s.durum] || s.durum}${s.durum !== "calisiyor" && s.ayrinti ? ": " + e(s.ayrinti) : ""} · ${e(odaAd(s.oda))}</span></div><span class="k sag">${s.durum === "calisiyor" ? sayi(s.ms) + " ms" : s.degisim ? once(s.degisim) : ""}</span></div>`).join("")}</div>`);
}
function gorevlerCiz() {
  if (!A) return yaz($("#s-gorevler"), '<div class="bas"><h1>Görevler</h1></div><p class="k">Yükleniyor</p>');
  const satir = g => `<div class="satirk ${g.durum === "bitti" ? "kapali" : ""}"><i class="im ${{ suruyor: "calisiyor", bitti: "bosta" }[g.durum] || "pending"}"></i><div class="ana">${e(g.baslik)}</div><span class="k sag">${[g.oncelik === "yuksek" && g.durum !== "bitti" ? "öncelikli" : "", { suruyor: "sürüyor", bitti: "bitti", bekliyor: "bekliyor" }[g.durum]].filter(Boolean).join(", ")}</span></div>`;
  yaz($("#s-gorevler"), `<div class="bas"><h1>Görevler</h1></div>
    ${A.gorevler.length ? `<div class="liste">${A.gorevler.map(satir).join("")}</div>` : '<div class="bos"><b>Görev yok</b>Ajanlar bildir.py gorev ile ekler.</div>'}
    <h2 class="ara">Kim ne yaptı</h2>${A.gecmis.length ? `<div class="liste">${A.gecmis.slice(0, 80).map(g => `<div class="satirk"><i class="im ${g.bit ? "bosta" : "calisiyor"}"></i><div class="ana"><b>${e(g.ad)}</b> ${e(g.gorev)}</div><span class="k sag">${once(g.bas)} · ${g.bit ? sure(g.bit - g.bas) : "sürüyor"}</span></div>`).join("")}</div>` : '<p class="k">Kayıt yok.</p>'}`);
}
function ayarlarCiz() {
  const satir = (ad, alt, sag = "") => `<div class="satirk" style="grid-template-columns:1fr auto"><div class="ana"><b>${ad}</b><br><span class="k">${alt}</span></div>${sag}</div>`;
  yaz($("#s-ayarlar"), `<div class="bas"><h1>Ayarlar</h1></div><div class="liste">
    ${satir("Telefon bildirimi", !D.bildirim ? "Kapalı. Açmak için ayar.json içine ntfy adresi ve konusu yaz." : D.ntfy_hata ? "Gönderilemiyor: " + e(D.ntfy_hata) : "Kritik sorunlar her saat, uyarılar 08.00-23.00 arasında gelir.", D.bildirim ? '<button type="button" class="dugme ana" data-deneme>Deneme gönder</button>' : "")}
    ${satir("Görünüm", "Sistem, cihazın açık ya da koyu ayarını izler.", `<div class="tema-sec" role="group" aria-label="Görünüm">${[["", "Sistem"], ["acik", "Açık"], ["koyu", "Koyu"]].map(([k, a]) => `<button type="button" data-tema="${k}" aria-pressed="${temaOku() === k}">${a}</button>`).join("")}</div>`)}
    ${AYAR_ALTI.map(k => { const dur = D.servisler.filter(s => s.durum === "durdu").length, n = onemli(), [bilgi, kotu] = { hatalar: [n ? `${n} açık sorun` : "Açık sorun yok", n], servisler: [dur ? `${dur} servis durdu` : D.servisler.length ? "Hepsi ayakta" : "Tanımlı servis yok", dur] }[k]; return `<a class="satirk" href="#${k}"><span class="ayarsim">${ikon(k)}</span><div class="ana"><b>${MENU.find(m => m[0] === k)[1]}</b><br><span class="k"${kotu ? ' style="color:var(--kotu)"' : ""}>${bilgi}</span></div><span class="k" aria-hidden="true">›</span></a>`; }).join("")}
    ${satir("Oturum", "Bu cihazda 30 gün açık kalır.", '<button type="button" class="dugme" data-cikis>Çıkış yap</button>')}</div>
    <h2 class="ara">Yazma belirteçleri</h2>${A?.belirtecler.length ? `<div class="liste">${A.belirtecler.map(b => satir(e(b.ad), b.son ? `Son kullanım ${once(b.son)}` : "Henüz kullanılmadı")).join("")}</div>` : '<p class="k">Belirteç yok. Sunucuda <code>python sunucu.py belirtec ajan-adi</code> ile üretilir.</p>'}`);
}
function dahaCiz() {
  yaz($("#s-daha"), `<div class="bas"><h1>Daha fazla</h1></div><div class="liste">${MENU.filter(m => m[2] === "genis").map(([k, a]) => `<a class="satirk" style="text-decoration:none;min-height:56px" href="#${k}"><span style="width:24px">${ikon(k)}</span><b>${a}</b><span class="k">${k === "ayarlar" && onemli() ? `${onemli()} açık sorun` : ""}</span></a>`).join("")}</div>`);
}

const CIZ = { ofis: ofisCiz, hatalar: hatalarCiz, servisler: servislerCiz, gorevler: gorevlerCiz, onaylar: onaylarCiz, sistem: sistemCiz, limitler: limitCiz, ayarlar: ayarlarCiz, daha: dahaCiz };
function ciz() {
  menuCiz();
  if (!D) return;
  const c = o3Kadro().filter(a => a.durum === "calisiyor").length, n = onemli(), dur = D.servisler.filter(s => s.durum === "durdu").length;
  $("#ozet").textContent = `${c ? c + " ajan çalışıyor" : "Ajanlar boşta"}, ${dur ? dur + " servis durdu, " : ""}${n ? n + " açık sorun" : "açık sorun yok"}`;
  CIZ[sayfa]();
}
async function ayrintiAl() { try { const r = await fetch("/api/ayrinti"); if (r.ok) { A = await r.json(); ciz(); } } catch { } }

document.addEventListener("click", async ev => {
  const b = ev.target.closest("button"); if (!b) return; const s = b.dataset, p = $("#pencere");
  if ("kapat" in s) p.close();
  else if (s.suz) { suzgec = s.suz; ciz(); }
  else if (s.hata) await gonder(`/api/hata/${s.hata}/kapat`);
  else if ("deneme" in s) { b.disabled = true; const j = await gonder("/api/deneme"); duyur(j?.tamam ? "Deneme bildirimi gönderildi" : "Bildirim gönderilemedi"); b.disabled = false; }
  else if ("tema" in s) { temaYaz(s.tema); ciz(); }
  else if ("cikis" in s) { if (await gonder("/cikis")) location.reload(); }
});
$("#pencere").addEventListener("close", ev => { ev.target.innerHTML = ""; });
$("#pencere").addEventListener("click", ev => { if (ev.target.id === "pencere") ev.target.close(); });

let kaynak, sonVeri = 0, surum;                      // surum: bu sayfanın yüklendiği sürüm; ertelenen yenileme unutulmasın
const mesgul = () => $("#pencere").open;
/* Oturum kapandıysa giriş sayfasına döner. */
async function oturumBak() { try { if ((await fetch("/api/durum")).status === 401) location.reload(); } catch { } }
function bagla() {
  kaynak?.close(); kaynak = new EventSource("/api/akis");
  kaynak.onmessage = m => { const y = JSON.parse(m.data); surum ??= y.surum; if (surum !== y.surum && !mesgul()) return location.reload(); const eski = D; D = y; kayma = D.zaman - Date.now() / 1000; sonVeri = Date.now(); const b = $("#baglanti"); b.className = "rozet iyi"; b.textContent = "canlı"; ciz(); kuryeBak(eski); };
  kaynak.onopen = () => { taze = false; };
  kaynak.onerror = () => { oturumBak(); const b = $("#baglanti"); b.className = "rozet kotu"; b.textContent = "bağlantı yok"; };
}
setInterval(() => { if (Date.now() - sonVeri > 45000) bagla(); else if (D) ciz(); }, 15000);
setInterval(() => { if (!document.hidden && ["gorevler", "ayarlar"].includes(sayfa)) ayrintiAl(); }, 30000);
setInterval(() => { if (!document.hidden && sayfa === "limitler") limitAl(); }, 60000);
setInterval(() => { if (!document.hidden && sayfa === "sistem") sistemAl(); }, 15000);
setInterval(() => { if (!document.hidden && sayfa === "onaylar") kararAl(); }, 60000);
const uyku = () => document.body.classList.toggle("uyku", document.hidden); uyku(); // gizli sekmede canlandırma durur
document.addEventListener("visibilitychange", () => { uyku(); if (document.hidden) kuryeTemizle(); if (!document.hidden && Date.now() - sonVeri > 20000) bagla(); });
addEventListener("hashchange", git);
git(); bagla();
