"""Denemeler, ağ gerekmez:  python -X utf8 test_sunucu.py  (pytest de çalıştırır)"""
import asyncio
import json
import os
import subprocess
import sys
import tempfile
from datetime import date, datetime
from pathlib import Path

KLASOR = Path(tempfile.mkdtemp(prefix="tospik-test-"))
os.environ["TOSPIK_VERI"] = str(KLASOR)
(KLASOR / "ayar.json").write_text(json.dumps({"servisler": [{"id": "s1", "ad": "Servis", "oda": "sunucu", "url": "http://127.0.0.1:9/"}], "ntfy": {"url": "https://ntfy.invalid", "konu": "deneme"}}), "utf8")

import sunucu as S  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

GIDEN = []


async def sahte_ntfy(*a, **k):
    GIDEN.append(a)
    return True


S.ntfy = sahte_ntfy
SIFRE, B = S.sifre_yaz(), S.belirtec_yaz("claude")
H = {"authorization": "Bearer " + B}
X = {"x-tospik": "1"}


def istemci(ip="127.0.0.1", **k):
    return TestClient(S.app, base_url="http://127.0.0.1:8090", client=(ip, 5000), **k)


def girisli():
    c = istemci()
    assert c.post("/giris", json={"sifre": SIFRE}, headers=X).status_code == 200
    return c


def yaz(yol, beklenen=200, **v):
    r = istemci().post("/api/is/" + yol, json=v, headers=H)
    assert r.status_code == beklenen, (yol, v, r.status_code, r.text)
    return r.json()


def test_yetki():
    c = istemci()
    for yol in ("durum", "akis", "ayrinti", "limitler", "sistem", "kararlar"):
        assert c.get("/api/" + yol).status_code == 401, yol
    assert "form" in c.get("/").text and "uygulama.js" not in c.get("/").text
    for yol in ("ajan", "gorev", "hata", "not", "limit", "olcum", "karar"):
        for h in ({}, {"authorization": "Bearer yanlis"}, {"authorization": "Bearer "}, {"authorization": B}):
            assert c.post("/api/is/" + yol, json={}, headers=h).status_code == 401, (yol, h)
    assert c.get("/api/is/notlar").status_code == 401
    assert girisli().post("/api/is/ajan", json={"id": "x", "durum": "bosta"}, headers=X).status_code == 401      # ekran oturumu yazma yetkisi vermez
    assert istemci().get("/api/durum", headers=H).status_code == 401                                            # belirteç ekranı açmaz
    for y in ("/docs", "/openapi.json", "/web/../sunucu.py", "/web/..%2fsunucu.py", "/tospik.db"):
        assert c.get(y).status_code == 404, y


def test_oturum():
    c = istemci()
    r = c.post("/giris", json={"sifre": SIFRE}, headers=X)
    k = r.headers["set-cookie"].lower()
    assert "httponly" in k and "samesite=strict" in k
    assert c.get("/api/durum").status_code == 200 and "uygulama.js?" in c.get("/").text
    db = b"".join(f.read_bytes() for f in KLASOR.glob("tospik.db*"))
    assert SIFRE.encode() not in db and B.encode() not in db and c.cookies[S.CEREZ].encode() not in db      # yalnız özetler saklanır
    eski = c.cookies[S.CEREZ]
    assert c.post("/cikis", headers=X).status_code == 200
    assert istemci(cookies={S.CEREZ: eski}).get("/api/durum").status_code == 401
    c = girisli()
    S.vt.execute("update oturum set bitis=1")
    assert c.get("/api/durum").status_code == 401


def test_giris_siniri():
    c = istemci("192.0.2.9")
    kod = [c.post("/giris", json={"sifre": "yanlis"}, headers=X).status_code for _ in range(12)]
    assert kod[:8] == [401] * 8 and kod[-1] == 429
    assert c.post("/giris", json={"sifre": SIFRE}, headers=X).status_code == 429      # doğru şifre de beklemeli
    girisli()                                                                          # başka adres etkilenmez
    for v in (None, 5, "", "a" * 201, ["x"]):
        assert istemci("192.0.2.8").post("/giris", json={"sifre": v}, headers=X).status_code == 401


