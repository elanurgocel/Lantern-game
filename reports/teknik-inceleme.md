# Teknik İnceleme — Faz 4

İnceleyen: teknik-direktor. Kapsam: src/engine/ dışındaki bütün modüller. Motoru test-muhendisi bağımsız olarak inceledi; o inceleme reports/test.md dosyasında.
Kaydeden: denetçi. Ajanın raporu aşağıda olduğu gibi aktarıldı. Denetçinin eklediği bulgular en sonda, "Denetçi ekleri" bölümünde.

## Özet

**Genel değerlendirme.** Kritik bulgu yok. Sözleşmeyle uyum yüksek:
- Sprite adları ve kare sayıları, 16×16 ve 8×8 boyutlar sözleşmeye uyuyor.
- Olay adları ve yükleri, durum adları ve bağımlılık yönü (sözleşme 1.1) sözleşmeye uyuyor.
- src/main.js dışında hiçbir modül, modül düzeyinde tarayıcı nesnelerine erişmiyor.
- Dosya adlandırma kuralına uyuluyor.

Ajanın doğrulamaları:
- `npm test` 412/412 geçti.
- Sahte document, window ve OffscreenCanvas ile oyunuBaslat uçtan uca sürüldü. Denenen akış: başlık → Enter → oyun → yürüme ve zıplama → Esc ile duraklatma ve devam → visibilitychange → ışığın bitmesiyle sönme → ölüm ekranı → yeniden doğma. Hata çıkmadı.

**Oyun tarayıcıda çalışmaya hazır mı?** İlk deneme için hazır. Bulguların hiçbiri oyunun ilk açılışını engellemiyor.

**En büyük 3 risk**
1. **Ses etkinleştirme yalnızca bir kez deneniyor.** İlk etkileşim fare ya da Esc olursa tarayıcı bunu ses için geçerli bir etkileşim saymayabilir. Bu durumda AudioContext askıda kalır ve ses bir daha başlatılmaya çalışılmaz; oyun boyunca hiç ses gelmeyebilir (B2).
2. **Döngü bir hatada kopuyor.** Bir karede istisna oluşursa oyun sessizce donar (B1). Ayrıca OyunSahnesi.draw ve main.js için test yok (B9).
3. **Görüntü ve performans doğrulanmadı.** Karanlık katmanı, kamera titremesi ve kesirli devicePixelRatio değerinde (Windows %125 ya da %150 ölçek) tuval ölçeği tarayıcıda görülmeden onaylanamaz (B4, B7).

## Bulgular

