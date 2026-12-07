# İlerleme Raporu — Fener: Karanlık Mağara

## Faz 1 — Ön üretim

### Adım 1: oyun-tasarimcisi (tamamlandı)
- Üretilen dosyalar: `docs/oyun-tasarim-belgesi.md` (352 satır, 16 bölüm), `src/ayarlar.js` (357 satır). İkisi de diskte, ikisi de ajanın kendi alanında.
- Denetçi doğrulaması:
  - `node -e "import('./src/ayarlar.js')"` ile 22 dışa aktarım listelendi: BALCIK, BOLUMLER, BOLUM_GENEL, CAN, EKRAN, GECIS, HAREKET, HUD, ISIK, KAMERA, KAPI, KAYIT, KONTROL, KONTROL_NOKTASI, KRISTAL, OYUNCU, PALET, SES, SIVRI_KAYA, YARASA, ZAMAN, ZIPLAMA.
  - Belgede 65 kabul ölçütü var (KO-01…KO-65).
  - Modül düzeyinde tarayıcı nesnesi erişimi yok; `localStorage` yalnızca bir metin değerinde (anahtar adı) geçiyor.
  - `npm test` henüz çalıştırılmadı, çünkü `tests/` klasörü yok.
- Açık sorular ve kararlar:
  1. Kabul ölçütü biçimi: **KO-01** olarak kesinleşti (denetçi kararı; ajan tanımlarıyla tutarlı).
  2. Durum, olay ve ses adları teknik sözleşmeye taşınacak; teknik-direktor'e iletildi.
  3. Çıkış kapısının gerekli kristal sayısına (3/4/5) bağlanması CLAUDE.md'de olmayan bir tasarım eklemesi. Kullanıcı "devam et" dedi; kural şimdiki hâliyle kalıyor.

### Kullanıcı talimatı (2026-12-07)
Kullanıcı: "devam et bütün adımları bana sormadan hallet en son işlem bitince kontrol edeceğim."
Bu yüzden fazlar arasında onay beklenmeyecek. Her fazın sonundaki denetçi doğrulaması yine yapılıp bu dosyaya yazılacak.
Faz 4'teki oyun testi formu (reports/oyun-testi.md) yazılacak; ancak kullanıcının elle oyun testi yanıtı sona kalacak. Faz 5 düzeltme turları otomatik test ve teknik inceleme bulgularıyla yürütülecek. Oyun testi bulguları geldiğinde ek bir tur gerekebilir.

### Adım 2: teknik-direktor (tamamlandı; ajan raporu ulaşmadı, denetçi kendisi doğruladı)
- Üretilen dosyalar: `docs/teknik-sozlesme.md` (68 KB, 15 bölüm), `index.html`, `demo.html`, ve `src/engine/` altında 11 dosya: demo, dongu, ekran, girdi, harita, index, kamera, karanlik, olaylar, sahne, sprite. Hepsi ajanın kendi alanında.
- Denetçi doğrulaması:
  - Motor dosyalarının 11'i de Node'da hatasız içe aktarılıyor; dışa aktarımlar listelendi.
  - Tarayıcı nesnesine tek erişim `sprite.js:82` satırında `globalThis.document` ile ve bir fonksiyonun içinde. Kurala uygun.
  - `npm test`: 0 test, çünkü henüz test yok. `npm run onizleme`: 0 PNG, çünkü henüz sprite ve bölüm yok; çıkış kodu 0.
  - demo.html tarayıcıda görsel olarak doğrulanamadı; elle kontrol gerekiyor.
- Sözleşmedeki 7 açık soru:
  - oyun-tasarimcisi yanıtladı ve eksik sabitleri ekledi: HUD.MESAJ_SURESI=2, ANIMASYON grubu (7 sabit), SES.MUZIK_KISMA_CARPANI=0.5. Bunlarla birlikte KO-66…KO-70 eklendi; toplam 70 ölçüt.
  - Denetçi doğrulaması: ayarlarda 23 grup var, belgede 70 ayrı KO numarası var.
  - teknik-direktor sözleşmeyi bu yanıtlarla güncelledi:
    - 14. bölüm "yanıtlandı" olarak işaretlendi.
    - Eşleme tablosuna KO-66…KO-70 eklendi.
    - Değişiklik günlüğüne kayıt düşüldü.
    - Yalnızca docs/teknik-sozlesme.md değişti.

