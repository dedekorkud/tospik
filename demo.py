"""Uydurma verilerle deneme: python sunucu.py demo [--port 8098]

Geçici klasörde çalışır, hiçbir adrese istek göndermez, kapanınca verisi silinir.
"""
import argparse
import asyncio
import json
import os
import random
import shutil
import sys
import tempfile
from datetime import timedelta
from pathlib import Path

SIFRE = "tospik-demo"
DK, SAAT, GUN = 60, 3600, 86400
AYAR = {
    "yonetici": "claude",
    "odalar": [{"id": "ana", "ad": "Ana bilgisayar"}, {"id": "gpu", "ad": "GPU makinesi"}, {"id": "bulut", "ad": "Bulut"}, {"id": "sunucu", "ad": "Sunucu"}, {"id": "dizustu", "ad": "Dizüstü"}],
    "ajanlar": [
        {"id": "claude", "ad": "Claude Code", "oda": "ana", "rol": "Yönetici", "limit": "Claude"},
        {"id": "codex", "ad": "Codex", "oda": "ana", "rol": "Kod İnceleme"},
        {"id": "copilot", "ad": "Copilot", "oda": "ana", "rol": "Hızlı Destek"},
        {"id": "belgeci", "ad": "Belge ajanı", "oda": "ana", "rol": "Yazım"},
        {"id": "yerel", "ad": "Yerel model", "oda": "gpu", "rol": "Özet ve Taslak", "tur": "model"},
        {"id": "gorsel", "ad": "Görsel üretici", "oda": "gpu", "rol": "Kapak", "tur": "model"},
        {"id": "ses", "ad": "Ses yazıcı", "oda": "gpu", "rol": "Döküm", "tur": "model"},
        {"id": "gemini", "ad": "Gemini", "oda": "bulut", "rol": "Görsel ve Belge"},
        {"id": "perplexity", "ad": "Perplexity", "oda": "bulut", "rol": "Kaynak Arama"},
        {"id": "hermes", "ad": "Hermes", "oda": "sunucu", "rol": "Araştırma"},
        {"id": "gececi", "ad": "Gece bakıcısı", "oda": "sunucu", "rol": "Yedekleme"},
        {"id": "gozcu", "ad": "Test ajanı", "oda": "dizustu", "rol": "Arayüz"},
    ],
    "servisler": [
        {"id": "git", "ad": "Git sunucusu", "oda": "sunucu", "url": "http://192.0.2.10/"},
        {"id": "yedek", "ad": "Yedekleme", "oda": "sunucu", "url": "http://192.0.2.11/"},
        {"id": "model-api", "ad": "Model API", "oda": "gpu", "url": "http://192.0.2.12/"},
        {"id": "arama", "ad": "Web araması", "oda": "bulut", "url": "http://192.0.2.13/"},
    ],
}
ISLER = {
    "claude": ["Web sitesi: ödeme sayfasını düzenliyor", "Mobil uygulama: sürüm planı"], "codex": ["Web sitesi: ödeme kodunu inceliyor", "Veri hattı: kök neden arıyor"],
    "copilot": ["Mobil uygulama: küçük düzeltme"], "belgeci": ["Kurulum belgesini yeniliyor", "Değişiklik günlüğü"], "yerel": ["Günlük özeti çıkarıyor"], "gorsel": ["Kapak görseli üretiyor"],
    "ses": ["Toplantı kaydını yazıya çeviriyor"], "gemini": ["Uzun belgeyi okuyor", "Ekran görüntüsünü inceliyor"], "perplexity": ["Kütüphane sürümlerini araştırıyor"],
    "hermes": ["Haftalık rapor taslağı"], "gececi": ["Yedeği doğruluyor"], "gozcu": ["Telefon görünümünü deniyor"],
}


