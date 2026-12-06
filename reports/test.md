# Test Raporu — Faz 4

Hazırlayan: test-muhendisi. Kaydeden: denetçi. Kapsam: testlerin tamamlanması, davranış simülasyonları ve motorun (src/engine/) bağımsız incelemesi.

**Denetçi doğrulaması** (`npm test`, 2026-12-07): **491 test, 489 geçti, 2 kaldı.** Ajanın raporuyla aynı. `npm run onizleme` 0 koduyla çıktı.

## Özet
- Test sayısı 412'den 491'e çıktı (79 yeni test).
- 2 başarısızlık var ve ikisi de gerçek kod hatası: `imageSmoothingEnabled` sıfırlanıyor ve `birKezDinle` anlık kopya kuralına uymuyor. Testler gevşetilmedi.
- Üç bölüm, gerçek oyuncu fiziği ve gerçek dünya mantığıyla, düşmanlar olmadan baştan sona bitirildi. Hiçbir koşuda ışık tükenmedi.
- Kararlılık koşularında oyun kuralları bozulmadı: NaN değer çıkmadı, kayaya gömülme olmadı, düşmanlar haritadan çıkmadı.
- KO-01…KO-70 ölçütlerinin her biri en az bir testle eşleşiyor.

## Yeni ya da güncellenen testler

| Dosya | Test | İçerik |
|---|---|---|
| tests/yardimci/planlayici.js | — | Gerçek oyuncuGuncelle üzerinde kare kare arama yapan planlayıcı |
| tests/simulasyon.test.js | 22 | Her bölüm için şunlar: gerçek fizikle rota, düşmansız dünya oynatması, düşmanlı oynatma (yalnızca bilgi amaçlı), ışık bütçesi, uçtan uca oturum. |
| tests/kararlilik.test.js | 6 | Uzun koşu ve rastgele girdi (KO-12/44/46) |
| tests/oyunSahnesi.test.js | 15 | OyunSahnesi'nin testleri; daha önce hiç yoktu |
| tests/entegrasyon.test.js | 9 | main.js bağlantısı: sahte belge, pencere ve tuvalle |
| tests/dunyaAkis.test.js | 8 | dunyaAdimla adım sırası, düşman teması, aynı adımda ışık ve kristal |
| tests/motorImza.test.js | 16 | Motor imzaları, anlık kopya kuralı, modül düzeyinde tarayıcı erişimi taraması |

Kesinleştirilen eski testler:
- dunya.test.js: KO-58 testi kesinleştirildi.
- bolumler.test.js: `assert.ok(true)` ile geçen testler gerçek kontrole çevrildi. Yeni kural eklendi: kontrol noktasının 6 karo yakınında tehlike olmayacak.
- statik.test.js: Sihirli sayı taraması gerekçeli bir istisna listesiyle çalışıyor ve artık başarısız olabiliyor.
- tools/izlenebilirlik.js: EL-06…EL-09 eklendi.

## Başarısız testler

| test | KO | modül | sahip | neden |
|---|---|---|---|---|
| entegrasyon.test.js: "ctx.imageSmoothingEnabled başlangıçta VE resize sonrasında false olmalı" | CLAUDE.md teknik kısıtı | src/engine/ekran.js:24-25, src/main.js:22-25 (demo.js:199-206 de aynı) | teknik-direktor; main.js tarafı oynanis-programcisi | Tuvale width/height atamak bağlam durumunu sıfırlıyor. main.js önce ctxHazirla'yı, sonra tuvaliPencereyeUydur'u çağırıyor. |
| motorImza.test.js: "birKezDinle dinleyicisi, yayım sırasında kaldırılsa bile o yayımda çağrılır" | sözleşme 2.1 | src/engine/olaylar.js:84-87 | teknik-direktor | Yayım sırasında kaldırılan birKezDinle dinleyicisi atlanıyor. |

## Bölüm oynanabilirlik ve ışık bütçesi

Gerçek fizikle rota: gerekli kristaller toplanıp kapıya gidildi, düşman yok.

| Bölüm | Rota | Sonuç | Tam tarama süresi | En düşük ışık |
|---|---|---|---|---|
| 1 | 804 adım (13.4 sn) | bitti, hasar 0 | 17.6 sn | 92.7 |
| 2 | 1005 adım (16.8 sn) | bitti, hasar 0 | 16.9 sn | 95.2 |
| 3 | 1370 adım (22.8 sn) | bitti, hasar 0 | 22.8 sn | 94.0 |

- Gerçek fizikle yapılan keşifte üç bölümde de bütün kristallere (`*`), kontrol noktalarına (`C`) ve çıkışa (`E`) ulaşılabildi.
- Uçtan uca oturum: Üç bölüm 52.98 sn'de bitti. Son bölümde BOLUM_SONU ekranı atlandı. Rekor kaydı doğru çalıştı.
- Düşmanlı oynatma yalnızca bilgi amaçlıdır; planlayıcı düşmanları görmüyor. Sonuçlar:
  - Bölüm 2: 3 hasar alındı, Fener söndü.
  - Bölüm 3: 5 hasar alındı.
  - Hasarın bir kısmı, geri tepmenin oyuncuyu sivri kayaya itmesinden geliyor.
- Kararlılık:
  - Bölüm başına 3 tohum × 6000 adım.
  - Oturum düzeyinde 2 tohum × 20000 adım.
  - Hiçbir değişmez bozulmadı.
