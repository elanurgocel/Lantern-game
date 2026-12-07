# Fener: Karanlık Mağara — Oyun Tasarım Belgesi

Bu belge ve `src/ayarlar.js` oyunun tek doğru kaynağıdır. Sayısal her değer `src/ayarlar.js` içinde adlandırılmış bir sabittir; belgede `GRUP.AD` biçiminde anılır ve parantez içinde değeri yazılır. İkisi çelişirse hata vardır ve oyun-tasarimcisi düzeltir.

Birimler: uzunluk piksel, hız piksel/sn, ivme piksel/sn², süre saniye. Işık "puan" cinsindendir (0–100). Süreleri adıma çevirme: `adım = Math.round(saniye * ZAMAN.ADIM_HZ)`.

## 1. Oyunun özü

Fener, sırtındaki lambayla zifiri karanlık bir mağarada çıkışa yürüyen küçük bir robottur; lambası her saniye söner, ışık kristalleri onu yeniden yakar.

- 3 bölüm. Hedef toplam süre: ilk oynayışta 10–15 dakika (`BOLUM_GENEL.HEDEF_SURE_MIN_DK` = 10, `HEDEF_SURE_MAKS_DK` = 15).
- Her bölümün başında: ışık `ISIK.BASLANGIC` (100), can `CAN.MAKS` (3), toplanan kristal 0.
- Özgün kimlik: ekran, Fener'in ışık dairesi dışında siyahtır; dünya kaya, kristal ve balçık ışıltısı gibi birkaç sıcak/soğuk renk lekesinden oluşur. Ses damlayan, yankılanan bir mağara havasındadır.

## 2. Kontroller

Oyun klavyeyle ya da dokunmatik ekranda ekran düğmeleriyle oynanır (fare ile oynanmaz). Klavye değerleri `KONTROL` (KeyboardEvent.code):

| Eylem | Tuşlar |
|---|---|
| Sola / sağa | `ArrowLeft`, `KeyA` / `ArrowRight`, `KeyD` |
| Zıplama | `Space`, `ArrowUp`, `KeyW` |
| Platformdan aşağı inme | `ArrowDown` ya da `KeyS` basılıyken zıplama tuşuna basmak |
| Duraklat / devam | `Escape`, `KeyP` |
| Başlat / onay (başlık, ölüm, bölüm sonu, oyun sonu) | `Enter`, `Space` |
| Duraklatmadayken başlığa dön | `KeyQ` |
| Sesi aç/kapat | `KeyM` |

Aynı eylemin birden çok tuşu aynı anda basılı olabilir; eylem, tuşlardan en az biri basılıysa etkindir. Sol ve sağ aynı anda basılıysa yatay girdi 0'dır.

### 2.1 Dokunmatik kontroller

Telefon ve tabletlerde oyun ekran düğmeleriyle oynanır. Düğmeler yeni bir girdi türü değil, var olan klavye tuşlarının taklitçisidir; oyun mantığı değişmez. Sayılar `DOKUNMATIK` içindedir; koordinatlar iç çözünürlükte (320×180) pikseldir, dokunma alanı çizilen dikdörtgenle aynıdır.

| Düğme (`DOKUNMATIK.DUGMELER.ad`) | Taklit ettiği tuş | x, y, genişlik × yükseklik (piksel) | Ne zaman çizilir / etkindir |
|---|---|---|---|
| `sol` | `ArrowLeft` | 6, 146, 28 × 28 | her zaman (dokunmatik etkinse) |
| `sag` | `ArrowRight` | 38, 146, 28 × 28 | her zaman |
| `asagi` | `ArrowDown` | 70, 146, 28 × 28 | her zaman |
| `zipla` | `Space` | 282, 142, 32 × 32 | her zaman |
| `duraklat` | `Escape` | 298, 14, 18 × 18 | her zaman |
| `ses` | `KeyM` | 276, 14, 18 × 18 | her zaman |
| `baslik` | `KeyQ` | 136, 140, 48 × 18 | yalnızca DURAKLATMA durumunda çizilir ve etkindir |

Kurallar:
- **Basılı kalma**: bir dokunuş (parmak) bir düğmenin dikdörtgeninin içindeyken o düğmenin tuşu basılıdır; parmak kalkınca (`pointerup`) ya da iptal olunca (`pointercancel`) tuş bırakılır. Parmak basılı düğmeden bir başkasının üstüne kayarsa eskisi bırakılır, yenisi basılır (bir parmak, o anda hangi düğmenin üstündeyse onu basılı tutar; hiçbirinin üstünde değilse hiçbir düğme basılı değildir).
- **Çoklu dokunuş**: her parmak ayrı izlenir (`pointerId`); örn. bir parmak `sol`, öbürü `zipla` üzerinde olabilir. Bir düğmeyi birden çok parmak basılı tutabilir; en az bir parmak varsa basılıdır.
- **Onay**: hiçbir düğmeye denk gelmeyen dokunuş (başlangıç anında), `Enter` tuşuna basılıp bırakılmış gibidir (başlık, ölüm, bölüm sonu, oyun sonu ekranlarında onay; mevcut `ONAY_BEKLEMESI` kuralları aynen geçerlidir). Düğmeler oynanırken yalnızca kendi tuşlarını taklit eder; `Enter` OYNANIYOR ve DURAKLATMA durumlarında etkisizdir (oyun mantığında yalnızca BASLIK, OLUM, BOLUM_SONU, OYUN_SONU onay kabul eder), yani oynarken boş ekrana dokunmak zararsızdır. Not: `zipla` düğmesi `Space` taklit ettiğinden ve `Space` aynı zamanda onay tuşu (`KONTROL.ONAY`) olduğundan, onay ekranlarında `zipla` düğmesine basmak da onaydır; kabul edilmiş bir yan etkidir.
- **Aşağı inme**: `asagi` basılıyken `zipla`ya basmak, klavyedeki `ArrowDown` + `Space` kuralının aynısıdır (bölüm 3, tek yönlü platform).
- **Duraklatma**: `duraklat` düğmesi `Escape` gibi OYNANIYOR ↔ DURAKLATMA geçişi yapar. `baslik` düğmesi yalnızca duraklatma ekranında çizilir ve `KeyQ` gibi başlığa döndürür; duraklatma menüsü yazıları y 92–135 aralığında bittiğinden y 140–158'deki düğmeyle çakışmaz.
- **Görünme**: düğmeler ancak ilk dokunmatik dokunuştan (`pointerType` = `"touch"`) sonra görünür ve etkin olur; o ilk dokunuş da yukarıdaki kurallarla işlenir. Fare ve kalem (`"mouse"`, `"pen"`) dokunuşları düğmeleri ETKİNLEŞTİRMEZ ve hiçbir şey yapmaz. Dokunmatik etkinleşince klavye de çalışmaya devam eder (ikisi birlikte kullanılabilir; bir eylem, herhangi bir kaynağı basılıysa etkindir). Etkinleşme kalıcı değildir (sayfa yenilenince sıfırlanır) ve klavye/fare kullanıcısında hiçbir şey değişmez.
- **Çizim**: yarı saydam piksel düğmeler; basılı değilken `DOKUNMATIK.SAYDAMLIK` (0.35), basılıyken `BASILI_SAYDAMLIK` (0.65) opaklığıyla, ışık dairesi karartmasının ÜSTÜNDE (karanlıkta da görünür). Tarayıcı penceresindeki dokunuş konumu, tuval ölçeği ve konumu hesaba katılarak iç koordinata çevrilir (tam sayı ölçek ve ortalamadan doğan boşluklar düğme dışıdır).
- **Yerleşim gerekçesi**: sol/sağ/aşağı sol başparmak, zıplama sağ başparmak içindir. `duraklat` ve `ses` y 14'te durur çünkü y 4–12 sağ üst köşede can kalpleri (x 288–316) vardır; HUD ışık çubuğu (x 4–68, y 4–10), kristal sayacı (x 4, y 14) ve üst orta süreyle çakışmaz. Hiçbir düğme ekran kenarını aşmaz ve düğmeler birbirine değmez.
- **Yatay uyarı**: telefon dik tutulursa sayfa "Cihazı yatay çevirin" uyarısı gösterir (`index.html`, teknik-direktor sorumluluğunda; oyun mantığı etkilenmez).
- **Sınır**: yalnızca `pointer` olayları (dokunma); çok parmaklı kaydırma/yakınlaştırma, titreşim ve jiroskop yoktur.

## 3. Hareket

Oyuncu çarpışma kutusu `OYUNCU.KUTU_GENISLIK` × `KUTU_YUKSEKLIK` (10 × 14 piksel); 16×16 sprite, kutunun sol üstünden (`SPRITE_OFSET_X` 3, `SPRITE_OFSET_Y` 2) geriye çizilir. Hız ve konum kesirli tutulur; çizimde yuvarlanır.

| Sabit | Değer | Anlamı |
|---|---|---|
| `HAREKET.MAKS_HIZ_X` | 100 piksel/sn | yatay azami hız |
| `HAREKET.YER_IVME` | 800 piksel/sn² | yerde girdi varken ivme (adımda 13.33 piksel/sn) |
| `HAREKET.YER_SURTUNME` | 1000 piksel/sn² | yerde girdi yokken yavaşlama (6 adımda 100'den 0'a) |
| `HAREKET.HAVA_IVME` | 600 piksel/sn² | havada girdi varken |
| `HAREKET.HAVA_SURTUNME` | 200 piksel/sn² | havada girdi yokken |
| `HAREKET.YERCEKIMI` | 1500 piksel/sn² | adımda 25 piksel/sn |
| `HAREKET.MAKS_DUSME_HIZI` | 480 piksel/sn | düşme hızı sınırı |
| `ZIPLAMA.ZIPLAMA_HIZI` | 400 piksel/sn | zıplama başlangıç hızı (yukarı) |
| `HAREKET.ASAGI_INIS_SURESI` | 0.2 sn | tek yönlü platformu yok sayma süresi |