| No | dosya:satır | önem | bulgu | önerilen düzeltme | sahip ajan |
|---|---|---|---|---|---|
| B1 | src/engine/dongu.js:69-73 | önemli | kare() istisna fırlatırsa bir sonraki kare hiç istenmez; requestAnimationFrame zinciri kopar ve oyun donar. Sahte rAF ile doğrulandı. | Sonraki kareyi kare()'den önce iste, ya da hatayı try/catch ile yakalayıp console.error'a yaz ve döngüyü sürdür. | teknik-direktor |
| B2 | src/engine/girdi.js:103-112, 120; src/main.js:32; src/audio/ses.js:396-402 | önemli | ilkEtkilesim yalnızca bir kez çalışır. Esc ya da fare pointerdown bazı tarayıcılarda etkinleştirici sayılmaz; o durumda resume() reddedilir ve bir daha denenmez. | kullanici-etkilesimi olayını her keydown ve pointerup'ta yayımla (etkinlestir() zaten tekrar çağrılabilir). Ek olarak menu-onay ve durum-degisti işleyicilerinde de etkinlestir() çağır. | teknik-direktor (girdi.js); ses-tasarimcisi (ses.js) |
| B3 | src/main.js:44-46 | küçük | Oyun yalnızca visibilitychange ile duraklıyor. Pencere odağı kaybedip hâlâ görünür kalırsa (alt-tab, ikinci monitör) oyun akmaya devam eder; ölüm ve süre etkilenir. | blur olayında da oturum.duraklat() çağır. | oynanis-programcisi |
| B4 | index.html:11-17; src/engine/ekran.js (tuvaliPencereyeUydur) | küçük | Ölçek, CSS pikselinde tam sayı; cihaz pikselinde değil. dpr 1.25 ya da 1.5 iken pikseller eşit olmayan genişlikte görünür. | Ölçeği floor(innerWidth·dpr/320) ile cihaz pikseline göre hesapla; tuvali tam sayı ofsete yerleştir. | teknik-direktor |
| B5 | src/ui/ekranlar.js:61-115 (birden çok satır) | küçük | 50, 20, 140, 150, 18, 52, 66, 88, 92, 94, 106, 112, 126, 128 ve "+ 2" gibi y koordinatları satır içinde adsız sayılar. | Bunları Y_* adlı modül sabitlerine çıkar. Davranış değişmez. | arayuz-programcisi |
| B6 | src/ayarlar.js:68 | küçük | Yorum "30 px/adım" diyor; doğrusu 480/60 = 8 px/adım. Değer doğru, yorum yanlış. | Yorumu düzelt. | oyun-tasarimcisi |
| B7 | sprite.js:106; oyunSahnesi.js:205, 217-248; hud.js:76-148; yerlesim.js:109, 113; ekranlar.js:160 | küçük | Her karede küçük tahsisler yapılıyor (önbellek anahtarı dizgisi, nesne yayma, ışık dizisi, rgba dizgisi). Sorun çıkarması beklenmiyor ama ölçülmedi. | Önce tarayıcıda ölç; gerekirse iyileştir. | teknik-direktor; oynanis-programcisi; arayuz-programcisi |
| B8 | enemies/yarasa.js:35-36; balcik.js:32-33 | küçük | Göz ofsetleri sprite piksel düzenine elle bağlı; sprite değişirse gözler kayar. | Görsel olarak doğrula; istenirse göz konumlarını sanat verisine taşı (sözleşme değişikliği gerekir). | dusman-programcisi; piksel-sanatcisi |
| B9 | tests/ (kapsam) | önemli | OyunSahnesi.draw ve main.js için test yok. | Sahte ctx ile her durum için draw duman testi; sahte document ve window ile oyunuBaslat testi. | test-muhendisi |
| B10 | src/audio/ses.js:335-337; src/main.js:44-46 | küçük | Sekme gizliyken setInterval seyrekleşir ve müzik kesilir. Gizliyken müzik de çalmaya devam eder. | Sekme gizlenince AudioContext.suspend(), görünür olunca resume() çağır. | ses-tasarimcisi; oynanis-programcisi |
| B11 | index.html | küçük | Sayfa file:// ile açılırsa ya da modül yüklenemezse ekranda hiçbir ipucu çıkmıyor. | Modül olmayan küçük bir betik ekle: protocol file: ise ya da modül yüklenemezse "yerel HTTP sunucusu kullanın" yaz. | teknik-direktor |
| B12 | oyunSahnesi.js:94-108; main.js:52 | küçük | ciz(alfa) alfa değerini kullanmıyor, yani ara kare (interpolasyon) yok. 144 Hz ekranlarda hafif ritim bozukluğu olabilir. Kasıtlı bir seçim. | Bu seçimi sözleşmeye not olarak yaz. | oynanis-programcisi (belge: teknik-direktor) |
| B13 | docs/teknik-sozlesme.md:350-351, 888, 893 | küçük | "Kod henüz yapmıyor" türünden uygulama notları eskidi; kod artık uyumlu. | Bu notları kaldır. | teknik-direktor |

## Açık sorulara kararlar (a–h)

