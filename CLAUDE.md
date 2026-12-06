# Fener: Karanlık Mağara — Çok Ajanlı Oyun Projesi

## Oyun fikri
Fener, sırtında küçük bir lamba taşıyan özgün bir robottur. Zifiri karanlık bir mağarada ilerleyen 2D bir platform oyunudur.
- Ekran karanlıktır; yalnızca Fener'in ışık yarıçapı içi görünür.
- Işık zamanla azalır; ışık kristali toplamak ışığı yeniler. Işık sıfırlanırsa Fener söner ve son kontrol noktasından yeniden başlar.
- Her bölümde çıkış kapısına ulaşmak gerekir. 3 bölüm vardır.
- Düşmanlar: yarasa (havada uçar) ve balçık (platform üzerinde devriye gezer). Tehlike: sivri kaya.
- Ayrıntılı kurallar docs/oyun-tasarim-belgesi.md, tüm sayısal değerler src/ayarlar.js dosyasındadır. Bu iki dosya çıktıktan sonra tek doğru kaynak onlardır.

## Teknik kısıtlar (değiştirilemez)
- HTML5 Canvas 2D + düz JavaScript (ES modülleri). Harici kütüphane, framework ve derleme adımı YOK.
- Görsel ya da ses DOSYASI yok: tüm grafikler koddaki piksel verisinden, tüm sesler Web Audio API ile koddan üretilir.
- İç çözünürlük 320×180 piksel; tuval tam sayı katıyla büyütülür. `ctx.imageSmoothingEnabled = false` ve CSS'te `image-rendering: pixelated` kullanılır.
- Karo (tile) boyutu 16×16 piksel. Koordinatlar piksel cinsindendir, y ekseni aşağı doğru artar.
- Oyun döngüsü sabit zaman adımlıdır: güncelleme 1/60 saniyelik sabit adımlarla (biriktirici/accumulator yöntemi), çizim her karede bir kez.
- AudioContext ilk kullanıcı etkileşiminden (tıklama ya da tuş) sonra başlatılır ya da `resume()` ile devam ettirilir; tarayıcıların otomatik oynatma politikası bunu gerektirir.
- Oyun `file://` ile değil, yerel bir HTTP sunucusuyla açılır (ES modülleri `file://` üzerinden yüklenemez).

## Test edilebilirlik kuralı (her modül için geçerli)
- `src/main.js` dışındaki hiçbir modül, yüklendiği anda (modül düzeyinde) `window`, `document`, `localStorage`, `AudioContext` gibi küresel tarayıcı nesnelerine erişmez. Bunlara yalnızca fonksiyonların içinden, çağrıldıklarında erişilir. Böylece her modül Node.js testlerinde içe aktarılabilir.
- Oyun mantığı (hareket, çarpışma, ışık, düşman durum geçişleri, olaylar) çizimden ayrı, saf fonksiyonlarda tutulur. Çizim kodu yalnızca kendisine parametre olarak verilen `ctx` ile çalışır.
- Test dosyaları yalnızca `tests/**/*.test.js` adını taşır. Başka hiçbir dosyanın adı "test" ile başlamaz ya da bitmez.

## Ortak veri biçimleri

### Sayısal ayarlar (src/ayarlar.js)
Oyundaki TÜM sayılar (hızlar, süreler, ışık, can, düşman değerleri) bu dosyada, gruplanmış ve adlandırılmış sabitler olarak durur; sahibi oyun-tasarimcisi ajanıdır. Diğer modüller sayıları buradan içe aktarır, sihirli sayı kullanmaz. Denge değişikliği yalnızca bu dosyada yapılır.

### Bölüm biçimi (src/levels/)
Her bölüm dosyası şu nesneyi varsayılan olarak dışa aktarır:
```js
export default {
  ad: "Bölüm adı",
  harita: [
    "####################",
    "#P.....*...........#",
    "####################",
  ],
};
```
Harita kuralları: tüm satırlar aynı uzunlukta; dış çerçeve tamamen `#`; tam olarak bir `P` ve bir `E`.

