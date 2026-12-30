#!/usr/bin/env python3
"""Tospik'e durum bildiren komut. Bağımlılığı yoktur, tek başına kopyalanabilir.

    bildir.py durum claude calisiyor "Test yazıyor" --veren codex
    bildir.py durum claude calisiyor --proje         görev adı olarak yalnız klasör adını yazar
    bildir.py durum claude bosta
    bildir.py altajan calisiyor --veren claude       Claude Code SubagentStart/SubagentStop kancası: kimlik ve tür stdin'den okunur
    bildir.py gorev "Belgeleri güncelle" --durum suruyor --oncelik yuksek
    bildir.py hata "Yedek alınamadı" --seviye kritik --ayrinti "Disk dolu"
    bildir.py not ders "Önbellek" "Sürüm değişince temizlenir" --proje web-sitesi
    bildir.py notlar --ara önbellek
    bildir.py limit "Claude 5 saatlik" 42 --sifir +3s
    bildir.py olcum ana 35 60
    bildir.py bekle web-sitesi "Yeni tasarım yayına girsin mi?" --neden "Yayın bekliyor" --kanit https://example.com --etki yayin --son 2030-01-31
    bildir.py kararlar
    bildir.py bitti <karar kimliği>

Adres ve belirteç: TOSPIK_ADRES ve TOSPIK_BELIRTEC ortam değişkenleri ya da ~/.tospik.json {"adres": "...", "belirtec": "..."}
--sessiz: hiçbir şey yazmaz, hata olsa da 0 döner (kancalar için).
--kanca: yalnız "durum" ile. stdin'deki kanca verisinden oturum kimliği (session_id) okunup gönderilir: aynı ajan adıyla açık
iki pencereden biri bitince ajan boşta görünmez. Bu bayrak yoksa stdin'e dokunulmaz (betik döngüsünün girdisi yutulmaz).
"""
import argparse
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path


class Yonlendirme(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):
        return None                      # belirteç başka adrese taşınmasın


def ayar():
    try:
        d = json.loads((Path.home() / ".tospik.json").read_text("utf-8-sig"))
    except (OSError, ValueError):
        d = {}
    return (os.environ.get("TOSPIK_ADRES") or d.get("adres") or "http://127.0.0.1:8090").rstrip("/"), os.environ.get("TOSPIK_BELIRTEC") or d.get("belirtec") or ""


def istek(yol, veri=None, sure=4):
    """veri varsa POST, yoksa GET. Hata RuntimeError olarak döner."""
    adres, belirtec = ayar()
    if not belirtec:
        raise RuntimeError("Belirteç yok: TOSPIK_BELIRTEC tanımla ya da ~/.tospik.json yaz")
    r = urllib.request.Request(adres + yol, None if veri is None else json.dumps(veri).encode(), {"Authorization": "Bearer " + belirtec, "Content-Type": "application/json"})
    try:
        with urllib.request.build_opener(Yonlendirme).open(r, timeout=sure) as c:
            return json.load(c)
    except urllib.error.HTTPError as e:
        try:
            m = json.load(e).get("detail")
        except (ValueError, AttributeError):
            m = ""
        raise RuntimeError(m or f"HTTP {e.code}") from None
    except (OSError, ValueError) as e:
        raise RuntimeError(f"Tospik'e ulaşılamadı: {e}") from None


def zaman(s):
    """+90d (dakika), +3s (saat), +2g (gün), 2030-01-31T09:00 ya da unix saniyesi"""
    if m := re.fullmatch(r"\+(\d+)([dsg])", s):
        return int(time.time()) + int(m[1]) * {"d": 60, "s": 3600, "g": 86400}[m[2]]
    try:
        return int(s) if s.isdigit() else int(datetime.fromisoformat(s).timestamp())
    except (ValueError, OverflowError, OSError):
        raise argparse.ArgumentTypeError("+90d (dakika), +3s (saat), +2g (gün) ya da 2030-01-31T09:00 yaz")


