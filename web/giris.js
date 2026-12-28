"use strict";
document.querySelector("#form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const f = ev.target, b = f.querySelector("button"), s = document.querySelector("#sonuc"); b.disabled = true; s.textContent = "";
  try {
    const r = await fetch("/giris", { method: "POST", headers: { "X-Tospik": "1", "Content-Type": "application/json" }, body: JSON.stringify({ sifre: f.sifre.value }) });
    if (r.ok) return location.reload();
    const j = await r.json().catch(() => ({})); s.textContent = typeof j.detail === "string" ? j.detail : "Giriş yapılamadı";
  } catch { s.textContent = "Sunucuya ulaşılamıyor"; }
  b.disabled = false; f.sifre.select();
});
