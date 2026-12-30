"""Tospik: yapay zekâ ajanlarını izleyen, kendi bilgisayarında çalışan panel.

    python sunucu.py                    paneli açar (ilk açılışta şifreyi bir kez yazar)
    python sunucu.py demo               uydurma verilerle açar
    python sunucu.py belirtec AD        ajanların yazması için belirteç üretir
    python sunucu.py belirtec-sil AD    belirteci iptal eder
    python sunucu.py sifre              yeni ekran şifresi üretir, açık oturumları kapatır
    python sunucu.py ajan-sil KIMLIK    kendiliğinden eklenen ajanı kaldırır
"""
import sys

if __name__ == "__main__" and sys.argv[1:2] == ["demo"]:      # demo kendi geçici klasörünü kurar, sonra bu dosyayı modül olarak yükler
    import demo
    demo.calistir(sys.argv[2:])
    sys.exit()

import argparse
import asyncio
import hashlib
import hmac
import json
import math
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

import karar
from suzgec import ad_yap, duz, sirli, temiz

KOK = Path(__file__).resolve().parent
VERI = Path(os.environ.get("TOSPIK_VERI") or KOK)             # ayar.json ve tospik.db burada durur
CEREZ, OTURUM_SN = "tospik", 30 * 86400
SESSIZ_SN = 6 * 3600                                          # "çalışıyor" diyen ajan bu süre susarsa durumu bilinmiyor sayılır
SERVIS_SN, EN_COK_AJAN, EN_COK_SERVIS = 60, 24, 12
GECICI_SN, EN_COK_GECICI = 600, 6                            # alt ajan işi bitince bu süre sonra ofisten ayrılır
DURUMLAR = ("calisiyor", "bekliyor", "onay", "bosta", "kapali")
NOT_TURLERI = ("karar", "ders", "bilgi", "tercih")

VARSAYILAN = {
    "dinle": {"adres": "127.0.0.1", "port": 8090},
    "yonetici": "claude",
    "odalar": [{"id": "ana", "ad": "Ana bilgisayar"}, {"id": "gpu", "ad": "GPU makinesi"}, {"id": "sunucu", "ad": "Sunucu"}, {"id": "bulut", "ad": "Bulut"}],
    "ajanlar": [
        {"id": "claude", "ad": "Claude Code", "oda": "ana", "rol": "Yönetici", "limit": "Claude"},
        {"id": "codex", "ad": "Codex", "oda": "ana", "rol": "Kod İnceleme"},
        {"id": "copilot", "ad": "Copilot", "oda": "ana", "rol": "Hızlı Destek"},
        {"id": "gemini", "ad": "Gemini", "oda": "bulut", "rol": "Görsel ve Belge"},
        {"id": "hermes", "ad": "Hermes", "oda": "sunucu", "rol": "Araştırma"},
        {"id": "yerel", "ad": "Yerel model", "oda": "gpu", "rol": "Özet ve Taslak", "tur": "model"},
    ],
    "servisler": [],
}


# ---------------------------------------------------------------- ayar
def ayar_oku():
    yol = VERI / "ayar.json"
    try:
        OKUNAN = json.loads(yol.read_text("utf-8-sig")) if yol.is_file() else {}
        a = {**VARSAYILAN, **OKUNAN}
        a["dinle"] = {**VARSAYILAN["dinle"], **a["dinle"]}
        odalar = [{"id": ad_yap(o["id"], 40), "ad": duz(o.get("ad") or o["id"], 24)} for o in a["odalar"]]
        O = [o["id"] for o in odalar]
        if not 1 <= len(O) <= 8 or len(set(O)) != len(O) or "" in O:
            raise ValueError("odalar 1 ile 8 arasında, kimlikleri dolu ve birbirinden farklı olmalı")
        ajanlar = [{"id": ad_yap(x["id"], 40), "ad": duz(x.get("ad") or x["id"], 30), "oda": ad_yap(x.get("oda"), 40), "rol": duz(x.get("rol"), 40),
                    "tur": x.get("tur") if x.get("tur") in ("ajan", "model") else "ajan", "limit": duz(x.get("limit"), 40)} for x in a["ajanlar"]]
        servisler = [{"id": ad_yap(x["id"], 40), "ad": duz(x.get("ad") or x["id"], 30), "oda": ad_yap(x.get("oda"), 40), "url": str(x["url"]), "beklenen": x.get("beklenen")} for x in a["servisler"]]
        for ad, L, sinir in (("ajan", ajanlar, EN_COK_AJAN), ("servis", servisler, EN_COK_SERVIS)):
            I = [x["id"] for x in L]
            if len(I) > sinir or len(set(I)) != len(I) or "" in I:
                raise ValueError(f"{ad} listesi en çok {sinir} kayıt olmalı, kimlikler dolu ve farklı olmalı")
            for x in L:
                if x["oda"] not in O:
                    raise ValueError(f"{ad} '{x['id']}' için oda bulunamadı: '{x['oda']}'")
        for x in servisler:
            if urlsplit(x["url"]).scheme not in ("http", "https"):
                raise ValueError(f"servis '{x['id']}' adresi http ya da https olmalı")
            if x["beklenen"] is not None and not (type(x["beklenen"]) is int and 100 <= x["beklenen"] <= 599):
                raise ValueError(f"servis '{x['id']}' için beklenen 100 ile 599 arasında bir durum kodu olmalı")
        yonetici = ad_yap(a.get("yonetici"), 40)
        if "yonetici" not in OKUNAN and yonetici not in [x["id"] for x in ajanlar]:
            yonetici = ajanlar[0]["id"] if ajanlar else ""
        if yonetici and yonetici not in [x["id"] for x in ajanlar]:
            raise ValueError(f"yonetici '{yonetici}' ajanlar listesinde yok")
        n = a.get("ntfy") or None
        if n and not (n.get("url") and n.get("konu")):
            raise ValueError("ntfy için url ve konu gerekli")
        return {**a, "yonetici": yonetici, "odalar": odalar, "ajanlar": ajanlar, "servisler": servisler, "ntfy": n}
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        raise SystemExit(f"{yol} okunamadı: {e!r}")


