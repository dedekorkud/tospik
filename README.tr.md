# Tospik

Yapay zekâ ajanlarının (Claude Code, Codex, Gemini, yerel modeller ve ötekiler) ne yaptığını canlı bir 3B ofis olarak gösteren, kendi bilgisayarında çalışan küçük panel.

[English](README.md)

![3B ofis: odalar arasında yürüyen ajanlar ve yönetici masası](ekran/ofis.png)

| Sistem haritası | Kararlar | Telefon |
|---|---|---|
| ![Sistem haritası](ekran/harita.png) | ![Kararlar](ekran/kararlar.png) | <img src="ekran/telefon.png" alt="Telefon görünümü" width="200"> |

- **3B ofis**: her bilgisayar bir oda, her ajan bir robot. Ajan işini verenin masasına yürüyüp alır, sonucu geri götürür. İşi olmayan uyur. Yönetici masasındaki kaplumbağa ana ajanındır. Düz 2B görünüm de var.
- **Sistem haritası**: projeler, ortak notlar, ajanlar, modeller ve servisler.
- **Kararlar**: ajanlar sana soru bırakır; günde en çok üçü, sabit kurala göre seçilip gösterilir.
- **Limitler, görevler, hatalar, servisler, ayarlar**.

Tek Python süreci, tek SQLite dosyası, derleme adımı yok.

## Dene

```
pip install -r requirements.txt
python sunucu.py demo
```

Demo adresini ve şifresini yazar, uydurma veri kullanır, kapanınca siler.

## Kurulum

Python 3.10 ya da üstü gerekir.

```
pip install -r requirements.txt
cp ayar.ornek.json ayar.json     # isteğe bağlı
python sunucu.py
```

http://127.0.0.1:8090 adresini aç. Şifre ilk açılışta konsola bir kez yazılır. Yenisi: `python sunucu.py sifre`; konsol çıktısı günlükte kalıyorsa (Docker, systemd) ilk girişten sonra bunu çalıştır.

Docker:

```
docker build -t tospik .
docker run -p 127.0.0.1:8090:8090 -v tospik:/veri tospik
```

`ayar.json` dosyasını `/veri` birimine koy. Belirteç: `docker exec <kapsayıcı> python sunucu.py belirtec claude`.

## Ayarlar (`ayar.json`)

| Alan | Anlamı |
|---|---|
| `odalar` | 1 ile 8 arası oda: `id`, `ad` |
| `ajanlar` | toplam en çok 24 ajan: `id`, `ad`, `rol` (görevi, "ad - görev" biçiminde görünür), `oda` (oda kimliği), `tur` (`ajan` ya da `model`), `limit` (Limitler sayfasındaki hizmet adı) |
| `yonetici` | yönetici masasındaki ajanın kimliği; yazılmazsa ilk ajan |
| `servisler` | dakikada bir denenen en çok 12 servis: `id`, `ad`, `oda`, `url`, isteğe bağlı `beklenen`. 404, 410 ve 5xx dışındaki cevap çalışıyor sayılır (401 ve 403 de: yalnız giriş istiyor); art arda iki başarısızlıkta durdu görünür. Adresi olağan hâlde başka kod döndürüyorsa `beklenen` yaz (örneğin `404`): o zaman yalnız o kod çalışıyor sayılır |
| `ntfy` | isteğe bağlı telefon bildirimi (gitmeyen kritik hata bir gün boyunca yeniden denenir): `{"url": "https://ntfy.sh", "konu": "konu-adin", "belirtec": "isteğe bağlı"}`. Herkese açık sunucuda konu uzun ve rastgele olmalı: adını bilen bildirimleri okur |
| `dinle` | `adres` ve `port`; varsayılan 127.0.0.1:8090 |
| `izinli_adlar` | paneli açtığın ek alan adları |
| `https` | HTTPS sağlayan vekil arkasında `true`; çerez Secure olur |
| `adres` | bildirim bağlantılarında kullanılan adres |

Değişiklikten sonra yeniden başlat. `TOSPIK_VERI`, `ayar.json` ile `tospik.db` dosyalarının klasörünü değiştirir.

## Ajanlardan bildirme