def test_kaynak_ve_host():
    c = girisli()
    for yol in ("/cikis", "/api/deneme", "/api/hata/x/kapat", "/api/not/1/sil", "/api/kararlar/x/bitti"):
        assert c.post(yol).status_code == 400, yol
        assert c.post(yol, headers={**X, "origin": "https://kotu.example"}).status_code == 400, yol
    assert istemci().post("/giris", json={"sifre": SIFRE}).status_code == 400
    assert c.post("/api/deneme", headers={**X, "origin": "http://127.0.0.1:8090"}).status_code == 200
    for h in ("kotu.example", "127.0.0.1.kotu.example", "", "[::1"):
        assert istemci().get("/", headers={"host": h}).status_code == 403, h
    assert istemci().get("/", headers={"host": "localhost:8090"}).status_code == 200
    r = istemci().get("/")
    assert "script-src 'self';" in r.headers["content-security-policy"] and r.headers["x-frame-options"] == "DENY"
    assert "content-security-policy" in istemci().get("/web/uygulama.js").headers


def test_ajan():
    c = girisli()
    yaz("ajan", id="codex", durum="calisiyor", gorev="Kod inceliyor", veren="claude")
    yaz("ajan", id="codex", durum="calisiyor", gorev="Kod inceliyor")          # yinelenen bildirim yeni kayıt açmaz ve vereni silmez
    a = {x["id"]: x for x in c.get("/api/durum").json()["ajanlar"]}
    assert a["codex"]["durum"] == "calisiyor" and a["codex"]["veren"] == "claude" and a["claude"]["durum"] == "bilinmiyor"
    yaz("ajan", id="codex", durum="bosta")
    g = [x for x in c.get("/api/ayrinti").json()["gecmis"] if x["ajan"] == "codex"]
    assert len(g) == 1 and g[0]["bit"] and g[0]["gorev"] == "Kod inceliyor"
    yaz("ajan", id="Yeni Ajan", durum="calisiyor", gorev="token=abcdef123456 gönder", oda="yok")
    a = {x["id"]: x for x in c.get("/api/durum").json()["ajanlar"]}["yeni-ajan"]
    assert "abcdef" not in a["gorev"] and a["oda"] == "ana"
    for v in ({"id": "", "durum": "bosta"}, {"id": "a", "durum": "uçuyor"}, {"durum": "bosta"}, {"id": "../../x", "durum": None}):
        yaz("ajan", 400, **v)
    for i in range(S.EN_COK_AJAN - len(c.get("/api/durum").json()["ajanlar"])):
        yaz("ajan", id=f"dolgu-{i}", durum="bosta")
    yaz("ajan", 409, id="fazla", durum="bosta")
    S.vt.execute("delete from ajan where id like 'dolgu-%'")
    yaz("ajan", id="codex", durum="calisiyor", gorev="Uzun iş")
    S.vt.execute("update ajan set gorulme=gorulme-? where id='codex'", (S.SESSIZ_SN + 5,))
    assert {x["id"]: x for x in c.get("/api/durum").json()["ajanlar"]}["codex"]["durum"] == "bilinmiyor"      # susan ajan çalışıyor görünmez


def test_alt_ajan_ve_yonetici():
    c = girisli()
    j = c.get("/api/durum").json()
    assert j["yonetici"] == "claude" and next(a for a in j["ajanlar"] if a["id"] == "codex")["ad"] == "Codex - Kod İnceleme"
    alt = lambda: [a for a in c.get("/api/durum").json()["ajanlar"] if a["gecici"]]
    yaz("ajan", id="alt-1", durum="bosta", gecici=True)
    assert not alt()                                                            # başlangıcı görülmeyen alt ajan masa almaz
    for i in range(S.EN_COK_GECICI + 2):
        yaz("ajan", id=f"alt-{i}", durum="calisiyor", ad="Alt ajan", rol="Explore", veren="claude", gecici=True)
    assert {a["oda"] for a in alt()} == {"ana"}
    yaz("ajan", id="codex", durum="bosta")
    assert len(alt()) == S.EN_COK_GECICI and alt()[0]["ad"] == "Alt ajan - Explore"
    for i in range(S.EN_COK_GECICI):
        yaz("ajan", id=f"alt-{i}", durum="bosta", gecici=True)
    S.vt.execute("update ajan set gorulme=gorulme-? where gecici=1", (S.GECICI_SN + 5,))

    async def tur():
        g = asyncio.create_task(S.bakim_dongu())
        await asyncio.sleep(0.05)
        g.cancel()
    asyncio.run(tur())
    assert not alt() and any(g["ad"] == "Alt ajan" for g in c.get("/api/ayrinti").json()["gecmis"])


