"""Kararlar: ajanların kullanıcıdan beklediği kararlar ve günün kartı.

Ajan kararı bildir.py ile yazar; her gün sabit kuralla en çok üçü seçilir, model kullanılmaz.
Ekrandaki "Hallettim" ve "Yarına bırak" yalnız listeyi düzenler; bir işlemin onayı yerine geçmez.
"""
import hashlib
import json
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request

from suzgec import ad_yap, duz, kisalt, sirli

ETKI = {"engel": (30, "başka iş bunu bekliyor"), "para": (25, "maliyeti var"), "yayin": (20, "yayın bunu bekliyor"), "normal": (0, "")}
EN_COK, GUN_BASI = 3, 6            # günde en çok üç kart; gün sabah 6'da değişir


def suan():
    return datetime.now()


def is_gunu():
    return (suan() - timedelta(hours=GUN_BASI)).date()


def proje_anahtari(p):
    """Karşılaştırma için: yalnız harf büyüklüğü yok sayılır (I, İ, ı, i aynı); noktalama ve boşluk adı ayırır."""
    return p.replace("İ", "i").replace("ı", "i").casefold()


def puan(k, g):
    """Son gün en ağır basar, sonra etki, sonra bekleme süresi (en çok 14 gün sayılır)."""
    kalan = (date.fromisoformat(k["son"]) - g).days if k["son"] else None
    vade = 0 if kalan is None else 100 if kalan <= 0 else 70 if kalan <= 2 else 40 if kalan <= 7 else 10
    return vade + ETKI[k["etki"]][0] + min(14, max(0, (g - date.fromisoformat(k["acildi"])).days))


def neden_bugun(k, g):
    S = []
    if k["son"]:
        n = (date.fromisoformat(k["son"]) - g).days
        S.append(f"son günü {-n} gün geçti" if n < 0 else "son gün bugün" if n == 0 else "son gün yarın" if n == 1 else f"son güne {n} gün var")
    if ETKI[k["etki"]][1]:
        S.append(ETKI[k["etki"]][1])
    if (n := (g - date.fromisoformat(k["acildi"])).days) >= 2:
        S.append(f"{n} gündür bekliyor")
    return ", ".join(S) or "acelesi yok"


def sec(L, g, gorulen=(), adet=EN_COK):
    """En yüksek puanlı kararlar. Aynı projeden ikincisi, ancak son günü geldiyse ya da başka proje kalmadıysa girer."""
    L = sorted(L, key=lambda k: (-puan(k, g), k["acildi"], k["id"]))
    ilk = [k for k in L if k["son"] and date.fromisoformat(k["son"]) <= g]
    gorulen = {proje_anahtari(p) for p in (*gorulen, *(k["proje"] for k in ilk))}
    for k in L:
        if k not in ilk and proje_anahtari(k["proje"]) not in gorulen:
            ilk.append(k)
            gorulen.add(proje_anahtari(k["proje"]))
    return (ilk + [k for k in L if k not in ilk])[:max(0, adet)]