AYAR = ayar_oku()
ODA_ID = [o["id"] for o in AYAR["odalar"]]
# Host başlığı izin listesi: kötü bir site alan adını bu adrese çevirip (DNS rebinding) paneli okuyamasın.
IZINLI_AD = {"127.0.0.1", "localhost", "::1", *(str(x).lower() for x in AYAR.get("izinli_adlar") or [])}
if AYAR["dinle"]["adres"] not in ("0.0.0.0", "::"):
    IZINLI_AD.add(AYAR["dinle"]["adres"].lower())
SURUM = hashlib.sha1(b"".join(f.read_bytes() for f in sorted((KOK / "web").iterdir()) if f.is_file())).hexdigest()[:10]      # değişince açık ekranlar yenilenir


# ---------------------------------------------------------------- veritabanı
VERI.mkdir(parents=True, exist_ok=True)
DB = VERI / "tospik.db"
vt = sqlite3.connect(DB, check_same_thread=False, isolation_level=None, timeout=10)
if os.name == "posix":
    os.chmod(DB, 0o600)
vt.row_factory = sqlite3.Row
vt.executescript("""
pragma journal_mode=wal;
create table if not exists ajan(id text primary key, ad text, oda text, rol text, tur text, limit_ad text, durum text default 'bosta', gorev text default '',
  veren text default '', gorev_bas int default 0, gorulme int default 0, son_is int default 0, sira int, ayardan int, gecici int default 0);
create table if not exists gecmis(id integer primary key, ajan text, gorev text, bas int, bit int);
create table if not exists hata(iz text primary key, kaynak text, seviye text, baslik text, ayrinti text, ilk int, son int, sayi int, acik int, bildirim int default 0);
create table if not exists servis(id text primary key, durum text, ms int, son int, degisim int, art_arda int default 0, ayrinti text);
create table if not exists gorev(id text primary key, baslik text, durum text, oncelik text, ts int);
create table if not exists notlar(id integer primary key, tur text, baslik text, metin text, proje text, kim text, ts int, unique(proje, baslik));
create table if not exists olay(ts int, tur text, kim text);
create table if not exists sinir(hizmet text, ad text, tur text, yuzde real, kalan text, sifir int, ts int, primary key(hizmet, ad));
create table if not exists deger(k text primary key, v text);
create table if not exists oturum(iz text primary key, bitis int);
create table if not exists calisma(ajan text, oturum text, durum text, gorev text, veren text, ts int, primary key(ajan, oturum));
create table if not exists belirtec(ad text primary key, iz text unique, ts int, son int default 0);
""")


def simdi():
    return int(time.time())


def deger(k, v=None):
    if v is None:
        r = vt.execute("select v from deger where k=?", (k,)).fetchone()
        return r["v"] if r else None
    vt.execute("insert into deger values(?,?) on conflict(k) do update set v=excluded.v", (k, str(v)))


def ozet(s):
    return hashlib.sha256(s.encode()).hexdigest()


def kadro_esitle():
    """Ayardaki ajanlar tabloya yazılır; ayardan çıkarılan silinir, kendiliğinden eklenen kalır."""
    vt.execute(f"delete from ajan where ayardan=1 and id not in ({','.join('?' * len(AYAR['ajanlar']))})", [a["id"] for a in AYAR["ajanlar"]])
    for i, a in enumerate(AYAR["ajanlar"]):
        vt.execute("insert into ajan(id,ad,oda,rol,tur,limit_ad,sira,ayardan) values(?,?,?,?,?,?,?,1) on conflict(id) do update set ad=excluded.ad,oda=excluded.oda,"
                   "rol=excluded.rol,tur=excluded.tur,limit_ad=excluded.limit_ad,sira=excluded.sira,ayardan=1", (a["id"], a["ad"], a["oda"], a["rol"], a["tur"], a["limit"] or a["ad"], i))
    vt.execute(f"update ajan set oda=? where oda not in ({','.join('?' * len(ODA_ID))})", [ODA_ID[0], *ODA_ID])


kadro_esitle()

# ---------------------------------------------------------------- canlı yayın ve bildirim
aboneler: set[asyncio.Queue] = set()


def yay():
    for q in list(aboneler):
        if q.qsize() < 3:
            q.put_nowait(1)