def test_oturumlar():
    c = girisli()
    S.vt.execute("delete from gecmis")
    a = lambda: next(x for x in c.get("/api/durum").json()["ajanlar"] if x["id"] == "claude")
    yaz("ajan", id="claude", durum="calisiyor", gorev="bir", oturum="o1")
    yaz("ajan", id="claude", durum="calisiyor", gorev="iki", oturum="o2")
    yaz("ajan", id="claude", durum="bosta", oturum="o2")
    assert (a()["durum"], a()["gorev"]) == ("calisiyor", "bir")                 # süren oturuma dönülür
    yaz("ajan", id="claude", durum="bosta", oturum="o1")
    assert a()["durum"] == "bosta" and not S.vt.execute("select 1 from gecmis where bit is null").fetchone()
    yaz("ajan", id="claude", durum="calisiyor", gorev="bir", oturum="olu")     # Stop gelmeyen oturum
    S.vt.execute("update calisma set ts=ts-?", (S.SESSIZ_SN + 5,))
    yaz("ajan", id="claude", durum="calisiyor", gorev="iki", oturum="o2")
    yaz("ajan", id="claude", durum="bosta", oturum="o2")
    assert a()["durum"] == "bosta"
    yaz("ajan", id="claude", durum="calisiyor", gorev="bir", oturum="o1")
    yaz("ajan", id="claude", durum="bosta")                                    # oturum kimliği göndermeyen eski istemci
    assert a()["durum"] == "bosta" and not S.vt.execute("select 1 from calisma").fetchone()


def test_kritik_tekrar():
    S.vt.execute("delete from hata")
    asil = S.ntfy

    async def gitmez(*a):
        return False
    try:
        S.ntfy = gitmez
        yaz("hata", baslik="Bir kez olan hata", seviye="kritik")
        S.ntfy = asil
        GIDEN.clear()
        asyncio.run(S.kritik_tekrar()); asyncio.run(S.kritik_tekrar())
        assert [g[0] for g in GIDEN] == ["Sorun: Bir kez olan hata"]             # bir kez gider
        S.vt.execute("update hata set bildirim=0")
        ayar, S.AYAR["ntfy"] = S.AYAR["ntfy"], None
        GIDEN.clear()
        asyncio.run(S.kritik_tekrar())
        S.AYAR["ntfy"] = ayar
        assert not GIDEN
    finally:
        S.ntfy = asil
        S.vt.execute("delete from hata")


def test_kritige_yukselme_ve_tek_gonderim():
    S.vt.execute("delete from hata")
    asil = S.ntfy
    try:
        GIDEN.clear()
        asyncio.run(S.hata_ekle("k", "kritik", "Disk", iz="y"))
        S.vt.execute("update hata set seviye='uyari', ilk=ilk-1800, bildirim=bildirim-1800")     # 30 dakika önceki uyarı
        S.son_kritik.clear()
        GIDEN.clear()
        asyncio.run(S.hata_ekle("k", "kritik", "Disk", iz="y"))
        assert len(GIDEN) == 1 and GIDEN[0][0].startswith("Sorun")
        for sv in ("uyari", "kritik") * 3:                    # seviye gidip gelse de kritik bildirim saatte bir
            asyncio.run(S.hata_ekle("k", sv, "Disk", iz="y"))
        assert sum(g[0].startswith("Sorun") for g in GIDEN) == 1, GIDEN
        S.son_kritik.clear()
        S.vt.execute("delete from hata")

        async def yavas():
            async def gec(*a):
                await asyncio.sleep(0.05)
                return await sahte_ntfy(*a)
            S.ntfy = gec
            GIDEN.clear()
            g = asyncio.create_task(S.hata_ekle("k", "kritik", "Disk", iz="y"))
            await asyncio.sleep(0.01)
            # hata_ekle cevabı beklerken bakım turu çalışır
            await S.kritik_tekrar()
            await g
        asyncio.run(yavas())
        assert len(GIDEN) == 1 and not S.gidiyor
    finally:
        S.ntfy = asil
        S.vt.execute("delete from hata")