**Adım sırası** (her 1/60 sn güncellemede, bu sırayla):
1. Zamanlayıcıları güncelle (coyote, tampon, dokunulmazlık, geri tepme kilidi).
2. Yatay girdiye göre `vx`: girdi yönündeyse ivme uygula ve `MAKS_HIZ_X` ile kırp; girdi yoksa sürtünmeyle 0'a doğru azalt (0'ı geçmez). Zeminde ivme/sürtünme `YER_*`, havada `HAVA_*`. Geri tepme kilidi etkinken girdi yok sayılır, yalnızca sürtünme uygulanır. Girdi mevcut hıza zıt yöndeyse de aynı ivme uygulanır (ek bir "dönüş ivmesi" yok).
3. Zıplama başlatma (bölüm 4): koşullar sağlanırsa `vy = -ZIPLAMA_HIZI`.
4. Değişken zıplama kırpması (bölüm 4).
5. Yerçekimi: `vy = min(vy + YERCEKIMI * ADIM, MAKS_DUSME_HIZI)`.
6. Önce x ekseninde `x += vx * ADIM` ve katı karolarla çözümle (çarpınca `vx = 0`); sonra y ekseninde `y += vy * ADIM` ve çözümle (yere inince `vy = 0` ve "yerde" bayrağı; tavana çarpınca `vy = 0`).

**Tek yönlü platform (`=`)**: yalnızca yukarıdan inerken katıdır: oyuncu kutusunun altı, adım başında platform üstündeyse (önceki alt ≤ platform üstü) ve `vy ≥ 0` ise durur. Alttan ve yandan geçilir. Oyuncu `=` üzerindeyken Aşağı basılıyken zıplama tuşuna basarsa zıplamaz; `ASAGI_INIS_SURESI` boyunca tüm tek yönlü platformları yok sayar ve düşer (bu sürede en az 32 piksel iner).

**Kaya (`#`)** her yönden katıdır. Sivri kaya (`^`) katı değildir, yalnızca hasar kutusu vardır.

**Hesaplanan yükseklikler** (bu adım sırasıyla, ayrık):
- Tuş sürekli basılı: hızlar sırayla -375, -350, …, -25, 0; yükselme toplamı `25 × (1+2+…+15) / 60` = **50.0 piksel** (`ZIPLAMA.BEKLENEN_TEPE_YUKSEKLIGI`), tepeye 16. adımda ulaşır (`BEKLENEN_TEPE_ADIMI`). Bu 3.125 karodur: 3 karo yüksekliğindeki basamağa çıkılır (48 piksel), 4 karoluğa çıkılmaz.
- Zıplamanın hemen ardından tuş bırakılırsa (basış adımında basılı, sonraki adımda bırakılmış): **12.5 piksel** (`BEKLENEN_KISA_TEPE_YUKSEKLIGI`).
- Yatay: azami hızla düz zeminden yapılan zıplama 31 adım (0.52 sn) havada kalır, yaklaşık 51.7 piksel (3.25 karo) yol alır; bu yüzden zorunlu boşluk üst sınırı 3 karodur (`BOLUM_GENEL.MAKS_BOSLUK_KARO`), 2 karo rahat, 3 karo coyote time gerektirecek kadar sıkıdır.

## 4. Oyun hissi

- **Coyote time** `ZIPLAMA.COYOTE_SURESI` = 0.1 sn (6 adım): oyuncu yerdeyken sayaç 6'ya kurulur; yerde değilken her adım 1 azalır; sayaç > 0 iken zıplama başlatılabilir. Zıplama başlayınca sayaç 0 olur (havada ikinci zıplama yok). Zıplayarak yerden ayrılınca coyote kullanılamaz.
- **Zıplama tamponu** `ZIPLAMA.TAMPON_SURESI` = 0.1 sn (6 adım): zıplama tuşuna basıldığı adımda tampon sayacı 6'ya kurulur, her adım 1 azalır. Oyuncu yerdeyse (ya da coyote > 0) ve tampon > 0 ise zıplama başlar ve tampon 0 olur. Tuşu basılı tutmak tek başına yeniden zıplama üretmez; yeni basış ("tuş aşağı" olayı) gerekir.
- **Kısa zıplama**: yükselirken (`vy < 0`) zıplama tuşu basılı değilse `vy = max(vy, -ZIPLAMA.KISA_ZIPLAMA_HIZ_SINIRI)` (-150). Kırpma yalnızca hız bu sınırdan daha negatifse etki eder; böylece kırpma bir kez uygulanır. Tuş yukarı yönde ilerleyen zıplamanın herhangi bir anında bırakılabilir.
- Tampon ile başlayan zıplamada tuş çoktan bırakılmışsa kısa zıplama olur.

## 5. Işık mekaniği

Sabitler `ISIK` ve `KRISTAL` içindedir.

- Başlangıç `ISIK.BASLANGIC` = 100, üst sınır `ISIK.MAKS` = 100.
- Azalma `ISIK.AZALMA_HIZI` = 2.5 puan/sn (adımda 2.5/60). Dolu ışık 40 sn dayanır. Işık yalnızca "oynanıyor" durumunda azalır (duraklatmada, ölüm/bölüm sonu ekranında azalmaz). Dokunulmazlık sırasında da azalır.
- Kristal (`*`) `KRISTAL.KAZANC` = +25 puan (10 sn ömür), `ISIK.MAKS` ile kırpılır. Toplama kutusu karo ortasında `KRISTAL.KUTU` = 10 piksel; oyuncu kutusuyla kesişince toplanır, haritadan kalkar, kristal sayacı 1 artar. Işık doluyken de toplanır (sayaç artar).
- **Işık noktası kararı (seçenek a, KULLANICI KARARI)**: ışık sırttaki lambadan çıkar. Kutu merkezi sprite koordinatında (8, 9), lamba (6.0, 1.5) olduğundan ofsetler `OYUNCU.ISIK_NOKTASI_OFSET_X` = 2.0 (yatay büyüklük) ve `ISIK_NOKTASI_OFSET_Y` = -7.5 (yukarı). Sağa bakarken lamba solda (x = merkez - 2.0), sola bakarken sağdadır (x = merkez + 2.0); yani x = merkez.x - yon * 2.0, yon sağa +1, sola -1. Not (tasarımcının çekincesi, kayda geçsin): `YARICAP_MIN` = 12 iken lamba ayaklardan yaklaşık 14.5 px yukarıdadır; çok düşük ışıkta (yarıçap < ~14.5) Fener'in ayakları ışığın dışında kalır. Bu bilerek kabul edilen bir bedeldir; oyun testinde izlenecek, gerekirse `YARICAP_MIN` yükseltilir.
- **Işık yarıçapı** (piksel, merkez = lamba noktası: kutu merkezi + (-yon * `OYUNCU.ISIK_NOKTASI_OFSET_X`, `OYUNCU.ISIK_NOKTASI_OFSET_Y` = -7.5)):

```
ışık <= 0 ise yarıçap = 0
aksi halde yarıçap = YARICAP_MIN + (YARICAP_MAX - YARICAP_MIN) * (ışık / ISIK.MAKS)
                   = 12 + 60 * (ışık / 100)
```
  Örnekler: ışık 100 → 72 piksel; 50 → 42; 25 → 27; 1 → 12.6; 0 → 0.
