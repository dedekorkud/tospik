/* 3B ofis: ayardaki her oda bir bölüm, her ajan bir robot.
   Ajan işini verenin masasından alır, bitince sonucu götürür; 10 dakikadır işi olmayan uyur. Kaplumbağa yönetici masasındadır: ayardaki yönetici ajanın canlı durumu.
   Sahne bir kez kurulur, canlı veri yalnız durumu günceller. Robot ve eşyalar InstancedMesh: ajan sayısı çizim çağrısını artırmaz. */
import * as T from "./three-ofis.js?v=188";      // paket yeniden üretilince sayı artırılır

/* Ekranın ve listenin ortak kadrosu: ajanlar ve nöbet tutan servisler. Servis kimliğindeki ":" ajan kimliğinde bulunamaz. */
export const kadro = D => [...D.ajanlar.map(a => ({ ...a, yer: a.oda, patron: a.id === D.yonetici })),
  ...D.servisler.map(s => ({ id: "servis:" + s.id, ad: s.ad, yer: s.oda, servis: true, gorev: "", durum: s.durum === "durdu" ? "kapali" : s.durum === "calisiyor" ? "nobet" : "bilinmiyor" }))];

/* Kat planı: odalar arka ve ön sıraya dağılır, genişlikleri içindeki masa sayısına göredir. Zemin en çok 28 x 23 birimdir.
   Yönetici koridordaki kendi masasında oturur, ajanlar listesine katılmadan verilir. Dönen: { odalar: [{ id, ad, x, z, w, d, en, satir, aralik, adim, dolap }], sol, sag, on, pano: { x, w } }. en: yan yana masa, aralik: masalar arası, adim: sıralar arası, dolap: servis dolabı sayısı. */
const EN_AZ = 4, MASA = 2.3, ZEMIN = 28, ON = 4.2;
export function yerlesim(odalar, ajanlar, servisler = []) {
  const O = odalar.map(o => { const j = ajanlar.filter(a => a.oda === o.id).length, b = servisler.filter(s => s.oda === o.id).length; return { id: o.id, ad: o.ad, yer: j + Math.ceil(b / 2), dolap: Math.min(2, Math.ceil(b / 10)) }; });
  const pay = o => o.dolap ? o.dolap * 1.05 + .15 : 0, ister = (o, satir) => Math.max(EN_AZ, 4.1 + (Math.ceil(o.yer / satir) - 1) * MASA) + pay(o), top = (L, satir) => L.reduce((t, o) => t + ister(o, satir), 0);
  let arka = O, on = [], satir = 2;
  if (O.length > 2 || top(O, 2) > ZEMIN && O.length > 1) {      // iki sıra: en dolu sıranın en az sıkıştığı bölüş; eşitlikte ayardaki düzen korunur
    let iyi = 1e9; const yari = (1 << Math.ceil(O.length / 2)) - 1;
    for (const s of [2, 3]) {
      for (const m of [yari, ...Array(2 ** O.length - 2).keys()].map((x, i) => i ? x + 1 : x)) {
        const A = O.filter((_, i) => m >> i & 1), B = O.filter((_, i) => !(m >> i & 1)), k = Math.max(top(A, s), top(B, s), m === yari ? 0 : ZEMIN * .8);
        if (k < iyi - .01) { iyi = k; arka = A; on = B; satir = s; }
      }
      if (iyi <= ZEMIN) break;
    }
  } else if (top(O, 2) > ZEMIN) satir = 3;
  const W = on.length ? ZEMIN : Math.min(ZEMIN, Math.max(18, top(arka, satir) * 1.2)), sol = -W / 2;
  const sira = (L, z, d, st, adim) => {
    const ham = top(L, st), taban = L.reduce((t, o) => t + EN_AZ + pay(o), 0); let x = sol;
    return L.map(o => {
      const g = ister(o, st), w = ham <= W ? g + (W - ham) * g / ham : EN_AZ + pay(o) + (g - EN_AZ - pay(o)) * Math.max(0, W - taban) / Math.max(.01, ham - taban), bos = w - 4.1 - pay(o);
      const en = Math.max(1, Math.ceil(o.yer / st), Math.min(5, o.yer, Math.floor(bos / 2.8) + 1)), r = { id: o.id, ad: o.ad, x, z, w, d, en, satir: st, aralik: en > 1 ? Math.min(3.15, bos / (en - 1)) : 0, adim, dolap: o.dolap };
      x += w; return r;
    });
  };
  const A = sira(arka, -9.4, 8.6, satir, satir === 3 ? 2.6 : 3.7), B = sira(on, ON, satir === 3 ? 8.8 : 7.6, satir, satir === 3 ? 2.6 : 3.3);
  /* İş panosu arka odaların kapıları arasında, yönetici kürsüsünden önce durur: en soldaki yeterince geniş aralık, yoksa en genişi. */
  const son = W / 2 - 9.1, aralar = A.map((o, i) => { const a = o.x + 1.8; return { a, w: Math.min(5.2, Math.min(A[i + 1] ? A[i + 1].x + .4 : son, son) - a) }; });
  const ar = aralar.find(k => k.w >= 5.19) || aralar.reduce((m, k) => k.w > m.w ? k : m), pano = { x: ar.a + ar.w / 2, w: ar.w };
  return { odalar: [...A, ...B], sol, sag: W / 2, on: !on.length ? 4.6 : satir === 3 ? 13.1 : 11.9, pano };
}

/* Sahnenin planı: yönetici kendi kürsüsünde olduğu için sayılmaz; odasında alt ajanlara baştan yer ayrılır, gelip gittiklerinde sahne yeniden kurulmaz. */
const GECICI = 6, EN_COK = 24;      // sunucu.py EN_COK_GECICI ve EN_COK_AJAN ile aynı
export function planla(D) {
  const y = D.ajanlar.find(a => a.id === D.yonetici)?.oda, L = D.ajanlar.filter(a => a.id !== D.yonetici);
  const bos = y ? Math.max(0, Math.min(GECICI - L.filter(a => a.gecici && a.oda === y).length, EN_COK - D.ajanlar.length)) : 0;
  return yerlesim(D.odalar, [...L, ...Array(bos).fill({ oda: y })], D.servisler);
}
/* Kadro eldeki plana sığıyorsa sahne aynı kalır. */
export const sigar = (plan, D) => D.odalar.length === plan.odalar.length && D.odalar.every(o => {
  const p = plan.odalar.find(x => x.id === o.id), j = D.ajanlar.filter(a => a.oda === o.id && a.id !== D.yonetici).length, b = D.servisler.filter(s => s.oda === o.id).length;
  return p && p.ad === o.ad && j + Math.ceil(b / 2) <= p.en * p.satir && b <= p.dolap * 10;
});

const RENK = {
  acik: { zemin: "#cfd8ea", kat: "#e4eaf5", hali: "#a9b9e0", hali2: "#bfb2e2", parke: "#d9b48a", parke2: "#cfa779", serit: "#7c6cff", duvar: "#9fadcf", ust: "#f3f6fc", ahsap: "#a8703f", koyu: "#2c3350", masa: "#f3e3cf", robot: "#ffffff", gok: "#eaf1ff", yer: "#8c97b8", hemi: 1.35, gunes: 2.5, gunesR: "#fff0da", isik: .75, yazi: "#4a5a94" },
  koyu: { zemin: "#3a3f55", kat: "#454b64", hali: "#525a7c", hali2: "#594f7a", parke: "#5d4238", parke2: "#523a31", serit: "#8f7bff", duvar: "#2f3449", ust: "#6d7699", ahsap: "#8a6243", koyu: "#1a1e2c", masa: "#d9cbb8", robot: "#eef0f6", gok: "#8d9be0", yer: "#2b2340", hemi: 1.25, gunes: 1.5, gunesR: "#ffc98f", isik: 1, yazi: "#aab6ea" },
};
const GOZ = { calisiyor: "#7df3ff", nobet: "#7dffb8", onay: "#ffc24d", bekliyor: "#ffe08a", bosta: "#4d5d86", kapali: "#7a2b2b", bilinmiyor: "#6b7080" };
const KZ = .05;        // koridor çizgisi
const D2 = Math.PI / 180;

function parca(g, renk, [x, y, z] = [0, 0, 0], [a, b, c] = [0, 0, 0]) {        // köşe renkli parça: tek malzeme, tek çizim
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv");
  g.rotateX(a).rotateY(b).rotateZ(c).translate(x, y, z);
  const r = new T.Color(renk), n = g.attributes.position.count, d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) d.set([r.r, r.g, r.b], i * 3);
  g.setAttribute("color", new T.BufferAttribute(d, 3)); return g;
}
const kutu = (w, h, d, r = .06) => new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