def test_servis_kodlari():
    class Cevap:
        def __init__(self, kod):
            self.status_code = kod

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

    def dene(kod, beklenen=None):
        S.vt.execute("delete from servis")
        c = type("C", (), {"stream": lambda self, *a: Cevap(kod)})()
        asyncio.run(S.servis_dene(c, {**S.AYAR["servisler"][0], "beklenen": beklenen}))
        return S.vt.execute("select durum from servis").fetchone()["durum"] == "calisiyor"
    assert [dene(k) for k in (200, 302, 401, 403, 404, 410, 500)] == [True, True, True, True, False, False, False]
    assert dene(404, 404) and not dene(200, 404)
    S.vt.execute("delete from servis")


def test_dolu_tablo():
    for i in range(80):
        yaz("limit", ad=f"H satir{i}", yuzde=1)
    yaz("limit", 409, ad="H fazla", yuzde=1)
    yaz("limit", ad="H satir0", yuzde=9)
    S.vt.execute("delete from sinir")
    S.vt.executemany("insert into notlar(tur,baslik,metin,proje,kim,ts) values('bilgi',?,'metin','dolu','x',1)", [(f"n{i}",) for i in range(5000)])
    try:
        yaz("not", 409, tur="bilgi", baslik="yeni", metin="metin", proje="dolu")
        yaz("not", tur="bilgi", baslik="n0", metin="yeni metin", proje="dolu")
    finally:
        S.vt.execute("delete from notlar where proje='dolu'")


def test_girdi_sinirlari():
    c = istemci()
    assert c.post("/api/is/gorev", content=b"x" * 30000, headers=H).status_code == 413
    for g in (b"", b"[1]", b"{", b'"a"', b"\xff\xfe", b"[" * 15000):
        assert c.post("/api/is/gorev", content=g, headers=H).status_code == 400, g[:9]
    yaz("limit", 400, ad="Claude haftalık")
    yaz("limit", 400, ad="", yuzde=5)
    for y in (-1, 101, "50", True, None):
        yaz("limit", 400, ad="Claude haftalık", yuzde=y)
    assert c.post("/api/is/limit", content=b'{"ad":"Claude x","yuzde":NaN}', headers=H).status_code == 400
    yaz("limit", ad="Claude haftalık", yuzde=42, sifir=S.simdi() + 60)
    L = girisli().get("/api/limitler").json()["liste"]
    assert [x["hizmet"] for x in L] == ["Claude"] and L[0]["yuzde"] == 42
    yaz("limit", ad="Claude haftalık", sil=True)
    assert not girisli().get("/api/limitler").json()["liste"]
    yaz("olcum", 400, oda="yok", cpu=5, ram=5)
    yaz("olcum", oda="ana", cpu=5.4, ram=50)
    assert girisli().get("/api/durum").json()["kaynak"]["ana"]["cpu"] == 5
    yaz("gorev", 400, baslik=" ")
    yaz("gorev", 400, baslik="Test", durum="belki")
    a, b = yaz("gorev", baslik="Belge yaz"), yaz("gorev", baslik="Belge yaz", durum="bitti")
    assert a["id"] == b["id"]