- Çizim: yarıçapın dışı tamamen `PALET.ZIFIRI`; `ISIK.YUMUSAK_KENAR` = 10 piksellik bantta 2–3 kademeli, tramlı (dither) geçiş. Işık ≤ `ISIK.DUSUK_ISIK_ESIGI` (25) iken çizilen yarıçap `KIRPISMA_GENLIGI` = 0.08 oranında titrer; bu yalnızca çizimdir, oyun mantığı (düşman algılaması dahil) titremesiz yarıçapı kullanır.
- Her zaman görünen (ışık dairesinden bağımsız) küçük ışıklar: kristal `KRISTAL.PARLAMA_YARICAPI` 12, kontrol noktası (aktif 28, pasif 10), kapı (kapalı 14, açık 28), düşman gözleri 2 piksel.
- **Işık sıfırlanınca**: Fener söner (Bölüm 6'daki "sönme" akışı): oyuncu donar, `GECIS.SONME_ANIMASYONU` = 1.2 sn ışık dairesi 0'a kapanır, ölüm ekranı gelir, son kontrol noktasından yeniden başlar.
- Düşük ışık eşiği KESİN KURAL: karşılaştırma "<=" ile yapılır (`ışık <= ISIK.DUSUK_ISIK_ESIGI`); ışık tam 25 iken uyarı etkindir, 25.01 iken değildir.
- Düşük ışık uyarısı: ışık ≤ 25 olunca bir kez, sonra ışık ≤ 25 kaldığı sürece `ISIK.DUSUK_ISIK_SES_TEKRARI` = 4 sn'de bir "isik_az" sesi; HUD çubuğu `HUD.CUBUK_YANIP_SONME_ARALIGI` = 0.25 sn aralıkla yanıp söner.

## 6. Can ve hasar

- Can `CAN.MAKS` = 3. Her hasar `CAN.HASAR` = 1 can ve ek olarak `ISIK.HASAR_KAYBI` = 15 puan ışık götürür (ışık 0'ın altına inmez).
- Hasar kaynakları: sivri kaya (hasar kutusu karo içinde x 2, y 8, 12×8), yarasa, balçık. Hasar yalnızca oyuncu dokunulmaz değilken ve "oynanıyor" durumundayken uygulanır; kutu kesişimi ölçütüdür.
- **Dokunulmazlık** her hasardan sonra `CAN.DOKUNULMAZLIK` = 1.5 sn (90 adım): hasar alınmaz; sprite `CAN.YANIP_SONME_ARALIGI` = 0.08 sn aralıkla gizlenir/gösterilir. Kristal ve kapı etkileşimleri sürer.
- **Düşman hasarı geri tepmesi**: `vx = ±CAN.DUSMAN_GERI_TEPME_X` (140; düşman merkezinden oyuncu merkezine doğru yön, eşitse oyuncunun baktığı yönün tersi), `vy = CAN.DUSMAN_GERI_TEPME_Y` (-180); `CAN.GERI_TEPME_KILIDI` = 0.2 sn yatay girdi yok sayılır.
- **Sivri kaya hasarı**: hasarla birlikte `vy = SIVRI_KAYA.ZIPLATMA_HIZI` (-260 piksel/sn; ~22 piksel yükselir), yatay hıza dokunulmaz, kilit yok. Dokunulmazlık biterken hâlâ sivri kayanın içindeyse yeniden hasar alır (aşağıdaki sıçratma kuralı nedeniyle bu çok nadirdir, ama kural geçerlidir).
- **Dokunulmazken sivri kaya**: oyuncu dokunulmazken (ve sönme yokken) sivri kaya hasar kutusuyla kesişir ve `vy >= 0` ise hasar almaz, ancak `vy = SIVRI_KAYA.ZIPLATMA_HIZI` (-260 piksel/sn) uygulanır ve `yerde = false` olur; yatay hız, can, ışık ve dokunulmazlık sayacı değişmez, olay yayımlanmaz, kilit yok. `vy < 0` ise (zaten yükseliyor) hiçbir şey olmaz. Amaç: düşman geri tepmesi oyuncuyu sivri kayaya itse bile oyuncu kayanın içinde takılı kalmaz.
- **Can 0 ya da ışık 0**: ikisi de "sönme" tetikler (sebep kaydedilir: "can" ya da "ışık"). Sönme sırasında oyuncu donar, düşmanlar durur, dokunulmazlık ve hasar devre dışıdır; ölüm sayacı +1.
- **Yeniden doğma**: kontrol noktasında (yoksa `P`'de) can `CAN.MAKS`, ışık `ISIK.YENIDEN_DOGMA` = 80, hız 0, `CAN.YENIDEN_DOGMA_DOKUNULMAZLIK` = 1.0 sn dokunulmazlık. Konum: karonun yatay ortası, oyuncu kutusunun altı karonun altı.
- **Sıfırlananlar**: oyuncu konumu/hızı, can, ışık (80), tüm düşmanlar (başlangıç konumu ve durumu, DEVRIYE), zamanlayıcılar.
- **Korunanlar**: toplanan kristaller (haritadan kalkmış kalır, sayaç sürer), etkinleşmiş kontrol noktaları, bölüm süresi (saymaya devam eder), ölüm sayısı, bölüm numarası.

## 7. Düşmanlar

**Algılama noktası (kesin)**: tüm algılama, bırakma ve kovalama ölçümlerinde oyuncunun noktası oyuncu KUTU MERKEZİDİR (lamba ofseti kullanılmaz). Işık merkezi yalnızca aşağıdaki "aydınlık" ölçütünde kullanılır.

Düşmanlar öldürülemez; kaçılır ya da ışıkla yönetilir. "Aydınlık" = düşman merkezi ile oyuncu ışık merkezi arası uzaklık ≤ güncel ışık yarıçapı (titremesiz). Düşmanların gövdesi yalnızca ışık dairesinde görünür; gözleri her zaman görünür.

### 7.1 Yarasa (havada uçar; `YARASA`)

Çarpışma kutusu 12×8. Yarasa katı karolardan geçmez (eksen eksen çarpışma; çarpınca o eksendeki hızı 0). Ev konumu = haritadaki `B` karosunun merkezi. Yerçekimi uygulanmaz.

| Durum | Davranış | Çıkış koşulu |
|---|---|---|
| DEVRIYE | Ev x'inin ±`DEVRIYE_GENISLIGI` (40) ilerisinde `DEVRIYE_HIZI` (30 piksel/sn) ile yatay gidip gelir; dikeyde ev y'sine göre `SALINIM_GENLIGI` (4) piksel, `SALINIM_PERIYODU` (2 sn) ile sinüs salınımı. Duvara çarparsa yön değiştirir. | Oyuncu algılama mesafesinde → KOVALA |
| KOVALA | Her adım oyuncu merkezine doğru birim vektör × `KOVALAMA_HIZI` (55 piksel/sn) hız. | (a) Oyuncuya hasar verdi → GERI_CEKIL; (b) oyuncu `ALGILAMA × BIRAKMA_CARPANI` (1.5) uzaklığını aştı ya da KOVALA süresi `KOVALAMA_AZAMI_SURE` (6 sn) doldu → DONUS (süre dolduysa `YENIDEN_ALGILAMA_BEKLEMESI` 2 sn algılama kapalı) |
| GERI_CEKIL | Oyuncudan uzağa `GERI_CEKILME_HIZI` (80) ile `GERI_CEKILME_SURESI` (0.8 sn) | süre bitti → DONUS |
| DONUS | Ev konumuna `DONUS_HIZI` (50) ile uçar | ev ile uzaklık ≤ `DONUS_VARIS_MESAFESI` (2) → DEVRIYE; oyuncu algılanırsa (bekleme yoksa) → KOVALA |

- **Algılama mesafesi** (merkezler arası, piksel) = `ALGILAMA_TABAN` (48) + `ALGILAMA_ISIK_KATSAYISI` (0.5) × ışık yarıçapı. Işık 100'de 84, ışık 25'te 61.5, ışık 1'de 54.3. Parlak ışık yarasaları çeker: ışığı korumak ile fark edilmemek arasında bir takas.
- Yarasa 55, oyuncu 100 piksel/sn; açık alanda kaçmak mümkündür. GERI_CEKIL ve DONUS sırasında hasar verir (temas hâlâ tehlikelidir).

### 7.2 Balçık (platformda devriye; `BALCIK`)

Çarpışma kutusu 12×10. Yerçekimi uygulanır (doğarken zemine oturur), yalnızca yatay yürür. Başlangıç yönü: sağ. **Kenarda ve duvarda döner** (platformdan hiç düşmez).

- Duvar yoklaması: yürüme yönünde, kutu kenarından `KENAR_YOKLAMA` (1) piksel ötede ve kutu dikey ortasında bir nokta katı karodaysa duvar vardır.
- Kenar yoklaması: yürüme yönünde, kutu kenarından 1 piksel ötede ve kutu altından 1 piksel aşağıda nokta ne katı karo ne de tek yönlü platformsa kenar vardır.

| Durum | Davranış | Çıkış koşulu |
|---|---|---|
| DEVRIYE | `DEVRIYE_HIZI` (28 piksel/sn; aydınlıkta ×`ISIK_HIZ_CARPANI` 0.5 = 14) ile yürür | duvar/kenar → DUR; oyuncu algılandı → KOVALA |
| DUR | Hız 0, `DONUS_BEKLEMESI` (0.6 sn) bekler, süre bitince yönü çevirir | süre bitti → DEVRIYE; oyuncu algılandı → KOVALA |
| KOVALA | Oyuncuya doğru (|dx| yönü) `KOVALAMA_HIZI` (44; aydınlıkta ×0.5 = 22) ile yürür. Önünde duvar/kenar varsa hızı 0 olur ve KOVALA'da kalır (dönmez, düşmez). | oyuncu bırakma mesafesinde değil → DEVRIYE (bıraktığında yönü korur) |

- **Algılama**: |dx| ≤ `ALGILAMA_X` (64) ve |dy| ≤ `ALGILAMA_Y` (20) (merkezler arası, piksel). **Bırakma**: |dx| > `BIRAKMA_X` (96) ya da |dy| > `BIRAKMA_Y` (32).
- **Işığa tepki**: balçık aydınlıkta yavaşlar (çekinir), karanlıkta hızlıdır. Işık yüksekken balçığa karşı güvenlidir ama ışığı hızlı tüketmemek gerekir.
- Balçık hasar verince durum değişmez; geri tepme + dokunulmazlık yeniden hasarı önler.

## 8. Kontrol noktası ve çıkış

- **Kontrol noktası (`C`, işaret feneri)**: oyuncu kutusu, karo alt-ortasındaki `KONTROL_NOKTASI.KUTU` (12 piksel) kutuyla kesişince etkinleşir. İlk etkinleşmede ışık `+ISIK_ODULU` (40, `ISIK.MAKS` ile kırpılır) ve can `CAN.MAKS`'a tamamlanır; sonraki temaslar bir şey yapmaz. Yeni bir kontrol noktası etkinleşince öncekinin yeniden doğma noktası olma özelliği sona erer ama etkin görünür kalır (parlak). Etkin olan, en son etkinleşendir. Hiçbiri etkin değilse yeniden doğma `P`'dedir. Etkinleşme anında "kontrol_noktasi" sesi çalar.
- **Çıkış kapısı (`E`)**: bölümdeki toplanan kristal sayısı ≥ `BOLUMLER[i].gerekliKristal` (3, 4, 5) olunca kapı açılır (kapalı → açık; bir kez "kapi_acildi" sesi ve ortada "Kapı açıldı!" iletisi `KAPI.KAPALI_MESAJ_SURESI` = 2 sn). Kapı açıkken oyuncu kutusu karo ortasındaki `KAPI.KUTU` (12 piksel) ile kesişince bölüm biter. **Aynı adımda kapı ve sönme (kesin)**: oyuncu kapıya değdiği adımda ışık ya da can da bitiyorsa SÖNME KAZANIR; bölüm bitmez, Fener söner ve son kontrol noktasından yeniden başlar.
- "Kontrol noktası!" iletisi `HUD.MESAJ_SURESI` = 2 sn ekranda kalır. Kapalıyken temas edilirse ortada "Kapı kapalı: N kristal daha" iletisi (2 sn) gösterilir ve "kapi_kapali" sesi en sık `KAPI.KAPALI_SES_ARALIGI` = 1 sn'de bir çalar.

## 9. Bölüm akışı

Zorunlu rota boşluk/basamak sınırları, oyuncunun hareketinden türer: boşluk ≤ `azamiBosluk`, basamak ≤ `azamiYukselis` (karo). Mutlak üst sınırlar `BOLUM_GENEL.MAKS_BOSLUK_KARO` = 3 ve `MAKS_YUKSELIS_KARO` = 3. Tüm değerler `BOLUMLER[i]` içindedir.

| | Bölüm 1 "İlk Kıvılcım" | Bölüm 2 "Sızıntı Galerisi" | Bölüm 3 "Kara Kalp" |
|---|---|---|---|
| Öğrettiği | hareket, zıplama, tek yönlü platform, ışık ve kristal, sivri kaya | balçık (ilk yarı), yarasa (ikinci yarı), ışığın düşmana etkisi | hepsi birlikte, dar kristal bütçesi |
| Boyut (karo, genişlik × yükseklik) | 80–100 × 12–16 | 100–130 × 14–20 | 130–170 × 16–24 |
| Kapı için kristal / haritadaki toplam | 3 / en az 8 | 4 / en az 10 | 5 / en az 12 |
| Kontrol noktası | 1–2 | 2–3 | 3–4 |
| Sivri kaya | 4–12 | 6–16 | 12–24 |
| Yarasa | 0 | 2–4 | 4–7 |
| Balçık | 0 | 3–6 | 5–8 |
| Azami zorunlu boşluk / basamak (karo) | 2 / 2 | 2 / 3 | 3 / 3 |
| Işık kaynakları arası azami Öklid mesafe (karo) | 20 | 22 | 24 |

**Işık kaynağı ilkesi**: "ışık kaynağı" = `P`, her `*`, her `C`. (a) Her ışık kaynağının, kendisi hariç, en yakın başka bir ışık kaynağına uzaklığı (karo merkezleri, Öklid) ≤ `isikKaynagiAzamiMesafe`. (b) `E` kapısına en yakın ışık kaynağı da bu mesafe içindedir. Gerekçe: bir kristal 10 sn, dolu ışık 40 sn dayanır; 20–24 karo (320–384 piksel) hat boyunca zorlayıcı ama yetebilen bir tempo verir. Bölüm 1 ışığı öğretir, bu yüzden kristaller yoğun; Bölüm 3'te seyrektir.

**Rota ilkeleri**: Bölüm 1'de hiç düşman yoktur. Bölüm 2'nin ilk yarısında yalnızca balçık, ikinci yarısında yarasa da vardır. Hiçbir düşman, bölümün `P` noktasının 8 karo yakınında yerleştirilmez. **Kontrol noktası güvenli alanı**: her `C` karosunun iki yanında, `C` karosu dahil 6 karo genişliğinde bir alan güvenlidir; yani `|dx| ≤ 5` (dx = tehlike karosunun sütunu − `C` sütunu, 6. karo yani `|dx| = 6` HARİÇ, `dx = 0` dahil). Satır payı: sivri kaya `^` ve balçık `S` için `|dy| ≤ 1`, yarasa `B` için `|dy| ≤ 4` (dy = satır farkı). Bu alanda `^`, `S` ve `B` karosu bulunmaz. Gerekçe: yeniden doğan oyuncunun 1.0 sn dokunulmazlığı ve ilk adımları tehlikesiz kalsın; `C` karosu sayımın ilk karosudur. Bu okuma mevcut haritaları değiştirmeyi gerektirmez (mevcut test `|dx| < 6` ile aynıdır).

**Bölüm geçişi**: kapıdan geçince "bölüm sonu" ekranı; Onay'la sıradaki bölüm yüklenir (ışık 100, can 3, kristal 0). **Son bölümde (Bölüm 3) BOLUM_SONU ekranı atlanır**: kapıdan geçince doğrudan OYUN_SONU'na geçilir (bölüm sonu verileri oyun sonu ekranında özetlenir; `bolum-bitti` olayı yine `sonBolum: true` ile yayımlanır).

**Süre ölçümü**: adım sayacıyla (`süre = adım / ZAMAN.ADIM_HZ`). Yalnızca "oynanıyor" ve "sönme animasyonu" durumlarında sayılır; duraklatma, ölüm ekranı (animasyondan sonrası), bölüm sonu ve başlıkta sayılmaz. Bölüm süresi bölüm başında 0'dan başlar; toplam süre bölüm sürelerinin toplamıdır. Yeniden doğma süreyi sıfırlamaz.

**Süre biçimi**: `M:SS.d` (dakika, iki haneli saniye, 1 ondalık, kesilir): 83.57 sn → `1:23.5`, 5 sn → `0:05.0`.

**En iyi süre**: yalnızca oyun sonunda (3 bölüm tamamlanınca) toplam süre, kayıtlı değerden küçükse ya da kayıt yoksa `localStorage[KAYIT.ANAHTAR]` içine saniye (sayı) olarak yazılır. Bozuk/sayı olmayan/negatif kayıt "kayıt yok" sayılır. `localStorage` kullanılamazsa oyun hata vermez, rekor yalnızca o oturumda tutulur.

## 10. Ekranlar

Durumlar: BASLIK, OYNANIYOR, DURAKLATMA, SONME (animasyon), OLUM (ölüm ekranı), BOLUM_SONU, OYUN_SONU. Ekranlar arasındaki kararma `GECIS.KARARMA_SURESI` = 0.35 sn.

- **Başlık**: oyun adı, "Başlamak için Enter", kontrol özeti, en iyi süre (yoksa "—"). Bu ekranda ilk tuş/tıklama sesi ve müziği başlatır (AudioContext kısıtı).
- **Oyun içi gösterge (HUD)**: sol üstte ışık çubuğu (`HUD.ISIK_CUBUGU_*`: x 4, y 4, 64×6; doluluk = ışık/100 × 64 piksel, yuvarlanır); altında (x 4, y 14) kristal sayacı `N/gerekli` (kapı açılınca vurgulanır); sağ üstte kalan canlar kalp simgesiyle (sağ kenardan 4, aralık 10); üst ortada bölüm süresi `M:SS.d`. Ortada (y 40) kısa iletiler (kapı iletileri, "Kontrol noktası!"); ileti kutusu opaklığı `HUD.MESAJ_KUTU_ALFASI` = 0.65. Işık çubuğu rengi: ışık ≤ 25 TEHLIKE, ışık ≤ `ISIK.MAKS * HUD.ORTA_ISIK_ORANI` (50) LAMBA_TURUNCU, üstü LAMBA.
- **Ekran katmanı değerleri (`EKRANLAR`)**: zemin opaklıkları duraklatma 0.7, ölüm 0.8, bölüm sonu 0.85, oyun sonu 0.88; onay ipucu `EKRANLAR.IPUCU_YANIP_SONME_ARALIGI` = 0.6 sn aralıkla yanıp söner; başlık ışıltısı halkaları yarıçap 56/42/28 px, alfa 0.05/0.08/0.12, nefes genliği 2 px, hızı 2 rad/sn.
- **Duraklatma**: oyun donar (ışık azalmaz, süre saymaz); "Duraklatıldı — Esc/P: devam, Q: başlığa dön". Tarayıcı sekmesi arka plana geçince otomatik duraklatılır.
- **Sönme/ölüm**: sönme animasyonu `GECIS.SONME_ANIMASYONU` (1.2 sn); sonra "Fener söndü" (sebep: "ışık bitti" ya da "can bitti"), "Onay: son kontrol noktasından devam". Onay tuşu `GECIS.ONAY_BEKLEMESI` (0.8 sn) dolmadan yok sayılır.
- **Bölüm sonu** (yalnızca Bölüm 1 ve 2'den sonra; Bölüm 3'ten sonra gösterilmez, doğrudan Oyun sonu): bölüm adı, süre, `kristal/haritadaki toplam`, ölüm sayısı; Onay → sonraki bölüm (`ONAY_BEKLEMESI` geçerli).
- **Oyun sonu**: toplam süre, toplam ölüm, en iyi süre; yeni rekor ise "Yeni rekor!" ve "yeni_rekor" sesi; Onay (`OYUN_SONU_ONAY_BEKLEMESI` = 1.5 sn sonra) → başlık.

## 11. Ses listesi

Tümü Web Audio API ile koddan üretilir. Düzeyler `SES` içinde: ana 0.5, efekt 0.6, müzik 0.25; her olayın göreli düzeyi `SES.OLAYLAR[ad]`. AudioContext ilk tuş/tıklamada başlatılır/`resume()` edilir. `KeyM` sesi aç/kapatır.

| Olay adı | Ne zaman | Ses karakteri |
|---|---|---|
| `ziplama` | zıplama başlar | kısa yükselen "pip" |
| `inis` | havadan yere iner | kısık, kısa tok |
| `adim` | yerde yürürken her `SES.ADIM_ARALIGI` = 0.28 sn | çok kısık metalik tık |
| `kristal` | kristal toplanır | iki notalı çınlama, yukarı |
| `isik_az` | ışık ≤ 25 (bölüm 5'teki tekrarla) | alçak, kısa nabız |
| `hasar` | can azalır | gürültülü "çat" + alçalan ton |
| `sonme` | sönme başlar | uzun alçalan süpürme |
| `yeniden_dogma` | yeniden doğar | yumuşak yükselen ışıltı |
| `kontrol_noktasi` | işaret feneri etkinleşir | sıcak üç nota yükselen akor |
| `kapi_acildi` | gerekli kristal tamamlanır | derin taş sürtme + parlak nota |
| `kapi_kapali` | kapalı kapıya dokunulur | kısa tok "tık" |
| `bolum_bitti` | bölüm biter (son bölüm hariç; son bölümde çalmaz, yalnızca `oyun_bitti` çalar) | kısa zafer melodisi (4 nota) |
| `oyun_bitti` | oyun biter | daha uzun, çözülen melodi |
| `yeni_rekor` | yeni en iyi süre | hızlı arpej |
| `yarasa_fark_etti` | yarasa KOVALA'ya girer | ince, kanat çırpan tiz cıyaklama |
| `balcik_fark_etti` | balçık KOVALA'ya girer | ıslak "blup" |
| `menu_onay` | başlık/ekran onayı | kısa tık |
| `duraklat`, `devam` | duraklatma / devam | alçalan / yükselen iki nota |

**Müzik**: özgün, kısa ve döngüsel; `SES.MUZIK`: 76 BPM, ölçüde 4 vuru, 8 ölçü (~25 sn) döngü. Ruh hali: sakin ve gizemli; seyrek, damlayan üçgen/sinüs dalgası notaları re minör pentatonik dizisinde, alçak sürekli bir vızıltı ve hafif yankı. Müzik oyun, duraklatmada kısılır (düzey × `SES.MUZIK_KISMA_CARPANI` = 0.5), ekran durumundan bağımsız döner.

**Animasyon kare süreleri** (`ANIMASYON`, saniye/kare): Fener durma 0.5, yürüme 0.12; yarasa 0.1; balçık 0.25; kristal 0.2; işaret feneri 0.15; kapı 0.2. Kare indeksi = `floor(zaman / kareSuresi) % kareSayisi`.

## 12. Görsel yön

**Palet** (`PALET`, 16 renk; tüm sprite'lar yalnızca bunlardan renk kullanır):

| Ad | Kod | Kullanım |
|---|---|---|
| ZIFIRI | `#0b0d17` | arka plan, karanlık |
| KAYA_KOYU | `#1a1f33` | kaya gölge |
| KAYA_ORTA | `#2e3552` | kaya ana |
| KAYA_ACIK | `#4a5578` | kaya kenar ışığı |
| METAL | `#7d8ab0` | Fener gövdesi |
| METAL_ACIK | `#c9d3e8` | metal parlaması |
| LAMBA | `#ffcf6b` | ışık, Fener'in gözleri |
| LAMBA_TURUNCU | `#ff9a3c` | lamba kenarı, sıcak vurgular |
| LAMBA_CEKIRDEK | `#fff3c4` | ışık çekirdeği |
| KRISTAL | `#4de0c8` | kristal |
| KRISTAL_KOYU | `#1c8f8f` | kristal gölge |
| TEHLIKE | `#e8505b` | sivri uç, yarasa gözü, kalp |
| YARASA | `#7a3fa0` | yarasa |
| BALCIK | `#6fbf4a` | balçık |
| BALCIK_KOYU | `#3b7a33` | balçık gölge |
| METIN | `#f2f2f2` | yazı |

**Fener**: sırtında uzun bir anten-lamba taşıyan, kare yuvarlak gövdeli, 12 piksel boyunda küçük bir robot. Gövde `METAL` ve `METAL_ACIK`, yarıdan fazlasını kaplayan koyu (`ZIFIRI`) bir vizör, içinde iki küçük `LAMBA` rengi göz. Anten sırttan kıvrılıp ucunda `LAMBA` ışıklı bir ampulle biter (ışık merkezi). Ayaklar iki kısa tekerlek/pabuç. Yüz yönüne göre ayna çevrilir. Animasyon: durma, yürüme (2–4 kare), zıplama/düşme, sönük (ampul `KAYA_ORTA`). Karakter ve karo sprite'ları 16×16 piksel.

Yarasa ve balçık kendi özgün tasarımlarıdır: yarasa küçük, geniş kanatlı, kırmızı gözlü mor siluet; balçık, iki noktalı gözlü yarım küre yeşil jöle.

## 13. Kabul ölçütleri

Notasyon: "adım" = 1/60 sn güncelleme. Her ölçüt otomatik test edilebilirdir (saf mantık, girdi/durum → beklenen sonuç) ve `src/ayarlar.js` sabitlerine atıf yapar. "±" belirtilmedikçe sayısal toleransı 1e-6'dır. Elle doğrulanacak maddeler Bölüm 14'tedir.

**Ayarlar ve altyapı**
- KO-01: `src/ayarlar.js` hiçbir şey içe aktarmaz ve modül düzeyinde `window`, `document`, `localStorage`, `AudioContext` kullanmaz; `import` edilince dışa aktarımları `EKRAN, ZAMAN, KONTROL, DOKUNMATIK, OYUNCU, HAREKET, ZIPLAMA, ISIK, KRISTAL, CAN, SIVRI_KAYA, YARASA, BALCIK, KONTROL_NOKTASI, KAPI, KAMERA, BOLUM_GENEL, BOLUMLER, GECIS, HUD, KAYIT, SES, PALET` içerir.
- KO-02: `EKRAN.GENISLIK` = 320, `EKRAN.YUKSEKLIK` = 180, `EKRAN.KARO` = 16, `ZAMAN.ADIM` = 1/60; `BOLUMLER` uzunluğu `BOLUM_GENEL.SAYI` = 3.
- KO-03: Ayarlar'daki sayısal alanların hepsi sonlu sayıdır (`NaN` ve `Infinity` yok); süreler, hızlar (yönü işaretli olanlar hariç) ve ışık/can değerleri ≥ 0'dır.
- KO-04: Tam sayı ölçek `max(1, min(floor(pencereG/320), floor(pencereY/180)))`: (1000,700) → 3; (320,180) → 1; (300,150) → 1; (1920,1080) → 6; (1000,400) → 2.
- KO-05: Sabit adım döngüsü: `ZAMAN.ADIM` büyüklüğünde 10 kare süresi verilince tam 10 güncelleme çalışır; 5 sn'lik tek bir kare süresi en çok `MAKS_KARE_SURESI × ADIM_HZ` = 15 güncelleme üretir (en çok 16 kabul edilir).
- KO-06: `PALET` en çok 16 farklı onaltılık renk içerir; `src/art/` ve `src/ui/` sprite paletlerindeki her renk `PALET` değerlerinden biridir; tüm karakter ve karo sprite kareleri 16×16'dır.

**Hareket (bölüm 3)**
- KO-07: Yerde, durgun oyuncuda sağ girdi 1 adım sonra `vx` = `YER_IVME × ADIM` (13.3333 ± 0.01); 8. adım ve sonrasında `vx` = `MAKS_HIZ_X` (100) ve hiçbir adımda 100'ü aşmaz. Sol girdi aynı değeri negatif işaretle verir.
- KO-08: Yerde `vx` = 100 iken girdi bırakılınca 3 adım sonra `vx` = 50 (± 0.01), en geç 7 adım sonra tam 0; hız hiçbir adımda negatife geçmez.
- KO-09: Havada sağ girdiyle 1 adımda `vx` artışı `HAVA_IVME × ADIM` = 10 (± 0.01); havada girdisiz 1 adımda azalma `HAVA_SURTUNME × ADIM` = 3.3333 (± 0.01).
- KO-10: Sol ve sağ girdi aynı anda verilirse `vx` değişimi, girdisiz durumla aynıdır (sürtünme).
- KO-11: Havada başlangıç `vy` = 0, çarpışmasız serbest düşüşte `vy` 1, 2, 4 adım sonra 25, 50, 100; 20. adımda 480 (`MAKS_DUSME_HIZI`) olur ve sonrasında hiçbir adımda 480'i aşmaz.
- KO-12: Duvara yürürken x konumu duvar yüzeyini geçmez; `vx` = 0 olur. Tavana çarpınca `vy` = 0 olur ve oyuncu kutusu katı karoyla kesişmez. Hiçbir koşulda oyuncu kutusu `#` karosuyla kesişmez (rastgele girdi dizisiyle 10 000 adım).
- KO-13: Yerden zıplama tuşu sürekli basılı tutulursa kutunun alt kenarının en yüksek noktası, başlangıçtan 50 ± 1 piksel yukarıdadır (`ZIPLAMA.BEKLENEN_TEPE_YUKSEKLIGI`); tepeye 16 ± 1. adımda ulaşılır. Beklenen değer `ZIPLAMA_HIZI` ve `YERCEKIMI` ile ayrık hesaplamayla uyuşur (tek doğru: bölüm 3 formülü).
- KO-14: Zıplama tuşu basış adımında basılı, bir sonraki adımda bırakılırsa tepe yüksekliği 12.5 ± 1 piksel olur (`BEKLENEN_KISA_TEPE_YUKSEKLIGI`) ve basılı tutulan zıplamadan kesinlikle daha küçüktür. Zıplama tuşu iniş sırasında bırakılırsa hiçbir etkisi yoktur.
- KO-15: 3 karo (48 piksel) yüksekliğinde bir basamağa, zıplama tuşu basılı tutularak çıkılır; 4 karo (64 piksel) yüksekliğine çıkılamaz.
- KO-16: Azami hızda koşarak kenardan yapılan zıplamayla 2 karo (32 piksel) genişliğinde bir boşluk aşılır ve karşıda yere iner (en az 0.2 sn koşu mesafesi).
- KO-17: Tek yönlü platform: alttan yukarı hareket eden oyuncu platformdan geçer; üstüne inerken durur (`vy` = 0, "yerde"); yandan girilirse geçer.
- KO-18: Tek yönlü platformda dururken Aşağı + zıplama tuşuna basılırsa oyuncu zıplamaz; `ASAGI_INIS_SURESI` (0.2 sn = 12 adım) içinde en az 32 piksel iner ve platformun altına geçer. Tek yönlü olmayan zeminde Aşağı + zıplama normal zıplamadır.

**Oyun hissi (bölüm 4)**
- KO-19: Coyote: oyuncu yürüyerek kenardan düşmeye başladıktan 3 adım sonra zıplama tuşuna basarsa zıplar (zıplama adımında `vy` = -400 + 25 = -375); 9 adım sonra basarsa zıplamaz. Sınır `COYOTE_SURESI` (0.1 sn = 6 adım) ± 1 adım.
- KO-20: Zıplayarak ayrılan oyuncu, havadayken coyote ile ikinci kez zıplayamaz (havada ardışık iki basış = tek zıplama). Zıplama sonrası coyote sayacı 0'dır.
- KO-21: Tampon: oyuncu düşerken yere inmeden 3 adım önce zıplamaya basarsa inişte ilk adımda zıplama başlar (`vy` < 0); 9 adım önce basarsa inişte zıplamaz. Sınır `TAMPON_SURESI` (0.1 sn = 6 adım) ± 1 adım.
- KO-22: Zıplama tuşu yerde basılı tutulurken (yeni basış yokken) oyuncu iner inmez yeniden zıplamaz.

**Işık (bölüm 5)**
- KO-23: Bölüm başında ışık `ISIK.BASLANGIC` (100), can `CAN.MAKS` (3), kristal sayacı 0.
- KO-24: Oynanıyor durumunda 60 adım sonra ışık 100 → 97.5 (± 1e-9); 2400 adım sonra 0'a ulaşır ve negatife inmez.
- KO-25: Duraklatma, ölüm ekranı ve bölüm sonu durumlarında 600 adım ışığı değiştirmez.
- KO-26: Işık yarıçapı: ışık 100 → 72; 50 → 42; 25 → 27; 0 → 0; ışık 0.0001 → ≈ 12 (±0.01). Işık arttıkça yarıçap azalmaz (tekdüze, 0–100 aralığında 1000 örnek).
- KO-27: Kristal toplanınca ışık `min(ISIK.MAKS, ışık + KRISTAL.KAZANC)`: 40 → 65; 90 → 100; kristal haritadan kalkar, sayaç +1; aynı kristal iki kez toplanmaz.
- KO-28: Kristal toplama kutusu karo ortasında 10×10: oyuncu kutusu kristalle yalnızca 1 piksel kesişirse toplanır; hiç kesişmiyorsa toplanmaz (karo komşuluğu yeterli değil).
- KO-29: Işık 0'a ulaştığı adımda "sönme" durumu tetiklenir (sebep "ışık"); ışık 0.5'ten 0'a inen adımda da (kırpılmış).
- KO-30: Düşük ışık sesi olayı ("isik_az"): ışık 26 → 24 geçişinde bir kez, sonra ışık ≤ 25 kalırken 4 sn'de (240 adım) bir (± 1 adım); ışık > 25 iken hiç.

**Can ve hasar (bölüm 6)**
- KO-31: Dokunulmaz olmayan oyuncu sivri kaya hasar kutusuyla kesişirse aynı adımda can 3 → 2, ışık −15, `vy` = -260, dokunulmazlık sayacı = 1.5 sn (90 adım). Karonun üst yarısına değip alt yarıya girmeyen oyuncu hasar almaz (hasar kutusu y 8–16).
- KO-32: Dokunulmazken sivri kaya, yarasa ya da balçık teması hasar vermez (can ve ışık değişmez; sivri kayanın sıçratması KO-71'de); 90 adım sonra dokunulmazlık biter ve temas sürüyorsa yeni hasar alınır.
- KO-33: Düşman hasarında `vx` = ±140 (düşmandan uzağa), `vy` = -180; 12 adım (0.2 sn) boyunca yatay girdi `vx`'i artırmaz.
- KO-34: Hasarda ışık 10 iken hasar alınırsa ışık 0 (negatife inmez) ve "sönme" tetiklenir. Can 1 iken hasar can 0 ve "sönme" (sebep "can") tetikler, ışık ne olursa olsun.
- KO-35: Sönme durumunda oyuncu ve düşman konumları değişmez; 72 adım (`SONME_ANIMASYONU` 1.2 sn) sonra ölüm ekranına geçilir.
- KO-36: Yeniden doğma: oyuncu son etkin kontrol noktasında (yoksa `P`'de) can 3, ışık 80, hız (0, 0), dokunulmazlık 1.0 sn (60 adım); kutu alt-ortası karonun alt-ortasındadır (± 1 piksel). Toplanmış kristaller haritada yok kalır, sayaç aynıdır, bölüm süresi sıfırlanmaz, ölüm sayısı 1 artar.
- KO-37: Yeniden doğmada tüm düşmanlar başlangıç konumuna (± 0) ve DEVRIYE durumuna döner.

**Düşmanlar (bölüm 7)**
- KO-38: Yarasa algılama mesafesi `48 + 0.5 × yarıçap`: ışık 100 → 84; ışık 25 → 61.5; ışık 1 → 54.3 (± 0.1). Oyuncu bu uzaklığın içinde (≤) DEVRIYE'den 1 adımda KOVALA'ya geçer; dışında (+1 piksel) geçmez.
- KO-39: Yarasa DEVRIYE'de ev x'ine göre ±40 piksel (± 1) içinde kalır, yatay hızı 30'dur; dikey sapma ≤ 4 piksel + 0.01; duvara çarpınca yönünü değiştirir.
- KO-40: Yarasa KOVALA'da hız büyüklüğü 55 (± 0.01) ve yönü oyuncuya doğrudur; katı karoların içine girmez (10 000 adım, rastgele oyuncu hareketi).
- KO-41: Yarasa KOVALA'da oyuncu algılamanın 1.5 katını aşarsa DONUS'a geçer; KOVALA 6 sn (360 adım) sürerse DONUS'a geçer ve sonraki 2 sn (120 adım) KOVALA'ya girmez; DONUS'ta hız 50 ve ev ile uzaklık ≤ 2 olunca DEVRIYE.
- KO-42: Yarasa oyuncuya hasar verince GERI_CEKIL: 48 adım (0.8 sn) oyuncudan uzağa hız 80, sonra DONUS.
- KO-43: Balçık DEVRIYE'de hız 28 (oyuncu ışık yarıçapı dışındayken) ve 14 (merkez uzaklığı ≤ yarıçap iken); KOVALA'da 44 ve 22.
- KO-44: Balçık platformun kenarında (önünde zemin yoksa) ve duvar önünde DEVRIYE'de DUR'a geçer, 36 adım (0.6 sn, ± 1) bekler, yönünü çevirir ve DEVRIYE'ye döner; 10 000 adımda platformdan hiç düşmez (hiçbir adımda zeminsiz kalmaz).
- KO-45: Balçık algılama: |dx| ≤ 64 ve |dy| ≤ 20 iken KOVALA; |dx| = 65 ya da |dy| = 21 iken DEVRIYE/DUR'da kalır. KOVALA'da |dx| > 96 ya da |dy| > 32 olursa DEVRIYE; KOVALA'da kenar/duvar önünde hız 0 olur, durum KOVALA'da kalır, düşmez.
- KO-46: Hiçbir düşman öldürülemez/yok edilemez: oyuncu düşmanın üstüne basarsa düşman silinmez, hasar kuralı geçerlidir.

**Kontrol noktası ve çıkış (bölüm 8)**
- KO-47: Oyuncu `C` karosunun alt-ortasındaki 12 piksel kutusuyla kesişince etkinleşir; ışık `min(100, ışık + 40)`, can 3; ikinci temas ışığı değiştirmez. Yeni `C` etkinleşince yeniden doğma noktası yeni `C` olur.
- KO-48: Hiç kontrol noktası etkin değilken yeniden doğma `P` konumundadır.
- KO-49: Kapı, toplanan kristal sayısı `gerekliKristal`'e (3/4/5) ulaştığı adımda açılır, bir kez "kapi_acildi" olayı üretir; bir eksikken kapalıdır. Kapıdan geçmek (açıkken, 12 piksel kutusuyla kesişince) bölümü bitirir; kapalıyken kesişmek bölümü bitirmez, "kapi_kapali" olayı en sık 1 sn (60 adım) aralıkla üretilir.

**Bölüm akışı ve süre (bölüm 9)**
- KO-50: Süre adım sayısından hesaplanır: 600 adım oynanıyor → 10.0 sn; duraklatma, ölüm ekranı, bölüm sonu, başlık durumlarında süre artmaz; sönme animasyonu süresi (72 adım) sayılır.
- KO-51: Süre biçimleyici: 83.57 → `1:23.5`; 5 → `0:05.0`; 0 → `0:00.0`; 600.04 → `10:00.0`.
- KO-52: Bölüm 3 bitince oyun sonu; toplam süre = 3 bölüm süresi toplamı. Kayıt yok ya da kayıtlı süreden küçükse `KAYIT.ANAHTAR` altına saniye yazılır ("yeni rekor"); kayıtlı süre küçük ya da eşitse yazılmaz. Bozuk kayıt ("abc", "-3", "") yok sayılır. Depolama erişimi hata verirse oyun çökmez.
- KO-53: Bölüm 2 ve 3 yüklenince ışık 100, can 3, kristal 0, ölüm sayısı bölüm içi 0'dır.

**Bölüm verisi (`src/levels/`, `BOLUMLER` ile karşılaştırma)**
- KO-54: Her bölüm: tüm satırlar aynı uzunlukta; dış çerçeve tamamen `#`; tam bir `P` ve tam bir `E`; yalnızca tabloda tanımlı karakterler; boyutu (karo) `BOLUMLER[i]` aralığındadır; `ad` `BOLUMLER[i].ad` ile aynıdır.
- KO-55: Her bölümde `*` sayısı ≥ `minKristal` ve ≥ `gerekliKristal`; `C`, `^`, `B`, `S` sayıları `BOLUMLER[i]` aralıklarındadır (Bölüm 1'de `B` = `S` = 0).
- KO-56: Işık kaynağı ilkesi (bölüm 9): her bölümde her kaynağın (`P`, `*`, `C`) en yakın başka kaynağına Öklid uzaklığı ≤ `isikKaynagiAzamiMesafe`, ve `E`'ye en yakın kaynak da ≤ bu değer.
- KO-57: Erişilebilirlik: oyuncunun bölüm 3'teki hareket sınırlarıyla (yatay boşluk ≤ `azamiBosluk`, basamak ≤ `azamiYukselis`, tek yönlü platform kuralları, tıkanma yok) `P`'den `E`'ye ve en az `gerekliKristal` kristale ulaşan bir yol vardır; her `C` ve her `*` erişilebilirdir.
- KO-58: Bölüm yüklenince her `B` ve `S` karosunda bir düşman, her `^` karosunda hasar kutusu, her `C` karosunda pasif işaret feneri oluşur. Balçık `S` karosunda zemin yoksa (altında katı ya da tek yönlü platform yok) bölüm geçersizdir.

**Ekranlar ve girdi (bölüm 2, 10)**
- KO-59: Duraklatma tuşu (`Escape` ya da `KeyP`) OYNANIYOR ↔ DURAKLATMA arasında geçiş yapar; DURAKLATMA'da `KeyQ` BASLIK'a döner. Duraklatmadayken 600 adım oyuncu, düşman, ışık, süreyi değiştirmez.
- KO-60: Ölüm ve bölüm sonu ekranlarında Onay tuşu 0.8 sn (48 adım) dolmadan etkisizdir, sonra devam ettirir; oyun sonunda 1.5 sn (90 adım).
- KO-61: Her `KONTROL` eyleminin tuş listesi girdi katmanına eşlenir: `KeyA` sola, `KeyD` sağa, `Space`/`ArrowUp`/`KeyW` zıplamaya, `Escape`/`KeyP` duraklatmaya; tanımsız tuş hiçbir şeyi değiştirmez.
- KO-62: HUD ışık çubuğu doluluk genişliği `round(ışık / 100 × 64)`: ışık 50 → 32; 100 → 64; 0 → 0. Kalan can kalp sayısı can değerine eşittir. Kristal sayacı metni `N/gerekli` biçimindedir (örn. `2/3`).
- KO-63: Kamera konumu, bölüm sınırları `[0, haritaPx − ekranPx]` içine kırpılır (harita ekrandan küçükse 0); oyuncu merkezi ölü bölge dışına çıkınca kamera adımda `YUMUSAKLIK` (0.12) oranında hedefe yaklaşır.

**Ses (bölüm 11)**
- KO-64: `SES.OLAYLAR` içindeki her ad (19 ad) için ses modülünde bir sentezleyici tanımlıdır; tanımsız bir ad çağrılırsa hata fırlatılmaz. Ses modülü yüklendiğinde (modül düzeyinde) `AudioContext` oluşturulmaz.
- KO-65: Olay → ses eşlemesi: zıplama başlayınca `ziplama`; kristal toplanınca `kristal`; hasarda `hasar`; sönmede `sonme`; kontrol noktası etkinleşince `kontrol_noktasi`; kapı açılınca `kapi_acildi`; bölüm bitince `bolum_bitti` (son bölüm hariç; son bölümde, yani `bolum-bitti` olayının yükünde `sonBolum: true` iken `bolum_bitti` ÇALMAZ, yalnızca `oyun_bitti` çalar); oyun bitince `oyun_bitti` (olay üreticisi tarafı otomatik test edilir, sesin duyulması Bölüm 14'tedir).

**Faz 1 kapanış eklemeleri (KO-66'dan itibaren)**
- KO-66: `src/ayarlar.js` şu sabitleri sayı olarak dışa aktarır: `HUD.MESAJ_SURESI` = 2, `SES.MUZIK_KISMA_CARPANI` = 0.5 ve `ANIMASYON` içinde yedi kare süresi (0.5, 0.12, 0.1, 0.25, 0.2, 0.15, 0.2); hepsi > 0.
- KO-67: Işık tam 25 iken düşük ışık uyarısı etkindir, 25.01 iken değildir (`<=`).
- KO-68: Aynı güncelleme adımında kapı açık ve oyuncu kapı kutusuyla kesişirken ışık 0'a iniyorsa sonuç `{ sonme: "isik", bolumBitti: false }` olur.
- KO-69: Son bölümde kapıdan geçince durum BOLUM_SONU'na uğramadan doğrudan OYUN_SONU olur; Bölüm 1 ve 2'de BOLUM_SONU olur.
- KO-70: Düşman algılama ölçümü oyuncu kutu merkezini kullanır (ışık merkezini değil): yarasa için kutu merkezi uzaklığı tam eşikte algılar, lamba ofseti (x 2.0, y -7.5 px) sonucu değiştirmez.
- KO-71: Dokunulmaz (ve sönme yok) oyuncu sivri kaya hasar kutusuyla (y 8–16) kesişir ve `vy >= 0` ise aynı adımda `vy` = -260 (`SIVRI_KAYA.ZIPLATMA_HIZI`), `yerde` = false; `vx`, can, ışık ve dokunulmazlık sayacı aynı kalır, olay yayımlanmaz. `vy < 0` iken `vy` ve diğer tüm değerler değişmez.

**Dokunmatik kontroller (bölüm 2.1; KO-72'den itibaren)**
- KO-72: Bir `touch` dokunuşu `sol`, `sag`, `asagi`, `zipla`, `duraklat`, `ses` düğmelerinden birinin dikdörtgeni içinde başlayınca (kutunun ilk ve son piksel koordinatları dahil) ilgili tuş (`ArrowLeft`, `ArrowRight`, `ArrowDown`, `Space`, `Escape`, `KeyM`) basılı olur; dokunuş kalkınca ya da iptal edilince (`pointerup`, `pointercancel`) bırakılır. Dikdörtgenin 1 piksel dışındaki dokunuş hiçbir tuşa basmaz.
- KO-73: Hiçbir düğmeye denk gelmeyen `touch` dokunuşu `Enter` tuşunu basılı yapar, kalkınca bırakır; OYNANIYOR ve DURAKLATMA durumlarında `Enter` oyun durumunu değiştirmez; BASLIK, OLUM (`ONAY_BEKLEMESI` sonrası), BOLUM_SONU, OYUN_SONU durumlarında onay kabul edilir. Düğmeye denk gelen dokunuş `Enter` üretmez.
- KO-74: İki parmakla (farklı `pointerId`) biri `sol`, öbürü `zipla` üzerindeyken `ArrowLeft` ve `Space` aynı anda basılıdır; bir parmak kalkınca yalnızca onun tuşu bırakılır, öbürü basılı kalır.
- KO-75: Bir parmak `sol` üzerinde başlayıp (`pointermove` ile) `sag` üzerine kayarsa `ArrowLeft` bırakılır ve `ArrowRight` basılı olur; hiçbir düğme üzerinde olmayan bir noktaya kayarsa ikisi de bırakılır ve `Enter` basılı yapılmaz (Enter yalnızca dokunuşun başladığı anda belirlenir).
- KO-76: İlk `pointerType` = `"touch"` olayından önce düğmeler çizilmez (çizim komutu yok) ve düğme bölgesine yapılan `"mouse"` ya da `"pen"` olayları (tıklama, basılı tutma) tuş basılı yapmaz, `Enter` üretmez ve düğmeleri etkinleştirmez; ilk `touch` olayından sonra düğmeler çizilir ve etkindir.
- KO-77: Dokunmatik etkinken klavye çalışır: `KeyD` basılıyken `sol` düğmesine de basılırsa sol ve sağ eylemleri birlikte etkindir (yatay girdi 0); `Space` klavyede basılıyken ve düğmeden bırakılınca eylem, klavye tuşu basılı olduğu sürece etkin kalır (kaynaklar birleştirilir, biri diğerini bırakmaz).
- KO-78: `asagi` ve `zipla` düğmeleri birlikte basılıyken tek yönlü platformdaki oyuncu, `ArrowDown` + `Space` ile aynı sonucu verir (KO-18: zıplamaz, 12 adımda ≥ 32 piksel iner).
- KO-79: `baslik` düğmesi yalnızca DURAKLATMA durumunda çizilir ve dokunmaya yanıt verir; diğer durumlarda o dikdörtgene yapılan dokunuş `Enter` olur (başlık, ölüm, bölüm sonu, oyun sonu) ya da etkisizdir (OYNANIYOR). DURAKLATMA'da `baslik` dokunuşu `KeyQ` gibi BASLIK'a döndürür; `duraklat` dokunuşu `Escape` gibi OYNANIYOR ↔ DURAKLATMA geçişini yapar.
- KO-80: `DOKUNMATIK.DUGMELER` tam olarak şu 7 adı içerir: `sol, sag, asagi, zipla, duraklat, ses, baslik`; her birinin `x, y, genislik, yukseklik` değeri sonlu, genişlik ve yükseklik > 0'dır; her dikdörtgen `[0, 320] × [0, 180]` içindedir (taşma yok); hiçbir iki dikdörtgenin kesişim alanı 0'dan büyük değildir; `duraklat` ve `ses` dikdörtgenleri HUD can kalplerinin alanıyla (x ≥ 288, y ≤ 12) ve ışık çubuğuyla (x ≤ 68, y ≤ 10) kesişmez; `baslik` dikdörtgeni duraklatma menüsü yazı alanıyla (y 92–135) kesişmez.
- KO-81: `DOKUNMATIK.SAYDAMLIK` = 0.35 ve `BASILI_SAYDAMLIK` = 0.65 sayıdır, ikisi de (0, 1] aralığındadır ve `BASILI_SAYDAMLIK` > `SAYDAMLIK`; çizim, basılı olmayan düğmelerde 0.35, basılı olanlarda 0.65 alfa kullanır.
- KO-82: Pencere/tuval konumundan iç koordinata çeviri: tuval sol üstü (100, 50) px, ölçek 3 iken ekran noktası (100 + 3 × 6 + 1, 50 + 3 × 146 + 1) iç koordinat (6.33, 146.33) olur ve `sol` düğmesinin içindedir; ölçek ve ofset değişince (örn. ölçek 1, ofset 0) aynı iç koordinat aynı düğmeyi verir.
- KO-83: Dokunmatik girdi katmanı yüklenince (modül düzeyinde) `window` ve `document`'a erişmez; olay işleme saf fonksiyonlarla (`pointerType`, `pointerId`, iç koordinat → basılı tuş kümesi) test edilebilir.

## 14. Elle doğrulanacaklar ve oyun testi soruları

**Elle doğrulanacak (görsel/işitsel, otomatik test edilemez)**
- EL-01: Işık dairesi dışı tamamen siyah, yumuşak kenar bandı tramlı ve düşük ışıkta titreme gözle seçilebilir.
- EL-02: Tüm sprite'lar (Fener, yarasa, balçık, kristal, kapı, işaret feneri, sivri kaya, kaya) önizlemede okunaklı; Fener ışığa hazır "sönük" karesi ayırt edilebilir.
- EL-03: Her ses efekti kulağa belirtilen karakterde gelir, birbirinden ayırt edilir, kulak tırmalamaz; müzik döngü noktasında tık yapmaz.
- EL-04: Tarayıcıda `python -m http.server 8000` ile açılınca oyun tam sayı ölçekte, bulanıklık olmadan çizilir.
- EL-05: Başlıktaki ilk tuşla müzik/ses başlar (otomatik oynatma kısıtı).

**Oyun testi soruları (insan değerlendirir)**
- Zıplama, coyote ve tampon "adil" hissettiriyor mu; havada kontrol fazla hafif ya da ağır mı?
- Işığın azalma hızı gerginlik mi veriyor, yoksa sıkıştırıyor mu; kristal yerleşimi keşfi ödüllendiriyor mu?
- Yarasanın ışığa duyarlılığı ve balçığın ışıkta yavaşlaması anlaşılıyor mu; düşmanlar adil mi?
- Bölüm 1 hareketi ve ışığı öğretiyor mu; Bölüm 2'de düşmanlar kademeli tanıtılıyor mu; Bölüm 3 hepsini birleştirirken aşırı zor mu?
- Toplam oynanış 10–15 dakikaya düşüyor mu?
- Kapı için kristal gereksinimi hedef olarak anlaşılır mı?

- EL-07: çözüldü: dokunulmazken sivri kaya sıçratır (bölüm 6, KO-71).
- EL-08: Gerçek bir telefon/tablette (yatay) düğmeler başparmakla rahat basılır, ekran kenarına yakınlığı hatalı dokunuş yaratmaz, düğmeler oyunu kapatmayacak kadar saydamdır; başlık ekranındaki kontrol özeti yazısı `sol`/`sag`/`asagi` düğmeleriyle üst üste binerse okunaklılık sorun yaratıyor mu (özet y 126–169, x yaklaşık 100–220; düğmeler x ≤ 98 ve x ≥ 282).
- EL-09: Dik tutulan telefonda "Cihazı yatay çevirin" uyarısı görünür ve yatayda kaybolur (`index.html`).

## 15. Kapsam dışı

Çok oyunculu mod, fare/oyun kolu kontrolü (dokunmatik ekran düğmeleri bölüm 2.1'de kapsamdadır; hareket jestleri, titreşim, jiroskop kapsam dışıdır), sunucu ya da ağ, hesap/skor tablosu, bölüm düzenleyici, harici görsel ya da ses dosyası, harici kütüphane/framework/derleme adımı, düşman öldürme/saldırı, çift zıplama, duvara tırmanma, envanter/yükseltme, çoklu dil seçeneği, birden fazla kayıt yuvası, ayar menüsü (ses/tuş), bölüm seçme menüsü, kayıtlı oyun ortasında devam (yalnızca en iyi süre saklanır).

## 16. Değişiklik günlüğü

| Tarih | Değer | Eski → Yeni | Gerekçe |
|---|---|---|---|
| 2026-12-06 | tüm değerler | — → ilk sürüm | İlk tasarım |
| 2026-12-07 | `HUD.MESAJ_SURESI` | (yok) → 2 sn | Sözleşme AÇIK SORU 2; kapı iletisiyle aynı okunma süresi |
| 2026-12-07 | `ANIMASYON.*` | (yok) → DURMA 0.5, YURUME 0.12, YARASA 0.1, BALCIK 0.25, KRISTAL 0.2, ISARET_FENERI 0.15, KAPI 0.2 sn | Sözleşme AÇIK SORU 3; kare başına süre, piksel sanatında 2–4 kareyle uyumlu |
| 2026-12-07 | `SES.MUZIK_KISMA_CARPANI` | (yok) → 0.5 | Sözleşme AÇIK SORU 4; "duraklatmada yarı düzey" kuralının sayısı |
| 2026-12-07 | Son bölümde BOLUM_SONU | gösterilir → atlanır, doğrudan OYUN_SONU | Sözleşme AÇIK SORU 1 (denetçi kabul etti); belge bölüm 9, 10 |
| 2026-12-07 | Algılama noktası | belirsiz → oyuncu kutu merkezi | AÇIK SORU 5; bölüm 7 |
| 2026-12-07 | Düşük ışık eşiği karşılaştırması | belirsiz → `<=`; ayarlar.js yorumu düzeltildi | AÇIK SORU 6; bölüm 5 |
| 2026-12-07 | Aynı adımda kapı ve sönme | belirsiz → sönme kazanır | AÇIK SORU 7; bölüm 8 |
| 2026-12-07 | Kabul ölçütleri | KO-01…KO-65 → değişmedi; KO-66…KO-70 eklendi | Yukarıdaki kararların ölçütleri |
| 2026-12-07 | Işık noktası (Faz 2 soru 1) | `OYUNCU.ISIK_NOKTASI_OFSET_Y` -2 → -7.5; `ISIK_NOKTASI_OFSET_X` (yok) → 2.0 (lamba x 6.0, kutu merkezi 8; ilk hesaptaki 2.5, 5.5 varsayımından) (yöne bağlı, işaret = -yon) | Kullanıcı kararı: ışık sırttaki lambadan çıksın (seçenek a). Çekince: düşük ışıkta ayaklar ışık dışında kalabilir; sözleşme formülü değişmeli |
| 2026-12-07 | `HUD.ORTA_ISIK_ORANI`, `HUD.MESAJ_KUTU_ALFASI` | (yok, ui modülünde) → 0.5, 0.65 | Faz 2 soru 2; değerler aynı, yalnızca ayarlar.js'e taşındı |
| 2026-12-07 | KO-65 ve bölüm 11 ses listesi (`bolum_bitti`) | her bölüm bitince çalar → son bölüm hariç; son bölümde yalnızca `oyun_bitti` çalar | Sözleşme kuralı (`sonBolum: true`); KO-69'daki BOLUM_SONU atlama kararıyla tutarlı. KO numarası değişmedi |
| 2026-12-07 | Kontrol noktası güvenli alanı (bölüm 9) | "ilk 6 karo" belirsiz → iki yön, `C` dahil, `\|dx\| ≤ 5` (6. karo hariç), `^`/`S` için `\|dy\| ≤ 1`, `B` için `\|dy\| ≤ 4` | Test AÇIK SORU; mevcut test okumasıyla aynı, harita değişmez. KO numarası değişmedi |
| 2026-12-07 | `HAREKET.MAKS_DUSME_HIZI` yorumu | "30 px/adım" → "480/60 = 8 px/adım" | Teknik inceleme B6; değer değişmedi |
| 2026-12-07 | `EKRANLAR.*` | (yok, ui modülünde) → IPUCU 0.6 sn, KARARTMA 0.7/0.8/0.85/0.88, ışıltı 56/42/28 px, 0.05/0.08/0.12, nefes 2 px, 2 rad/sn | Faz 2 soru 2; değerler aynı |
| 2026-12-07 | Dokunulmazken sivri kaya (EL-07) | hasar yok, sıçratma yok → hasar yok, `vy` = -260 (`SIVRI_KAYA.ZIPLATMA_HIZI`), `yerde` = false | Düşman geri tepmesi oyuncuyu sivri kayaya itince kayada takılıp dokunulmazlık bitince ikinci hasar alıyordu. Yeni sayı yok; KO-71 eklendi, KO-32 metni uyumlandı |
| 2026-12-07 | Dokunmatik kontroller (yeni özellik, kullanıcı isteği, denetçi kararı) | yalnızca klavye → klavye + ekran düğmeleri; `DOKUNMATIK.DUGMELER` (7 düğme), `SAYDAMLIK` 0.35, `BASILI_SAYDAMLIK` 0.65 eklendi | Telefonda başlık ekranında takılma. Düğmeler var olan tuşları taklit eder, oyun mantığı değişmez. Bölüm 2.1, 15; KO-01 listesine `DOKUNMATIK` eklendi; KO-72…KO-83 (12 ölçüt) eklendi; EL-08, EL-09 eklendi |
| 2026-12-07 | `DOKUNMATIK.DUGMELER.duraklat` ve `.ses` y | 4 → 14 | Önerilen y 4, sağ üstteki can kalpleriyle (x 288–316, y 4–12) çakışıyordu; x, boyut aynı |