| Karakter | Anlamı |
|---|---|
| `#` | Kaya (katı karo) |
| `.` | Boşluk |
| `=` | Tek yönlü platform (alttan geçilir, üstünde durulur) |
| `P` | Oyuncunun başlangıç noktası |
| `E` | Çıkış kapısı |
| `*` | Işık kristali |
| `C` | Kontrol noktası (işaret feneri) |
| `^` | Sivri kaya (değince hasar) |
| `B` | Yarasa |
| `S` | Balçık |

### Sprite biçimi (src/art/ ve src/ui/)
```js
export const fener = {
  palet: { a: "#1a1c2c", b: "#ffcd75" }, // tek karakterlik anahtar -> renk
  kareler: [ // animasyon kareleri; her kare eşit uzunlukta satırlardan oluşur
    [
      "......aa........",
      // ...
    ],
  ],
};
```
`.` saydam piksel demektir. Karakter ve karo sprite'ları 16×16 pikseldir. Sprite'lar tek tek ya da `{ fener: {...}, yarasa: {...} }` gibi gruplanmış nesneler hâlinde dışa aktarılabilir.

## Doğrulama araçları (herkes çalıştırabilir)
- `npm test` — tüm testleri çalıştırır (Node.js'in yerleşik test çalıştırıcısı; ek kurulum yok).
- `npm run onizleme` — src/art/, src/ui/ içindeki sprite'ları ve src/levels/ içindeki bölümleri onizleme/ klasörüne PNG olarak çizer. Üretilen PNG'yi Read aracıyla açarak işini GÖREREK kontrol et. Araç bir sorun bulursa "!" ile yazar ve 1 koduyla çıkar.
- `node --check` yalnızca sözdizimini kontrol eder; tek başına doğrulama SAYILMAZ. "Çalışıyor" demek için ilgili testin geçtiğini ya da önizlemeyi gördüğünü raporla.

## Dosya sahipliği (en önemli kural)
Her ajan yalnızca kendi alanına yazar. Başka bir alana yazmak gerekiyorsa yazmaz; denetçiye rapor eder.

| Ajan | Yazabileceği yer |
|---|---|
| oyun-tasarimcisi | docs/oyun-tasarim-belgesi.md, src/ayarlar.js, README.md |
| teknik-direktor | docs/teknik-sozlesme.md, index.html, demo.html, src/engine/, .gitignore |
| hareket-programcisi | src/physics/, src/player/ |
| oynanis-programcisi | src/game/ (src/game/enemies/ hariç), src/main.js |
| dusman-programcisi | src/game/enemies/ |
| seviye-tasarimcisi | src/levels/ |
| piksel-sanatcisi | src/art/ |
| ses-tasarimcisi | src/audio/ |
| arayuz-programcisi | src/ui/ |
| test-muhendisi | tests/, tools/, package.json |
| denetci | reports/ |

onizleme/ klasörü `npm run onizleme` tarafından üretilir; kimse elle düzenlemez.

## Ortak kurallar
- Özgünlük: var olan oyunların karakterlerini, grafiklerini ya da müziklerini taklit etme. Her şey bu proje için özgün tasarlanır.
- docs/teknik-sozlesme.md yayımlandıktan sonra modüller arası iletişim yalnızca oradaki arayüzlerle yapılır. Sözleşmede hata ya da eksik görürsen kendi başına aşma; raporuna "SÖZLEŞME SORUNU" başlığıyla yaz.
- Belirsiz bir nokta varsa tahmin etme; raporuna "AÇIK SORU" başlığıyla yaz. Denetçi yanıtı bulup sana geri döner.
- Her ajan işini bitirince kısa bir rapor döner: ne yaptı, hangi dosyalara dokundu, hangi testleri çalıştırdı ve sonuçları, neyi doğrulayamadı.
- Doğrulanmamış bir şeyi "çalışıyor" diye raporlama. Görsel ya da işitsel olarak doğrulayamadığın şeyi açıkça belirt.