- Yöntemin sınırları:
  - Arama "bulundu" sonucunu kanıtlar, "bulunamadı" sonucunu kanıtlamaz.
  - Düşmanlar planlamaya katılmıyor. Düşmanlı bölümlerin oynanabilirliği otomatik olarak doğrulanamadı (EL-07).

## Motor incelemesi

| dosya:satır | önem | bulgu | öneri |
|---|---|---|---|
| ekran.js:24-25 (+ main.js:22-25, demo.js:199-206) | önemli | Tuval boyutu atanınca imageSmoothingEnabled yeniden true oluyor. Başarısız bir testle kanıtlandı. | Boyut atandıktan sonra ctxHazirla'yı yeniden çağır; boyut değişmediyse atama yapma. Sözleşme 12'deki sırayı düzelt. |
| olaylar.js:84-87 | önemli | Yayım sırasında kaldırılan birKezDinle dinleyicisi atlanıyor; sözleşme 2.1'e aykırı. Başarısız bir testle kanıtlandı. | Anlık kopyadaki dinleyiciyi o yayımda yine de çağır. |
| ekran.js:10-15,27 | önemli (görsel) | devicePixelRatio kullanılmıyor; %125 ve %150 ölçekli ekranlarda pikseller eşit boyutta çıkmıyor. | Ölçeği cihaz pikseline göre tam sayı olarak seç. |
| dongu.js:69-74 | önemli | Döngüde bir istisna olunca oyun sessizce donuyor; calisiyor true kalıyor. | try/finally kullan ve sonraki kareyi yine iste. |
| dongu.js:30 | küçük | 1000 sihirli sayı | MS_SANIYE |
| karanlik.js:60-61 | küçük | 0.5 sihirli sayı | PIKSEL_MERKEZI |
| karanlik.js:14 | küçük | hexRenkCoz düzenli ifadesinde `$` yok | Doğrulamaları eşitle. |
| harita.js:148-150 | küçük | karoVaryanti sabitleri adsız; desen dikey yönde hiç tekrar etmiyor, bu da şerit görünümü yapabilir. | Sabitleri adlandır, daha iyi karıştırma kullan (EL-09). |
| sahne.js:68-75 | küçük | Kararma 22 adım (0.367 sn) sürüyor, beklenen 0.35 sn. | Adım hesabını düzelt. |
| sahne.js:49-53 | küçük | enter() istisna fırlatırsa geçiş takılı kalıyor. | try/catch ekle. |
| girdi.js:109 | küçük | Ctrl/Meta/Alt kombinasyonlarında da preventDefault çağrılıyor; Ctrl+S gibi tarayıcı kısayolları engelleniyor. | Değiştirici tuş basılıyken atla. |
| dongu.js:71 | küçük | zamanKaynagi bazı durumlarda yok sayılıyor. | Belgele ya da kullan. |
| dongu.js:98-102 | küçük | durdur() bir adımın içinden çağrılınca karenin geri kalanı yine çalışıyor. | _calisiyor bayrağını kontrol et. |
| sprite.js:128-130 | küçük | temizle() sayacı sıfırlamıyor; her çağrıda JSON.stringify yapılıyor. | Sayacı sıfırla, sonucu önbelleğe al. |
| sprite.js:80-86 | küçük | OffscreenCanvas'ın 2d bağlamı null olabilir. | Bu durumda createElement yoluna geç. |
| index.html (CSS) | küçük | crisp-edges, pixelated'den sonra yazıldığı için onu geçersiz kılıyor. | Sırayı değiştir. |
| kamera.js:19-21 | bilgi | Bölüm ekrandan küçükse sol üste yapışıyor. Gerçek bölümlerde bu durum yok. | — |

Kusursuz bulunanlar:
- İmzalar
- Spiral önleme
- Girdi kenar algılaması ve blur durumunda tuşların bırakılması
- Kamera sınırlaması
- Karanlık katmanındaki tahsisler (bir kare yaklaşık 0.23 ms)

## Elle doğrulanacaklar
- EL-01…EL-05: Tasarım belgesinin 14. bölümündekiler.
- EL-06: imageSmoothing ve dpr ölçeği.
- EL-07: Düşmanlı bölümlerin adil olup olmadığı. Geri tepme oyuncuyu sivri kayaya itiyor.
- EL-08: Tarayıcıda 60 FPS.
- EL-09: Kaya karosu varyantlarının deseni.

## SÖZLEŞME SORUNU / AÇIK SORU
- SÖZLEŞME SORUNU: Sözleşme 12'deki sıra yanlış; ctxHazirla, tuvaliPencereyeUydur'dan önce yazılmış.
- SÖZLEŞME SORUNU: Düşmanların draw ve gozCiz fonksiyonlarına sprite önbelleği verilemiyor. Öneri: isteğe bağlı `secenek: { onbellek }` parametresi.
- SÖZLEŞME SORUNU: Sözleşme 2.6 devicePixelRatio'yu hesaba katmıyor.
- AÇIK SORU (tasarım): "Kontrol noktasından sonraki ilk 6 karoda tehlike yok" kuralı için:
  - Bu belirsizlikler var: "sonraki" hangi yön? Satır payı ne kadar? 6. karo dahil mi?
  - 6. karo dahilse ihlal olan yerleşimler: Bölüm 2'de C(49,10)–S(55,9) ve C(87,11)–^(93,12); Bölüm 3'te C(117,9)–^(123,10).