async def ntfy(baslik, metin, oncelik=3, etiket="", yol="/"):
    """İsteğe bağlı telefon bildirimi (ntfy). Kurulu değilse ya da saatlik sınır dolduysa False."""
    n = AYAR["ntfy"]
    if not n:
        return False
    son = [t for t in json.loads(deger("bildirim_zaman") or "[]") if t > simdi() - 3600]
    if len(son) >= (60 if oncelik >= 5 else 20):
        return False
    x = {"topic": n["konu"], "title": temiz(baslik, 90), "message": temiz(metin, 300), "priority": oncelik, "tags": [etiket] if etiket else []}
    if AYAR.get("adres"):
        x["click"] = str(AYAR["adres"]).rstrip("/") + yol
    try:
        async with httpx.AsyncClient(timeout=8) as c:
            (await c.post(n["url"], json=x, headers={"Authorization": "Bearer " + n["belirtec"]} if n.get("belirtec") else {})).raise_for_status()
    except (httpx.HTTPError, httpx.InvalidURL) as e:
        deger("ntfy_hata", temiz(f"{type(e).__name__}", 60))
        return False
    deger("bildirim_zaman", json.dumps(son + [simdi()]))
    deger("ntfy_hata", "")
    return True


son_kritik: dict = {}         # iz -> son kritik bildirimin zamanı: seviye gidip gelse de saatte en çok bir kez
gidiyor: set = set()          # o an ntfy cevabı beklenen (iz, seviye): aynı hata iki kez gönderilmez


async def hata_ekle(kaynak, seviye, baslik, ayrinti="", iz=None):
    """seviye: kritik (hemen bildirilir), uyari (gündüz), bilgi (yalnız ekran). Aynı sorun tek satırda sayılır."""
    baslik, ayrinti, kaynak, t = temiz(baslik, 120), temiz(ayrinti, 300), temiz(kaynak, 30), simdi()
    iz = ozet(iz or kaynak + "|" + re.sub(r"\d+", "#", baslik))[:16]
    vt.execute("insert into hata values(?,?,?,?,?,?,?,1,1,0) on conflict(iz) do update set son=excluded.son,sayi=case when acik=1 then sayi+1 else 1 end,"
               "ilk=case when acik=1 then ilk else excluded.ilk end,acik=1,ayrinti=excluded.ayrinti,seviye=excluded.seviye,baslik=excluded.baslik,"
               # kritiğe yükselen kayıt önceki uyarının bildirimiyle susturulmaz
               "bildirim=case when excluded.seviye='kritik' and seviye<>'kritik' then ? else bildirim end", (iz, kaynak, seviye, baslik, ayrinti, t, t, son_kritik.get(iz, 0)))
    son = vt.execute("select bildirim from hata where iz=?", (iz,)).fetchone()["bildirim"]
    yay()
    if (seviye == "kritik" or seviye == "uyari" and 8 <= datetime.now().hour < 23) and t - son > (3600 if seviye == "kritik" else 6 * 3600) and (iz, seviye) not in gidiyor:
        gidiyor.add((iz, seviye))
        try:
            if await ntfy(("Sorun: " if seviye == "kritik" else "Uyarı: ") + baslik, f"{kaynak}. {ayrinti}", 5 if seviye == "kritik" else 3, "warning", "/#hatalar"):
                if seviye == "kritik":
                    son_kritik[iz] = t
                vt.execute("update hata set bildirim=? where iz=? and seviye=?", (t, iz, seviye))      # bu arada kritiğe yükseldiyse uyarı onu bildirilmiş saymaz
        finally:
            gidiyor.discard((iz, seviye))
    return iz


# ---------------------------------------------------------------- servis kontrolü
async def servis_yaz(s, tamam, ms, ayrinti=""):
    """Art arda iki başarısız denemede durdu sayılır."""
    t, e = simdi(), vt.execute("select * from servis where id=?", (s["id"],)).fetchone()
    art = 0 if tamam else (e["art_arda"] if e else 0) + 1
    durum = "calisiyor" if tamam else "durdu" if art >= 2 else e["durum"] if e else "bilinmiyor"
    vt.execute("insert or replace into servis values(?,?,?,?,?,?,?)", (s["id"], durum, ms, t, e["degisim"] if e and e["durum"] == durum else t, art, temiz(ayrinti, 120)))
    if durum == "durdu":
        await hata_ekle(s["ad"], "kritik", f"{s['ad']} yanıt vermiyor", ayrinti, iz="servis:" + s["id"])
    elif tamam:
        h = vt.execute("update hata set acik=0 where iz=? and acik=1 returning bildirim", (ozet("servis:" + s["id"])[:16],)).fetchall()
        if h and h[0]["bildirim"]:
            await ntfy(f"Düzeldi: {s['ad']}", f"{s['ad']} yeniden çalışıyor.", 3, "white_check_mark", "/#servisler")


async def servis_dene(c, s):
    bas = time.monotonic()
    try:
        async with c.stream("GET", s["url"]) as r:            # gövde indirilmez
            kod = r.status_code                               # 401 ve 403: servis ayakta, yalnız giriş istiyor
            tamam = kod == s["beklenen"] if s.get("beklenen") else kod < 500 and kod not in (404, 410)
            ayrinti = f"HTTP {kod}"
    except (httpx.HTTPError, httpx.InvalidURL) as e:
        tamam, ayrinti = False, type(e).__name__
    await servis_yaz(s, tamam, int((time.monotonic() - bas) * 1000), ayrinti)