def test_notlar():
    yaz("not", tur="ders", baslik="Önbellek", metin="Sürüm değişince %100 temizlenir", proje="Web")
    yaz("not", tur="ders", baslik="Önbellek", metin="Yeni metin 100%", proje="Web")                      # aynı başlık günceller
    for m in ("şifre: Abc12345", "Ara: 0532 111 22 33", "kisi@example.com yaz", "ghp_" + "a" * 36, "sk-" + "b1" * 12, "şifre Kaplan2030x", "tospik_" + "a1" * 16, "AKIA" + "A1" * 8):
        yaz("not", 422, tur="bilgi", baslik="Deneme", metin=m)
    yaz("not", 400, tur="masal", baslik="Deneme", metin="metin")
    yaz("not", 400, tur="bilgi", baslik="Deneme", metin="a" * 4001)
    ara = lambda s: [n["metin"] for n in istemci().get("/api/is/notlar", params={"ara": s}, headers=H).json()["notlar"]]
    assert ara("100%") == ["Yeni metin 100%"] and ara("_") == [] and ara("' or 1=1 --") == []
    s = girisli().get("/api/sistem").json()
    assert s["sayi"]["ders"] == 1 and s["projeler"][0]["ad"] == "Web" and s["son24"]["arama"] == 3
    assert girisli().post(f"/api/not/{s['notlar'][0]['id']}/sil", headers=X).status_code == 200 and ara("100%") == []


def test_hata_ve_servis():
    GIDEN.clear()
    a = yaz("hata", baslik="Disk %91 dolu", seviye="kritik")["id"]
    assert a == yaz("hata", baslik="Disk %95 dolu", seviye="kritik")["id"] and len(GIDEN) == 1            # aynı sorun tek satır, tek bildirim
    yaz("hata", 400, baslik="x", seviye="felaket")
    c = girisli()
    h = next(x for x in c.get("/api/durum").json()["hatalar"] if x["iz"] == a)
    assert h["sayi"] == 2 and h["kaynak"] == "claude"
    c.post(f"/api/hata/{a}/kapat", headers=X)
    assert not next(x for x in c.get("/api/durum").json()["hatalar"] if x["iz"] == a)["acik"]
    s, durum = S.AYAR["servisler"][0], lambda: c.get("/api/durum").json()["servisler"][0]["durum"]
    asyncio.run(S.servis_yaz(s, True, 5))
    assert durum() == "calisiyor"
    asyncio.run(S.servis_yaz(s, False, 5, "ConnectError"))
    assert durum() == "calisiyor"                                                                          # tek başarısız deneme sayılmaz
    asyncio.run(S.servis_yaz(s, False, 5, "ConnectError"))
    assert durum() == "durdu" and "yanıt vermiyor" in GIDEN[-1][0]
    asyncio.run(S.servis_yaz(s, True, 5))
    assert durum() == "calisiyor" and GIDEN[-1][0].startswith("Düzeldi")


