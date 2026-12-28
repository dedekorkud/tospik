/* Görünüm: sistem (kayıt yok), açık ya da koyu. Sayfa çizilmeden önce çalışır; seçim yalnız bu cihazda durur. */
const TEMA_RENK = { acik: "#ffffff", koyu: "#1a1d1f" };
function temaOku() { try { const t = localStorage.getItem("tema"); return t === "acik" || t === "koyu" ? t : ""; } catch { return ""; } }
function temaUygula() {
  const t = temaOku(), koyu = t ? t === "koyu" : matchMedia("(prefers-color-scheme:dark)").matches;
  if (t) document.documentElement.dataset.tema = t; else delete document.documentElement.dataset.tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", TEMA_RENK[koyu ? "koyu" : "acik"]);
}
function temaYaz(t) { try { if (t) localStorage.setItem("tema", t); else localStorage.removeItem("tema"); } catch { } temaUygula(); }
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", temaUygula);
temaUygula();