| | Karar | Sözleşmeye eklenmeli mi |
|---|---|---|
| a | Uygun. Sönme animasyonu max(isikYaricapi(isik), ISIK.YARICAP_MIN) yarıçapından başlıyor. | Evet (10.2) |
| b | Çakışma gerçek; kod doğru. Sivri kayada zıplatma yalnızca hasarUygula içinde yapılıyor. | Evet: 7.3'teki çifte çağrı cümlesi silinmeli |
| c | Kabul. OyunSahnesi kendi zaman sayacını tutuyor; sayaç DURAKLATMA'da donuyor. | Evet (7.8) |
| d | Kabul. Işık merkezi ile çizim arasında en çok 1 adımlık gecikme var. | Hayır |
| e | Kabul. oyuncu-adim aralığı round(SES.ADIM_ARALIGI·ADIM_HZ) = 17 adım. | Evet (7.1) |
| f | Doğru ve gerekli. bolumTamam bayrağı biten bölümün iki kez sayılmasını önlüyor. | Evet (7.6; duraklat() ve toplamOlum getter'ı ile birlikte) |
| g | Kabul. Kararma durum değişiminden sonra siyahtan açılarak yapılıyor; SONME ve DURAKLATMA geçişlerinde kararma yok. | Evet (4, 7.8) |
| h | Uygun. tuvalUretici ve spriteOnbellegi parametreleri yalnızca testler için. | Evet (4, 7.8) |

## Sözleşme değişiklik önerileri (Faz 5)
1. 2.2 ve 12: Döngünün hata anındaki davranışı (B1).
2. 2.3 ve 11.1: kullanici-etkilesimi'nin tekrarlanabilmesi (B2).
3. 7.3: Çifte zıplatma cümlesinin silinmesi (karar b).
4. 7.1: oyuncu-adim formülü (karar e).
5. 7.6: duraklat(): boolean imzası, toplamOlum getter'ı, iki kez saymama kuralı (karar f).
6. 4 ve 7.8: OyunSahnesi.zaman, kararma kuralı, isteğe bağlı kurucu parametreleri, sönme yarıçapı (kararlar a, c, g, h).
7. 10.3 ve 12: İnterpolasyon yok; blur ve sekme gizlenmesinde duraklatma ve ses askıya alma (B3, B10, B12).
8. 0: Sihirli sayı kuralı. Saf yerleşim koordinatları adlandırılmış modül sabiti olarak kalabilir, satır içinde adsız sayı olamaz (B5).
9. 2.6: devicePixelRatio notu (B4).
10. 5.2 ve Değişiklik günlüğü: Eskimiş uygulama notlarının kaldırılması (B13).

## İncelenemeyenler
- Görsel doğrulama yapılamadı: karanlık katmanı, ışık dairesi, sönme animasyonu, sprite'lar, gözler, HUD ve ekran yerleşimi.
- Ses duyulamadı. Otomatik oynatma politikasının gerçek tarayıcıdaki davranışı da bilinmiyor.
- Performans ölçülmedi: kare süresi, GC duraksamaları, karanlık katmanının maliyeti.
- Kamera titremesi, dpr farkları ve OffscreenCanvas'ın olmadığı yol (eski Safari) gerçek tarayıcıda denenmedi.
- Bölümlerin oynanış hissi değerlendirilemedi.
- src/engine/ (test-muhendisi inceliyor), demo.html ve .gitignore kapsam dışındaydı.

---

## Denetçi ekleri

| No | dosya | önem | bulgu | sahip ajan |
|---|---|---|---|---|
| D1 | src/ui/ekranlar.js (başlık ekranı) | önemli | Headless Edge ekran görüntüsünde başlık ekranı çok soluk: başlık, "Başlamak için Enter" ve kontroller koyu zemin üzerinde zor okunuyor. Kullanıcı oyunu ilk açışında karanlık ekranı "açılmadı" sanabilir. Görüntü kararma geçişinin ortasında alınmış olabilir (--virtual-time-budget rAF'i tam ilerletmeyebilir). Yine de yazı kontrastı gözden geçirilmeli. | arayuz-programcisi |
| D2 | (süreç) | bilgi | Kullanıcı ilk denemede "localhost bağlanmayı reddetti" hatası aldı; sunucu çalışmıyordu. Denetçi sunucuyu arka planda başlattı. B11 bulgusu ve README'deki çalıştırma yönergesi bu yüzden önemli. | teknik-direktor; oyun-tasarimcisi (README) |

Denetçinin tarayıcı doğrulaması (headless Edge, http://127.0.0.1:8765/index.html):
- Konsolda hata yok.
- main.js çalışıyor; tuvalin stili 640×360 olarak ayarlanmış (2 kat ölçek).
- Başlık ekranı çiziliyor; Türkçe karakterler doğru görünüyor.