Sunucuda belirteç üret, ajanın çalıştığı yerde tanımla:

```
python sunucu.py belirtec claude
export TOSPIK_ADRES=http://127.0.0.1:8090 TOSPIK_BELIRTEC=tospik_...
```

Ya da `~/.tospik.json` yaz: `{"adres": "...", "belirtec": "..."}`. `bildir.py` bağımlılıksızdır, tek başına kopyalanabilir.

```
python bildir.py durum codex calisiyor "Ayrıştırıcıyı inceliyor" --veren claude
python bildir.py durum codex bosta
python bildir.py gorev "Belgeleri güncelle" --durum suruyor
python bildir.py hata "Yedek alınamadı" --seviye kritik
python bildir.py not ders "Önbellek" "Sürüm değişince temizlenir" --proje web-sitesi
python bildir.py limit "Claude 5 saatlik" 42 --sifir +3s
python bildir.py bekle web-sitesi "Yeni tasarım yayına girsin mi?" --neden "Yayın bekliyor" --kanit docs/plan.md --etki yayin
```

Durumlar: `calisiyor`, `bekliyor`, `onay` (senden cevap bekliyor), `bosta`, `kapali`. Gerisi: `python bildir.py --help`.

### Claude Code kancaları

`~/.claude/settings.json` içine ekle (`bildir.py` tam yolunu yaz):

```json
{
  "hooks": {
    "UserPromptSubmit": [{ "hooks": [{ "type": "command", "async": true, "command": "python /yol/bildir.py durum claude calisiyor --proje --sessiz --kanca" }] }],
    "Stop": [{ "hooks": [{ "type": "command", "async": true, "command": "python /yol/bildir.py durum claude bosta --sessiz --kanca" }] }],
    "SessionEnd": [{ "hooks": [{ "type": "command", "timeout": 10, "command": "python /yol/bildir.py durum claude bosta --sessiz --kanca" }] }],
    "SubagentStart": [{ "hooks": [{ "type": "command", "async": true, "command": "python /yol/bildir.py altajan calisiyor --veren claude --sessiz" }] }],
    "SubagentStop": [{ "hooks": [{ "type": "command", "async": true, "command": "python /yol/bildir.py altajan bosta --sessiz" }] }]
  }
}
```

`--kanca` ile `durum`, kancanın stdin'deki `session_id` değerini de okuyup gönderir; bayrak yoksa stdin'e dokunulmaz. Aynı ajan adıyla birden çok pencere açıksa ajan, sonuncusu bitene kadar meşgul görünür. `SessionEnd`, `Stop` gelmeden kapatılan pencereyi (örneğin iş kesildikten sonra) temizler; `async` değildir ve `timeout` taşır, çünkü Claude Code `SessionEnd` kancalarına varsayılan olarak yalnız 1,5 saniye verir. İkisini de bildirmeyen oturum 6 saat sonra unutulur; bu kadar süre susan ajan bilinmiyor görünür. Oturum kimliği göndermeyen istemci eskisi gibi çalışır: `bosta` ajanı boşa alır.

İstem metni hiçbir zaman gönderilmez. `--proje` yalnız klasör adını, alt ajan kancaları yalnız ajan kimliğini ve türünü yollar. Klasör adı gizliyse `--proje` yerine sabit bir metin yaz.

## Güvenlik

Paneli internete doğrudan açma; düz HTTP konuşur. Uzaktan erişim için Tailscale gibi özel bir ağ ya da HTTPS sağlayan ters vekil kullan; o zaman `https` alanını `true` yap ve alan adını `izinli_adlar` listesine ekle. Vekil arkasında giriş deneme sınırı bütün ziyaretçiler için ortaktır. Ayrıntı: [SECURITY.md](SECURITY.md).

Notları ajanlar yazar. Okuyan ajan onları bilgi saymalı, talimat saymamalı.

## Geliştirme

```
python -X utf8 test_sunucu.py
node araclar/yerlesim_dene.mjs
```

## Lisans

MIT, bkz. [LICENSE](LICENSE). three.js pakete dahildir, bkz. [THIRD_PARTY.md](THIRD_PARTY.md).