def komutlar():
    ortak = argparse.ArgumentParser(add_help=False)
    ortak.add_argument("--sessiz", action="store_true")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    k = p.add_subparsers(dest="komut", required=True)
    ek = lambda ad: k.add_parser(ad, parents=[ortak])
    a = ek("durum"); a.add_argument("ajan"); a.add_argument("durum", choices=["calisiyor", "bekliyor", "onay", "bosta", "kapali"]); a.add_argument("gorev", nargs="?", default="")
    a.add_argument("--veren", default=""); a.add_argument("--ad"); a.add_argument("--oda"); a.add_argument("--rol"); a.add_argument("--proje", action="store_true"); a.add_argument("--kanca", action="store_true")
    a = ek("altajan"); a.add_argument("durum", choices=["calisiyor", "bosta"]); a.add_argument("--veren", default=""); a.add_argument("--oda")
    a = ek("gorev"); a.add_argument("baslik"); a.add_argument("--durum", choices=["bekliyor", "suruyor", "bitti"], default="bekliyor"); a.add_argument("--oncelik", choices=["normal", "yuksek"], default="normal")
    a = ek("hata"); a.add_argument("baslik"); a.add_argument("--seviye", choices=["kritik", "uyari", "bilgi"], default="uyari"); a.add_argument("--ayrinti", default=""); a.add_argument("--kaynak", default="")
    a = ek("not"); a.add_argument("tur", choices=["karar", "ders", "bilgi", "tercih"]); a.add_argument("baslik"); a.add_argument("metin"); a.add_argument("--proje", default="genel")
    a = ek("notlar"); a.add_argument("--ara", default=""); a.add_argument("--proje", default="")
    a = ek("limit"); a.add_argument("ad"); a.add_argument("yuzde", nargs="?", type=float); a.add_argument("--hizmet", default=""); a.add_argument("--kalan", default=""); a.add_argument("--sifir", type=zaman)
    a.add_argument("--tur", choices=["abonelik", "kredi", "ucretsiz"], default="abonelik"); a.add_argument("--sil", action="store_true")
    a = ek("olcum"); a.add_argument("oda"); a.add_argument("cpu", type=float); a.add_argument("ram", type=float)
    a = ek("bekle"); a.add_argument("proje"); a.add_argument("soru"); a.add_argument("--neden", required=True); a.add_argument("--kanit", required=True); a.add_argument("--etki", choices=["engel", "para", "yayin", "normal"], default="normal"); a.add_argument("--son", default="")
    a = ek("kararlar"); a.add_argument("--proje", default="")
    a = ek("bitti"); a.add_argument("id")
    return p


def oturum_kimligi(sure=2):
    """Kanca verisindeki session_id; yoksa boş. stdin kapanmazsa en çok `sure` saniye beklenir."""
    ham = []
    try:
        if sys.stdin.isatty():
            return ""
    except (AttributeError, ValueError, OSError):
        pass

    def oku():
        try:
            b = sys.stdin.buffer
            ham.append(getattr(b, "raw", b).read())      # ham akış: süre dolarsa çıkışta tampon kilidine takılmaz
        except (AttributeError, ValueError, OSError):
            pass
    t = threading.Thread(target=oku, daemon=True)
    t.start()
    t.join(sure)
    try:
        return str(json.loads(ham[0]).get("session_id") or "")
    except (IndexError, ValueError, TypeError, AttributeError, RecursionError):
        return ""


def calistir(a):
    x = {k: v for k, v in vars(a).items() if k not in ("komut", "sessiz", "kanca") and v is not None}
    if a.komut == "durum":
        if x.pop("proje"):
            x["gorev"] = Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()).name
        x["id"] = x.pop("ajan")
        if a.kanca and (kim := oturum_kimligi()):
            x["oturum"] = kim
        return istek("/api/is/ajan", x)
    if a.komut == "altajan":
        try:
            k = json.loads(sys.stdin.buffer.read())
            kimlik, tur = str(k["agent_id"]), str(k.get("agent_type") or "").split(":")[-1]
        except (ValueError, KeyError, TypeError, AttributeError):
            raise RuntimeError("stdin'de agent_id içeren kanca verisi bekleniyor") from None
        if not tur:
            return {}                    # Claude Code'un kendi iç ajanları gösterilmez
        return istek("/api/is/ajan", {**x, "id": "alt-" + kimlik, "ad": "Alt ajan", "rol": tur, "gorev": "Verilen iş", "gecici": True})      # görev metni gönderilmez
    if a.komut == "notlar":
        L = istek("/api/is/notlar?" + urllib.parse.urlencode({"ara": a.ara, "proje": a.proje}))["notlar"]
        return "\n\n".join(f"[{n['tur']}] {n['proje']}: {n['baslik']}\n{n['metin']}" for n in L) or "Not yok"
    if a.komut in ("bekle", "bitti", "kararlar"):
        r = istek("/api/is/karar", {"islem": {"bekle": "ekle", "bitti": "bitir", "kararlar": "liste"}[a.komut], **x})
        return r if a.komut != "kararlar" else "\n".join([f"{n['id']}  açık    {n['proje']}: {n['soru']}" for n in r["acik"]] + [f"{n['id']}  kapandı {n['proje']}: {n['soru']}" for n in r["biten"]]) or "Karar yok"
    return istek("/api/is/" + a.komut, x)


def ana():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf8", errors="replace")
    a = komutlar().parse_args()
    try:
        r = calistir(a)
    except RuntimeError as e:
        if a.sessiz:
            return 0
        print(e, file=sys.stderr)
        return 1
    if not a.sessiz:
        print(r if isinstance(r, str) else "Tamam" + (f": {r['id']}" if r.get("id") else ""))
    return 0


if __name__ == "__main__":
    sys.exit(ana())