async def servis_dongu():
    async with httpx.AsyncClient(timeout=8) as c:
        while True:
            await asyncio.gather(*(servis_dene(c, s) for s in AYAR["servisler"]), return_exceptions=True)
            yay()
            await asyncio.sleep(SERVIS_SN)


async def kritik_tekrar():
    """Bildirimi gitmemiş açık kritik hata bir gün boyunca yeniden denenir: tek seferlik hata kaybolmasın."""
    if not AYAR["ntfy"]:
        return
    t = simdi()
    for h in vt.execute("select * from hata where acik=1 and seviye='kritik' and bildirim<ilk and bildirim<? and son>?", (t - 3600, t - 86400)).fetchall():
        anahtar = (h["iz"], "kritik")
        simdiki = vt.execute("select bildirim from hata where iz=? and acik=1", (h["iz"],)).fetchone()
        if anahtar in gidiyor or not simdiki or simdiki["bildirim"] != h["bildirim"]:
            continue                                          # gönderiliyor, bu arada gönderildi ya da kapandı
        gidiyor.add(anahtar)
        try:
            if not await ntfy("Sorun: " + h["baslik"], f"{h['kaynak']}. {h['ayrinti']}", 5, "warning", "/#hatalar"):
                break                                         # servis kapalı ya da sınır dolu: sonraki turda
            son_kritik[h["iz"]] = t
            vt.execute("update hata set bildirim=? where iz=?", (t, h["iz"]))
        finally:
            gidiyor.discard(anahtar)


async def bakim_dongu():
    while True:
        try:
            t = simdi()
            vt.execute("delete from oturum where bitis<?", (t,))
            vt.execute("delete from olay where ts<?", (t - 7 * 86400,))
            vt.execute("delete from hata where acik=0 and son<? or son<?", (t - 7 * 86400, t - 30 * 86400))
            vt.execute("delete from ajan where gecici=1 and (durum in ('bosta','kapali') and gorulme<? or gorulme<?)", (t - GECICI_SN, t - 7200))
            vt.execute("delete from gorev where durum='bitti' and ts<?", (t - 7 * 86400,))
            vt.execute("delete from gecmis where id not in (select id from gecmis order by id desc limit 2000)")
            await kritik_tekrar()
            await K.bakim()
        except (sqlite3.Error, ValueError) as e:
            print("bakım turu atlandı:", type(e).__name__, file=sys.stderr)
        await asyncio.sleep(300)


# ---------------------------------------------------------------- giriş ve yetki
def sifre_yaz():
    """Yeni şifre üretir, yalnız scrypt özetini saklar, açık oturumları kapatır."""
    s, tuz = secrets.token_urlsafe(15), secrets.token_bytes(16)
    sifre_koy(s, tuz)
    return s


def sifre_koy(s, tuz):
    deger("sifre", tuz.hex() + ":" + scrypt(s, tuz).hex())
    vt.execute("delete from oturum")


def scrypt(s, tuz):
    return hashlib.scrypt(s.encode("utf8", "ignore"), salt=tuz, n=2 ** 15, r=8, p=1, maxmem=2 ** 26)


def sifre_dogru(s, kayit):
    tuz, h = kayit.split(":")
    return hmac.compare_digest(scrypt(s, bytes.fromhex(tuz)), bytes.fromhex(h))


def oturum_var(r: Request):
    c = r.cookies.get(CEREZ)
    return bool(c and vt.execute("select 1 from oturum where iz=? and bitis>?", (ozet(c), simdi())).fetchone())


async def oturum(r: Request):
    if not oturum_var(r):
        raise HTTPException(401, "Giriş gerekli")


async def ayni_kaynak(r: Request):
    """Başka bir site tarayıcı üzerinden komut gönderemesin: özel başlık ve varsa Origin denetimi."""
    k = r.headers.get("origin")
    if r.headers.get("x-tospik") != "1" or k and urlsplit(k).netloc.lower() != r.headers.get("host", "").lower():
        raise HTTPException(400, "İstek bu sayfadan gelmedi")


async def isci(r: Request):
    """Yazan uçlar: belirtecin adı döner."""
    h = r.headers.get("authorization", "")
    b = vt.execute("select ad from belirtec where iz=?", (ozet(h[7:]),)).fetchone() if h[:7].lower() == "bearer " else None
    if not b:
        raise HTTPException(401, "Belirteç geçersiz", {"WWW-Authenticate": "Bearer"})
    vt.execute("update belirtec set son=? where ad=?", (simdi(), b["ad"]))
    return b["ad"]


async def govde(r: Request, sinir=20_000):
    ham = b""
    async for p in r.stream():
        ham += p
        if len(ham) > sinir:
            raise HTTPException(413, "İstek çok büyük")
    try:
        x = json.loads(ham)
    except (ValueError, RecursionError):
        x = None
    if not isinstance(x, dict):
        raise HTTPException(400, "İstek anlaşılamadı")
    return x


BASLIKLAR = [(b"x-content-type-options", b"nosniff"), (b"referrer-policy", b"no-referrer"), (b"x-frame-options", b"DENY"), (b"cross-origin-opener-policy", b"same-origin"),
             (b"content-security-policy", b"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; manifest-src 'self'; "
                                          b"base-uri 'none'; form-action 'self'; frame-ancestors 'none'")]