def kur(vt, deger, ntfy, ntfy_var, yay, oturum, ayni_kaynak, isci, govde):
    r = APIRouter()
    vt.execute("create table if not exists karar(id text primary key, proje text, soru text, neden text, kanit text, etki text, son text, acildi text, ertele text, durum text, bitis text, kapatan text, kartta text, islem text)")

    def acik():
        return [dict(k) for k in vt.execute("select * from karar where durum='acik'")]

    def bugun(g=None):
        """Kart her seferinde baştan seçilir, kaydedilmez: sonradan gelen acil karar yerini alır.
        Bugün karttan kaldırılan her karar bir yer eksiltir: biten kartın yerine yenisi gelip liste uzamaz."""
        g = g or is_gunu()
        el = [dict(k) for k in vt.execute("select * from karar where kartta=?", (g.isoformat(),))]
        return el, sec([k for k in acik() if k["ertele"] <= g.isoformat()], g, {k["proje"] for k in el}, EN_COK - len(el))

    def gorunum(k, g):
        return {a: k[a] for a in ("id", "proje", "soru", "neden", "kanit", "etki", "son", "acildi", "ertele")} | {"bugun": neden_bugun(k, g)}

    @r.post("/api/is/karar", dependencies=[Depends(isci)])
    async def ajan(q: Request):
        x = await govde(q, 20_000)
        islem = x.get("islem")
        p = duz(x.get("proje"), 40)
        if islem == "liste":
            ayni = lambda k: not p or proje_anahtari(k["proje"]) == proje_anahtari(p)
            sinir = (suan().date() - timedelta(days=7)).isoformat()
            return {"acik": [k for k in acik() if ayni(k)],
                    "biten": [dict(k) for k in vt.execute("select * from karar where durum='bitti' and kapatan='kullanici' and bitis>=? order by bitis desc", (sinir,)) if ayni(k)]}
        if islem == "bitir":
            n = vt.execute("update karar set durum='bitti', bitis=?, kapatan='ajan' where id=? and durum='acik'", (suan().date().isoformat(), str(x.get("id")))).rowcount
            if not n:
                raise HTTPException(404, "Açık karar bulunamadı")
            yay()
            return {"tamam": True}
        if islem != "ekle":
            raise HTTPException(400, "İşlem ekle, bitir ya da liste olmalı")
        a = {k: duz(x.get(k), 999) for k in ("soru", "neden", "kanit", "etki", "son")}
        a["etki"] = a["etki"] or "normal"
        if not p or a["etki"] not in ETKI or not 8 <= len(a["soru"]) <= 160 or not 8 <= len(a["neden"]) <= 240 or not 3 <= len(a["kanit"]) <= 240:
            raise HTTPException(400, "Proje, soru (8-160), beklerse ne olur (8-240), kanıt (3-240) şart; etki engel, para, yayin ya da normal")
        if a["son"]:
            try:
                a["son"] = date.fromisoformat(a["son"]).isoformat()
            except ValueError:
                raise HTTPException(400, "Son gün YYYY-AA-GG olmalı")
        if sirli("\n".join((p, *a.values()))):
            raise HTTPException(422, "Kararda şifre, telefon, e-posta ya da kimlik bilgisi var; çıkarıp yeniden gönder")
        # Önce aynı proje ve sorunun kaydı aranır: eski kimlik düzeniyle açılmış kararlar kimliğini korur.
        s = ad_yap(a["soru"], 999)
        e = next((k for k in vt.execute("select * from karar") if proje_anahtari(k["proje"]) == proje_anahtari(p) and ad_yap(k["soru"], 999) == s), None)
        # "\n" eski "proje|soru" girdisiyle çakışmayı önler; proje adında noktalama yumuşatılmaz ki "web_app" ile "web-app" ayrı kalsın
        i = e["id"] if e else hashlib.sha1(f"{p}\n{s}".encode()).hexdigest()[:8]
        if e and e["durum"] == "bitti" and e["kapatan"] == "kullanici" and e["bitis"] > (suan().date() - timedelta(days=30)).isoformat():
            raise HTTPException(409, f"Bu karar ekrandan {e['bitis']} günü kapatıldı; yeniden sormak gerekiyorsa soruyu değişen duruma göre yaz")
        if e and e["durum"] == "acik":      # aynı soru yeniden yazılırsa bekleme süresi ve erteleme korunur
            vt.execute("update karar set soru=?, neden=?, kanit=?, etki=?, son=? where id=?", (a["soru"], a["neden"], a["kanit"], a["etki"], a["son"], i))
            if a["son"] != e["son"] and a["son"] and a["son"] <= is_gunu().isoformat():      # son günü öne çekilen karar ertelenmiş kalmaz
                vt.execute("update karar set ertele='', kartta='' where id=?", (i,))
        else:
            vt.execute("insert or replace into karar values(?,?,?,?,?,?,?,?,'','acik','','','','')", (i, p, a["soru"], a["neden"], a["kanit"], a["etki"], a["son"], is_gunu().isoformat()))
            d = suan()                      # sabah bildirimi gittiyse yeni karar aynı gün haber verilir; gece yazılan sabaha kalır
            if ntfy_var() and d.hour < 22 and (d.hour >= 12 or deger("karar:bildirim") == d.date().isoformat()):
                if not await ntfy("Yeni karar bekliyor", kisalt(a["soru"], 200), 3, "memo", "/#onaylar"):
                    deger("karar:yeni", json.dumps(json.loads(deger("karar:yeni") or "[]") + [i]))      # gitmediyse bakim yeniden dener
        yay()
        return {"tamam": True, "id": i}

    ekran = [Depends(oturum)]

    @r.get("/api/kararlar", dependencies=ekran)
    async def sayfa():
        g = is_gunu()
        el, kart = bugun(g)
        son = vt.execute("select id,soru,durum from karar where islem>=? and (durum='bitti' and kapatan='kullanici' or durum='acik' and ertele>?) order by islem desc limit 1", (g.isoformat(), g.isoformat())).fetchone()
        B = {k["id"] for k in kart}
        return {"gun": g.isoformat(), "kart": [gorunum(k, g) for k in kart], "bitti": sum(k["durum"] == "bitti" for k in el), "ertelenen": sum(k["durum"] == "acik" for k in el), "geri": dict(son) if son else None,
                "diger": [gorunum(k, g) for k in sorted((k for k in acik() if k["id"] not in B), key=lambda k: (-puan(k, g), k["id"]))]}

    @r.post("/api/kararlar/{i}/{islem}", dependencies=[*ekran, Depends(ayni_kaynak)])
    async def kullanici(i: str, islem: str):
        g = is_gunu()
        el, kart = bugun(g)                 # bugün karttan kalkmış karara yeniden basılırsa eksilttiği yer geri açılmaz
        kartta, an = g.isoformat() if any(k["id"] == i for k in el + kart) else "", suan().isoformat()
        if islem == "bitti":
            n = vt.execute("update karar set durum='bitti', bitis=?, kapatan='kullanici', kartta=?, islem=? where id=? and durum='acik'", (suan().date().isoformat(), kartta, an, i)).rowcount
        elif islem == "yarin":
            n = vt.execute("update karar set ertele=?, kartta=?, islem=? where id=? and durum='acik'", ((g + timedelta(days=1)).isoformat(), kartta, an, i)).rowcount
        elif islem == "geri":               # yanlış basılan "Hallettim" ya da "Yarına bırak"
            n = vt.execute("update karar set durum='acik', bitis='', kapatan='', ertele='', kartta='', islem='' where id=? and (durum='acik' or kapatan='kullanici')", (i,)).rowcount
        else:
            raise HTTPException(404)
        if not n:
            raise HTTPException(404, "Karar bulunamadı, belki kapandı")
        yay()
        return {"tamam": True}

    async def bakim():
        """Gitmeyen haberleri yeniden dener; sabah 9-12 arasında tek bildirim, karar yoksa o da yok."""
        d = suan()
        kuyruk = json.loads(deger("karar:yeni") or "[]")
        if kuyruk and 9 <= d.hour < 22:
            soru = {k["id"]: k["soru"] for k in acik()}      # bu arada kapanan karar haber verilmez
            tamam = {i for i in kuyruk if i not in soru or await ntfy("Yeni karar bekliyor", kisalt(soru[i], 200), 3, "memo", "/#onaylar")}
            deger("karar:yeni", json.dumps([i for i in json.loads(deger("karar:yeni") or "[]") if i not in tamam]))      # gönderirken eklenen kaybolmaz
        if not 9 <= d.hour < 12 or deger("karar:bildirim") == d.date().isoformat():
            return
        _, kart = bugun()
        if kart and not await ntfy(f"Bugün {len(kart)} karar bekliyor", " ".join(f"{n}. {kisalt(k['soru'], 90)}" for n, k in enumerate(kart, 1)), 3, "memo", "/#onaylar"):
            return                          # gitmediyse sonraki turda yeniden denenir
        if kart:
            deger("karar:bildirim", d.date().isoformat())

    r.bakim, r.kac = bakim, lambda: len(bugun()[1])
    return r
