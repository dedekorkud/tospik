"""Metin süzgeçleri: anahtar, şifre ve kişisel bilgi panele yazılmasın diye."""
import re

SIR = re.compile(r"(?i)bearer\s+\S{8,}|(?:api[_-]?key|token|password|parola|sifre|şifre|belirte[cç]|secret)\w*[\"']?\s*[=:]\s*\S+"
                 r"|\b(?:sk|pk|ghp|gho|xox[bp]|AIza|tk)[-_]?[A-Za-z0-9_-]{16,}|\btospik_[\w-]{20,}|\bAKIA[0-9A-Z]{16}\b|\bgithub_pat_\w{20,}|\beyJ[\w.-]{20,}|-----BEGIN|(?<!\d)(?:\d[ -]?){15}\d(?!\d)")
# "şifre Abc123" gibi eşittirsiz yazımlar
SOZDE_SIR = re.compile(r"(?i)\b(?:şifre|sifre|parola|password|token|belirte[cç])\w*\W+(?=\S*\d)(?=\S*[a-z])\S{6,}")
# telefon, e-posta, IBAN
KISISEL = re.compile(r"(?<![\d.])\+\d{1,3}[\s(.]*\d{2,4}[\s).\-]*\d{3}[\s.\-]*\d{2}[\s.\-]*\d{2}(?!\d)|(?<!\d)0[\s(.]*[2-5]\d{2}[\s).\-]*\d{3}[\s.\-]*\d{2}[\s.\-]*\d{2}(?!\d)"
                     r"|[^\s@]+@[^\s@]+\.\w+|\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,}\b")


def duz(s, n=200):
    """Tek satır, sınırlı uzunluk, geçerli UTF-8."""
    s = str("" if s is None else s).encode("utf8", "ignore").decode("utf8").replace("\0", "")
    return re.sub(r"\s+", " ", s).strip()[:n]


def temiz(s, n=200):
    """Ekrana yazılacak kısa metin: sır ve kişisel bilgi maskelenir. Kesmeden önce süzülür ki yarım kalan sır kaçmasın."""
    s = duz(s, 4000)
    for k in (SIR, SOZDE_SIR, KISISEL):
        s = k.sub("***", s)
    return s[:n]


def sirli(s):
    return bool(SIR.search(s) or SOZDE_SIR.search(s) or KISISEL.search(s))


def ad_yap(s, n=48):
    s = str(s or "").translate(str.maketrans("çğıöşüÇĞİIÖŞÜâîû", "cgiosucgiiosuaiu")).lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:n].strip("-")


def kisalt(s, n):
    s = str(s).strip()
    return s if len(s) <= n else s[:n - 1].rstrip() + "…"