def doldur(S):
    t, vt = S.simdi(), S.vt
    for i, durum, gorev, veren, once in (("claude", "calisiyor", 0, "", 14), ("codex", "calisiyor", 0, "claude", 6), ("perplexity", "calisiyor", 0, "claude", 3), ("gorsel", "calisiyor", 0, "claude", 9),
                                         ("hermes", "calisiyor", 0, "", 22), ("copilot", "onay", 0, "claude", 4), ("gemini", "bosta", 0, "claude", 5), ("belgeci", "bosta", 0, "claude", 47),
                                         ("yerel", "bosta", 0, "codex", 130), ("ses", "bosta", 0, "", 600), ("gececi", "bosta", 0, "", 420), ("gozcu", "kapali", 0, "", 90)):
        is_ = ISLER[i][gorev] if durum in ("calisiyor", "onay") else ""
        vt.execute("update ajan set durum=?,gorev=?,veren=?,gorev_bas=?,gorulme=?,son_is=? where id=?", (durum, is_, veren, t - once * DK, t, t - once * DK, i))
        if durum == "calisiyor":
            vt.execute("insert into gecmis(ajan,gorev,bas) values(?,?,?)", (i, is_, t - once * DK))
    for n, i in enumerate(["gemini", "belgeci", "codex", "claude", "yerel", "gozcu", "gececi", "ses", "perplexity", "claude"]):
        b = t - (n * 41 + 5) * DK
        vt.execute("insert into gecmis(ajan,gorev,bas,bit) values(?,?,?,?)", (i, ISLER[i][-1], b - (4 + n * 3) * DK, b))
    for b, d, o in (("Ödeme sayfasının telefon görünümü", "suruyor", "yuksek"), ("Veri hattında boş satır hatası", "suruyor", "normal"), ("Kurulum belgesine Docker bölümü", "bekliyor", "normal"),
                    ("Eski sürümlerin temizliği", "bekliyor", "normal"), ("Erişilebilirlik denetimi", "bekliyor", "yuksek"), ("Test süresini kısaltma", "bitti", "normal")):
        S.gorev_yaz({"baslik": b, "durum": d, "oncelik": o})
    N = [("Web sitesi", "karar", "Ödeme adımı tek sayfada", "Üç adımlı akışta yarıda bırakma fazlaydı; tek sayfa seçildi."), ("Web sitesi", "ders", "Önbellek sürüm değişince temizlenir", "Dosya adına sürüm eklenmezse eski sayfa kalıyor."),
         ("Web sitesi", "bilgi", "Yayın saati", "Yayın hafta içi sabah yapılır, cuma öğleden sonra yapılmaz."), ("Mobil uygulama", "karar", "En düşük sürüm yükseltildi", "Eski sürüm kullanım payı yüzde birin altında."),
         ("Mobil uygulama", "ders", "Bildirim izni ilk açılışta istenmez", "İlk iş bitince istenince kabul oranı arttı."), ("Veri hattı", "ders", "Saat dilimi UTC saklanır", "Yerel saatle saklanan kayıtlar yaz saatinde ikiye katlanıyordu."),
         ("Veri hattı", "karar", "Günlük yerine saatlik aktarım", "Rapor gecikmesi bir saate indi."), ("genel", "tercih", "Kısa rapor", "Raporda ne yapıldı, ne denendi, ne eksik; üç başlık yeter."), ("genel", "tercih", "Önce test", "Hata düzeltmesinde önce hatayı gösteren test yazılır."),
         ("Oyun denemesi", "bilgi", "Hedef kare hızı", "Orta seviye telefonda saniyede 60 kare.")]
    for n, (proje, tur, baslik, metin) in enumerate(N):
        S.not_yaz({"proje": proje, "tur": tur, "baslik": baslik, "metin": metin}, ["claude", "codex", "hermes"][n % 3])
        vt.execute("update notlar set ts=? where baslik=?", (t - n * 9 * SAAT, baslik))
    vt.execute("delete from olay")
    r = random.Random(4)
    for _ in range(160):
        vt.execute("insert into olay values(?,?,?)", (t - r.randrange(300, 7 * GUN), r.choice(["okuma", "okuma", "arama", "arama", "arama", "yazma"]), r.choice(["claude", "claude", "codex", "hermes", "gemini"])))
    for ad, tur, yuzde, kalan, sifir in (("Claude 5 saatlik", "abonelik", 42, "", 2 * SAAT), ("Claude haftalık", "abonelik", 67, "", 3 * GUN), ("Codex 5 saatlik", "abonelik", 18, "", 4 * SAAT), ("Codex haftalık", "abonelik", 84, "", 2 * GUN),
                                         ("Copilot aylık", "abonelik", 31, "", 12 * GUN), ("Gemini günlük", "ucretsiz", 55, "", 9 * SAAT), ("Perplexity günlük", "ucretsiz", 12, "", 9 * SAAT), ("GPU kiralama kredisi", "kredi", None, "18,40 $ kaldı", 0)):
        S.limit_yaz({"ad": ad, "tur": tur, "yuzde": yuzde, "kalan": kalan, "sifir": t + sifir if sifir else None})
    bugun = S.karar.is_gunu()
    for i, proje, soru, neden, kanit, etki, son, once in (("d1", "Web sitesi", "Yeni ödeme sayfası bugün yayına girsin mi?", "Hazır sürüm bekliyor, eski sayfa açık kalıyor.", "https://example.com/onizleme", "yayin", 0, 1),
                                                       ("d2", "Mobil uygulama", "En düşük işletim sistemi sürümü yükseltilsin mi?", "Sürüm planı bu karar olmadan başlamıyor.", "docs/surum-plani.md", "engel", None, 3),
                                                       ("d3", "Veri hattı", "Saatlik aktarım için büyük makineye geçilsin mi?", "Gece aktarımı uzuyor, sabah raporu gecikiyor.", "Son 7 günün süre tablosu", "para", 5, 2),
                                                       ("d4", "Oyun denemesi", "Kontrol tuşları solak düzende de olsun mu?", "Deneme ekibi iki ayrı görüş bildirdi.", "Deneme notları", "normal", None, 6)):
        vt.execute("insert into karar values(?,?,?,?,?,?,?,?,'','acik','','','','')", (i, proje, soru, neden, kanit, etki, "" if son is None else (bugun + timedelta(son)).isoformat(), (bugun - timedelta(once)).isoformat()))
    for kaynak, seviye, baslik, ayrinti, once, acik in (("Test ajanı", "uyari", "Test ajanı cevap vermiyor", "Dizüstü kapalı olabilir", 90, 1), ("Veri hattı", "bilgi", "Aktarım ikinci denemede tamamlandı", "İlk deneme zaman aşımına uğradı", 150, 1), ("Yedekleme", "kritik", "Yedek alınamadı", "Disk doluydu, yer açıldı", 700, 0)):
        vt.execute("insert into hata values(?,?,?,?,?,?,?,1,?,0)", (S.ozet(baslik)[:16], kaynak, seviye, baslik, ayrinti, t - once * DK, t - once * DK, acik))
    canlandir(S)


