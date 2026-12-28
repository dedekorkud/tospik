// 3B ofisin kat planı denemesi: node araclar/yerlesim_dene.mjs
import assert from "node:assert";
import { yerlesim, planla, sigar } from "../web/ofis3b.js";

let pano = 9, en = 0, dar = 9, sayac = 0;
function dene(sayilar, servis) {
  const O = sayilar.map((_, i) => ({ id: "o" + i, ad: "Oda " + i })), A = sayilar.flatMap((n, i) => Array(n).fill({ oda: "o" + i })), S = servis.flatMap((n, i) => Array(n).fill({ oda: "o" + i }));
  const p = yerlesim(O, A, S), not = JSON.stringify([sayilar, servis, p]);
  assert.equal(p.odalar.length, O.length, not); assert.equal(new Set(p.odalar.map(o => o.id)).size, O.length, not); assert(p.sag - p.sol <= 28.01 && p.sag - p.sol >= 17.9, not);
  const P = p.pano, k = p.odalar.filter(o => o.z < 0).map(o => o.x + 1.1); assert(P.w >= 2.2 && P.x - P.w / 2 >= p.sol + 1.7 && P.x + P.w / 2 <= p.sag - 9 && k.every(x => Math.abs(x - P.x) >= P.w / 2 + .69), "iş panosu " + not); pano = Math.min(pano, P.w);
  for (const arka of [true, false]) {
    let x = p.sol; const L = p.odalar.filter(o => o.z < 0 === arka); if (!L.length) { assert(!arka && p.on < 5, not); continue; }
    for (const o of L) { assert(Math.abs(o.x - x) < .01, "boşluk ya da çakışma " + not); assert(o.w >= 3.99, "dar oda " + not); x += o.w; }
    assert(Math.abs(x - p.sag) < .01, "sıra zemini doldurmuyor " + not);
  }
  for (const o of p.odalar) {
    const i = +o.id.slice(1), yer = sayilar[i] + Math.ceil(servis[i] / 2);
    assert(Math.ceil(yer / o.en) <= o.satir, "masa sığmadı " + not); assert(o.dolap * 10 >= servis[i], "lamba yetmedi " + not);
    if (o.en > 1) { dar = Math.min(dar, o.aralik); assert(o.aralik >= 2.2, "masalar üst üste " + not); assert(2.75 + (o.en - 1) * o.aralik + 1.08 <= o.w + .01, "masa duvarda " + not); }
    const arkaSira = (o.z < 0 ? 2.75 : 3) + (Math.max(1, Math.ceil(yer / o.en)) - 1) * o.adim + .5; assert(arkaSira <= o.d, "sıra odadan taştı " + not); en = Math.max(en, o.en);
  }
  sayac++;
}
dene([6], [0]); dene([0], [0]); dene([24], [12]); dene([3, 1, 1, 1], [0, 0, 0, 0]); dene([24, 0, 0, 0, 0, 0, 0, 0], [12, 0, 0, 0, 0, 0, 0, 0]); dene([0, 0, 0, 0, 0, 0, 0, 24], [0, 0, 0, 12, 0, 0, 0, 0]);
let t = 7; const r = n => (t = t * 48271 % 2147483647) % n;
for (let k = 0; k < 4000; k++) {
  const n = 1 + r(8), A = Array(n).fill(0), S = Array(n).fill(0); for (let i = r(25); i > 0; i--) A[r(3) ? r(n) : 0]++; for (let i = r(13); i > 0; i--) S[r(2) ? r(n) : n - 1]++; dene(A, S);
}
/* alt ajan gelip gidince plan değişmez */
for (let k = 0; k < 500; k++) {
  const n = 1 + r(8), odalar = Array.from({ length: n }, (_, i) => ({ id: "o" + i, ad: "Oda " + i })), rast = () => "o" + r(n), ajanlar = Array.from({ length: 1 + r(18) }, (_, i) => ({ id: "a" + i, oda: rast() })), servisler = Array.from({ length: r(13) }, () => ({ oda: rast() }));
  const D = { odalar, ajanlar, servisler, yonetici: "a0" }, p = planla(D); assert(sigar(p, D));
  for (let i = 0; i < 6; i++) { D.ajanlar = [...D.ajanlar, { id: "alt" + i, oda: ajanlar[0].oda, gecici: 1 }]; assert(sigar(p, D), "alt ajan sığmadı"); assert.deepEqual(planla(D).odalar.map(o => o.en), p.odalar.map(o => o.en)); }
  assert(!sigar(p, { ...D, odalar: [...odalar, { id: "yeni", ad: "Yeni" }] }));
}
console.log(`tamam: ${sayac} kat planı, en çok ${en} yan yana masa, en dar aralık ${dar.toFixed(2)}, en dar iş panosu ${pano.toFixed(2)}`);
