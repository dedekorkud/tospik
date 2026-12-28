"use strict";
/* Sistem haritası: projeler, ortak notlar, ajanlar ve modeller. Çizgiler gerçek durumdan akar. uygulama.js'den önce yüklenir. */
let HA = null, haIz = "", haProje = "";
const HA_IS = { okuma: "notları okudu", arama: "notlarda aradı", yazma: "not yazdı" }, HA_TUR = { karar: "Karar", ders: "Ders", bilgi: "Bilgi", tercih: "Tercih" };
async function sistemAl() {
  try { const r = await fetch("/api/sistem"); if (r.ok) HA = { ...await r.json(), alindi: Date.now() }; else if (!HA) HA = { hata: 1 }; } catch { if (!HA) HA = { hata: 1 }; }
  if (!LI || Date.now() - (LI.alindi || 0) > 60000) await limitAl();
  if (sayfa === "sistem") sistemCiz();
}
const haSade = s => String(s).toLocaleLowerCase("tr").replace(/[ıİ]/g, "i").normalize("NFD").replace(/[^a-z0-9]/g, "");
function haLimit(a) {                  // o ajanın en dolu sınırı; ayardaki "limit" alanı hizmet adıyla eşleşir
  const t = simdi(), L = LI?.liste ? LI.liste.filter(x => x.hizmet === a.limit_ad && x.yuzde != null && !liDurum(x, t).eski) : [];
  return L.length ? Math.round(Math.max(...L.map(x => x.yuzde))) : null;
}
/* Sahne: cam panel, mermer kaide, altın düğüm. Hepsi çizimdir, resim indirilmez. */
function haYuz(id) {
  const [r, s, t] = tip(id);
  return `<svg class="hyuz" viewBox="58 22 84 84" aria-hidden="true"><rect x="58" y="22" width="84" height="84" fill="${r}" opacity=".32"/><path d="M62 142q0-46 38-46t38 46z" fill="${r}"/><path d="M91 88h18v12q-9 8-18 0z" fill="${t}"/><rect x="77" y="38" width="46" height="54" rx="22" fill="${t}"/><g fill="#33231c">${SAC[s]}</g><g fill="#241a16"><circle cx="91" cy="67" r="3"/><circle cx="109" cy="67" r="3"/></g><path d="M94 79q6 4 12 0" fill="none" stroke="#8a4f38" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}
function haDis(x, y, r, n) {           // dişli çark
  let d = ""; const P = (a, q) => `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`, u = Math.PI * 2 / n;
  for (let i = 0; i < n; i++) d += `${i ? "L" : "M"}${P(i * u, r * .84)}L${P((i + .16) * u, r)}L${P((i + .42) * u, r)}L${P((i + .58) * u, r * .84)}`;
  return `<g class="hdis" style="transform-origin:${x}px ${y}px"><path d="${d}Z" fill="url(#hAltin)"/><circle cx="${x}" cy="${y}" r="${r * .56}" fill="url(#hCelik)"/><circle cx="${x}" cy="${y}" r="${r * .2}" fill="url(#hAltin)"/><path d="M${x} ${y - r * .5}V${y - r * .28}" stroke="#6d5a35" stroke-width="2"/></g>`;
}
const HA_CARK = `<svg class="hcark" viewBox="0 0 150 190" aria-hidden="true"><defs><linearGradient id="hAltin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e2a8"/><stop offset=".45" stop-color="#c79a4b"/><stop offset="1" stop-color="#8a6428"/></linearGradient><linearGradient id="hCelik" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9e4e6"/><stop offset=".5" stop-color="#9c939c"/><stop offset="1" stop-color="#6d6470"/></linearGradient></defs>
  <rect x="5" y="5" width="140" height="180" rx="26" fill="#4a3a5e" stroke="url(#hAltin)" stroke-width="7"/><rect x="17" y="17" width="116" height="156" rx="17" fill="#2f2540" opacity=".75"/>
  ${haDis(66, 74, 42, 18)}${haDis(46, 141, 21, 12)}<path d="M121 34v92" stroke="url(#hAltin)" stroke-width="7" stroke-linecap="round"/><path d="M121 62v34" stroke="#2f2540" stroke-width="2.500" stroke-linecap="round"/><circle cx="121" cy="34" r="5" fill="#fff3cf"/><circle cx="113" cy="145" r="16" fill="url(#hAltin)"/><circle cx="113" cy="145" r="9" fill="url(#hCelik)"/></svg>`;
const HA_SAHNE = `<svg class="hsahne" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="hGok" x1="0" y1="0" x2="0" y2="1"><stop class="g1" offset="0"/><stop class="g2" offset=".55"/><stop class="g3" offset="1"/></linearGradient><linearGradient id="hPirinc" x1="0" x2="1"><stop offset="0" stop-color="#8f6a35"/><stop offset=".4" stop-color="#f0d69b"/><stop offset="1" stop-color="#9a743c"/></linearGradient></defs>
  <g class="kemer"><path d="M-40 520V170A150 150 0 01260 170V520z"/><path d="M940 520V170A150 150 0 011240 170V520z"/></g>
  <clipPath id="hPen"><path d="M400 520V220A200 200 0 01800 220V520z"/></clipPath><g clip-path="url(#hPen)"><path d="M400 0H800V520H400z" fill="url(#hGok)"/><path class="dag1" d="M400 150l46 24 40-34 60 62 60 20 50-46 44 26 48-88 52 40V520H400z"/><path class="dag2" d="M400 230l70 34 60 10 130 0 70-52 70-44V520H400z"/></g>
  <g fill="none" stroke="url(#hPirinc)" stroke-width="7"><path d="M400 520V220A200 200 0 01800 220V520"/><path d="M940 520V170A150 150 0 011240 170"/><path d="M260 520V170A150 150 0 00-40 170"/></g></svg>`;
const haCubuk = y => y == null ? "" : `<i class="hlimit${y >= 80 ? " az" : ""}" title="Sınırın %${y} kadarı kullanıldı"><i style="width:${y}%"></i></i>`;
function haAjan(a) {
  const y = haLimit(a), c = a.durum === "calisiyor";
  return `<button type="button" class="hdugum" data-hajan="${e(a.id)}" data-d="${e(a.durum)}">${haYuz(a.id)}<span class="hyazi"><b>${e(a.ad)}</b><span class="k">${e(c ? a.gorev || "çalışıyor" : { bosta: "boşta", kapali: "kapalı", bekliyor: "bekliyor", onay: "onay bekliyor" }[a.durum] || "bilgi yok")}</span>${haCubuk(y)}</span></button>`;
}
const haServis = s => `<button type="button" class="hdugum" data-o3="servis:${e(s.id)}" data-d="${s.durum === "durdu" ? "kapali" : ""}"><b>${e(s.ad)}</b><span class="k">${{ calisiyor: "servis, ayakta", durdu: "servis, durdu" }[s.durum] || "servis, bilgi yok"}</span></button>`;
function sistemCiz() {
  const k = $("#s-sistem"), bas = '<div class="bas"><h1>Sistem haritası</h1></div>';
  if (!HA || !D) return yaz(k, bas + '<p class="k">Yükleniyor</p>');
  if (HA.hata) return yaz(k, bas + '<div class="bos"><b>Harita bilgisi alınamadı</b></div>');
  const sef = D.ajanlar.find(a => a.id === D.yonetici), alt = D.ajanlar.filter(a => a !== sef && a.tur !== "model"), model = D.ajanlar.filter(a => a !== sef && a.tur === "model");
  const N = Object.values(HA.sayi).reduce((a, b) => a + b, 0), say = x => HA.son24[x] || 0, dur = D.servisler.filter(s => s.durum === "durdu").length, isler = D.ajanlar.filter(a => a.durum === "calisiyor").map(a => haSade(a.gorev));
  if (haProje && !HA.projeler.some(p => p.ad === haProje)) haProje = "";
  const proje = p => { const c = p.ad !== "genel" && haSade(p.ad).length > 2 && isler.some(s => s.includes(haSade(p.ad)));
    return `<button type="button" class="hdugum hbalon" data-hproje="${e(p.ad)}" aria-pressed="${haProje === p.ad}" data-d="${c ? "calisiyor" : ""}"><b>${p.ad === "genel" ? "Hepsi için geçerli" : e(p.ad)}</b><span class="k">${c ? "şu an üzerinde çalışılıyor, " : ""}${p.sayi} not</span></button>`; };
  yaz(k, bas + `<div class="harita" id="harita"><svg class="hhat" aria-hidden="true"></svg>${HA_SAHNE}
    <div class="horta hcam">
      <div class="hdugum hsen" id="h-sen"><b>Sen</b><span class="k">Karar ve onay sende</span></div>
      <a href="#ofis" class="hdugum" id="h-tospik"><b>Tospik</b><span class="k">Durum, kararlar, limitler, görevler${dur ? `, ${dur} servis durdu` : ""}</span></a>
      <button type="button" class="hdugum hbeyin" id="h-beyin" data-hproje=""><b>Ortak notlar</b><strong>${N} not</strong><span class="k">${HA.sayi.karar} karar, ${HA.sayi.ders} ders, ${HA.sayi.tercih} tercih</span><span class="k">Son 24 saat: ${say("okuma")} okuma, ${say("arama")} arama, ${say("yazma")} yazma</span></button>
      ${sef ? `<button type="button" class="hdugum hsef" id="h-claude" data-hajan="${e(sef.id)}" data-d="${e(sef.durum)}"><b>${e(sef.ad)}</b><span class="k">${e(sef.durum === "calisiyor" && sef.gorev || sef.rol)}</span>${haCubuk(haLimit(sef))}</button>` : '<div class="hdugum hsef" id="h-claude"><b>Yönetici seçilmedi</b><span class="k">ayar.json içindeki yonetici alanı</span></div>'}
    </div>
    <div class="hkol hcam hsol"><h2 id="h-projeler">Projeler</h2><div class="hkutu">${HA.projeler.map(proje).join("") || '<p class="k">İlk not yazılınca projesi burada görünür.</p>'}</div></div>
    <div class="hkol hcam hsag"><h2 id="h-ajanlar">Ajanlar</h2><div class="hkutu">${alt.map(haAjan).join("") || '<p class="k">Başka ajan yok.</p>'}</div></div>
    <div class="hkol hcam halt${model.some(m => m.durum === "calisiyor") ? " doner" : ""}">${HA_CARK}<h2 id="h-modeller">Modeller ve servisler</h2><div class="hkutu">${model.map(haAjan).join("") + D.servisler.map(haServis).join("") || '<p class="k">Tanımlı model ya da servis yok.</p>'}</div></div></div>
    <p class="haciklama"><span><i class="cz is"></i>iş verir</span><span><i class="cz ha"></i>notları okur ya da yazar</span><span><i class="cz ak"></i>şu an sürüyor</span><span><i class="hlimit" style="width:28px;margin:0"><i style="width:55%"></i></i>kullanılan limit</span></p>
    <div id="hnotlar"></div>${haGun(HA.zaman)}<h2 class="ara">Notlardaki son hareketler</h2>${HA.olaylar.length ? `<div class="liste">${HA.olaylar.slice(0, 8).map(o => `<div class="satirk" style="grid-template-columns:1fr auto;min-height:44px"><span class="ana">${e(haKim(o[2]))} ${e(HA_IS[o[1]] || o[1])}</span><span class="k">${once(o[0])}</span></div>`).join("")}</div>` : '<p class="k">Son 7 günde hareket yok.</p>'}`);
  haNotlar(); haHat();
}
const haKim = id => D.ajanlar.find(a => a.id === id)?.ad || id;
function haNotlar() {
  const L = HA.notlar.filter(n => !haProje || n.proje === haProje);
  yaz($("#hnotlar"), `<h2 class="ara">Notlar${haProje ? `: ${haProje === "genel" ? "hepsi için geçerli" : e(haProje)}` : ""}</h2>${L.length ? `<div class="yliste">${L.slice(0, 60).map(n => `<details class="ynot"><summary><b>${e(n.baslik)}</b><span class="k">${HA_TUR[n.tur] || ""}, ${n.proje === "genel" ? "genel" : e(n.proje)}, ${e(haKim(n.kim))} yazdı, ${once(n.ts)}</span></summary><p>${e(n.metin)}</p><div class="sekme"><button type="button" class="dugme" data-notsil="${n.id}">Sil</button></div></details>`).join("")}</div>` : '<p class="k">Not yok. Ajanlar bildir.py ile yazar.</p>'}`);
}
function haGun(t) {
  const G = [...Array(7)].map((_, i) => { const d = new Date((t - (6 - i) * 86400) * 1000); return { ad: d.toLocaleDateString("tr-TR", { weekday: "short" }), g: d.toDateString(), n: 0 }; });
  for (const [s, n] of HA.saat) { const x = G.find(g => g.g === new Date(s * 1000).toDateString()); if (x) x.n += n; }
  const m = Math.max(1, ...G.map(g => g.n));
  return `<h2 class="ara">Not kullanımı, son 7 gün</h2><div class="hgun" role="img" aria-label="${G.map(g => `${g.ad} ${g.n}`).join(", ")}">${G.map(g => `<div><b>${g.n || ""}</b><i style="height:${g.n ? Math.max(4, g.n / m * 80) : 2}px"></i><span class="k">${g.ad}</span></div>`).join("")}</div>`;
}
/* Çizgiler düğümlerin gerçek yerinden hesaplanır: geniş ekranda yanlara, telefonda iki sütunun arasından aşağı iner. */
function haHat() {
  const h = $("#harita"); if (!h || !h.offsetWidth) return;
  const R = h.getBoundingClientRect(), dar = matchMedia("(max-width:820px)").matches, C = [], sefId = D.yonetici, kutu = x => { const r = x.getBoundingClientRect(); return { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height, ox: r.left - R.left + r.width / 2, oy: r.top - R.top + r.height / 2 }; };
  const id = x => kutu($("#h-" + x)), t = simdi(), yakin = f => HA.olaylar.some(o => t - o[0] < 120 && f(o[2]));
  const B = id("beyin"), K = id("claude"), T = id("tospik"), S = id("sen"), ekle = (d, tur, akan) => C.push([d, tur, akan]), dik = (a, b) => `M${a.ox} ${a.y + a.h}L${b.ox} ${b.y}`;
  ekle(dik(S, T), "is", 0); ekle(dik(T, B), "ha", 0); ekle(dik(B, K), "ha", yakin(k => k === sefId));
  const kol = (sec, kay, tur, akan) => h.querySelectorAll(sec).forEach(x => {
    const n = kutu(x), sol = n.ox < R.width / 2, a = akan(x);
    if (dar) { const o = R.width / 2, uc = sol ? n.x + n.w : n.x; ekle(`M${o} ${n.oy - 10}Q${o} ${n.oy} ${uc} ${n.oy}`, tur, a); }
    else { const ax = sol ? kay.x : kay.x + kay.w, bx = sol ? n.x + n.w : n.x, m = (ax + bx) / 2; ekle(`M${ax} ${kay.oy}C${m} ${kay.oy} ${m} ${n.oy} ${bx} ${n.oy}`, tur, a); }
  });
  const isli = x => x.dataset.d === "calisiyor", son = s => { const L = [...h.querySelectorAll(s)].map(kutu); return L.length ? Math.max(...L.map(n => n.oy)) - 10 : 0; };
  kol(".hsol .hdugum", B, "ha", isli); kol(".hsag .hdugum", K, "is", isli);
  if (dar) {                       // ortadaki ana hat: başlıkların altından geçer
    const o = R.width / 2, bol = (s, b, tur) => { const q = $(s); if (q && son(b)) ekle(`M${o} ${kutu(q).y + kutu(q).h + 2}L${o} ${son(b)}`, tur, 0); };
    ekle(`M${o} ${K.y + K.h}L${o} ${id("projeler").y - 2}`, "is", 0);
    bol("#h-projeler", ".hsol .hdugum", "ha"); bol("#h-ajanlar", ".hsag .hdugum", "is"); bol("#h-modeller", ".halt .hdugum", "is"); kol(".halt .hdugum", K, "is", isli);
  } else {
    const M = id("modeller"), A = id("ajanlar");
    ekle(`M${K.ox} ${K.y + K.h}L${K.ox} ${M.y - 4}`, "is", [...h.querySelectorAll(".halt .hdugum")].some(isli));
    ekle(`M${B.x + B.w} ${B.oy}C${(B.x + B.w + A.x) / 2} ${B.oy} ${(B.x + B.w + A.x) / 2} ${A.oy} ${A.x - 6} ${A.oy}`, "ha", yakin(k => k !== sefId));
  }
  const iz = R.width + "|" + R.height + C.join(";"); if (iz === haIz && h.firstElementChild.childNodes.length) return; haIz = iz;
  const v = h.firstElementChild; v.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`); 
  const U = new Map();                 // her hattın iki ucunda altın düğüm; aynı yere düşenler tek çizilir
  for (const [d] of C) { const s = d.match(/-?[\d.]+/g).map(Number); for (const [x, y] of [s.slice(0, 2), s.slice(-2)]) U.set(`${Math.round(x / 4)}|${Math.round(y / 4)}`, [x, y]); }
  const yol = (c, s) => C.filter(s).map(([d, tur]) => `<path class="${c} ${tur}" d="${d}"/>`).join("");
  v.innerHTML = '<defs><radialGradient id="hTop" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3cf"/><stop offset=".45" stop-color="#d9ae5c"/><stop offset="1" stop-color="#8a6428"/></radialGradient></defs>' +
    yol("isik", c => !c[2]) + yol("tel", c => !c[2]) + yol("isik akan", c => c[2]) + yol("tel", c => c[2]) + yol("akan", c => c[2]) + [...U.values()].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${dar ? 3.500 : 5}" fill="url(#hTop)"/>`).join("");
}
addEventListener("resize", () => { if (sayfa === "sistem" && HA && !HA.hata) haHat(); });
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-hajan],[data-hproje],[data-notsil]"); if (!b) return; const s = b.dataset;
  if ("hajan" in s) ajanAc(s.hajan);
  else if ("hproje" in s) { haProje = haProje === s.hproje ? "" : s.hproje; sistemCiz(); $("#hnotlar").scrollIntoView({ behavior: azHareket.matches ? "auto" : "smooth" }); }
  else if (confirm("Bu not silinsin mi? Geri alınamaz.")) { await gonder(`/api/not/${s.notsil}/sil`); sistemAl(); }
});