def canlandir(S):
    """Servis ve ölçüm satırlarını taze tutar."""
    t = S.simdi()
    for s in S.AYAR["servisler"]:
        S.vt.execute("insert or replace into servis values(?,'calisiyor',?,?,?,0,'HTTP 200')", (s["id"], random.randint(12, 90), t, t - 5 * GUN))
    for oda, cpu, ram in (("ana", 34, 61), ("gpu", 78, 70), ("sunucu", 12, 48)):
        S.deger("olcum:" + oda, json.dumps({"cpu": cpu + random.randint(-6, 6), "ram": ram, "ts": t}))


async def devir(S):
    """Arada bir iş biter, başka bir ajan şeften iş alır; alt ajan gelir gider."""
    n = 0
    acik = ["codex", "perplexity", "gorsel"]
    while True:
        await asyncio.sleep(random.uniform(9, 15))
        canlandir(S)
        n += 1
        if n % 6 in (2, 5):
            S.ajan_yaz({"id": "alt-demo", "ad": "Alt ajan", "rol": "Kod tarama", "durum": "calisiyor" if n % 6 == 2 else "bosta", "gorev": "Verilen iş", "veren": "claude", "gecici": True})
        if len(acik) > 2:
            S.ajan_yaz({"id": acik.pop(0), "durum": "bosta"})
        else:
            i = random.choice([x for x in ISLER if x not in acik and x not in ("claude", "hermes", "copilot", "gozcu")])
            acik.append(i)
            S.ajan_yaz({"id": i, "durum": "calisiyor", "gorev": random.choice(ISLER[i]), "veren": random.choice(["claude", "claude", "codex"])})
        S.vt.execute("update ajan set gorulme=?", (S.simdi(),))
        S.yay()


def calistir(arg):
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf8", errors="replace")
    p = argparse.ArgumentParser(prog="sunucu.py demo")
    p.add_argument("--port", type=int, default=8090)
    a = p.parse_args(arg)
    klasor = Path(tempfile.mkdtemp(prefix="tospik-demo-"))
    (klasor / "ayar.json").write_text(json.dumps(AYAR, ensure_ascii=False), "utf8")
    os.environ["TOSPIK_VERI"] = str(klasor)
    import sunucu as S
    import uvicorn
    S.sifre_koy(SIFRE, os.urandom(16))
    doldur(S)
    S.EK_DONGULER.append(lambda: devir(S))
    print(f"\nDemo: http://127.0.0.1:{a.port}   şifre: {SIFRE}\nVeriler uydurmadır, kapatınca silinir.\n", flush=True)
    try:
        uvicorn.run(S.app, host="127.0.0.1", port=a.port, access_log=False, server_header=False, timeout_graceful_shutdown=2)
    finally:
        S.vt.close()
        shutil.rmtree(klasor, ignore_errors=True)