def test_kararlar():
    K, an = S.karar, ["2030-03-04T09:30"]
    K.suan = lambda: datetime.fromisoformat(an[0])
    c = girisli()
    ekle = lambda p, s, kod=200, **k: yaz("karar", kod, **{"islem": "ekle", "proje": p, "soru": s, "neden": "Beklerse iş durur.", "kanit": "belge.md", **k})
    kart = lambda: [k["soru"] for k in c.get("/api/kararlar").json()["kart"]]
    for k in ({"neden": ""}, {"kanit": ""}, {"etki": "x"}, {"son": "yarın"}):
        ekle("a", "Bu geçerli bir soru mu?", 400, **k)
    ekle("", "Projesiz karar olur mu?", 400)
    ekle("a", "Şu numarayı arayayım mı 0532 111 22 33", 422)
    ekle("site", "Sayfa yayına girsin mi?", etki="yayin", son="2030-03-09")
    buyuk = ekle("SİTE", "Sayfa yayına girsin mi?", etki="yayin", son="2030-03-09")          # yalnız harf büyüklüğü farkı: aynı kayıt
    assert [k["id"] for k in yaz("karar", islem="liste", proje="Site")["acik"]] == [buyuk["id"]]
    ekle("site", "İkinci sayfa da girsin mi?", son="2030-03-09")
    ekle("uygulama", "Sürüm yükseltilsin mi?", etki="engel")
    ekle("oyun", "Tuş düzeni değişsin mi?")
    ekle("veri", "Büyük makineye geçilsin mi?", etki="para", son="2030-03-04")
    assert kart() == ["Büyük makineye geçilsin mi?", "Sayfa yayına girsin mi?", "Sürüm yükseltilsin mi?"]   # son gün > etki > bekleme, projeden bir tane
    j = c.get("/api/kararlar").json()
    assert j["kart"][0]["bugun"] == "son gün bugün, maliyeti var" and len(j["diger"]) == 2
    i = j["kart"][0]["id"]
    assert c.post(f"/api/kararlar/{i}/bitti", headers=X).status_code == 200 and len(kart()) == 2             # biten kartın yerine yenisi gelmez
    ekle("veri", "Büyük makineye geçilsin mi?", 409)
    assert c.post(f"/api/kararlar/{i}/geri", headers=X).status_code == 200 and len(kart()) == 3
    y = c.get("/api/kararlar").json()["kart"][1]["id"]
    c.post(f"/api/kararlar/{y}/yarin", headers=X)
    assert "Sayfa yayına girsin mi?" not in kart()
    an[0] = "2030-03-05T09:30"
    assert "Sayfa yayına girsin mi?" in kart()
    assert c.post(f"/api/kararlar/{y}/sil", headers=X).status_code == 404
    GIDEN.clear()
    asyncio.run(S.K.bakim()); asyncio.run(S.K.bakim())
    assert len(GIDEN) == 1 and "karar bekliyor" in GIDEN[0][0]                                              # sabah tek bildirim
    assert len(yaz("karar", islem="liste")["acik"]) == 5
    yaz("karar", islem="bitir", id=y)
    yaz("karar", 404, islem="bitir", id=y)
    vt = S.vt
    q = "Aynı soru iki projede mi?"
    a, b = ekle("web_app", q)["id"], ekle("web-app", q)["id"]
    assert a != b and ekle("web_app", q)["id"] == a
    # eski kimlik düzeniyle açılmış karar kimliğini korur; benzer adlı proje onu ezmez
    import hashlib
    eski = hashlib.sha1(f"web-app|{S.ad_yap(q, 999)}".encode()).hexdigest()[:8]
    vt.execute("delete from karar where id=?", (b,))
    vt.execute("update karar set id=? where id=?", (eski, a))
    assert ekle("web_app", q)["id"] == eski and ekle("web-app", q)["id"] != eski
    assert vt.execute("select proje from karar where id=?", (eski,)).fetchone()["proje"] == "web_app"
    vt.execute("delete from karar"); GIDEN.clear()
    ntfy, S.AYAR["ntfy"] = S.AYAR["ntfy"], {"url": "https://ntfy.invalid", "konu": "x"}
    try:
        for t, soru, n in (("08:00", "Sabah öncesi karar mı?", 0), ("14:00", "Öğleden sonra karar mı?", 1), ("14:05", "Öğleden sonra karar mı?", 1), ("23:00", "Gece yazılan karar mı?", 1)):
            an[0] = "2030-03-06T" + t
            ekle("a", soru)
            assert len(GIDEN) == n, (t, GIDEN)                                                              # gündüz yazılan karar hemen haber verilir
        an[0], asil = "2030-03-07T15:00", S.ntfy

        async def gitmez(*a):
            return False
        S.ntfy = gitmez
        ekle("a", "Gitmeyen haber mi?"); ekle("b", "Kapanan karar mı?")
        yaz("karar", islem="bitir", id=next(k["id"] for k in yaz("karar", islem="liste")["acik"] if k["soru"] == "Kapanan karar mı?"))
        S.ntfy = asil
        GIDEN.clear()
        asyncio.run(S.K.bakim()); asyncio.run(S.K.bakim())
        assert [g[1] for g in GIDEN] == ["Gitmeyen haber mi?"]                                              # kuyruk yeniden denenir, bir kez gider
        GIDEN.clear()
        S.AYAR["ntfy"] = None
        ekle("a", "Bildirim kurulu değilken?")
    finally:
        S.AYAR["ntfy"] = ntfy
    assert not GIDEN and S.deger("karar:yeni") == "[]"                                                      # bildirim yoksa kuyruk da tutulmaz
    assert K.neden_bugun({"son": "", "etki": "normal", "acildi": "2030-03-05"}, date(2030, 3, 5)) == "acelesi yok"


