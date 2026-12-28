"use strict";
/* Limitler: sınırı olan hizmetlerde ne kadar kullanıldı. Değerler bildir.py ile yazılır. uygulama.js'den önce yüklenir. */
let LI = null;
const LIGRUP = { abonelik: "Abonelikler", kredi: "Krediler", ucretsiz: "Ücretsiz haklar" };
async function limitAl() {
  try { const r = await fetch("/api/limitler"); if (r.ok) LI = { ...await r.json(), alindi: Date.now() }; else if (!LI) LI = { liste: [], hata: 1 }; } catch { if (!LI) LI = { liste: [], hata: 1 }; }
  if (sayfa === "limitler") limitCiz();
}
const liZaman = t => { const d = new Date(t * 1000), g = new Date(); return (d.toDateString() === g.toDateString() ? "bugün " : d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) + " ") + d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }); };
function liDurum(x, t) {            // değer sıfırlanma saatinden sonra geçersizdir; yazılmadıkça 3 günde eskir
  if (x.sifir && x.sifir < t && x.ts < x.sifir) return { eski: 1, not: "Sınır yenilendi, yeni değer daha yazılmadı" };
  return { eski: t - x.ts > 3 * 86400, not: (x.sifir ? `${liZaman(x.sifir)} yenilenir. ` : "") + `${once(x.ts)} yazıldı` };
}
function limitCiz() {
  const k = $("#s-limitler"), bas = '<div class="bas"><h1>Limitler</h1></div>';
  if (!LI) return yaz(k, bas + '<p class="k">Yükleniyor</p>');
  if (!LI.liste.length) return yaz(k, bas + `<div class="bos"><b>${LI.hata ? "Limitler alınamadı" : "Henüz limit yazılmadı"}</b>${LI.hata ? "" : `Örnek: <code>python bildir.py limit "Claude 5 saatlik" 42 --sifir +3s</code>`}</div>`);
  const t = LI.zaman, L = LI.liste.map(x => ({ ...x, d: liDurum(x, t) }));
  const dolu = L.filter(x => !x.d.eski && (x.yuzde ?? 0) >= 80).sort((a, b) => b.yuzde - a.yuzde);
  const satir = x => { const y = x.yuzde, s = x.d.eski ? "eski" : y == null ? "" : y >= 95 ? "dolu" : y >= 80 ? "az" : "";
    return `<div class="lsatir ${s}"><div class="lust"><span>${e(x.ad)}</span><b>${y == null ? e(x.kalan) : `%${sayi(Math.round(y))} kullanıldı`}</b></div>
      ${y == null ? "" : `<div class="lcubuk" role="progressbar" aria-label="${e(x.hizmet)}, ${e(x.ad)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(y)}"><i style="width:${Math.max(y, y > 0 ? 1.5 : 0)}%"></i></div>`}
      <p class="k">${[y != null && x.kalan ? e(x.kalan) : "", e(x.d.not)].filter(Boolean).join(", ")}</p></div>`; };
  const kart = (h, S) => `<article class="lkart"><h3>${e(h)}</h3>${S.map(satir).join("")}</article>`;
  yaz(k, bas + (dolu.length ? `<p class="uyari-k sust">${[["Bitti", x => x.yuzde >= 99.5], ["Dolmak üzere", x => x.yuzde < 99.5]].map(([a, f]) => { const S = dolu.filter(f); return S.length ? `<b>${a}:</b> ${S.map(x => `${e(x.hizmet)} (${e(x.ad.toLocaleLowerCase("tr"))}${x.yuzde < 99.5 ? ` %${Math.round(x.yuzde)}` : ""})`).join(", ")}` : ""; }).filter(Boolean).join(". ")}</p>` : '<p class="k sust">Dolmak üzere olan sınır yok.</p>') +
    Object.entries(LIGRUP).map(([g, a]) => { const G = {}; for (const x of L) if (x.tur === g) (G[x.hizmet] ??= []).push(x); const H = Object.entries(G);
      return H.length ? `<h2 class="ara">${a}</h2><div class="lizgara">${H.map(([h, S]) => kart(h, S)).join("")}</div>` : ""; }).join(""));
}