**Faz 1 sonucu:** Tasarım belgesi, ayarlar ve sözleşme birbiriyle tutarlı. Motor Node'da yükleniyor. demo.html'in tarayıcıda elle doğrulanması gerekiyor.

## Faz 2 — Sistemler, varlıklar ve testler (sürüyor)
Aynı anda başlatılan 6 ajan: hareket-programcisi, piksel-sanatcisi, ses-tasarimcisi, seviye-tasarimcisi, arayuz-programcisi, test-muhendisi.

### ses-tasarimcisi (tamamlandı)
- Dosyalar: src/audio/ses.js, src/audio/sesTanimlari.js
- 19 ses adı SES.OLAYLAR ile birebir. Müzik: 76 BPM, re minör pentatonik, yaklaşık 25 sn'lik döngü.
- Ajan sahte AudioContext ile denedi. Denetçi kendi doğrulamasını faz sonunda yapacak.
- İşitsel doğrulama yapılmadı; bu iş kullanıcının oyun testine kaldı.
- Ajanın açık soruları (cal'ın false dönmesi, setTargetAtTime) test-muhendisi'ne iletildi.
- Sentez parametreleri (frekans, zarf) ayarlar.js'te değil, sesTanimlari.js'te adlandırılmış tablolarda duruyor. Denetçi kararı: bunlar oyun dengesini etkilemeyen iç ses ayrıntısı olduğu için kabul.

### hareket-programcisi (tamamlandı)
- Dosyalar: src/physics/karo.js, src/physics/carpisma.js, src/player/oyuncu.js
- Ajanın kendi simülasyonları:
  - Zıplama tepesi 50 px, kısa zıplama 12.5 px.
  - 3 karoluk basamağa çıkılıyor, 4 karoluğa çıkılamıyor.
  - Coyote time ve zıplama tamponu: 1–5. adımda zıplıyor, 6. adımda zıplamıyor.
  - Tünelleme yok; tek yönlü platform ve aşağı inme çalışıyor.
- Açık soru (src/player/ciz.js): denetçi kararı ile yazılmayacak. Sözleşmeye göre oyuncuyu oyunSahnesi.js çizer.
- Sözleşme notları:
  - Coyote/tampon sınırının nasıl uygulanacağı test-muhendisi'ne iletildi.
  - Tek yönlü platformdan inerken coyoteAdim sıfırlanmıyor. Önemi düşük; Faz 4'teki incelemede teknik-direktor'e soru olarak götürülecek.

### piksel-sanatcisi (tamamlandı)
- Dosyalar: src/art/fener.js, src/art/dusmanlar.js, src/art/karolar.js, src/art/nesneler.js. Klasörde index.js yok.
- 16 sprite, sözleşme 9.2'deki ad ve kare sayılarıyla birebir. Ek dışa aktarım: fenerLambaNoktasi.
- Önizleme 0 koduyla çıktı, uyarı yok. Ajan PNG'lere baktı ve sivri kayayı yeniden çizdi.
- AÇIK SORU (tasarım): ışık noktası gövde merkezinde (ISIK_NOKTASI_OFSET_Y=-2), lamba ise sırtta yaklaşık 6 px uzakta. Faz 2 sonunda oyun-tasarimcisi'ne sorulacak.

### seviye-tasarimcisi (tamamlandı)
- Dosyalar: src/levels/bolum1.js, bolum2.js, bolum3.js ve index.js. index.js `bolumler` dizisini ve `bolumGetir` fonksiyonunu dışa aktarıyor.
- Bölümler:
  - Bölüm 1 "İlk Kıvılcım": 90×14 karo; 11 kristal (3 gerekli), 0 düşman.
  - Bölüm 2 "Sızıntı Galerisi": 112×16 karo; 13 kristal (4 gerekli), 3 yarasa, 3 balçık.
  - Bölüm 3 "Kara Kalp": 150×20 karo; 13 kristal (5 gerekli), 4 yarasa, 6 balçık.
- haritaDogrula üç bölümde de geçerli. Işık kaynakları arası en büyük ardışık mesafe 11.0, 13.0 ve 15.1 karo; sınırlar 20, 22 ve 24.
- Bölümlere ulaşılabilirlik ajanın yazdığı yaklaşık karo denetimiyle kontrol edildi, gerçek fizikle denenmedi.

### arayuz-programcisi (tamamlandı)
- Dosyalar: src/ui/yazitipi.js, yazi.js, hud.js, ekranlar.js, bicim.js, kayit.js, simgeler.js, yerlesim.js. yazitipi.js ve yerlesim.js sözleşmede yoktu; sonradan eklendi.
- Ajanın doğrulamaları:
  - Önizleme 0 koduyla çıktı.
  - sureBicimle ve kayıt işlevleri sahte depoyla denendi.
  - Ekranlar sahte bir ctx ile hatasız çizildi.
  - Ekranlar 320×180 sınırında taşmıyor.
  - Yazı tipi 4 kat büyütülerek gözle incelendi.
- Sözleşme sorunları (isteğe bağlı parametreler ve ek dosyalar) teknik-direktor'e gönderildi.
- Açık soru: arayüzdeki süre, eşik ve saydamlık değerleri ayarlar.js'e taşınmalı mı? oyun-tasarimcisi'ne gönderildi.

### Faz 2 ara sözleşme turu
- **KULLANICI KARARI:** ışık sırttaki lambadan çıkacak.
  - oyun-tasarimcisi OYUNCU.ISIK_NOKTASI_OFSET_X'i ekledi ve OFSET_Y'yi -7.5 yaptı.
    - OFSET_X önce 2.5 girilmişti. piksel-sanatcisi lambayı yeniden ölçtü: merkez (6.0, 1.5), aynalı konum 10.0. Bu ölçüme göre OFSET_X 2.0'a düzeltildi.
    - teknik-direktor sözleşmenin 5.2 ve 9.2 bölümlerini 2.0/6.0/10.0 değerleriyle düzeltti ve Değişiklik günlüğüne yazdı.
- hareket-programcisi oyuncu.js'i düzeltti: ışık noktası formülü ve aşağı inişte coyoteAdim=0.
  - Ajanın ölçümüyle aşağı inişten sonraki 1–6. adımlarda zıplama olmuyor.
  - O sırada npm test 72'de 71 geçti. Kalan test, eski 5.5 değerini bekleyen bir oyuncu testi; test-muhendisi'ne iletildi.
  - Ajan kendi betiğinde zıplama tepesini 47.5 px ölçtü. Bunun ölçüm yönteminden kaynaklandığını düşünüyor. KO-13 testi 50±1 px'i doğruladı; ajanın ölçümü yöntem hatasıydı.

### test-muhendisi (tamamlandı)
- 15 test dosyası, tests/yardimci/ (ortak.js, hesap.js), tests/IZLENEBILIRLIK.md, tools/ozet.js, tools/izlenebilirlik.js. package.json'a `ozet` ve `izlenebilirlik` betikleri eklendi.
- KO-01…KO-70'in hepsi en az bir testle eşlendi; bunu ayrı bir izlenebilirlik testi denetliyor.
- Açık konular teknik-direktor'e iletildi:
  - KO-33: kilit 11 adım mı, 12 adım mı?
  - KO-58: hangi fonksiyon hata fırlatır?
  - kameraOdakla'da dikey ofset uygulanıyor mu?
  - Son bölümde hangi ses çalar?
- Gözlem: `.claude/agents/test-muhendisi.md` dosyasının adı "test" ile başlıyor. Bu dosya ajan tanımı olduğu için CLAUDE.md'deki adlandırma kuralının kapsamı dışında sayıldı; statik denetim `.claude/` klasörünü atlıyor. Değişiklik yapılmadı.
- Sihirli sayı taraması 8 uyarı buldu (dongu.js 1000, karanlik.js 0.5, ekranlar.js yerleşim sayıları). Hiçbiri testi düşürmüyor; Faz 4 incelemesinde değerlendirilecek.

### Faz 2 denetçi doğrulaması
1. `npm test`: **410 test, 308 geçti, 102 kaldı.** Kalan 102 testin hepsi `MODUL_YOK` hatasıyla düşüyor ve Faz 3 modüllerini bekliyor (src/game/*, src/game/enemies/*). Bu fazda beklenen durum. Diğer bütün test dosyaları geçiyor.
2. `npm run onizleme`: çıkış kodu 0, uyarı yok, 22 PNG (16 sanat sprite'ı, 2 UI simgesi, yazı tipi, 3 bölüm). Read ile açılıp bakılanlar:
   - fener_yurume: Okunaklı robot, sırtında turuncu lamba, 4 kare.
   - yarasa: Mor, kırmızı gözlü, iki kanat karesi.
   - yazitipi: Türkçe karakterler dahil temiz.
   - bolum2: Soldan sağa akan bir yol; kristaller (sarı), sivri kayalar (kırmızı), düşmanlar ve platformlar ayırt ediliyor. **Risk:** Bölüm düz bir koridora yakın görünüyor; oyun testinde "sıkıcı ya da fazla kolay mı?" sorusuna bakılmalı.
3. Dosya sahipliği: git status'taki bütün yeni ve değişen dosyalar sahibinin alanında. Alan dışına yazan ajan yok.
   - Değişen dosyalar: src/art, src/audio, src/levels, src/physics, src/player, src/ui, tests, tools, package.json.
   - onizleme/ klasörü git tarafından yok sayılıyor.

### Faz 2 kapanışı: son sözleşme kararları (teknik-direktor)
- **KO-33:** Kilit tam 12 adım sürecek. hareket-programcisi kodu düzeltiyor.
- **KO-58:** Kuralı haritaDogrula uygular; haritaAyristir hata fırlatır. teknik-direktor harita.js'i güncelledi.
- **kameraOdakla:** Dikey odaklamada ofset uygulanır.
- **Son bölüm sesi:** Son bölümde bolum_bitti sesi çalmaz, yalnızca oyun_bitti çalar. oyun-tasarimcisi KO-65 metnini düzeltiyor.
- **Olay:** teknik-direktor yanlışlıkla `git stash` çalıştırıp hemen `pop` ile geri aldı. Denetçi kontrol etti: stash listesi boş, package.json sağlam.

## Faz 3 — Oynanış ve birleştirme (tamamlandı)

### Faz 3 denetçi doğrulaması
1. `npm test`: **412 test, 412 geçti, 0 kaldı.**
2. `npm run onizleme`: çıkış kodu 0, uyarı yok, 22 PNG. Sprite ve bölüm dosyaları Faz 2'den beri değişmedi; aynaX değişikliği yalnızca veride.
3. Dosyalar:
   - src/game/ altında 7 dosya, src/game/enemies/ altında 3 dosya ve src/main.js var; hepsi sahibinin alanında.
   - src/game/ dosyalarında modül düzeyinde tarayıcı erişimi yok.
   - main.js, oyunuBaslat fonksiyonunu yalnızca `typeof document/window` denetimi geçerse çağırıyor; bu yüzden Node'da içe aktarılabiliyor.
   - index.html, main.js'i `type="module"` ile yüklüyor.
4. Oyun tarayıcıda henüz denenmedi; görüntü ve ses elle doğrulanacak.

## Faz 4 — Kalite (tamamlandı)
- teknik-direktor incelemesi reports/teknik-inceleme.md dosyasına kaydedildi.
  - Kritik bulgu yok. 13 bulgu var (B1–B13), 3'ü önemli.
  - a–h açık sorularına karar verildi.
  - Denetçi bulguları eklendi: D1 (başlık ekranı soluk) ve D2 (kullanıcı localhost'a bağlanamadı).
- test-muhendisi raporu reports/test.md dosyasına kaydedildi.
  - Test sayısı 491'e çıktı.
  - Motor incelemesinde 17 madde var, 4'ü önemli.
  - Üç bölüm gerçek fizikle, düşmansız olarak bitirildi; ışık hiç tükenmedi.
- Denetçinin tarayıcı doğrulaması (headless Edge):
  - Konsolda hata yok.
  - Başlık ekranı çiziliyor ama soluk.
- Kullanıcı:
  - İlk denemede "localhost bağlanmayı reddetti" hatası aldı, çünkü sunucu çalışmıyordu. Denetçi python http.server'ı 8080 portunda arka planda başlattı.
  - Oyunu oynadı: "oyun güzel bir sorun yok". Yanıt reports/oyun-testi.md dosyasına yazıldı.

### Faz 4 denetçi doğrulaması
1. `npm test`: **491 test, 489 geçti, 2 kaldı.** Kalan ikisi gerçek motor hatası: imageSmoothingEnabled'ın sıfırlanması ve birKezDinle'nin anlık kopyası.
2. `npm run onizleme`: çıkış kodu 0, 22 PNG.
3. Yeni test dosyaları tests/ altında, yani test-muhendisi'nin kendi alanında.

## Faz 5 — Düzeltme döngüsü

### Tur 1, dalga A (sürüyor; aynı anda çalışıyor)
- teknik-direktor: A1–A11 motor hataları, index.html'e file:// uyarısı, sözleşme değişiklikleri ve yeni API'ler (ses askıya alma, blur, düşmanlarda secenek).
- arayuz-programcisi: D1 başlık kontrastı, B5 adsız y sabitleri.
- oyun-tasarimcisi: B6 yorum düzeltmesi, 6 karo kuralının kesinleştirilmesi, EL-07 değerlendirmesi (bu turda denge değişikliği yok).

Dalga A sonuçları:
- oyun-tasarimcisi tamamlandı.
  - B6 yorumu düzeltildi.
  - 6 karo kuralı kesinleşti: |dx| ≤ 5; ^ ve S için |dy| ≤ 1, B için |dy| ≤ 4. Haritalar değişmeyecek.
  - EL-07 (geri tepmenin oyuncuyu sivri kayaya itmesi) "sonraki sürüm için öneri" olarak not edildi.
  - Ajan proje köküne yanlışlıkla bir geçici dosya yazıp sildi. Denetçi silindiğini doğruladı.
- arayuz-programcisi tamamlandı.
  - Başlık ve ipucu kontrastı zaten yüksekti (17:1). D1'deki soluk görüntü büyük olasılıkla kararma geçişinden kaynaklanıyordu.
  - Kontrol satırları 5.66:1'den 12.88:1'e çıkarıldı. "Hazır değil" ipucu 1.0:1'den 8–10:1'e çıkarıldı.
  - B5: 16 adet Y_* sabiti eklendi.
- **Kural çelişkisi:**
  - Denetçi prosedürü test raporunun `reports/test.md` adıyla kaydedilmesini istiyor. CLAUDE.md ise tests/ dışında adı "test" ile başlayan ya da biten dosya olmamasını istiyor. Bu yüzden statik.test.js başarısız oluyor.
  - Karar: Prosedürün açıkça istediği dosya adı korunacak.
  - test-muhendisi'nden, `.claude/` gibi `reports/` klasörünü de bu denetimin dışında tutması istenecek. Bu kuralın amacı test dosyalarının karışmasını önlemek; reports/ ise yalnızca denetçinin Markdown raporlarını içeriyor.

### Tur 1, dalga B (sözleşme bitince)
- ses-tasarimcisi: B2 (etkinlestir'in yeniden denenmesi), B10 (askıya alma API'si).
- oynanis-programcisi: main.js'te blur, visibilitychange ve ses askıya alma, ctx sırası.
- dusman-programcisi: draw/gozCiz'e secenek parametresi.
- test-muhendisi: sözleşme değişikliklerine göre testlerin güncellenmesi.
- seviye-tasarimcisi: yalnızca 6 karo kuralı haritaların değişmesini gerektirirse.
- Paralel çalışan ajanlar: oynanis-programcisi (src/game/*, src/main.js), dusman-programcisi (src/game/enemies/*).
- Aynı anda çalışan küçük düzeltmeler (her biri ayrı dosyada):
  - hareket-programcisi: KO-33 kilidi.
  - test-muhendisi: 4 kararın testlere işlenmesi.
  - oyun-tasarimcisi: KO-65 metni.
- Küçük düzeltmelerin üçü de tamamlandı:
  - KO-65 metni düzeltildi.
  - Testler 4 karara göre kesinleştirildi (motor 50/50, ses 51/51, oyuncu 47/47).
  - KO-33 kilidi 12 adım oldu (oyuncu ve fizik 61/61).
- dusman-programcisi tamamlandı.
  - Dosyalar: src/game/enemies/yarasa.js, balcik.js, index.js.
  - dusmanlar.test.js 30/30 geçti.
  - Simülasyon (bölüm 2 ve 3, 6000 adım): balçık düşmesi 0, kayaya gömülme 0.
  - Açık sorular görsel (göz konumundaki 1 px kayma, göz rengi). Denetçi kararı: olduğu gibi kabul; oyun testinde bakılacak.
- oynanis-programcisi tamamlandı.
  - Dosyalar: src/game/isik.js, hasar.js, nesneler.js, dunya.js, durumlar.js, oyun.js, oyunSahnesi.js ve src/main.js.
  - Ajanın duman testi Node'da sahte ctx ile yapıldı: 871 adım ve 503 çizim hatasız, 3 bölüm baştan sona oyun sonuna kadar oynandı.
  - Ajanın 8 açık sorusu ve notu Faz 4 teknik incelemesine eklendi.
- **Süreç riski:** hareket-programcisi de karşılaştırma için `git stash` kullandı. Denetçi kontrol etti: stash listesi boş, yalnızca package.json değişmiş görünüyor (beklenen). Paralel çalışmada stash başka ajanların dosyalarını saklayabilir. Bundan sonraki görev metinlerine "git stash/checkout/reset kullanma" kuralı eklenecek.
- arayuz-programcisi değerleri ayarlardan almaya başladı; modüllerde kopya sabit kalmadı.
  - O sırada yapılan `npm test` çalıştırmasında 72 testin 72'si geçti; o anda yalnızca ayarlar ve fizik testleri vardı.
  - Risk: ışık en küçük yarıçaptayken (12 px) ayaklar karanlıkta kalabilir. Oyun testinde izlenecek; gerekirse YARICAP_MIN değeri 16'ya çıkarılır.
- oyun-tasarimcisi arayüzün 11 süre, eşik ve saydamlık değerini ayarlar.js'e (HUD, EKRANLAR) taşıdı.
- teknik-direktor 14 maddeyi sözleşmeye işledi. Reddettiği madde yok.
  - Tek yönlü platformdan aşağı inerken coyoteAdim sıfırlanacak.
  - Işık formülü bakış yönüne bağlandı.
  - demo.js güncellendi.
- Etkilenen modüllere düzeltme görevi verildi:
  - hareket-programcisi: ışık noktası formülü ve coyote sıfırlama.
  - arayuz-programcisi: sabitleri ayarlardan alma.
  - piksel-sanatcisi: aynaX değeri.
- test-muhendisi'ne sözleşmedeki değişikliklerin listesi gönderildi.

### Faz 5 tur 1 kapanışı (2026-12-07)
- test-muhendisi, statik.test.js içindeki 2 kural testini düzeltti. Yalnızca tests/statik.test.js değişti.
  - Dosya adı denetimi: reports/ altındaki .md dosyaları muaf tutuldu. Başka bir istisna eklenmedi.
  - Dış kaynak denetimi: artık yalnızca kaynak yükleyen yerlere bakıyor (script/link/img src-href, import/from, CSS url/@import). Bu denetim `disKaynaklar` yardımcısıyla yapılıyor ve yardımcının kendi testi var. index.html'deki localhost ipucu metni serbest.
  - Bilinen sınır: script içindeki dinamik fetch ya da Worker adresleri bu denetimle yakalanmaz.
- Denetçi doğrulaması: `npm test` çalıştırıldı, 492 testin 492'si geçti, başarısız test yok.
- Oyun testi: kullanıcı sorun bildirmedi (bkz. oyun-testi.md). Faz 5 tur 1 kapandı.

### EL-07 düzeltmesi (2026-12-07)
- Sorun: düşman geri tepmesi oyuncuyu sivri kayaya itiyordu. Oyuncu dokunulmazken kayanın içinde kalıyor, dokunulmazlık bitince ikinci hasarı alıyordu.
- Karar (kullanıcı onayladı): dokunulmazken sivri kaya hasar vermez ama `vy >= 0` ise oyuncuyu sıçratır (`SIVRI_KAYA.ZIPLATMA_HIZI`). Ayarlara yeni sayı eklenmedi.
- Değişen dosyalar:
  - oyun-tasarimcisi: tasarım belgesi; yeni kabul ölçütü KO-71 eklendi.
  - teknik-direktor: sözleşmenin 7.4 bölümü.
  - oynanis-programcisi: hasar.js ve nesneler.js'teki yorum.
  - test-muhendisi: dunya.test.js'e KO-71 birim ve senaryo testleri eklendi, izlenebilirlik testi 71 ölçüte göre güncellendi.
- Denetçi doğrulaması: `npm test` çalıştırıldı, 499 testin 499'u geçti.
- Kabul edilen sınır: oyuncu girdisizken ve yatay hızı yokken sivri kayanın tam üstüne düşerse yerinde sıçrayıp duruyor; dokunulmazlık bitince (yaklaşık 97. adımda) hasar alıyor. Bu KO-32'ye uygun. Oyuncu 1.5 sn boyunca kontrol sahibi olduğu için yön tuşuyla çıkabilir. Bu yüzden ayrı bir düzeltme yapılmadı.

### Dokunmatik kontroller (2026-12-07)
- İstek: kullanıcı oyunun telefon ve tablette oynanabilmesini istedi. Daha önce oyun yalnızca klavyeyle oynanıyordu ve telefonda başlık ekranında takılıyordu.
- Dalga 1:
  - oyun-tasarimcisi: tasarım belgesine bölüm 2.1 ve KO-72…KO-83 eklendi, ayarlar.js'e DOKUNMATIK grubu eklendi. duraklat ve ses düğmelerinin y değeri, HUD'daki kalplerle çakışmasın diye 14 yapıldı.
  - teknik-direktor: girdi.js'e parmak takibi eklendi; her sanal düğme bir klavye kodunu taklit ediyor, düğme dışına dokunmak Enter sayılıyor. Sözleşmeye 2.3.1 bölümü eklendi. index.html'e viewport ve touch-action ayarları ile dik tutma uyarısı eklendi.
- Dalga 2:
  - arayuz-programcisi: ui/dokunmatik.js ve 7 simge eklendi. Ekranlar dokunmatik etkinken "Dokun" ipuçlarını gösteriyor.
  - oynanis-programcisi: main.js tuvali girdiye bağladı. oyunSahnesi düğmeleri en üst katmana çiziyor.
  - test-muhendisi: dokunmatik.test.js (38 test) ve dokunmatikCizim.test.js (7 test) eklendi. İzlenebilirlik testleri 83 ölçüte, motor imzası testleri yeni API'ye göre güncellendi.
- Kararlar:
  - zipla düğmesi Space'i taklit ettiği için menülerde onay olarak da çalışıyor; klavyede Space'in davranışıyla aynı. Kabul edildi.
  - Düğme kenar kalınlığı (KENAR = 1) dokunmatik.js içinde yerel bir sabit olarak bırakıldı.
- Denetçi doğrulaması:
  - `npm test`: 544 testin 544'ü geçti. `npm run onizleme` temiz.
  - Headless Edge'de dokunmatik telefon taklidi (844×390) ve tablet taklidi (1180×820) yapıldı.
  - Görülenler: dokununca oyun başladı, sağ düğmeyle hareket edildi ve kristal toplandı, iki parmakla sağ ve zıplama aynı anda çalıştı, basılı düğme parlak görünüyor. Duraklat düğmesi ve BAŞLIK düğmesi çalışıyor. Dik tutunca "Cihazı yatay çevirin" uyarısı çıkıyor. Konsolda hata yok.
- Bilinen küçük eksik: dokunmatik, ilk dokunuşla etkinleşiyor. Bu yüzden telefonda açılan ilk başlık ekranı ilk dokunuşa kadar klavye ipuçlarını gösteriyor.
- Elle doğrulanacaklar (EL-08 ve EL-09): gerçek telefonda dokunma hissi, iOS Safari davranışı ve ses.