export function kur(kap, { plan, tema, telefon, azHareket, renk, tikla, uzerinde, bozuldu }) {
  const { odalar: ODALAR, pano: IS, sol: X0, sag: X1, on: Z1 } = plan, EN = X1 - X0, BOY = Z1 + 9.9, ORTA = (Z1 - 9.9) / 2, PATRON = { x: X1 - 5.1, z: 1.3 }, PAY = o => o.dolap ? o.dolap * 1.05 + .15 : 0;
  const P = RENK[tema], cop = [], bir = x => (cop.push(x), x);
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, telefon ? 1.5 : 1.75)); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false;                 // gölge yalnız biri yer değiştirince yenilenir
  const tuval = R.domElement, etiketler = document.createElement("div"); tuval.className = "o3tuval"; tuval.setAttribute("aria-hidden", "true"); etiketler.className = "o3etiketler"; etiketler.setAttribute("aria-hidden", "true"); kap.append(tuval, etiketler);
  const S = new T.Scene(), K = new T.OrthographicCamera(-1, 1, 1, -1, 1, 140);
  S.add(new T.HemisphereLight(P.gok, P.yer, P.hemi));
  const G = new T.DirectionalLight(P.gunesR, P.gunes); G.position.set(-9, 24, 13); G.castShadow = true; G.shadow.mapSize.setScalar(telefon ? 1024 : 2048); G.shadow.bias = -.0006; G.shadow.normalBias = .03;
  Object.assign(G.shadow.camera, { left: -22, right: 22, top: 21, bottom: -21, near: 1, far: 60 }); S.add(G);
  const mat = bir(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .02 })), ortak = o => bir(new T.MeshBasicMaterial({ toneMapped: false, ...o }));
  const M4 = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), RK = new T.Color(), BIR = new T.Vector3(1, 1, 1);

  /* ---- yapı ---- */
  const Y = [], ek = (...a) => Y.push(parca(...a));
  ek(kutu(EN + .8, .5, BOY, .12), P.ahsap, [0, -.62, ORTA]); ek(kutu(EN + .8, .4, BOY, .1), P.zemin, [0, -.2, ORTA]);
  for (let i = 0; i < 9; i++) ek(new T.BoxGeometry(EN, .02, .5), i % 2 ? P.parke : P.parke2, [0, .012, -.42 + i * .54]);                 // koridor parkesi
  for (const [n, o] of ODALAR.entries()) {
    const cx = o.x + o.w / 2, cz = o.z + o.d / 2, arka = o.z < 0;
    ek(new T.BoxGeometry(o.w - .5, .04, o.d - .5), P.kat, [cx, .01, cz]); ek(new T.BoxGeometry(o.w - 1.1, .05, o.d - 1.1), n % 2 ? P.hali2 : P.hali, [cx, .02, cz]);
    if (arka) { ek(kutu(o.w, 3.1, .22, .04), P.duvar, [cx, 1.5, o.z - .1]); ek(kutu(o.w, .1, .3, .04), P.ust, [cx, 3.08, o.z - .1]); }
    else for (const [a, b] of [[o.x, o.x + .45], [o.x + 2.1, o.x + o.w]]) { ek(kutu(b - a, 1.15, .16, .04), P.duvar, [(a + b) / 2, .56, o.z]); ek(kutu(b - a, .08, .24, .03), P.ust, [(a + b) / 2, 1.16, o.z]); }     // kapı boşluğu
    if (o.x > X0) { ek(kutu(.18, 1.25, o.d - .1, .04), P.ahsap, [o.x, .6, cz]); ek(kutu(.26, .08, o.d - .1, .03), P.ust, [o.x, 1.25, cz]); }
  }
  ek(kutu(.22, 3.1, BOY - .6, .04), P.duvar, [X0 - .15, 1.5, ORTA + .1]); ek(kutu(.3, .1, BOY - .6, .04), P.ust, [X0 - .15, 3.08, ORTA + .1]);
  for (const z of Z1 > 5 ? [-5.6, 8] : [-5.6]) { ek(kutu(.12, 1.9, 3.4, .04), P.ust, [X0 - .03, 1.7, z]); ek(new T.BoxGeometry(.08, 1.6, 3.1), tema === "koyu" ? "#ffb877" : "#dff0ff", [X0 + .02, 1.7, z]); }       // pencere
  ek(kutu(.9, 1.15, .7), P.koyu, [X1 - 1.1, .6, .2]); ek(kutu(.8, .3, .6), "#d9684a", [X1 - 1.1, 1.3, .2]); ek(new T.CylinderGeometry(.09, .07, .16, 10), "#fff", [X1 - 1.25, 1.22, .62]);                 // kahve köşesi
  const bitki = (x, z, b = 1) => { ek(new T.CylinderGeometry(.24 * b, .18 * b, .42 * b, 10), "#e9e2da", [x, .22 * b, z]); for (const [i, j, k, r] of [[0, .72, 0, .32], [.2, .58, .1, .24], [-.19, .6, -.06, .25], [.02, .56, .2, .22]]) ek(new T.IcosahedronGeometry(r * b, 0), k ? "#4f9d57" : "#66b56b", [x + i * b, j * b, z + k * b]); };
  bitki(X0 + .45, -8.95, .9); bitki(X1 - 9.1, 3.5, .8);
  for (const o of ODALAR) { const son = o.x + o.w > X1 - .1; if (o.z < 0 && son && !o.dolap) bitki(o.x + o.w - .5, o.z + .55); if (o.satir < 3 && ODALAR.length > 1) bitki(o.x + o.w - (son ? .6 : .7), o.z + o.d - .6, .9); }
  /* servis dolapları: her servise bir lamba */
  const lambaYer = {};
  for (const o of ODALAR) for (let i = 0; i < o.dolap; i++) {
    const a = o.x + o.w - .75 - i * 1.05, b = o.z + .7; ek(kutu(.95, 2.1, .8, .05), P.koyu, [a, 1.05, b]);
    for (let k = 0; k < 5; k++) { ek(new T.BoxGeometry(.8, .26, .04), "#59617f", [a, .4 + k * .36, b + .4]); (lambaYer[o.id] ||= []).push([a + .28, .4 + k * .36, b + .44]); }
    for (let k = 0; k < 5; k++) lambaYer[o.id].push([a + .06, .4 + k * .36, b + .44]);
  }
  /* yönetici köşesi, dinlenme alanı, tablolar */
  const px = PATRON.x, pz = PATRON.z + .75, ALTIN = "#e2b55a";
  ek(new T.CylinderGeometry(1.75, 1.85, .22, 48), P.ahsap, [px, .11, pz]); ek(new T.CylinderGeometry(1.62, 1.62, .04, 48), tema === "koyu" ? "#3d3568" : "#6a5cc0", [px, .235, pz]); ek(new T.TorusGeometry(1.68, .035, 8, 64), ALTIN, [px, .24, pz], [Math.PI / 2, 0, 0]);
  ek(kutu(2.5, .12, 1, .06), "#7a4a2b", [px, 1.08, pz + .5]); ek(kutu(2.3, .8, .12, .04), "#8f5a36", [px, .65, pz + .9]); for (const x of [-1.1, 1.1]) ek(kutu(.14, .8, .85, .04), "#7a4a2b", [px + x, .65, pz + .5]); ek(kutu(1.1, .26, .05, .02), ALTIN, [px, .72, pz + .98]);
  ek(kutu(1.25, 1.75, .2, .1), P.koyu, [px, 1.35, pz - 1.3]); ek(kutu(1.15, .16, .8, .06), P.koyu, [px, .62, pz - .85]); ek(new T.CylinderGeometry(.03, .03, .5, 6), ALTIN, [px + 1, 1.38, pz + .35]); ek(new T.ConeGeometry(.2, .22, 14), "#2f8f6b", [px + 1, 1.68, pz + .35]); ek(kutu(.42, .06, .5, .02), "#ffffff", [px - .9, 1.17, pz + .5], [0, .3, 0]); ek(kutu(.42, .06, .5, .02), "#dfe6ff", [px - .88, 1.23, pz + .48], [0, .1, 0]);
  const kol = "#d9684a"; ek(kutu(.95, .42, 2.1, .14), kol, [X1 - 1.05, .32, 2.5]); ek(kutu(.3, .95, 2.1, .12), kol, [X1 - .55, .6, 2.5]); for (const z of [1.55, 3.45]) ek(kutu(.95, .62, .26, .1), "#c2573b", [X1 - 1.05, .42, z]); ek(new T.CylinderGeometry(1.5, 1.5, .03, 40), tema === "koyu" ? "#40506e" : "#b9d3d6", [X1 - 1.7, .035, 2.5]); ek(new T.CylinderGeometry(.42, .42, .07, 24), P.ust, [X1 - 2.25, .5, 2.5]); ek(new T.CylinderGeometry(.06, .2, .48, 10), P.koyu, [X1 - 2.25, .24, 2.5]); ek(new T.CylinderGeometry(.09, .07, .16, 10), "#fff", [X1 - 2.3, .62, 2.55]);
  const TABLO = [["#ffb45c", "#e8607a", 1.1], ["#58c9a7", "#2d5fa8", 1.3], ["#8f7bff", "#ffd166", 1.2], ["#ff8f6b", "#5b4a9e", 1.1]]; let tn = 0;
  for (const o of ODALAR) if (o.z < 0 && o.w > 9.4) for (const x of [o.x + 1.4, ...(o.dolap ? [] : [o.x + o.w - 1.8])]) { const [a, b, c] = TABLO[tn++ % 4]; ek(kutu(c + .16, 1.1, .08, .03), P.koyu, [x, 1.95, -9.36]); ek(new T.BoxGeometry(c, .94, .02), a, [x, 1.95, -9.31]); ek(new T.CircleGeometry(.28, 24), b, [x + .12, 2.02, -9.29]); }
  ek(kutu(.4, 2.3, 2.2, .04), P.ahsap, [X0 + .2, 1.15, -2.5]); for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) ek(new T.BoxGeometry(.2, .42 + (k * 7 + i) % 3 * .05, .2), ["#e8607a", "#58c9a7", "#ffd166", "#6f7bff", "#ff8f6b", "#c9d2ea"][(k + i * 2) % 6], [X0 + .45, .5 + i * .72, -3.35 + k * .28]);      // kitaplık
  const Pr = [], sr = (w, h, d, ...p) => Pr.push(parca(new T.BoxGeometry(w, h, d), P.serit, p));       // ışık şeritleri
  sr(EN - .4, .06, .05, 0, .1, -9.24); sr(EN - .4, .05, .06, 0, 2.98, -9.26); sr(.05, .05, BOY - 1.4, X0, 2.98, ORTA + .1); for (const o of ODALAR) if (o.z > 0) sr(o.w - 2.3, .04, .05, o.x + o.w / 2 + 1.05, 1.08, o.z + .1); Pr.push(parca(new T.TorusGeometry(1.86, .03, 6, 64), "#ffcf70", [px, .05, pz], [Math.PI / 2, 0, 0]));
  S.add(new T.Mesh(bir(T.mergeGeometries(Pr)), ortak({ vertexColors: true })));
  const yapi = new T.Mesh(bir(T.mergeGeometries(Y)), mat); yapi.castShadow = yapi.receiveShadow = true; S.add(yapi);
  const coklu = (g, m, n, golge) => { const x = new T.InstancedMesh(bir(g), m, n); x.frustumCulled = false; x.castShadow = !!golge; x.receiveShadow = !!golge; S.add(x); cop.push(x); return x; };

  /* ---- oda panoları ---- */
  const pano = {};
  for (const o of ODALAR) {
    const c = document.createElement("canvas"); c.width = 640; c.height = 256; const d = bir(new T.CanvasTexture(c)); d.colorSpace = T.SRGBColorSpace; d.anisotropy = 4;
    const w = o.z < 0 ? Math.min(5, o.w - .8 - PAY(o)) : Math.min(3.5, o.w - 2.3 - PAY(o)), h = w * .4, x = o.z < 0 ? Math.min(o.x + o.w / 2, o.x + o.w - PAY(o) - .3 - w / 2) : o.x + 2.2 + w / 2, y = o.z < 0 ? 2.9 - h / 2 : h / 2 + .3, z = o.z + (o.z < 0 ? .55 : .45);
    const cer = new T.Mesh(bir(parca(kutu(w + .18, h + .18, .1, .05), P.koyu)), mat); cer.position.set(x, y, z); cer.rotation.x = -.55; cer.castShadow = true;
    const m = new T.Mesh(bir(new T.PlaneGeometry(w, h)), ortak({ map: d })); m.position.z = .06; m.userData.oda = o.id; cer.add(m); S.add(cer); pano[o.id] = { c, d, m, iz: "" };
  }
  for (const o of ODALAR) {                    // oda adı zeminde: etiketler panoyu kapatsa da hangi oda olduğu okunur
    const c = document.createElement("canvas"); const g = Math.min(4.8, o.w - .9); c.width = Math.round(512 * g / 4.8); c.height = 96; const x = c.getContext("2d"); x.font = '700 78px "Segoe UI",system-ui,sans-serif'; x.fillStyle = P.yazi; x.textBaseline = "middle"; x.fillText(o.ad, 6, 52, c.width - 12);
    const d = bir(new T.CanvasTexture(c)); d.colorSpace = T.SRGBColorSpace; d.anisotropy = 8; const m = new T.Mesh(bir(new T.PlaneGeometry(g, .9).rotateX(-Math.PI / 2)), ortak({ map: d, transparent: true, depthWrite: false })); m.position.set(o.x + .6 + g / 2, .075, o.z + o.d - .75); S.add(m);
  }
  function panoCiz(o, v) {
    const p = pano[o.id], iz = JSON.stringify(v); if (p.iz === iz) return; p.iz = iz;
    const x = p.c.getContext("2d"), yaz = (s, a, b, f, r) => { x.font = `${f}px "Segoe UI",system-ui,sans-serif`; x.fillStyle = r; x.fillText(s, a, b, 584); };
    x.fillStyle = "#121a33"; x.fillRect(0, 0, 640, 256); x.fillStyle = v.dur || v.yok ? "#ff7a70" : "#6f7bff"; x.fillRect(0, 0, 640, 8);
    yaz(o.ad, 28, 80, "700 60", "#fff"); yaz(v.yok ? "bilgi gelmiyor" : v.is ? `${v.is} çalışıyor` : !v.ajan && v.ser ? "nöbette" : "şu an iş yok", 28, 136, "600 38", v.is ? "#7df3ff" : "#9fb0dc");
    if (v.cpu != null) [["işlemci", v.cpu], ["bellek", v.ram]].forEach(([a, y], i) => { const s = 28 + i * 300; yaz(`${a} %${y}`, s, 190, "500 28", "#b9c6ea"); x.fillStyle = "#2a3563"; x.fillRect(s, 206, 264, 16); x.fillStyle = y >= 90 ? "#ffb04d" : "#6f7bff"; x.fillRect(s, 206, 264 * Math.min(100, y) / 100, 16); });
    else yaz(v.dur ? `${v.dur} servis durdu` : v.ser ? `${v.ser} servis ayakta` : v.yok ? "henüz bildirim yok" : v.ajan ? `${v.ajan} ajan` : "boş oda", 28, 200, "500 32", v.dur ? "#ff9a92" : "#b9c6ea");
    p.d.needsUpdate = true;
  }

  const isP = (() => {                         // koridorun solundaki büyük pano; okunaklı hali sahnenin üstündeki şerit (`kart`)
    const c = document.createElement("canvas"); c.width = 1024; c.height = 560; const d = bir(new T.CanvasTexture(c)); d.colorSpace = T.SRGBColorSpace; d.anisotropy = 8;
    const cer = new T.Mesh(bir(T.mergeGeometries([parca(kutu(5.2, 2.84, .12, .05), "#e2b55a"), parca(kutu(.14, .5, .14, .03), P.koyu, [-2.1, -1.6, -.1]), parca(kutu(.14, .5, .14, .03), P.koyu, [2.1, -1.6, -.1])])), mat); cer.scale.setScalar(IS.w / 5.2); cer.position.set(IS.x, 1.9 * IS.w / 5.2, .6); cer.rotation.x = -.6; cer.castShadow = true;
    const m = new T.Mesh(bir(new T.PlaneGeometry(5, 2.7)), ortak({ map: d })); m.position.z = .07; cer.add(m); S.add(cer); return { c, d, iz: "" };
  })();
  const kart = document.createElement("div"); kart.className = "o3pano"; kap.append(kart); let kartIz = "", kartT = 0; const PANO_BOY = 112;
  /* Panodaki satırlar: çalışan herkes; adı, işi, kimden aldığı, nerede yaptığı ve o anda ne yaptığı. */
  const isler = () => L.filter(r => r.a.durum === "calisiyor").map(r => { const v = robotlar.get(verenOf(r)); return { ad: r.a.ad, is: r.a.gorev || "çalışıyor", yol: r.patron ? "Yönetici masası" : `${v && v !== r ? v.a.ad.split(" - ")[0] : "İş panosu"} → ${r.oda.ad}`, hal: r.patron ? "işleri dağıtıyor" : r.hal || "masasında çalışıyor" }; });
  function kartCiz() {
    const J = isler(), sf = Math.ceil(J.length / 4), sn = sf > 1 ? Math.floor(performance.now() / 6000) % sf : 0, son_ = J.length ? [] : L.filter(r => r.a.son_is && r.masali).sort((a, b) => b.a.son_is - a.a.son_is).slice(0, 3), iz = JSON.stringify([J, sn, son_.map(r => [r.id, Math.round((zaman - r.a.son_is) / 60)])]); if (iz === kartIz) return; kartIz = iz;
    const el = (t, c, m) => { const x = document.createElement(t); if (c) x.className = c; if (m) x.textContent = m; return x; }; kart.textContent = ""; kart.append(el("b", "", J.length ? `İş panosu\n${J.length} çalışıyor` : "İş panosu\nşu an iş yok"));
    for (const x of J.slice(sn * 4, sn * 4 + 4)) { const p = el("p"); p.append(el("strong", "", /^Alt ajan - /.test(x.ad) ? x.ad : x.ad.split(" - ")[0]), el("span", "", x.is), el("i", "", x.yol), el("i", "", x.hal)); kart.append(p); }
    if (sf > 1) kart.append(el("em", "", `${sn + 1}/${sf}`));      // dörtten çok çalışan varsa pano 6 saniyede bir sayfa çevirir
    for (const r of son_) { const p = el("p", "bitti"); p.append(el("strong", "", r.a.ad), el("i", "", `${Math.max(1, Math.round((zaman - r.a.son_is) / 60))} dk önce bitirdi`)); kart.append(p); }
  }
  function isPanosu() {
    const J = isler().slice(0, 4), iz = JSON.stringify(J.map(x => [x.ad, x.is])); if (isP.iz === iz) return; isP.iz = iz;
    const x = isP.c.getContext("2d"), ko = tema === "koyu", f = (g, b) => { x.font = `${g} ${b}px "Segoe UI",system-ui,sans-serif`; }; x.fillStyle = ko ? "#1a2140" : "#fdfdff"; x.fillRect(0, 0, 1024, 560); f(800, 84); x.fillStyle = ko ? "#fff" : "#26305c"; x.fillText("İŞ PANOSU", 36, 96);
    if (!J.length) { f(600, 60); x.fillStyle = "#7f8bb5"; x.fillText("Şu an iş yok", 36, 210); }
    J.forEach((a, i) => { const y = 128 + i * 106; x.fillStyle = "#19b8d6"; x.fillRect(30, y, 16, 92); x.fillStyle = ko ? "#263059" : "#e9edfa"; x.fillRect(46, y, 948, 92); x.fillStyle = ko ? "#fff" : "#1d2440"; f(700, 58); x.fillText(a.ad.split(" - ")[0], 66, y + 66, 400); f(500, 48); x.fillStyle = ko ? "#b9c6ea" : "#55608a"; x.fillText(a.is.slice(0, 32), 490, y + 64, 490); });
    isP.d.needsUpdate = true;
  }

  /* ---- robotlar ---- */
  const beyaz = P.robot, N = 48, robotlar = new Map();
  const gGovde = T.mergeGeometries([parca(new T.CapsuleGeometry(.36, .34, 5, 16), beyaz, [0, .72, 0]), parca(kutu(.24, .3, .34, .1), beyaz, [-.18, .17, .04]), parca(kutu(.24, .3, .34, .1), beyaz, [.18, .17, .04]), parca(new T.CylinderGeometry(.16, .16, .12, 12), "#3c4358", [0, 1.18, 0])]);
  const gKafa = T.mergeGeometries([parca(kutu(1.12, .92, .92, .32), beyaz, [0, .5, 0]), parca(kutu(.86, .56, .12, .055), "#12172a", [0, .48, .43])]);
  const gKulak = T.mergeGeometries([parca(new T.TorusGeometry(.6, .06, 8, 22, Math.PI), "#fff", [0, .5, 0]), parca(new T.CylinderGeometry(.23, .23, .17, 16), "#fff", [-.6, .48, 0], [0, 0, Math.PI / 2]), parca(new T.CylinderGeometry(.23, .23, .17, 16), "#fff", [.6, .48, 0], [0, 0, Math.PI / 2]), parca(new T.CylinderGeometry(.025, .025, .3, 6), "#fff", [.18, 1.12, 0]), parca(new T.SphereGeometry(.085, 10, 8), "#fff", [.18, 1.3, 0])]);
  const gGoz = T.mergeGeometries([parca(kutu(.17, .25, .02, .08), "#fff", [-.19, 0, 0]), parca(kutu(.17, .25, .02, .08), "#fff", [.19, 0, 0])]);
  const gKol = parca(new T.CapsuleGeometry(.115, .36, 4, 10), beyaz, [0, -.24, 0]);
  const duz = ortak({}), I = { govde: coklu(gGovde, mat, N, 1), kafa: coklu(gKafa, mat, N, 1), kulak: coklu(gKulak, mat, N, 1), goz: coklu(gGoz, duz, N), kol: coklu(gKol, mat, N * 2, 1) };
  const gMasa = T.mergeGeometries([parca(kutu(2.15, .1, 1, .04), P.masa, [0, .82, 0]), parca(kutu(.1, .8, .9, .03), P.masa, [-1, .4, 0]), parca(kutu(.1, .8, .9, .03), P.masa, [1, .4, 0]), parca(kutu(1.9, .42, .06, .03), P.ahsap, [0, .58, .44]),
    parca(kutu(.86, .04, .5, .02), "#8f98ad", [0, .89, -.02]), parca(kutu(.86, .56, .04, .02), "#aab3c8", [0, 1.15, .3], [.24, 0, 0]), parca(new T.CylinderGeometry(.08, .07, .17, 12), "#ff9d5c", [-.72, .96, .12]), parca(new T.CylinderGeometry(.1, .08, .14, 8), "#ece6df", [.78, .94, .18]), parca(new T.IcosahedronGeometry(.16, 0), "#5aa862", [.78, 1.12, .18])]);
  const gSandalye = T.mergeGeometries([parca(kutu(.86, .12, .8, .05), P.koyu, [0, .5, 0]), parca(kutu(.86, .95, .12, .05), P.koyu, [0, 1, -.42]), parca(new T.CylinderGeometry(.05, .05, .42, 8), "#8a92a8", [0, .28, 0]), parca(new T.CylinderGeometry(.34, .38, .06, 5), "#59617a", [0, .07, 0])]);
  const masalar = coklu(gMasa, mat, N, 1), sandalyeler = coklu(gSandalye, mat, N, 1), logo = coklu(parca(new T.CircleGeometry(.12, 20), "#fff"), duz, N), lamba = coklu(parca(new T.SphereGeometry(.06, 8, 6), "#fff"), duz, 60);
  const kagit = coklu(parca(kutu(.42, .54, .05, .02), "#ffffff"), duz, 16);
  const yumusak = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return bir(new T.CanvasTexture(c)); })();
  const hare = coklu(new T.PlaneGeometry(3.1, 2.7).rotateX(-Math.PI / 2), ortak({ map: yumusak, transparent: true, depthWrite: false, opacity: P.isik }), N);
  const zHarf = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.font = '800 60px "Segoe UI",sans-serif'; x.textAlign = "center"; x.fillStyle = tema === "koyu" ? "#c9d4ff" : "#5b6cb8"; x.fillText("z", 32, 46); return bir(new T.CanvasTexture(c)); })();
  const uyku = coklu(new T.PlaneGeometry(.62, .62), ortak({ map: zHarf, transparent: true, depthWrite: false }), N * 3);
  /* Tospik: yönetici. Durumunu ayardaki yönetici ajandan alır; gövde, kafa, göz ve kollar ayrı oynar. */
  const TY = "#6cc07f", patronMesh = (...g) => { const m = new T.Mesh(bir(T.mergeGeometries(g)), mat); m.castShadow = true; return m; };
  const pGovde = patronMesh(parca(new T.SphereGeometry(.62, 24, 16), "#e2952f", [0, .72, -.14]), parca(new T.SphereGeometry(.53, 22, 14), "#f3e2b0", [0, .7, .08]), parca(new T.TorusGeometry(.56, .07, 8, 28), "#b56d1b", [0, .72, -.03]), parca(new T.ConeGeometry(.1, .42, 4), "#c9382e", [0, .72, .62], [Math.PI, 0, 0]), parca(new T.SphereGeometry(.08, 10, 8), "#c9382e", [0, .95, .58]));
  const pKafa = patronMesh(parca(new T.SphereGeometry(.5, 26, 18), TY, [0, .42, .05]), parca(new T.SphereGeometry(.2, 16, 10), "#7fd092", [0, .3, .42]), parca(new T.CylinderGeometry(.44, .5, .3, 26), "#3f6fd8", [0, .9, -.1], [-.22, 0, 0]), parca(new T.SphereGeometry(.44, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#3f6fd8", [0, 1.03, -.13], [-.22, 0, 0]), parca(kutu(.72, .05, .42, .02), "#2c50a6", [0, .93, .34], [-.3, 0, 0]), parca(new T.SphereGeometry(.05, 8, 6), ALTIN, [0, 1.46, -.22]), parca(new T.TorusGeometry(.09, .018, 6, 14, Math.PI), "#2f6a41", [0, .26, .6], [Math.PI, 0, 0]));
  const pGoz = patronMesh(parca(new T.SphereGeometry(.13, 14, 10), "#ffffff", [-.2, 0, 0]), parca(new T.SphereGeometry(.13, 14, 10), "#ffffff", [.2, 0, 0]), parca(new T.SphereGeometry(.07, 10, 8), "#14241a", [-.19, 0, .09]), parca(new T.SphereGeometry(.07, 10, 8), "#14241a", [.19, 0, .09])), pKol = [0, 1].map(() => patronMesh(parca(new T.CapsuleGeometry(.12, .34, 4, 10), TY, [0, -.22, 0])));
  pGoz.position.set(0, .5, .44); pGoz.castShadow = false; pGovde.userData.patron = pKafa.userData.patron = true;

  const oda = id => ODALAR.find(o => o.id === id), kapi = o => o.z < 0 ? [o.x + 1.1, -.35] : [o.x + 1.25, o.z - .45];
  function robotYap(a) {
    const kok = new T.Group(), kafa = new T.Group(), sol = new T.Group(), sag = new T.Group(); kok.scale.setScalar(a.servis ? 1 : 1.14); kafa.position.y = 1.16; sol.position.set(-.42, .98, .04); sag.position.set(.42, .98, .04); kok.add(kafa, sol, sag); kok.rotation.order = "YXZ";
    const el = document.createElement("div"); el.className = "o3et"; etiketler.append(el);
    const patron = a.patron; if (patron) { sol.position.set(-.56, .95, .12); sag.position.set(.56, .95, .12); kok.add(pGovde); kafa.add(pKafa, pGoz); sol.add(pKol[0]); sag.add(pKol[1]); kok.scale.setScalar(1.3); S.add(kok); el.classList.add("patron"); }
    return { id: a.id, patron, a, kok, kafa, sol, sag, el, faz: Math.random() * 9, poz: 1, renk: a.servis ? "#8fd3b0" : renk(a.id), yol: null, kagit: null, son: "" };
  }
  let sira = "", L = [], golge = true, zaman = 0; const yuva = new Map();
  function yerlestir(ks) {                    // yalnız kadro değişince
    for (const r of robotlar.values()) if (!ks.some(a => a.id === r.id)) { r.el.remove(); robotlar.delete(r.id); }
    for (const id of yuva.keys()) if (!robotlar.has(id) && !ks.some(a => a.id === id)) yuva.delete(id);
    let m = 0;
    for (const o of ODALAR) {
      const J = ks.filter(a => a.yer === o.id && !a.servis && !a.patron), B = ks.filter(a => a.yer === o.id && a.servis), { en } = o, yerX = i => o.x + 2.75 + i % en * o.aralik, yerZ = i => o.z + (o.z < 0 ? 2.75 : 3) + Math.floor(i / en) * o.adim;
      const yer = o.en * o.satir - Math.ceil(B.length / 2); for (const a of J) if (yuva.get(a.id) >= yer) yuva.delete(a.id);      // kadro küçülünce masa odanın dışında kalmasın
      const dolu = new Set(J.map(a => yuva.get(a.id)).filter(i => i != null)); for (const a of J) if (!yuva.has(a.id)) { let i = 0; while (dolu.has(i)) i++; dolu.add(i); yuva.set(a.id, i); }      // gelen giden ajan ötekilerin masasını kaydırmaz
      J.forEach(a => { const i = yuva.get(a.id); koy(a, o, yerX(i), yerZ(i), true); });
      B.forEach((a, i) => { const y = en * o.satir - 1 - (i >> 1); koy(a, o, yerX(y) + (i % 2 ? .6 : -.6), yerZ(y) - .4, false); });      // servisler odanın sonundan dizilir: ajan gelince yerleri değişmez
    }
    const c = ks.find(a => a.patron); if (c) koy(c, oda(c.yer), PATRON.x, PATRON.z, false);
    function koy(a, o, x, z, masali) {
      let r = robotlar.get(a.id); if (!r) robotlar.set(a.id, r = robotYap(a));
      const ayni = r.oda === o && r.x === x && r.z === (masali ? z - .92 : z);      // yeri değişmeyen robotun yürüyüşü yarıda kesilmez
      r.oda = o; r.masali = masali; r.x = x; r.z = masali ? z - .92 : z; r.arka = r.z - .95; r.masa = -1;
      if (masali) { r.masa = m; masalar.setMatrixAt(m, M4.makeTranslation(x, 0, z)); sandalyeler.setMatrixAt(m, M4.makeTranslation(x, 0, z - 1.0)); logo.setMatrixAt(m, M4.compose(V.set(x, 1.15, z + .325), Q.setFromAxisAngle(new T.Vector3(1, 0, 0), .24), BIR)); hare.setMatrixAt(m, M4.makeTranslation(x, .06, z - .1)); m++; }
      if (ayni) return;
      r.adim = []; r.yol = null; r.bek = 0; r.kagit = null; r.kok.position.set(r.x, r.patron ? .55 : 0, r.z);
    }
    for (const x of [masalar, sandalyeler, logo, hare]) { x.count = m; x.instanceMatrix.needsUpdate = true; }
    L = [...robotlar.values()]; L.forEach((r, i) => { r.i = i; I.kulak.setColorAt(i, RK.set(r.renk)); }); I.kulak.instanceColor.needsUpdate = true;
    for (const x of [I.govde, I.kafa, I.kulak, I.goz]) x.count = L.length; I.kol.count = L.length * 2; golge = true;
  }
  /* ---- veri ---- */
  const etiketYaz = (r, tam) => {
    const a = r.a, d = a.durum, m = r.kutla ? "bitirdi" : d === "calisiyor" ? a.gorev || "çalışıyor" : { onay: "onay bekliyor", kapali: a.servis ? "durdu" : "kapalı", bekliyor: "bekliyor", bilinmiyor: "bilgi gelmiyor", bosta: dinc(r) ? `${Math.max(1, Math.round((zaman - a.son_is) / 60))} dk önce bitirdi` : r.patron ? "boşta, iş bekliyor" : "uyuyor", nobet: "nöbette" }[d];
    const h = `${a.ad}|${m}|${d}|${tam}`; if (r.son === h) return; r.son = h;
    r.el.dataset.d = r.kutla ? "bitti" : d; r.el.textContent = ""; const b = document.createElement("b"); b.textContent = (d === "onay" ? "! " : "") + (telefon && !tam ? a.ad.split(" - ")[0] : a.ad);      // telefonda bütün ofiste yalnız asıl ad
    r.el.append(b); if (tam) { const s = document.createElement("span"); s.textContent = m; r.el.append(s); } r.w = 0;
  };
  function guncelle(D, bitti) {
    zaman = D.zaman; const ks = kadro(D), iz = ks.map(a => a.id + a.yer).join(); if (iz !== sira) { sira = iz; yerlestir(ks); }
    for (const a of ks) { const r = robotlar.get(a.id); if (r.a.durum !== a.durum) { golge = true; if (a.durum === "calisiyor") r.kutla = 0; } r.a = a; }
    for (const r of L) {
      const d = r.a.durum, g = d === "kapali" ? "#9a9fae" : d === "bilinmiyor" ? "#8b90a3" : "#ffffff"; I.govde.setColorAt(r.i, RK.set(g)); I.kafa.setColorAt(r.i, RK); I.kol.setColorAt(r.i * 2, RK); I.kol.setColorAt(r.i * 2 + 1, RK); I.goz.setColorAt(r.i, RK.set(dinc(r) ? "#a9c8ff" : GOZ[d] || "#6b7080"));
      if (r.masa >= 0) { const is = d === "calisiyor"; logo.setColorAt(r.masa, RK.set(is ? r.renk : "#7c8498")); hare.setColorAt(r.masa, RK.set(is ? "#7fd8ff" : d === "onay" ? "#ffb347" : "#000000")); }
    }
    // siyah hare görünmesin diye boştakinin ışığı sıfır ölçekle gizlenir
    for (const r of L) if (r.masa >= 0) { const v = r.a.durum === "calisiyor" || r.a.durum === "onay" ? 1 : 0; hare.setMatrixAt(r.masa, M4.compose(V.set(r.x, .06, r.z + .8), Q.identity(), new T.Vector3(v, 1, v))); }
    isPanosu(); if (!telefon) kartCiz();
    hare.instanceMatrix.needsUpdate = true; for (const x of [I.govde, I.kafa, I.kol, I.goz, logo, hare]) if (x.instanceColor) x.instanceColor.needsUpdate = true;
    let n = 0;
    for (const o of ODALAR) { const s = D.servisler.filter(x => x.oda === o.id), y = lambaYer[o.id] || []; s.slice(0, y.length).forEach((x, i) => { lamba.setMatrixAt(n, M4.makeTranslation(...y[i])); lamba.setColorAt(n++, RK.set(x.durum === "calisiyor" ? "#5dffa0" : x.durum === "durdu" ? "#ff4a3d" : "#8b90a3")); });
      const J = ks.filter(a => a.yer === o.id && !a.servis), yok = !s.length && J.length > 0 && J.every(a => a.durum === "bilinmiyor"), olcum = D.kaynak[o.id], k = olcum && D.zaman - olcum.ts < 180 ? olcum : null;      // eski ölçüm canlı gibi gösterilmez
      panoCiz(o, { yok, ajan: J.length, is: ks.filter(a => a.yer === o.id && a.durum === "calisiyor").length, ser: s.filter(x => x.durum === "calisiyor").length, dur: s.filter(x => x.durum === "durdu").length, cpu: k ? Math.round(k.cpu) : null, ram: k ? Math.round(k.ram) : null }); }
    lamba.count = n; lamba.instanceMatrix.needsUpdate = true; if (lamba.instanceColor) lamba.instanceColor.needsUpdate = true;
    uyandir();
  }
  /* ---- yürüyüş: adım listesi; { yol, kagit } yürür, { bekle, yon } durur. Ajan işini kendi alır, sonucu kendi götürür ---- */
  const serit = (a, x) => Math.max(kapi(a.oda)[0], x) > PATRON.x - 1.9 ? KZ - .3 : 2.2 + a.i % 4 * .4;      // herkes kendi şeridinde: yürüyenler birbirini kesmez; sağ uç yönetici kürsüsünün arkasından geçer
  const cik = r => [[r.x, r.arka], [r.oda.x + 1.1, r.arka], kapi(r.oda)], cizgi = P_ => { const C = [P_[0]]; for (const p of P_) { const s = C.at(-1); if (Math.hypot(p[0] - s[0], p[1] - s[1]) > .05) C.push(p); } return C; };
  const rota = (a, b) => a.oda === b.oda ? cizgi([[a.x, a.z], [a.x, a.arka], ...(Math.abs(a.arka - b.arka) < .1 ? [] : [[a.oda.x + 1.1, a.arka], [a.oda.x + 1.1, b.arka]]), [b.x + .95, b.arka]]) : cizgi([[a.x, a.z], ...cik(a), [kapi(a.oda)[0], serit(a, kapi(b.oda)[0])], [kapi(b.oda)[0], serit(a, kapi(b.oda)[0])], ...cik(b).reverse().slice(0, 2), [b.x + .95, b.arka]]);
  const koridor = (a, x, z) => cizgi([[a.x, a.z], ...cik(a), [kapi(a.oda)[0], serit(a, x)], [x, serit(a, x)], [x, z]]);
  const yolda = r => !!(r.yol || r.adim?.length || r.bek > 0), kutla = r => { r.kutla = performance.now() + 7000; };
  function gonder(r, gidis, { git, don, yon = 0, dur = 1.4, son, hal = [] } = {}) {
    if ((r.adim?.length || 0) > 8) return;      // arka arkaya gelen kısa işler sıraya girer, birikmez
    (r.adim ||= []).push({ yol: gidis, kagit: git, hal: hal[0] }, { bekle: dur, yon, hal: hal[1] }, { yol: [...gidis].reverse(), kagit: don, hal: hal[2] }, { son }); if (!r.yol && !(r.bek > 0)) sonraki(r);
  }
  function sonraki(r) {
    const a = r.adim?.shift(); r.yol = null; r.kagit = null; r.bek = 0; r.hal = a?.hal || ""; if (!a) return;
    if (a.yol) { r.yol = { P: a.yol, i: 0, hiz: 3.1 }; r.kagit = a.kagit || null; } else if (a.bekle) { r.bek = a.bekle; r.yon = a.yon; } else { r.kok.position.set(r.x, r.kok.position.y, r.z); a.son?.(); sonraki(r); }
  }
  /* İş başlarken alan, verenin masasına gidip evrakı alır; bitince sonucu götürür. Veren bilinmiyorsa iş panosuna gider. */
  const verenOf = r => r.a.veren;
  function gidis(a, veren) {                   // gidilecek yer: yönetici masası, veren ajanın masası ya da sol duvardaki iş panosu
    const v = robotlar.get(veren), n = a.i % 6;
    if (v?.patron) return { v, yol: koridor(a, PATRON.x - 2.3 - n % 3 * .8, PATRON.z + (n > 2 ? 1 : 0)), yon: Math.PI / 3 };
    return v && v !== a && v.masali ? { v, yol: rota(a, v), yon: 0 } : { yol: koridor(a, IS.x + (n * .85 - 2.1) * IS.w / 5.2, 2), yon: Math.PI };
  }
  function yurut(a, veren, ek) {
    const g = gidis(a, veren), k = g.v ? g.v.a.ad.split(" - ")[0] : "panoya"; gonder(a, g.yol, { yon: g.yon, ...ek(k) });
    if (g.v) setTimeout(() => { g.v.selam = 1.4; }, g.yol.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - g.yol[i][0], p[1] - g.yol[i][1]), 0) / 3.1 * 1000);
  }
  function devir(alan, veren, donus) {
    const a = robotlar.get(alan); if (!a || !a.masali || azHareket) return;
    yurut(a, veren, k => donus ? { git: "#8ff0c2", son: () => kutla(a), hal: ["sonucu götürüyor", "sonucu veriyor", "masasına dönüyor"] } : { don: "#ffb060", hal: ["işi almaya gidiyor", "işi alıyor", "evrakla masasına dönüyor"] });
  }
  /* Çalışan herkes aynı anda, kendi saatiyle masası ile işi veren arasında gidip gelir; boştaki yürümez. */
  function turlar(t) {
    for (const r of L) {
      if (r.a.durum !== "calisiyor" || !r.masali) { r.tur = 0; continue; } if (yolda(r)) continue; if (!r.tur) { r.tur = t + 600 + Math.random() * 2600; continue; }
      if (t > r.tur) { r.tur = t + 1; yurut(r, verenOf(r), () => ({ git: "#8ff0c2", don: "#ffb060", hal: ["evrak götürüyor", "evrak teslim ediyor", "evrakla masasına dönüyor"], son: () => { r.tur = performance.now() + 5000 + Math.random() * 6000; } })); }
    }
  }
  const dinc = r => r.a.durum === "bosta" && r.a.son_is && zaman - r.a.son_is < 600;      // son 10 dakikada iş bitiren uyumaz, mola verir
  function ilerle(r, dt) {
    const y = r.yol, k = r.kok; let kalan = y.hiz * dt;
    while (kalan > 0 && y.i < y.P.length) { const [hx, hz] = y.P[y.i], dx = hx - k.position.x, dz = hz - k.position.z, u = Math.hypot(dx, dz); if (u <= kalan) { k.position.x = hx; k.position.z = hz; kalan -= u; y.i++; } else { k.position.x += dx / u * kalan; k.position.z += dz / u * kalan; const h = Math.atan2(dx, dz), f = Math.atan2(Math.sin(h - k.rotation.y), Math.cos(h - k.rotation.y)); k.rotation.y += f * Math.min(1, dt * 12); kalan = 0; } }
    if (y.i >= y.P.length) sonraki(r);
  }
  /* ---- duruş ---- */
  const yakla = (o, a, h, q) => { o[a] += (h - o[a]) * q; };
  let kn = 0, zn = 0;
  function pozla(r, t, dt) {
    const d = r.a.durum, q = azHareket ? 1 : Math.min(1, dt * 6), s = azHareket ? 0 : t + r.faz, k = r.kok; let kx = 0, ky = 0, kz = 0, y = r.masali ? .22 : 0, sx = -.1, gx = -.1, sz = -.12, gz = .12, goz = 1, don = 0, uyur = false;
    const kirp = Math.sin(s * .9) > .985 ? .1 : 1; if (r.patron) y = .55;
    if (r.yol) { ilerle(r, dt); y = Math.abs(Math.sin(s * 9)) * .1; kz = Math.sin(s * 9) * .05; sx = r.kagit ? -1.25 : Math.sin(s * 9) * .5; gx = r.kagit ? -1.25 : -Math.sin(s * 9) * .5; goz = kirp; golge = true; }
    else if (r.bek > 0) { r.bek -= dt; don = r.yon; y = 0; gx = -1.2 + Math.sin(s * 5) * .15; ky = Math.sin(s * 2) * .25; goz = kirp; golge = true; if (r.bek <= 0) sonraki(r); }
    else if (r.kutla > performance.now()) { y += .1 + Math.abs(Math.sin(s * 6)) * .28; sz = -2.5; gz = 2.5; sx = gx = 0; goz = .45; }
    else if (r.selam > 0) { r.selam -= dt; kx = -.12; gz = 2.4 + Math.sin(s * 12) * .3; gx = 0; ky = -.5; }
    else if (d === "calisiyor") { kx = .13 + Math.sin(s * 1.7) * .04; ky = Math.sin(s * .6) * .16; sx = -1.18 + Math.sin(s * 13) * .13; gx = -1.18 + Math.cos(s * 11.3) * .13; goz = kirp; }
    else if (d === "onay") { kx = -.1; ky = .35; y += .12; gz = 2.55 + Math.sin(s * 6) * .3; gx = 0; goz = kirp; }
    else if (d === "bekliyor") { ky = Math.sin(s * .7) * .45; sx = gx = -1; goz = kirp; }
    else if (d === "nobet") { ky = Math.sin(s * .45) * .4; y = Math.sin(s * 1.6) * .03; goz = kirp; }
    else if (dinc(r) || r.patron && d === "bosta") { const yud = Math.sin(s * .5) > .8; ky = Math.sin(s * .55) * .5; kx = yud ? -.18 : 0; gx = yud ? -2.1 : -1.05; sx = -1.05; goz = kirp; }
    else if (d === "bosta") { kx = .62 + Math.sin(s * 1.3) * .03; kz = .22; ky = .2; sx = gx = -1.25; sz = .25; gz = -.25; goz = .1; uyur = true; }
    else { kx = d === "kapali" ? .75 : .1; sx = gx = d === "kapali" ? -.2 : -1; goz = d === "kapali" ? .1 : .55; }
    yakla(k.position, "y", y, r.yol ? 1 : q); if (!r.yol) { const f = Math.atan2(Math.sin(don - k.rotation.y), Math.cos(don - k.rotation.y)); k.rotation.y += f * q; }
    yakla(r.kafa.rotation, "x", r.patron ? kx - .3 : kx, q); yakla(r.kafa.rotation, "y", ky, q); yakla(r.kafa.rotation, "z", kz, q); yakla(r.kafa.position, "z", uyur ? .18 : 0, q); yakla(r.sol.rotation, "x", sx, q * 1.6 > 1 ? 1 : q * 1.6); yakla(r.sag.rotation, "x", gx, q * 1.6 > 1 ? 1 : q * 1.6); yakla(r.sol.rotation, "z", sz, q); yakla(r.sag.rotation, "z", gz, q); yakla(r, "poz", goz, Math.min(1, q * 2.5));
    k.updateMatrixWorld(true); const i = r.i;
    if (r.patron) { pGoz.scale.y = Math.max(.12, r.poz); M4.makeScale(0, 0, 0); for (const x of [I.govde, I.kafa, I.kulak, I.goz]) x.setMatrixAt(i, M4); I.kol.setMatrixAt(i * 2, M4); I.kol.setMatrixAt(i * 2 + 1, M4); return; }
    I.govde.setMatrixAt(i, k.matrixWorld); I.kafa.setMatrixAt(i, r.kafa.matrixWorld); I.kulak.setMatrixAt(i, r.kafa.matrixWorld); I.kol.setMatrixAt(i * 2, r.sol.matrixWorld); I.kol.setMatrixAt(i * 2 + 1, r.sag.matrixWorld);
    I.goz.setMatrixAt(i, M4.compose(V.set(0, .48, .5), Q.identity(), new T.Vector3(1, r.poz, 1)).premultiply(r.kafa.matrixWorld));
    if (uyur && !yolda(r)) for (let j = 0; j < 3; j++) { const u = azHareket ? .3 + j * .3 : (s * .28 + j / 3) % 1, b = (.45 + u * .75) * Math.min(1, u * 5, (1 - u) * 4); uyku.setMatrixAt(zn++, M4.compose(V.set(k.position.x + .5 + u * .55, 2.15 + u * 1.25, k.position.z), K.quaternion, new T.Vector3(b, b, b))); }
    if (r.kagit) kagitKoy(r, .62);
  }
  const kagitKoy = (r, on) => { if (kn >= 16) return; V.set(0, .95, on).applyMatrix4(r.kok.matrixWorld); kagit.setMatrixAt(kn, M4.compose(V, r.kok.quaternion, BIR)); kagit.setColorAt(kn++, RK.set(r.kagit)); };

  /* ---- kamera ---- */
  let W = 0, H = 0, sec = "", uzer = null, elle = false; const B = { x: 0, y: 0, z: 0, en: 40, aci: 1 }, HD = { ...B };
  /* Karşıdan bakış: ofis dikdörtgen durur; açı, en ile boyu ekrana birlikte dolduracak şekilde seçilir. */
  const SAG = new T.Vector3(1, 0, 0), YON = new T.Vector3(), YUK = new T.Vector3(), bak = a => { YON.set(0, Math.sin(a), Math.cos(a)); YUK.set(0, Math.cos(a), -Math.sin(a)); };
  function sigdir(o) {                        // odayı (ya da ofisi) boşluk bırakmadan ekrana oturtur; üstte iş panosunun yeri ayrılır
    const [x0, x1, z0, z1, h] = o ? [o.x, o.x + o.w, o.z, o.z + o.d, 2.9] : [X0 - .4, X1 + .4, -9.6, Z1 + .3, 3.1], ust = o || telefon ? 0 : PANO_BOY, boy = Math.max(80, H - ust), en = x1 - x0;
    const uc = a => [-.6 * Math.cos(a) - z1 * Math.sin(a), h * Math.cos(a) - z0 * Math.sin(a)]; let a = 30 * D2, b = 72 * D2;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2, [c, d] = uc(m); if ((d - c) * W / boy < en) a = m; else b = m; }
    const [c, d] = uc(a), e = Math.max(en, (d - c) * W / boy) * 1.004; bak(a); const orta = SAG.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(YUK, (c + d) / 2 + ust / 2 * e / W); bak(B.aci);
    Object.assign(HD, { x: orta.x, y: orta.y, z: orta.z, en: e, aci: a }); elle = false; kart.hidden = telefon || !!o;
  }
  function kamera() { bak(B.aci); const y = B.en * H / W; K.left = -B.en / 2; K.right = B.en / 2; K.top = y / 2; K.bottom = -y / 2; K.position.set(B.x, B.y, B.z).addScaledVector(YON, 60); K.up.set(0, 1, 0); K.lookAt(B.x, B.y, B.z); K.updateProjectionMatrix(); K.updateMatrixWorld(); }
  const odaSec = id => { sec = id || ""; sigdir(oda(sec)); if (azHareket) Object.assign(B, HD); uyandir(); };
  /* ---- etiketler: iş yapan, onay isteyen ve sorunlu olan her zaman; ötekiler oda seçilince ya da üstüne gelince ---- */
  function etiketle() {
    const E = [];
    for (const r of L) {
      const d = r.a.durum, on = yolda(r) || r.patron || ["calisiyor", "onay", "kapali", "bekliyor"].includes(d) || r.kutla > performance.now(), g = r === uzer || (sec ? r.oda.id === sec : on && !(telefon && d === "bekliyor"));
      if (!g) { if (r.gor !== 0) { r.el.style.opacity = 0; r.gor = 0; } continue; }
      etiketYaz(r, r === uzer || !!sec); if (!r.w) { r.w = r.el.offsetWidth; r.h = r.el.offsetHeight; }
      V.set(r.kok.position.x, r.kok.position.y + 2.95, r.kok.position.z).project(K); E.push({ r, x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H - 4 });
    }
    if (telefon && !sec && E.length > 5) { const on = k => k.r === uzer ? 9 : k.r.patron ? 8 : k.r.a.durum === "onay" ? 7 : k.r.a.durum === "kapali" ? 6 : yolda(k.r) ? 5 : 1; E.sort((a, b) => on(b) - on(a)); for (const k of E.splice(5)) if (k.r.gor !== 0) { k.r.el.style.opacity = 0; k.r.gor = 0; } }      // telefonda ötekiler listede okunur
    E.sort((a, b) => b.y - a.y); const C = [];
    for (const k of E) { const { r } = k; k.x = Math.min(W - r.w / 2 - 4, Math.max(r.w / 2 + 4, k.x)); for (let n = 0; n < 6; n++) { const c = C.find(q => Math.abs(q.x - k.x) < (q.r.w + r.w) / 2 + 3 && k.y > q.y - q.r.h - 3 && k.y - r.h - 3 < q.y); if (!c) break; k.y = c.y - c.r.h - 4; } k.y = Math.max(r.h + 2 + (kart.hidden ? 0 : PANO_BOY), k.y);
      if (r !== uzer && C.some(q => Math.abs(q.x - k.x) < (q.r.w + r.w) / 2 && Math.abs(q.y - k.y) < (q.r.h + r.h) / 2)) { if (r.gor !== 0) { r.el.style.opacity = 0; r.gor = 0; } continue; }      // sığmayan etiket ötekinin üstüne binmez; ajan listede görünür
      C.push(k);
      r.el.style.transform = `translate(${(k.x - r.w / 2).toFixed(1)}px,${(k.y - r.h).toFixed(1)}px)`; if (r.gor !== 1) { r.el.style.opacity = 1; r.gor = 1; } }
  }
  /* ---- döngü: çalışan ya da yürüyen varken 30, herkes uyurken 12 kare; görünmüyorken hiç ---- */
  let kapandi = false, acik = false, istek = 0, son = 0, bir_ = false;
  function kare(t) {
    istek = 0; if (!acik) return;
    for (const r of L) if (r.kutla && r.kutla <= t) r.kutla = 0;
    const hareket = L.some(r => yolda(r) || dinc(r) || r.a.durum === "calisiyor" || r.a.durum === "onay" || r.kutla) || Math.abs(HD.en - B.en) > .02 || Math.abs(HD.x - B.x) + Math.abs(HD.z - B.z) + Math.abs(HD.y - B.y) > .02, ara = hareket || surukle ? 32 : 83;
    if (t - son < ara - 2 && !bir_) { istek = requestAnimationFrame(kare); return; }
    const dt = Math.min(.1, (t - son) / 1000 || .016); son = t; bir_ = false; const q = azHareket ? 1 : Math.min(1, dt * 7); for (const k in B) B[k] += (HD[k] - B[k]) * q; kamera();
    kn = zn = 0; for (const r of L) pozla(r, t / 1000, dt);
    if (!azHareket) turlar(t); if (!telefon && t > kartT) { kartT = t + 400; kartCiz(); }
    uyku.count = zn; kagit.count = kn; uyku.instanceMatrix.needsUpdate = kagit.instanceMatrix.needsUpdate = true; if (kagit.instanceColor) kagit.instanceColor.needsUpdate = true; for (const k in I) I[k].instanceMatrix.needsUpdate = true;
    if (golge) { R.shadowMap.needsUpdate = true; golge = false; } else if (!oturdu && t - acilis > 1500) { oturdu = R.shadowMap.needsUpdate = true; }
    R.render(S, K); etiketle(); if (!azHareket) istek = requestAnimationFrame(kare);
  }
  let acilis = 0, oturdu = false, surukle = null;
  function uyandir() { bir_ = true; if (acik && !istek) istek = requestAnimationFrame(kare); }
  const boyut = new ResizeObserver(() => { const w = kap.clientWidth, h = kap.clientHeight; if (!w || !h || w === W && h === H) return; W = w; H = h; R.setSize(w, h, false); if (!elle) { sigdir(oda(sec)); Object.assign(B, HD); } for (const r of L) r.w = 0; uyandir(); }); boyut.observe(kap);

  /* ---- fare ve parmak ---- */
  let yakin = null; const ray = new T.Raycaster(), nokta = new T.Vector2();
  const bulRobot = ev => { const b = tuval.getBoundingClientRect(); nokta.set((ev.clientX - b.left) / b.width * 2 - 1, 1 - (ev.clientY - b.top) / b.height * 2); ray.setFromCamera(nokta, K); for (const x of [I.kafa, I.govde]) x.boundingSphere = null; const h = ray.intersectObjects([pGovde, pKafa, I.kafa, I.govde, ...ODALAR.map(o => pano[o.id].m)], false)[0]; return !h ? null : h.object.userData.oda ? { oda: h.object.userData.oda } : { r: h.object.userData.patron ? L.find(r => r.patron) : L[h.instanceId] }; };
  const din = (ad, f, s) => { tuval.addEventListener(ad, f, s); };
  din("pointerdown", ev => { surukle = { x: ev.clientX, y: ev.clientY, bx: ev.clientX, by: ev.clientY, uz: false }; });
  din("pointermove", ev => {
    if (surukle) { const dx = ev.clientX - surukle.x, dy = ev.clientY - surukle.y; if (Math.hypot(ev.clientX - surukle.bx, ev.clientY - surukle.by) > 6) { if (!surukle.uz) { surukle.uz = true; tuval.setPointerCapture(ev.pointerId); } } if (!surukle.uz) return; surukle.x = ev.clientX; surukle.y = ev.clientY; const o = B.en / W; V.copy(SAG).multiplyScalar(-dx * o).addScaledVector(YUK, telefon ? 0 : dy * o); HD.x = B.x += V.x; HD.y = B.y += V.y; HD.z = B.z += V.z; elle = true; return uyandir(); }
    if (ev.pointerType !== "mouse") return; const h = bulRobot(ev), r = h?.r || null; tuval.style.cursor = h ? "pointer" : ""; if (r !== uzer) { uzer = r; uzerinde?.(r?.id || ""); uyandir(); }
  });
  din("pointerup", ev => { const s = surukle; surukle = null; if (!s || s.uz) return; const h = bulRobot(ev); if (h?.r) tikla.robot(h.r.id); else if (h?.oda) tikla.oda(sec === h.oda ? "" : h.oda); });
  din("pointercancel", () => { surukle = null; }); din("pointerleave", () => { if (uzer) { uzer = null; uzerinde?.(""); uyandir(); } });
  din("wheel", ev => { ev.preventDefault(); const e2 = Math.min(56, Math.max(8, HD.en * Math.exp(ev.deltaY * .0011))); HD.en = e2; elle = true; uyandir(); }, { passive: false });
  if (!telefon) { const d = document.createElement("div"); d.className = "o3yak"; for (const [s, ad, k] of [["+", "Yaklaştır", .75], ["−", "Uzaklaştır", 1.34], ["⤢", "Ekrana sığdır", 0]]) { const b = document.createElement("button"); b.type = "button"; b.textContent = s; b.title = ad; b.setAttribute("aria-label", ad); b.onclick = () => { if (k) { HD.en = Math.min(56, Math.max(8, HD.en * k)); elle = true; } else sigdir(oda(sec)); uyandir(); }; d.append(b); } kart.after(d); yakin = d; }
  din("webglcontextlost", ev => { ev.preventDefault(); if (!kapandi) bozuldu(); });

  return {
    guncelle, devir, odaSec, bitti: id => { const r = robotlar.get(id); if (r) kutla(r); }, vurgula: id => { uzer = robotlar.get(id) || null; uyandir(); },
    basla() { if (acik) return; acik = true; son = performance.now() - 40; acilis = performance.now(); oturdu = false; golge = true; uyandir(); }, dur() { acik = false; if (istek) cancelAnimationFrame(istek); istek = 0; },
    olcum: () => ({ cagri: R.info.render.calls, ucgen: R.info.render.triangles, geometri: R.info.memory.geometries, doku: R.info.memory.textures, robot: L.length }),
    yok() { kapandi = true; this.dur(); boyut.disconnect(); cop.forEach(x => x.dispose?.()); G.shadow.map?.dispose(); R.dispose(); R.forceContextLoss(); tuval.remove(); etiketler.remove(); kart.remove(); yakin?.remove(); },
  };
}