def test_ayar():
    def dene(a):
        k = Path(tempfile.mkdtemp(dir=KLASOR))
        (k / "ayar.json").write_text(a if isinstance(a, str) else json.dumps(a), "utf8")
        return subprocess.run([sys.executable, "-X", "utf8", "-c", "import sunucu"], cwd=S.KOK, env={**os.environ, "TOSPIK_VERI": str(k)}, capture_output=True, text=True, encoding="utf8")
    assert dene((S.KOK / "ayar.ornek.json").read_text("utf8")).returncode == 0
    oda = [{"id": "a", "ad": "A"}]
    for a in ("{", "[]", {"odalar": []}, {"odalar": oda * 2}, {"odalar": oda}, {"odalar": oda, "ajanlar": [{"id": "x", "oda": "yok"}]},
              {"odalar": oda, "ajanlar": [], "servisler": [{"id": "s", "oda": "a", "url": "file:///etc/passwd"}]}, {"ntfy": {"url": "https://ntfy.invalid"}}, {"yonetici": "yok"},
              {"odalar": oda, "ajanlar": [], "servisler": [{"id": "s", "oda": "a", "url": "http://x/", "beklenen": "404"}]}):
        r = dene(a)
        assert r.returncode == 1 and "ayar.json okunamadı" in r.stderr, (a, r.stderr[-300:])


def test_bildir():
    import bildir
    a = bildir.komutlar().parse_args
    IS = []
    bildir.istek = lambda yol, veri=None: IS.append((yol, veri)) or {}
    bildir.calistir(a(["durum", "claude", "calisiyor", "--proje"]))
    assert IS[-1] == ("/api/is/ajan", {"id": "claude", "durum": "calisiyor", "gorev": Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()).name, "veren": ""})
    bildir.calistir(a(["bekle", "site", "Yayına girsin mi?", "--neden", "Bekliyor", "--kanit", "belge.md"]))
    assert IS[-1][0] == "/api/is/karar" and IS[-1][1]["islem"] == "ekle"
    import io
    import types
    eski, sys.stdin = sys.stdin, types.SimpleNamespace(buffer=io.BytesIO(b'{"agent_id":"abc","agent_type":"eklenti:Explore","prompt":"gizli metin"}'))
    try:
        bildir.calistir(a(["altajan", "calisiyor", "--veren", "claude"]))
    finally:
        sys.stdin = eski
    assert IS[-1][1]["id"] == "alt-abc" and IS[-1][1]["rol"] == "Explore" and "gizli" not in str(IS[-1])
    for ham, beklenen in ((b'{"session_id":"o-1","prompt":"gizli metin"}', "o-1"), (b"", None), (b"[1]", None)):
        eski, sys.stdin = sys.stdin, types.SimpleNamespace(buffer=io.BytesIO(ham), isatty=lambda: False)
        try:
            bildir.calistir(a(["durum", "claude", "bosta", "--sessiz"]))
            assert "oturum" not in IS[-1][1] and sys.stdin.buffer.tell() == 0     # bayrak yoksa stdin'e dokunulmaz
            bildir.calistir(a(["durum", "claude", "bosta", "--sessiz", "--kanca"]))
        finally:
            sys.stdin = eski
        assert IS[-1][1].get("oturum") == beklenen and "gizli" not in str(IS[-1]) and "kanca" not in IS[-1][1]
    assert abs(bildir.zaman("+3s") - S.simdi() - 10800) < 3 and bildir.zaman("1900000000") == 1900000000


if __name__ == "__main__":
    for ad, f in list(globals().items()):
        if ad.startswith("test_"):
            f()
            print("tamam:", ad)
    S.vt.close()
    import shutil
    shutil.rmtree(KLASOR, ignore_errors=True)