class Kapi:
    """Her istekten önce Host denetimi, her cevapta güvenlik başlıkları."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def yolla(m):
            if m["type"] == "http.response.start":
                m = {**m, "headers": [*m.get("headers", []), *BASLIKLAR]}
            await send(m)
        ad = [v.decode("latin1") for k, v in scope["headers"] if k == b"host"]
        try:
            tamam = len(ad) == 1 and urlsplit("//" + ad[0]).hostname in IZINLI_AD
        except ValueError:
            tamam = False
        await (self.app if tamam else JSONResponse({"detail": "Bu adres izinli değil. ayar.json içindeki izinli_adlar listesine ekle."}, 403))(scope, receive, yolla)


EK_DONGULER = []          # demo kendi döngüsünü buraya koyar


@asynccontextmanager
async def omur(_):
    if not deger("sifre"):
        print(f"\nEkran şifresi (yalnız bir kez gösterilir): {sifre_yaz()}\nUnutursan: python sunucu.py sifre\n", flush=True)
    G = [asyncio.create_task(f()) for f in (bakim_dongu, *(EK_DONGULER or [servis_dongu]))]
    yield
    for g in G:
        g.cancel()


app = FastAPI(lifespan=omur, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(Kapi)
app.mount("/web", StaticFiles(directory=KOK / "web"), "web")
EKRAN = [Depends(oturum)]
DUGME = [Depends(ayni_kaynak), Depends(oturum)]
K = karar.kur(vt, deger, lambda *a: ntfy(*a), lambda: bool(AYAR["ntfy"]), yay, oturum, ayni_kaynak, isci, govde)
app.include_router(K)

denemeler: dict[str, list] = {}


@app.post("/giris", dependencies=[Depends(ayni_kaynak)])
async def giris(r: Request):
    kim, t = r.client.host if r.client else "?", simdi()
    for k in [k for k, L in denemeler.items() if L[-1] < t - 900]:
        del denemeler[k]
    L = denemeler.setdefault(kim, [t])
    L[:] = [x for x in L if x > t - 900]
    if len(L) > 8:
        raise HTTPException(429, "Çok fazla deneme yapıldı. 15 dakika sonra yeniden dene")
    L.append(t)                                       # özet hesabından önce sayılır: aynı anda gelen denemeler sınırı aşamaz
    s, kayit = (await govde(r, 2000)).get("sifre"), deger("sifre")
    if not kayit or not isinstance(s, str) or not 1 <= len(s) <= 200 or not await asyncio.to_thread(sifre_dogru, s, kayit):
        raise HTTPException(401, "Şifre yanlış")
    denemeler.pop(kim, None)
    c = secrets.token_urlsafe(32)
    vt.execute("insert into oturum values(?,?)", (ozet(c), t + OTURUM_SN))
    y = JSONResponse({"tamam": True})
    y.set_cookie(CEREZ, c, max_age=OTURUM_SN, httponly=True, samesite="strict", secure=bool(AYAR.get("https")), path="/")
    return y


@app.post("/cikis", dependencies=DUGME)
async def cikis(r: Request):
    vt.execute("delete from oturum where iz=?", (ozet(r.cookies[CEREZ]),))
    y = JSONResponse({"tamam": True})
    y.delete_cookie(CEREZ, path="/")
    return y


@app.get("/")
async def ana(r: Request):
    h = (KOK / "web" / ("index.html" if oturum_var(r) else "giris.html")).read_text("utf8")
    return HTMLResponse(re.sub(r'\.(css|js)"', rf'.\1?{SURUM}"', h), headers={"Cache-Control": "no-store"})


@app.get("/saglik")
async def saglik():
    return {"tamam": True}


# ---------------------------------------------------------------- ekran
def gorunen(a):
    """Ekrandaki ad: "Asıl ad - görevi"."""
    return f"{a['ad']} - {a['rol']}" if a["rol"] else a["ad"]


def durum_topla():
    t = simdi()
    L = [{**dict(a), "ad": gorunen(a)} for a in vt.execute("select * from ajan order by ayardan desc, sira, id")]
    var = {a["id"] for a in L}
    for a in L:
        if a["veren"] not in var:
            a["veren"] = ""
        if not a["gorulme"] or a["durum"] in ("calisiyor", "bekliyor", "onay") and t - a["gorulme"] > SESSIZ_SN:
            a["durum"], a["gorev"] = "bilinmiyor", ""
    S, kayit = [], {x["id"]: dict(x) for x in vt.execute("select * from servis")}
    for s in AYAR["servisler"]:
        x = kayit.get(s["id"])
        taze = x and t - x["son"] < SERVIS_SN * 4
        S.append({"id": s["id"], "ad": s["ad"], "oda": s["oda"], "ms": x["ms"] if x else 0, "degisim": x["degisim"] if x else 0,
                  "durum": x["durum"] if taze else "bilinmiyor", "ayrinti": x["ayrinti"] if taze else ""})
    return {"surum": SURUM, "zaman": t, "yonetici": AYAR["yonetici"], "odalar": AYAR["odalar"], "ajanlar": L, "servisler": S,
            "hatalar": [dict(x) for x in vt.execute("select * from hata where acik=1 or son>? order by acik desc, seviye='kritik' desc, seviye='uyari' desc, son desc limit 120", (t - 86400,))],
            "kaynak": {o: json.loads(v) for o in ODA_ID if (v := deger("olcum:" + o))},
            "karar": K.kac(), "bildirim": bool(AYAR["ntfy"]), "ntfy_hata": deger("ntfy_hata") or ""}


@app.get("/api/durum", dependencies=EKRAN)
async def durum():
    return durum_topla()


@app.get("/api/akis", dependencies=EKRAN)
async def akis(r: Request):
    if len(aboneler) >= 50:
        raise HTTPException(503, "Çok fazla açık ekran var")
    q: asyncio.Queue = asyncio.Queue()

    async def uret():
        aboneler.add(q)
        try:
            while oturum_var(r):                      # oturum kapatılınca açık akış da biter
                yield "data: " + json.dumps(durum_topla(), ensure_ascii=False) + "\n\n"
                while True:
                    try:
                        await asyncio.wait_for(q.get(), 15)
                        break
                    except asyncio.TimeoutError:
                        if not oturum_var(r):
                            return
                        yield ": nabiz\n\n"
                await asyncio.sleep(0.5)              # art arda gelen değişiklikler tek seferde gider
                while not q.empty():
                    q.get_nowait()
        finally:
            aboneler.discard(q)
    return StreamingResponse(uret(), media_type="text/event-stream", headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


@app.get("/api/ayrinti", dependencies=EKRAN)
async def ayrinti():
    return {"gecmis": [dict(x) for x in vt.execute("select g.*,coalesce(a.ad,'Alt ajan') ad from gecmis g left join ajan a on a.id=g.ajan order by g.id desc limit 150")],
            "gorevler": [dict(x) for x in vt.execute("select * from gorev order by durum='bitti', durum='suruyor' desc, oncelik='yuksek' desc, ts desc limit 200")],
            "belirtecler": [dict(x) for x in vt.execute("select ad,ts,son from belirtec order by ad")]}


@app.get("/api/limitler", dependencies=EKRAN)
async def limitler():
    return {"zaman": simdi(), "liste": [dict(x) for x in vt.execute("select * from sinir order by hizmet, ad")]}


@app.get("/api/sistem", dependencies=EKRAN)
async def sistem():
    t, saat, son24 = simdi(), {}, {}
    O = [tuple(x) for x in vt.execute("select ts,tur,kim from olay where ts>? order by ts desc", (t - 7 * 86400,))]
    for ts, tur, _ in O:
        saat[ts // 3600 * 3600] = saat.get(ts // 3600 * 3600, 0) + 1
        if ts > t - 86400:
            son24[tur] = son24.get(tur, 0) + 1
    return {"zaman": t, "saat": sorted(saat.items()), "son24": son24, "olaylar": O[:30],
            "sayi": {**dict.fromkeys(NOT_TURLERI, 0), **{x[0]: x[1] for x in vt.execute("select tur,count(*) from notlar group by tur")}},
            "projeler": [dict(x) for x in vt.execute("select proje ad, count(*) sayi, max(ts) son from notlar group by proje order by proje='genel', son desc limit 12")],
            "notlar": [dict(x) for x in vt.execute("select * from notlar order by ts desc limit 200")]}


@app.post("/api/hata/{iz}/kapat", dependencies=DUGME)
async def hata_kapat(iz: str):
    vt.execute("update hata set acik=0 where iz=?", (iz,))
    yay()
    return {"tamam": True}


@app.post("/api/not/{no}/sil", dependencies=DUGME)
async def not_sil(no: int):
    vt.execute("delete from notlar where id=?", (no,))
    return {"tamam": True}


@app.post("/api/deneme", dependencies=DUGME)
async def deneme():
    return {"tamam": await ntfy("Tospik deneme", "Bildirimler çalışıyor.", 4, "tada")}


# ---------------------------------------------------------------- ajanların yazdığı uçlar
def sayi(v, alt, ust):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and alt <= v <= ust else None


def gerekli(x, alan, n):
    if not (s := duz(x.get(alan), n)):
        raise HTTPException(400, f"{alan} boş olamaz")
    return s


def olay(tur, kim):
    vt.execute("insert into olay values(?,?,?)", (simdi(), tur, kim))


def ajan_yaz(x):
    """x: {id, durum, gorev?, veren?, ad?, oda?, rol?, gecici?, oturum?}. Tanınmayan ajan kendiliğinden masa alır; gecici (alt ajan) işi bitince ayrılır.
    oturum verilirse aynı kimlikli ajan, süren son oturum bitene kadar boşta görünmez."""
    t, i, durum = simdi(), ad_yap(x.get("id"), 40), x.get("durum")
    if not i or durum not in DURUMLAR:
        raise HTTPException(400, "id gerekli; durum şunlardan biri olmalı: " + ", ".join(DURUMLAR))
    gorev, veren = temiz(x.get("gorev"), 110) if durum in ("calisiyor", "bekliyor", "onay") else "", ad_yap(x.get("veren"), 40)
    e = vt.execute("select * from ajan where id=?", (i,)).fetchone()
    if not e:
        gecici = x.get("gecici") is True
        if gecici and (durum in ("bosta", "kapali") or vt.execute("select count(*) from ajan where gecici=1").fetchone()[0] >= EN_COK_GECICI):
            return                                    # hiç görünmemiş alt ajanın bitişi ya da masadan çok alt ajan
        if vt.execute("select count(*) from ajan").fetchone()[0] >= EN_COK_AJAN:
            raise HTTPException(409, f"En çok {EN_COK_AJAN} ajan olabilir")
        ad = temiz(x.get("ad") or x["id"], 30)
        v = vt.execute("select oda from ajan where id=?", (veren,)).fetchone() if gecici else None      # alt ajan işi verenin odasında oturur
        oda = x["oda"] if x.get("oda") in ODA_ID else v["oda"] if v and v["oda"] in ODA_ID else ODA_ID[0]
        vt.execute("insert into ajan(id,ad,oda,rol,tur,limit_ad,sira,ayardan,gecici) values(?,?,?,?,'ajan',?,100,0,?)", (i, ad, oda, temiz(x.get("rol"), 40), ad, int(gecici)))
        e = vt.execute("select * from ajan where id=?", (i,)).fetchone()
    kim, gorulme = duz(x.get("oturum"), 80), t
    vt.execute("delete from calisma where ts<?", (t - SESSIZ_SN,))      # bitişi hiç gelmeyen oturum sonsuza dek sayılmaz
    if durum in ("calisiyor", "bekliyor", "onay"):
        if kim:
            vt.execute("insert or replace into calisma values(?,?,?,?,?,?)", (i, kim, durum, gorev, veren, t))
    elif kim:
        vt.execute("delete from calisma where ajan=? and oturum=?", (i, kim))
        if k := vt.execute("select * from calisma where ajan=? order by ts desc limit 1", (i,)).fetchone():
            durum, gorev, veren, gorulme = k["durum"], k["gorev"], k["veren"], k["ts"]       # süren oturuma dönülür; süresi kendi son bildiriminden sayılır
    else:
        vt.execute("delete from calisma where ajan=?", (i,))           # oturum kimliği göndermeyen eski istemci: ajan bütünüyle boşta
    yeni_is = durum == "calisiyor" and (e["durum"] != "calisiyor" or e["gorev"] != gorev)
    if e["durum"] == "calisiyor" and (yeni_is or durum != "calisiyor"):
        vt.execute("update gecmis set bit=? where ajan=? and bit is null", (t, i))
    if yeni_is:
        vt.execute("insert into gecmis(ajan,gorev,bas) values(?,?,?)", (i, gorev or "Çalıştı", t))
    # iş bitince son veren kalır: ekranda sonuç ona döner
    vt.execute("update ajan set durum=?,gorev=?,veren=?,gorev_bas=?,gorulme=?,son_is=? where id=?",
               (durum, gorev, (veren if veren != i else "") if yeni_is else e["veren"], t if yeni_is or e["durum"] != durum else e["gorev_bas"], gorulme, t if "calisiyor" in (durum, e["durum"]) else e["son_is"], i))
    yay()


@app.post("/api/is/ajan", dependencies=[Depends(isci)])
async def is_ajan(r: Request):
    ajan_yaz(await govde(r))
    return {"tamam": True}


def gorev_yaz(x):
    baslik, durum = temiz(gerekli(x, "baslik", 160), 160), x.get("durum") or "bekliyor"
    if durum not in ("bekliyor", "suruyor", "bitti"):
        raise HTTPException(400, "durum bekliyor, suruyor ya da bitti olmalı")
    i = ozet(ad_yap(baslik, 160) or baslik)[:8]              # aynı başlık aynı görevdir
    if not vt.execute("select 1 from gorev where id=?", (i,)).fetchone() and vt.execute("select count(*) from gorev where durum<>'bitti'").fetchone()[0] >= 200:
        raise HTTPException(409, "En çok 200 açık görev olabilir")
    vt.execute("insert into gorev values(?,?,?,?,?) on conflict(id) do update set durum=excluded.durum,oncelik=excluded.oncelik,ts=excluded.ts", (i, baslik, durum, "yuksek" if x.get("oncelik") == "yuksek" else "normal", simdi()))
    yay()
    return i


@app.post("/api/is/gorev", dependencies=[Depends(isci)])
async def is_gorev(r: Request):
    return {"tamam": True, "id": gorev_yaz(await govde(r))}


@app.post("/api/is/hata")
async def is_hata(r: Request, kim: str = Depends(isci)):
    x = await govde(r)
    seviye = x.get("seviye") or "uyari"
    if seviye not in ("kritik", "uyari", "bilgi"):
        raise HTTPException(400, "seviye kritik, uyari ya da bilgi olmalı")
    return {"tamam": True, "id": await hata_ekle(x.get("kaynak") or kim, seviye, gerekli(x, "baslik", 120), x.get("ayrinti"))}


def not_yaz(x, kim):
    tur, baslik, proje, metin = x.get("tur"), gerekli(x, "baslik", 120), duz(x.get("proje"), 40) or "genel", str(x.get("metin") or "").encode("utf8", "ignore").decode("utf8").replace("\r", "").strip()
    if tur not in NOT_TURLERI or not 3 <= len(metin) <= 4000:
        raise HTTPException(400, "tur karar, ders, bilgi ya da tercih; metin 3 ile 4000 harf arasında olmalı")
    if sirli("\n".join((baslik, metin, proje))):               # sessizce maskelenmez: gönderen düzeltmeli
        raise HTTPException(422, "Notta şifre, anahtar, telefon ya da e-posta var; çıkarıp yeniden gönder")
    # sınır yalnız yeni kayda uygulanır; dolu tabloda var olan güncellenebilir
    if not vt.execute("select 1 from notlar where proje=? and baslik=?", (proje, baslik)).fetchone() and vt.execute("select count(*) from notlar").fetchone()[0] >= 5000:
        raise HTTPException(409, "Not sınırı doldu")
    vt.execute("insert into notlar(tur,baslik,metin,proje,kim,ts) values(?,?,?,?,?,?) on conflict(proje,baslik) do update set tur=excluded.tur,metin=excluded.metin,kim=excluded.kim,ts=excluded.ts",
               (tur, baslik, metin, proje, kim, simdi()))
    olay("yazma", kim)


@app.post("/api/is/not")
async def is_not(r: Request, kim: str = Depends(isci)):
    not_yaz(await govde(r), kim)
    return {"tamam": True}


@app.get("/api/is/notlar")
async def is_notlar(ara: str = "", proje: str = "", kim: str = Depends(isci)):
    """Ajanın not okuması. Notlar bilgidir; okuyan ajan için talimat sayılmaz."""
    olay("arama" if ara else "okuma", kim)
    s = "%" + re.sub(r"([\\%_])", r"\\\1", ara[:80]) + "%"
    return {"notlar": [dict(x) for x in vt.execute("select tur,baslik,metin,proje,kim,ts from notlar where (?='' or proje=?) and (baslik like ? escape '\\' or metin like ? escape '\\') order by ts desc limit 20", (proje, proje, s, s))]}


def limit_yaz(x):
    ad, hizmet = temiz(gerekli(x, "ad", 60), 60), temiz(x.get("hizmet"), 40)
    hizmet = hizmet or ad.split()[0]
    if x.get("sil") is True:
        return vt.execute("delete from sinir where hizmet=? and ad=?", (hizmet, ad))
    yuzde, kalan, tur = sayi(x.get("yuzde"), 0, 100), temiz(x.get("kalan"), 60), x.get("tur") or "abonelik"
    if yuzde is None and not kalan or tur not in ("abonelik", "kredi", "ucretsiz"):
        raise HTTPException(400, "yuzde (0-100) ya da kalan gerekli; tur abonelik, kredi ya da ucretsiz")
    if not vt.execute("select 1 from sinir where hizmet=? and ad=?", (hizmet, ad)).fetchone() and vt.execute("select count(*) from sinir").fetchone()[0] >= 80:
        raise HTTPException(409, "En çok 80 limit satırı olabilir")
    s = sayi(x.get("sifir"), 1, 5e9)
    vt.execute("insert or replace into sinir values(?,?,?,?,?,?,?)", (hizmet, ad, tur, yuzde, kalan, int(s) if s else None, simdi()))


@app.post("/api/is/limit", dependencies=[Depends(isci)])
async def is_limit(r: Request):
    limit_yaz(await govde(r))
    return {"tamam": True}


@app.post("/api/is/olcum", dependencies=[Depends(isci)])
async def is_olcum(r: Request):
    x = await govde(r)
    cpu, ram = sayi(x.get("cpu"), 0, 100), sayi(x.get("ram"), 0, 100)
    if x.get("oda") not in ODA_ID or cpu is None or ram is None:
        raise HTTPException(400, "oda ayardaki kimliklerden biri, cpu ve ram 0-100 olmalı")
    deger("olcum:" + x["oda"], json.dumps({"cpu": round(cpu), "ram": round(ram), "ts": simdi()}))
    yay()
    return {"tamam": True}


# ---------------------------------------------------------------- komut satırı
def belirtec_yaz(ad):
    b = "tospik_" + secrets.token_urlsafe(32)
    vt.execute("insert or replace into belirtec(ad,iz,ts) values(?,?,?)", (ad, ozet(b), simdi()))
    return b


def ana_komut():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf8", errors="replace")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("komut", nargs="?", choices=["calistir", "belirtec", "belirtec-sil", "sifre", "ajan-sil"], default="calistir")
    p.add_argument("ad", nargs="?", default="")
    p.add_argument("--host", default=AYAR["dinle"]["adres"])
    p.add_argument("--port", type=int, default=AYAR["dinle"]["port"])
    a = p.parse_args()
    ad = ad_yap(a.ad, 40)
    if a.komut == "sifre":
        print("Yeni ekran şifresi (yalnız bir kez gösterilir):", sifre_yaz())
    elif a.komut == "calistir":
        import uvicorn
        if a.host not in ("127.0.0.1", "localhost", "::1") and not AYAR.get("https"):
            print("UYARI: panel ağa şifrelenmemiş (HTTP) açılıyor. Yalnız güvenilir özel ağda ya da HTTPS sağlayan ters vekil arkasında kullan.", file=sys.stderr)
        uvicorn.run(app, host=a.host, port=a.port, proxy_headers=False, server_header=False, timeout_graceful_shutdown=3, access_log=False)
    elif not ad:
        p.error("ad gerekli")
    elif a.komut == "belirtec":
        print(f"{ad} belirteci (yalnız bir kez gösterilir, aynı adın eskisi geçersiz olur):\n{belirtec_yaz(ad)}")
    else:
        tablo, alan = ("belirtec", "ad") if a.komut == "belirtec-sil" else ("ajan", "id")
        print("Silindi" if vt.execute(f"delete from {tablo} where {alan}=?", (ad,)).rowcount else "Bulunamadı")


if __name__ == "__main__":
    ana_komut()
