# Fener: Karanlık Mağara — Teknik Sözleşme

Sahibi: teknik-direktor. Bu belge, modüller arası TEK iletişim kaynağıdır. Faz 2'de altı ajan bu belgeye bakarak paralel çalışır; test-muhendisi testleri doğrudan bu belgeden ve `docs/oyun-tasarim-belgesi.md` kabul ölçütlerinden (KO-01…KO-70) yazar. Sayısal değerlerin tek kaynağı `src/ayarlar.js`'tir; bu belgede değerler yalnızca bilgi için parantez içinde anılır, kodda sabit adıyla içe aktarılır.

Belge hatası ya da eksiği görürseniz kendi başınıza aşmayın; raporunuza "SÖZLEŞME SORUNU" başlığıyla yazın.

## 0. Genel kurallar

- **Dil/biçim**: düz JavaScript, ES modülleri, derleme yok. Tüm dosyalar `export` ile adlandırılmış dışa aktarım yapar (bölüm dosyaları `export default`).
- **Birimler**: uzunluk piksel; hız piksel/sn; ivme piksel/sn²; süre saniye; sayaçlar "adım" (tamsayı, 1 adım = `ZAMAN.ADIM` = 1/60 sn). Süre → adım: `Math.round(saniye * ZAMAN.ADIM_HZ)`. Koordinatlar iç çözünürlüktedir (320×180), y aşağı artar. Karo = `EKRAN.KARO` (16).
- **Kesirli konum**: konum ve hız kesirli tutulur; yalnızca çizimde `Math.round` ile yuvarlanır.
- **Test edilebilirlik**: `src/main.js` dışındaki hiçbir modül yüklenirken `window`, `document`, `localStorage`, `AudioContext`, `performance`, `requestAnimationFrame`, `OffscreenCanvas` gibi küresel tarayıcı nesnelerine erişmez; yalnızca işlevin içinde, çağrıldığında erişir. Çizim işlevleri yalnızca parametre olarak verilen `ctx`'i kullanır.
- **Saf mantık**: hareket, çarpışma, ışık, düşman durum geçişleri, olaylar çizimden ayrıdır. Rastgelelik kullanılmaz (tüm davranış deterministiktir); bir modül rastgele sayı gerektirirse sözleşme değişikliği ister.
- **Sihirli sayı**: oyun değeri olan her sayı `src/ayarlar.js`'ten gelir. Algoritmik yapısal sayılar (0, 1, 2, indeks kaydırmaları, `1e-6` gibi kayan nokta toleransları, dither tablosu) sihirli sayı sayılmaz; modül içinde adlandırılmış sabit olarak durur.
- **Girdi nesnesi değiştirme**: "değiştirir (mutates)" denen işlevler verilen nesneyi yerinde değiştirir; aksi belirtilmedikçe girdiler değiştirilmez.
- **Hata davranışı**: geçersiz *oyun verisi* (bozuk bölüm, geçersiz sprite) `Error` fırlatır; bilinmeyen *ad* (bilinmeyen ses adı gibi) hata fırlatmaz, `false` döner.
- **Dosya adı**: "test" ile başlayan ya da biten hiçbir dosya `tests/` dışında olmaz.

### 0.1 Ortak veri tipleri

```js
// Kutu: AABB, dünya piksel koordinatı; (x, y) sol üst köşe.
// Kutu = { x: number, y: number, genislik: number, yukseklik: number }
// Nokta = { x: number, y: number }
// KaroKonumu = { kx: number, ky: number }          // karo indeksi (sütun, satır)
// KaroHaritasi = { genislik: number, yukseklik: number, satirlar: string[] }
//   genislik/yukseklik karo sayısı; satirlar[ky][kx] ∈ { "#" kaya, "=" tek yönlü platform, "." boş }.
//   Varlık karakterleri (P,E,*,C,^,B,S) '.' olarak normalleştirilmiştir (bkz. haritaAyristir).
//   Harita dışı her karo "#" sayılır.
```

Testler `KaroHaritasi`'nı elle de yazabilir: `{ genislik: 5, yukseklik: 3, satirlar: ["#####", "#...#", "#####"] }`.

## 1. Dosya haritası ve sahipler

```
index.html                     teknik-direktor   oyunun giriş sayfası
demo.html                      teknik-direktor   motor demosu
.gitignore                     teknik-direktor
docs/oyun-tasarim-belgesi.md   oyun-tasarimcisi
docs/teknik-sozlesme.md        teknik-direktor   bu belge
src/ayarlar.js                 oyun-tasarimcisi  tüm sayısal sabitler
src/main.js                    oynanis-programcisi  tek tarayıcıya bağlı giriş (Faz 3)
src/engine/                    teknik-direktor
  olaylar.js  dongu.js  girdi.js  sahne.js  kamera.js  ekran.js
  sprite.js   harita.js karanlik.js  index.js (hepsini yeniden dışa aktarır)  demo.js
src/physics/                   hareket-programcisi
  karo.js  carpisma.js
src/player/                    hareket-programcisi
  oyuncu.js
src/game/                      oynanis-programcisi
  isik.js  dunya.js  nesneler.js  hasar.js  durumlar.js  oyun.js  oyunSahnesi.js
src/game/enemies/              dusman-programcisi
  yarasa.js  balcik.js  index.js
src/levels/                    seviye-tasarimcisi
  bolum1.js  bolum2.js  bolum3.js  index.js
src/art/                       piksel-sanatcisi
  fener.js  dusmanlar.js  karolar.js  nesneler.js
src/audio/                     ses-tasarimcisi
  ses.js  sesTanimlari.js (saf veri: efekt/müzik tanımları; ses.js içe aktarır)
src/ui/                        arayuz-programcisi
  yazi.js  hud.js  ekranlar.js  kayit.js  bicim.js  simgeler.js
  yazitipi.js (yazı tipi verisi, sprite biçimi)  yerlesim.js (ortak öğe modeli ve çizici)
tests/**/*.test.js             test-muhendisi
tools/ , package.json          test-muhendisi
```

Kurallar: `src/art/` içine `index.js` KONULMAZ (önizleme aracı her `.js` dosyasını tarar; yeniden dışa aktarım çift önizleme üretir). `src/levels/index.js` önizleme aracı tarafından atlanır; `src/levels/` içindeki diğer her `.js` dosyası bir bölüm olmalı ve `export default { ad, harita }` vermelidir.

### 1.1 Bağımlılık yönü

`ayarlar` ← `engine` ← `physics` ← `player` ← `game` (+ `game/enemies`) ; `ui`, `audio`, `art`, `levels` `game`'e bağımlı DEĞİLDİR (bunlara gereken veri parametre olarak verilir). `game` hepsini kullanır; `main.js` hepsini birleştirir. `src/ui/` modülleri `src/art/` içe aktarmaz; kendi sprite'larını `src/ui/simgeler.js`'te, yazı tipini `src/ui/yazitipi.js`'te taşır. `src/ui/` `src/engine/` modüllerini (`sprite.js`, `karanlik.js`'in `hexRenkCoz`'u) içe aktarabilir. `src/audio/` yalnızca `ayarlar.js` ve kendi klasörünü içe aktarır (bölüm 11.1). `src/player/oyuncu.js` `src/physics/` ve `src/engine/sprite.js`'i (`kareIndeksi`) içe aktarır.

## 2. Motor (src/engine/) — teknik-direktor

Hepsi `src/engine/index.js` üzerinden de içe aktarılabilir. Aşağıdaki tüm dışa aktarımlar Node'da hatasız yüklenir.

### 2.1 olaylar.js

```js
export const OLAY            // olay adı sabitleri; bölüm 8'deki tabloyla birebir
export class OlayYayici {
  constructor(secenek?: { hataIsleyici?: (hata, ad) => void })
  dinle(ad: string, fn: (yuk, ad) => void): () => void     // döndürülen işlev dinleyiciyi kaldırır; "*" her olayı dinler
  birKezDinle(ad: string, fn): () => void
  birak(ad: string, fn): void
  yayimla(ad: string, yuk = {}): number                      // çağrılan dinleyici sayısı
  dinleyiciSayisi(ad: string): number
  temizle(ad?: string): void                                 // ad yoksa hepsi
}
```
Sıra: önce `ad` dinleyicileri, sonra `"*"`; kayıt sırasıyla. Dinleyici hatası diğerlerini durdurmaz (`hataIsleyici` ya da `console.error`). Yayımlama sırasında eklenen/kaldırılan dinleyici o yayımı etkilemez (anlık kopya).

### 2.2 dongu.js

```js
export function adimHesapla(birikim: number, kareSuresi: number)
  : { birikim: number, adimSayisi: number, alfa: number }
export function kareSuresiHesapla(simdiMs: number, oncekiMs: number): number   // saniye, negatif olamaz
export class OyunDongusu {
  constructor({ guncelle(dt), ciz(alfa), adimSonrasi?(), zamanKaynagi?(): ms, kareIsteyici?(cb), kareIptal?(id) })
  baslat(): void; durdur(): void
  kare(simdiMs: number): number     // tek kare; çalıştırılan adım sayısı. Node'da elle sürülebilir.
  birikim: number; toplamAdim: number; get calisiyor(): boolean
}
```
- `adimHesapla`: `kareSuresi` NaN/negatifse 0, `ZAMAN.MAKS_KARE_SURESI`'nden büyükse o değere kırpılır; `adimSayisi = floor((birikim + kare) / ZAMAN.ADIM + 1e-9)`; kalan `birikim` ∈ [0, ADIM); `alfa = birikim/ADIM`.
  Örnek: `adimHesapla(0, ZAMAN.ADIM)` → `{ adimSayisi: 1 }`; `adimHesapla(0, 5)` → `adimSayisi: 15` (KO-05).
- `OyunDongusu.kare`: ilk karede süre 0. Her adımda `guncelle(ZAMAN.ADIM)`, hemen ardından `adimSonrasi()`; kare sonunda bir kez `ciz(alfa)`. `baslat()` tarayıcı işlevlerini (`performance.now`, `requestAnimationFrame`) ancak çağrılınca arar.
- **Kural**: `main.js` döngüyü şöyle kurar: `guncelle: (dt) => sahneler.update(dt)`, `adimSonrasi: () => girdi.adimSonu()`. Kenar bayrakları ("yeni basıldı") bu sayede adım bazındadır.

### 2.3 girdi.js

```js
export class Girdi {
  constructor(eslesme = KONTROL)
  // DOM'suz besleme (testler çağırabilir):
  tusIndi(kod: string): void      // zaten basılıysa yeni basış sayılmaz (klavye tekrarı)
  tusKalktu(kod: string): void    // basılı değilse etkisiz
  hepsiniBirak(): void
  adimSonu(): void                // basildi/birakildi bayraklarını siler
  // Tuş kodu sorguları (KeyboardEvent.code):
  tusBasili(kod): boolean; tusBasildi(kod): boolean; tusBirakildi(kod): boolean
  // Eylem sorguları; eylem ∈ "SOL","SAG","ZIPLA","ASAGI","DURAKLAT","ONAY","BASLIGA_DON","SESI_KAPAT":
  eylemBasili(eylem): boolean     // tuşlardan en az biri basılı
  eylemBasildi(eylem): boolean    // bu adımda bir tuşu yeni basıldı
  eylemBirakildi(eylem): boolean  // bu adımda bir tuşu bırakıldı
  yatayYon(): -1 | 0 | 1          // sag - sol; ikisi de basılıysa 0
  oyuncuGirdisi(): OyuncuGirdisi  // bölüm 5.2
  // Dokunmatik (2.3.1):
  parmakIndi(id, x, y, dugmeler = DOKUNMATIK.DUGMELER): void      // x,y iç koordinat
  parmakHareket(id, x, y, dugmeler = DOKUNMATIK.DUGMELER): void
  parmakKalktu(id): void                                           // pointerup ve pointercancel
  dokunmatikEtkin(): boolean                                       // ilk touch parmakIndi'den beri true
  basiliDugmeler(): Set<string>                                    // şu an parmakla basılı düğme adları (yeni Set)
  olayBagla(hedef /* window */, secenek?: {
    ilkEtkilesim?: () => void, etkilesim?: () => void,
    tuval?: { width, height, getBoundingClientRect }, icGenislik?: number, icYukseklik?: number, dugmeler?: object
  }): () => void   // keydown/keyup/blur/pointerdown/pointermove/pointerup/pointercancel/touchstart/touchmove
}
export const DUGME_KODLARI: { sol:"ArrowLeft", sag:"ArrowRight", asagi:"ArrowDown", zipla:"Space", duraklat:"Escape", baslik:"KeyQ", ses:"KeyM" }
export const BOS_DOKUNUS_KODU = "Enter"
export function istemcidenIce(clientX, clientY, rect: {left,top,width,height}, icGenislik, icYukseklik): { x, y }
export function dugmeBul(x, y, dugmeler: Record<string,{x,y,genislik,yukseklik}>): string | null
```
Tanımsız tuş hiçbir eylemi etkilemez (KO-61). `olayBagla` oyun tuşlarında `preventDefault` çağırır (sayfa kaymasın) ve ilk `keydown`/`pointerdown`'da `ilkEtkilesim`'i bir kez çağırır; `main.js` bunda `olaylar.yayimla(OLAY.KULLANICI_ETKILESIMI)` yapar. `blur`'da tüm tuşlar bırakılır. Aynı adımda basılıp bırakılan tuş: `tusBasildi` ve `tusBirakildi` true, `tusBasili` false.

### 2.3.1 Dokunmatik girdi (telefon/tablet)
Düğme yerleşimi `src/ayarlar.js` `DOKUNMATIK.DUGMELER` (iç çözünürlük 320x180 koordinatları; `sol, sag, asagi, zipla, duraklat, ses, baslik`), saydamlık `DOKUNMATIK.SAYDAMLIK` / `BASILI_SAYDAMLIK`.
- **Taklit**: her düğme klavye kodu taklit eder (`DUGME_KODLARI`). Hiçbir düğmeye denk gelmeyen dokunuş `Enter` taklit eder (`BOS_DOKUNUS_KODU`). Sanal basışlar klavyeyle AYNI basılı kümesine ve kenar algılamasına gider: `tusBasildi/tusBirakildi/eylem*` davranışı değişmez. Bir kodu hem klavye hem parmak(lar) tutuyorsa kod hepsi bırakılana kadar basılı kalır (`tusBasildi` yalnızca basılı olmayandan basılıya geçişte; `tusBirakildi` yalnızca tamamen bırakılınca).
- **Pointer Events**: yalnızca `pointerType === "touch"` düğme işler ve yalnızca `olayBagla`'ya `tuval` verilirse. İlk touch `pointerdown`'da `dokunmatikEtkin()` true olur; fare/kalem asla etkinleştirmez. Parmak başına `pointerId` izlenir. Düğmeyle başlayan parmak başka düğme bölgesine kayarsa eski kod bırakılır, yeni basılır; düğme dışına kayarsa yalnızca bırakılır (Enter ÜRETMEZ). Düğme dışında inen parmak `Enter`'ı yalnızca inme anında basar, kalkınca (ya da `pointercancel`) bırakır; kaydırma bir şey değiştirmez. `blur` tüm klavye ve parmak basışlarını bırakır.
- **Dinleyiciler** `hedef`'e (window; letterbox dahil tüm sayfa) bağlanır. Touch `pointerdown/move/up` ve `touchstart/touchmove` (`{ passive: false }`) için `preventDefault` çağrılır. `ilkEtkilesim`/`etkilesim` (ses kilidi) pointerdown ve pointerup'ta, dokunmatikte de, aynen çağrılır.
- **Koordinat**: `istemcidenIce`: `x = (clientX - rect.left) * icGenislik / rect.width` (y benzer); `rect` boyutu 0 ise `{x:-1,y:-1}`. `dugmeBul`: `x0 <= x < x0+genislik`, `y0 <= y < y0+yukseklik`; çakışmada nesne sırasındaki ilk düğme; hiçbiri yoksa `null`. `rect` = `tuval.getBoundingClientRect()`, iç boyut = `icGenislik/icYukseklik` (verilmezse `tuval.width/height`).
- **Bağlama (oynanis-programcisi, main.js)**: `girdi.olayBagla(window, { ilkEtkilesim, tuval: <#oyun> })`. Yalnızca bu çağrıya `tuval` eklenir.
- **Çizim (arayuz-programcisi, src/ui/)**: `girdi.dokunmatikEtkin()` true ise düğmeleri `DOKUNMATIK.DUGMELER` dikdörtgenlerinde çizer; `girdi.basiliDugmeler().has(ad)` ise `BASILI_SAYDAMLIK`, değilse `SAYDAMLIK`. `baslik` yalnızca duraklatmada çizilir ve etkindir (oyun mantığı zaten `BASLIGA_DON`'u yalnızca orada dinler). Çizim parametresi olarak girdi/durum geçirilir; ui `window` kullanmaz.
- **index.html**: viewport `user-scalable=no`, `touch-action: none`, `user-select: none`, `overscroll-behavior: none`; dik + `pointer: coarse` iken tam ekran `#yatayUyari` ("Cihazı yatay çevirin"), masaüstünde görünmez. Ölçek (ekran.js) 844x390 ve 667x375'te 2x verir.

### 2.4 sahne.js

```js
export class SahneYoneticisi {
  kaydet(ad: string, sahne: Sahne): void          // sahne 4 yöntemi de sağlamalı, yoksa TypeError
  gec(ad: string, veri?: any, { aninda?: boolean } = {}): boolean  // kabul edildi mi
  update(dt: number): void; draw(ctx): void
  get aktifAd(): string | null; get aktif(): Sahne | null; get gecisDevamEdiyor(): boolean
  kararmaOrani(): number                           // 0..1
}
```
`Sahne` arayüzü bölüm 4. Geçiş: `aninda: true` ya da hiç sahne yokken `exit()` (varsa) → `enter(veri)` hemen. Aksi hâlde `GECIS.KARARMA_SURESI` (0.35 sn) toplam sürer: ilk yarıda eski sahne güncellenip çizilir ve ekran `PALET.ZIFIRI`'ye kararır; yarıda `exit()` + `enter(veri)`; ikinci yarıda yeni sahne açılır. Geçiş sürerken yeni `gec()` çağrısı yok sayılır (`false`). Bilinmeyen ad `Error` fırlatır.

### 2.5 kamera.js

```js
export function kameraSinirla(x, y, haritaGenislikPx, haritaYukseklikPx, ekranG = EKRAN.GENISLIK, ekranY = EKRAN.YUKSEKLIK): { x, y }
export function kameraHedefi(kamera: Nokta, merkez: Nokta): Nokta          // kırpılmamış
export function kameraAdimla(kamera: Nokta, merkez: Nokta, haritaGenislikPx, haritaYukseklikPx): Nokta
export function kameraOdakla(merkez: Nokta, haritaGenislikPx, haritaYukseklikPx): Nokta
export class Kamera {
  constructor(haritaGenislikPx, haritaYukseklikPx)
  x, y            // kesirli, kırpılmış; ekranın sol üstünün dünya konumu
  gorunenX, gorunenY   // Math.round(x), Math.round(y): çizimde kullanılır
  haritaAyarla(gPx, yPx); odakla(merkez); takipEt(merkez)
  ekranX(dunyaX): number   // Math.round(dunyaX) - gorunenX
  ekranY(dunyaY): number
  gorunurKaroAraligi(haritaKaroG, haritaKaroY): { kx0, ky0, kx1, ky1 }   // uçlar dahil, harita içine kırpılmış
}
```
- `kameraSinirla`: sonuç `[0, max(0, haritaPx − ekranPx)]` içindedir (harita ekrandan küçükse 0).
- `kameraOdakla`: yumuşatmasız, ölü bölgesiz; `x = merkez.x − EKRAN.GENISLIK/2`, `y = merkez.y − KAMERA.YUKARI_BAKIS_OFSETI − EKRAN.YUKSEKLIK/2`, sonra `kameraSinirla` (dikey yukarı-bakış ofseti UYGULANIR; `kameraHedefi` ile aynı dikey odak). `Kamera.odakla` bunu çağırır.
- `kameraHedefi`: ölü bölge ekran merkezindedir (`KAMERA.OLU_BOLGE_GENISLIK` × `OLU_BOLGE_YUKSEKLIK`). `merkez` oyuncu kutusu merkezidir. Dikey odak = `merkez.y − KAMERA.YUKARI_BAKIS_OFSETI`. Bir eksende odak ölü bölge içindeyse (|fark| ≤ yarı boyut) hedef = mevcut konum; dışındaysa hedef = odağı ekran merkezine alan konum.
- `kameraAdimla`: `yeni = mevcut + (hedef − mevcut) × KAMERA.YUMUSAKLIK`, sonra `kameraSinirla` (KO-63). Her güncelleme adımında bir kez çağrılır (`Kamera.takipEt`).
- **Çizim kuralı**: dünyadaki her şey `kamera.ekranX(x)`, `kamera.ekranY(y)` ile ekrana çevrilir (yuvarlanmış tamsayı).

### 2.6 ekran.js

```js
export function tamSayiOlcek(pencereGenislik, pencereYukseklik): number   // max(EKRAN.EN_AZ_OLCEK, min(floor(g/320), floor(y/180)))
export function tuvaliPencereyeUydur(tuval, pencere /* { innerWidth, innerHeight } */): number  // CSS boyutunu ayarlar, ölçeği döndürür
export function ctxHazirla(ctx): ctx    // imageSmoothingEnabled = false
```
KO-04 örnekleri: (1000,700)→3; (320,180)→1; (300,150)→1; (1920,1080)→6; (1000,400)→2. `index.html` tuvali `image-rendering: pixelated` ile boyar; boyutu `tuvaliPencereyeUydur` ayarlar (`main.js` başlangıçta ve `resize`'da çağırır). Her `ctx` kullanan başlangıç `ctxHazirla(ctx)` çağırır.

### 2.7 sprite.js (bölüm 9 ayrıntı)

```js
export const SAYDAM = "."
export function spriteDogrula(sprite): { gecerli: boolean, hatalar: string[], genislik: number, yukseklik: number, kareSayisi: number }
export function spritePikselleri(sprite, kareIndeksi = 0, renkler = null): Array<{ x, y, renk }>
export function kareIndeksi(zaman: number /* sn */, kareSayisi: number, kareSuresi: number /* sn */): number
export class SpriteOnbellegi {
  constructor(tuvalUretici = varsayilanTuvalUretici)
  kare(sprite, kareIndeksi = 0, { ayna?: boolean, renkler?: Record<string,string> } = {}): tuval
  olusturmaSayisi: number; temizle(): void
}
export function ortakSpriteOnbellegi(): SpriteOnbellegi
export function spriteCiz(ctx, sprite, kareIndeksi, x, y, { ayna?, renkler?, onbellek? } = {}): void
export function varsayilanTuvalUretici(genislik, yukseklik)
```

### 2.8 harita.js

```js
export const KARO   // { KAYA:"#", BOS:".", PLATFORM:"=", OYUNCU:"P", KAPI:"E", KRISTAL:"*", KONTROL_NOKTASI:"C", SIVRI_KAYA:"^", YARASA:"B", BALCIK:"S" }
export function haritaDogrula(bolum): { gecerli: boolean, hatalar: string[] }
export function karakterSayilari(satirlar: string[]): Record<string, number>
export function haritaAyristir(bolum): Ayristirilmis          // geçersizse Error
export function karoMerkezi(kx, ky): Nokta                    // { x: kx*16+8, y: ky*16+8 }
export function karoKosesi(kx, ky): Nokta                     // { x: kx*16, y: ky*16 }
export function karoVaryanti(kx, ky, n): number               // [0, n) deterministik
```
`haritaDogrula`: satırlar eşit uzunlukta, dış çerçeve tamamen `#`, tam bir `P` ve bir `E`, yalnızca tanımlı karakterler, **ve her `S` karosunun hemen altındaki karo `#` ya da `=` olmalı** (KO-58; hata metni `(x,y) S karosunun altında zemin yok`). KO-58'in tek uygulayıcısı `haritaDogrula`'dır: zemini olmayan `S`'li bölüm için `{ gecerli: false, hatalar: [...] }` DÖNER (fırlatmaz). `haritaAyristir` önce `haritaDogrula` çağırdığı için aynı bölümde `Error` fırlatır; `dunyaOlustur` ayrıca denetim yapmaz, `haritaAyristir`'in hatasını olduğu gibi yayar. (`BOLUMLER` aralıkları burada denetlenmez; bunu test-muhendisi yapar: KO-54, KO-55.)

`Ayristirilmis` = `{ ad, harita: KaroHaritasi, haritaGenislikPx, haritaYukseklikPx, baslangic: KaroKonumu, kapi: KaroKonumu, kristaller: KaroKonumu[], kontrolNoktalari: KaroKonumu[], sivriKayalar: KaroKonumu[], yarasalar: KaroKonumu[], balciklar: KaroKonumu[] }`. Listeler satır-öncelikli sıradadır (önce `ky`, sonra `kx` artan). **Haritadan varlığa dönüşüm tek yerde, bu işlevdedir;** `src/game/dunya.js` bunu çağırır, kimse haritayı yeniden ayrıştırmaz.

### 2.9 karanlik.js (bölüm 10 ayrıntı)

```js
export function hexRenkCoz(hex: string): [r, g, b]
export function isikAlfasi(uzaklik, yaricap, yumusakKenar, x, y): 0 | 255
export function karanlikAlfaDizisi(genislik, yukseklik, isiklar, yumusakKenar = ISIK.YUMUSAK_KENAR, hedef?): Uint8ClampedArray
export function isikCizimYaricapi(yaricap, isik, zaman): number
export function sonmeYaricapi(baslangicYaricapi, gecenSure, animasyonSuresi): number
export class KaranlikKatmani {
  constructor(genislik = EKRAN.GENISLIK, yukseklik = EKRAN.YUKSEKLIK, tuvalUretici = varsayilanTuvalUretici)
  ciz(ctx, isiklar: Array<{ x, y, yaricap }>): void
}
```

### 2.10 demo.js / demo.html

`demoBaslat(tuval, pencere)` ve `demoBolumuOlustur()` dışa aktarır. `demo.html` yalnızca `src/engine/` ve `src/ayarlar.js`'i kullanır; Enter ile başlık → oyun sahnesine kararmalı geçiş, ok tuşlarıyla yer tutucu kare, kamera takibi, karanlık katmanı, kristal toplama olayı, ilk girdi kenar göstergesi.

## 3. Varlık (entity) arayüzü

Dünyada hareket eden ya da çizilen her nesne (oyuncu hariç; o `OyuncuDurumu`'dur, bölüm 5) şu arayüzü sağlar:

```js
Varlik = {
  x: number, y: number,              // kutunun sol üst köşesi, piksel
  genislik: number, yukseklik: number,
  vx: number, vy: number,            // piksel/sn
  update(dt: number, dunya: Dunya): any,   // dt her zaman ZAMAN.ADIM; süre sayaçları ADIM cinsinden tamsayıdır
  draw(ctx, kamera: Kamera, zaman?: number): void   // zaman: saniye (animasyon için)
}
```
- `update` mantıktır, `draw` yalnızca çizimdir (çizim durumu değiştirmez).
- `dunya` = bölüm 7.1'deki `Dunya`. Düşmanlar ve testler yalnızca şu **asgari** alanları okur: `dunya.harita: KaroHaritasi`, `dunya.oyuncu` (kutu alanları `x, y, genislik, yukseklik`), `dunya.isikYaricapi: number`, `dunya.isikMerkezi: Nokta`. Testler `update`'i bu asgari alanları içeren düz bir nesneyle çağırabilir.
- Düşman varlıkları ek olarak bölüm 6'daki alanlar ve `gozCiz`, `kutu`, `merkez`, `sifirla`, `hasarVerdi` yöntemlerini sağlar.

## 4. Sahne arayüzü

```js
Sahne = {
  enter(veri?: any): void,   // sahne etkinleşince bir kez (veri: gec()'e verilen)
  exit(): void,              // sahne bırakılınca bir kez
  update(dt: number): void,  // yalnızca etkinken; dt = ZAMAN.ADIM
  draw(ctx): void            // yalnızca etkinken; kare başına bir kez
}
```
- Sahne geçişi yalnızca `SahneYoneticisi.gec(ad, veri, secenek)` ile yapılır.
- Oyun: `main.js` tek sahne kaydeder: `"oyun"` = `OyunSahnesi` (src/game/oyunSahnesi.js). Başlık, duraklatma, ölüm, bölüm sonu ve oyun sonu ekranları ayrı sahne değil, `OyunOturumu` durumlarıdır (bölüm 7.6); kararma efekti bu durumlar arasında `OyunSahnesi.draw` içinde `oturum.durumAdimi` ve `GECIS.KARARMA_SURESI` ile çizilir. Motor demosu iki sahneyi (`baslik`, `oyun`) `SahneYoneticisi` ile geçirir.
- `OyunSahnesi`: `constructor({ oturum, girdi, kamera, olaylar, sesSistemi? })` (`sesSistemi`: bölüm 11.1 `SesSistemi`; yalnızca `sessizMi()` okunur); `update(dt)` = `oturum.guncelle(girdi)` + kamera takibi; `draw(ctx)` çizim sırası bölüm 10.3.

## 5. Fizik (src/physics/) ve oyuncu (src/player/) — hareket-programcisi

### 5.1 Fizik API'si

**src/physics/karo.js**
```js
export function karoTuru(harita: KaroHaritasi, kx: number, ky: number): "#" | "=" | "."   // harita dışı "#"
export function katiMi(harita, kx, ky): boolean            // karoTuru === "#"
export function tekYonluMu(harita, kx, ky): boolean        // karoTuru === "="
export function pikseldenKaroya(px: number): number        // Math.floor(px / EKRAN.KARO)
export function noktaTuru(harita, px, py): "#" | "=" | "."  // piksel noktasının karosu
export function noktaKatiMi(harita, px, py): boolean
export function noktaZeminMi(harita, px, py): boolean       // "#" ya da "="  (balçık kenar yoklaması)
export function kutuKatiKesisiyorMu(harita, kutu: Kutu): boolean   // yalnızca "#"; tek yönlü sayılmaz
```
**src/physics/carpisma.js**
```js
export function kutuKesisirMi(a: Kutu, b: Kutu): boolean    // KATI kesişim: yalnızca kenarı değen kutular kesişmez
export function kutuMerkezi(k: Kutu): Nokta
export function zeminTuru(harita, kutu: Kutu): "#" | "=" | null
   // kutunun altındaki satır (alt kenar tam karo sınırındaysa bir sonraki satır; 1e-6 toleransla) boyunca
   // kutuyla yatay örtüşen karolara bakar: herhangi biri "#" ise "#", yoksa "=" varsa "=", yoksa null.
export function hareketEtX(harita, kutu, dx): { x: number, carpti: boolean, yon: -1 | 0 | 1 }
export function hareketEtY(harita, kutu, dy, secenek?: { tekYonluYokSay?: boolean }): { y: number, yerde: boolean, tavan: boolean }
export function hareketEt(harita, kutu, dx, dy, secenek?): { x, y, yerde: boolean, tavan: boolean, duvar: -1 | 0 | 1 }
```
Kurallar:
- `dx`, `dy` yer değiştirmedir (piksel), hız değil: çağıran `vx * ZAMAN.ADIM` verir. Kutu argümanı değiştirilmez; yeni konum döner.
- `hareketEtX`: yalnızca `#` ile çarpışır. `dx > 0` iken engel karosunun sol yüzüne `x = karoSol − genislik`; `dx < 0` iken sağ yüzüne `x = karoSag`. `carpti` true ise `yon` hareket yönüdür (+1 sağ, −1 sol). Satır aralığı kutunun mevcut `y`'sine göre alınır.
- `hareketEtY`: `dy > 0` (aşağı): `#` karoları ve (`tekYonluYokSay` değilse) `=` karoları engeldir. `=` yalnızca **önceki** alt kenar ≤ karonun üstüyse engeldir (yukarıdan iniş). Çarpışınca `y = karoUstu − yukseklik`, `yerde = true`. `dy < 0` (yukarı): yalnızca `#` engeldir; çarpışınca `y = karoAlti`, `tavan = true`. `dy === 0`: değişiklik yok, `yerde = false, tavan = false`. Ölçüt: sonuç kutu hiçbir `#` ile kesişmez; tek yönlü platformla yalnızca yukarıdan inerken temas eder.
- `hareketEt` = önce `hareketEtX`, sonra (yeni `x` ile) `hareketEtY`. `duvar` = X yönündeki çarpışma (`yon`).
- Azami yer değiştirme adım başına karo boyutundan küçüktür (`MAKS_DUSME_HIZI × ADIM` = 8 px); ayrık "tünelleme" önlemi bu sınıra dayanır, ek alt adım gerekmez.
- Başlangıçta kutu zaten bir `#` içindeyse sonuç tanımsızdır.

### 5.2 Oyuncu API'si (src/player/oyuncu.js)

**Soyut girdi nesnesi** `OyuncuGirdisi` (klavyeden `girdi.oyuncuGirdisi()` üretir; testler elle yazar):
```js
{ sol: boolean, sag: boolean, asagi: boolean,
  ziplaBasili: boolean,        // zıplama tuşu bu adımda basılı
  ziplaYeniBasildi: boolean,   // bu adımda yeni basıldı (kenar)
  ziplaBirakildi: boolean }    // bu adımda bırakıldı (oyuncuGuncelle'nin kendisi kullanmaz; ziplaBasili yeter)
```
`sol` ve `sag` ikisi de true ise yatay girdi 0'dır.

**Oyuncu durumu** `OyuncuDurumu` (düz nesne, alanlar tam bunlardır):
```js
{ x, y,                 // çarpışma kutusunun sol üstü, piksel (kesirli)
  genislik, yukseklik,  // OYUNCU.KUTU_GENISLIK, OYUNCU.KUTU_YUKSEKLIK
  vx, vy,               // piksel/sn; vy < 0 yukarı
  yerde: boolean,       // son adımın sonunda zeminde mi
  bakis: 1 | -1,        // 1 sağ, -1 sol
  coyoteAdim, tamponAdim, dokunulmazlikAdim, geriTepmeAdim, asagiInisAdim,  // kalan adım sayacı (tamsayı >= 0)
  sonuk: boolean }      // true ise "sonuk" animasyonu (oyun sönme/ölüm sırasında ayarlar)
```

**Dışa aktarımlar**
```js
export function oyuncuOlustur(x: number, y: number, secenek?: { yerde?: boolean, bakis?: 1 | -1 }): OyuncuDurumu
   // x,y kutu sol üstü. Tüm hızlar/sayaçlar 0, yerde=secenek.yerde ?? false, bakis=1, sonuk=false.
export function oyuncuYerlestir(oyuncu, kx, ky): void
   // Karonun yatay ortası, kutu altı = karonun altı: x = kx*16 + 8 - genislik/2, y = (ky+1)*16 - yukseklik.
   // Hızlar, tüm sayaçlar 0, yerde=true, sonuk=false. (Yeniden doğma/başlangıç konumu.)
export function oyuncuGuncelle(oyuncu, girdi: OyuncuGirdisi, harita: KaroHaritasi): OyuncuAdimSonucu
   // Oyuncuyu BİR sabit adım (ZAMAN.ADIM) ilerletir; yerinde değiştirir.
export function oyuncuKutusu(oyuncu): Kutu
export function oyuncuMerkezi(oyuncu): Nokta                 // kutu merkezi
export function oyuncuIsikNoktasi(oyuncu): Nokta             // x = merkez.x − oyuncu.bakis * OYUNCU.ISIK_NOKTASI_OFSET_X; y = merkez.y + OYUNCU.ISIK_NOKTASI_OFSET_Y (merkez = oyuncuMerkezi)
export function oyuncuSpriteKonumu(oyuncu): Nokta            // (x - SPRITE_OFSET_X, y - SPRITE_OFSET_Y), yuvarlanmamış
export function animasyonSec(oyuncu): "durma" | "yurume" | "ziplama" | "dusme" | "sonuk"
export function animasyonKaresi(ad: string, kareSayisi: number, zaman: number /* sn */): number
   // Saf kare seçimi. "durma" → kareIndeksi(zaman, kareSayisi, ANIMASYON.DURMA_KARE_SURESI); "yurume" → kareIndeksi(..., ANIMASYON.YURUME_KARE_SURESI);
   // "ziplama", "dusme", "sonuk" ve bilinmeyen ad → 0. Çizim: spriteCiz(ctx, fener[animasyonSec(o)], animasyonKaresi(ad, kareSayisi, zaman), ...).
export function durumSec(oyuncu): "hasar" | "ziplama" | "dusme" | "yurume" | "bekleme"
   // Türetilmiş durum makinesi adı (animasyon değil; çizim animasyonSec ile yapılır). Öncelik: geriTepmeAdim > 0 → "hasar";
   // !yerde && vy < 0 → "ziplama"; !yerde → "dusme"; vx !== 0 → "yurume"; aksi "bekleme". `sonuk` bayrağını dikkate ALMAZ.
export function oyuncuDokunulmazMi(oyuncu): boolean          // dokunulmazlikAdim > 0
export function dokunulmazlikBaslat(oyuncu, saniye): void    // dokunulmazlikAdim = Math.round(saniye * ADIM_HZ)
export function oyuncuGorunurMu(oyuncu): boolean             // yanıp sönme: dokunulmaz değilse true; değilse
   // Math.floor(dokunulmazlikAdim * ZAMAN.ADIM / CAN.YANIP_SONME_ARALIGI) % 2 === 0
export function geriTepmeUygula(oyuncu, kaynakMerkezX: number): void
   // vx = ±CAN.DUSMAN_GERI_TEPME_X (kaynak merkezinden oyuncu merkezine doğru yön; eşitse bakis'in tersi),
   // vy = CAN.DUSMAN_GERI_TEPME_Y, geriTepmeAdim = round(CAN.GERI_TEPME_KILIDI * ADIM_HZ), yerde = false
export function sivriKayaZiplat(oyuncu): void                // vy = SIVRI_KAYA.ZIPLATMA_HIZI, yerde = false; vx'e ve kilide dokunmaz
```
`OyuncuAdimSonucu` = `{ ziplad: boolean, indi: boolean, yurudu: boolean, duvar: -1|0|1, tavan: boolean }`; `ziplad`: bu adımda zıplama başladı; `indi`: `yerde` false iken bu adımda yere indi; `yurudu`: adım sonunda `yerde && vx !== 0`.

**`oyuncuGuncelle` adım sırası** (tasarım belgesi bölüm 3-4 ile birebir; `ADIM = ZAMAN.ADIM`, `a = ZAMAN.ADIM_HZ`):
1. Zamanlayıcılar. `coyoteAdim`: önceki adım sonundaki `yerde` true ise `round(ZIPLAMA.COYOTE_SURESI*a)`'ya kurulur, değilse `max(0, coyoteAdim-1)`. `tamponAdim`: `ziplaYeniBasildi` ise `round(TAMPON_SURESI*a)`'ya kurulur, değilse `max(0, tamponAdim-1)`. `dokunulmazlikAdim`, `geriTepmeAdim`, `asagiInisAdim` her biri `max(0, ·-1)`.
2. Yatay: `d = (sag?1:0)-(sol?1:0)`; adım 1'in AZALTMASINDAN ÖNCEKİ `geriTepmeAdim > 0` ise (yani `kilitliydi = geriTepmeAdim > 0`, adım 1'den önce okunur) `d = 0`. Böylece `geriTepmeUygula` sayacı 12'ye kurduktan sonraki TAM 12 `oyuncuGuncelle` çağrısında yatay girdi etkisizdir (13. çağrıda etkilidir); sayaç yine adım 1'de azalır (karar, bölüm 14 madde 11; KO-33). Uygulama notu: mevcut kod azalttıktan SONRAKİ değere bakıyor ve kilidi 11 adım uyguluyor; hareket-programcisi `kilitliydi`'ye geçirir. (`asagiInisAdim` bundan farklıdır: adım 3'te kurulduğu adımda ve sonraki 11 adımda, toplam 12 adım, `tekYonluYokSay` etkindir; kod bununla uyumludur.) `d ≠ 0` ise `bakis = d`, `a_ivme = yerde ? YER_IVME : HAVA_IVME`, `vx = clamp(vx + d*a_ivme*ADIM, -MAKS_HIZ_X, MAKS_HIZ_X)`. `d = 0` ise sürtünme (`yerde ? YER_SURTUNME : HAVA_SURTUNME`) `vx`'i 0'a doğru azaltır, 0'ı geçmez.
3. Zıplama başlatma: `tamponAdim > 0 && (yerde || coyoteAdim > 0)`. Önce aşağı-iniş denetimi: `girdi.asagi && zeminTuru(harita, kutu) === "="` ise zıplama olmaz; `asagiInisAdim = round(HAREKET.ASAGI_INIS_SURESI*a)` (12) ve `tamponAdim = 0`. Aksi hâlde `vy = -ZIPLAMA_HIZI`, `tamponAdim = 0`, `coyoteAdim = 0`, `yerde = false`, `ziplad = true`. **Aşağı-iniş dalında `coyoteAdim = 0` da yapılır** (karar, bölüm 14 madde 8): tek yönlü platformdan aşağı inen oyuncu, inişin hemen ardından coyote ile havada zıplayamaz (KO-20 ile aynı ilke: havada ikinci zıplama yok). **Uygulama notu:** mevcut `src/player/oyuncu.js` bu satırı henüz içermiyor; hareket-programcisi ekler.
4. Kısa zıplama: `vy < 0 && !ziplaBasili` ise `vy = max(vy, -KISA_ZIPLAMA_HIZ_SINIRI)`.
5. Yerçekimi: `vy = min(vy + YERCEKIMI*ADIM, MAKS_DUSME_HIZI)`.
6. `hareketEtX` sonra `hareketEtY` (= `hareketEt`, `tekYonluYokSay: asagiInisAdim > 0`) `dx = vx*ADIM`, `dy = vy*ADIM`. Duvar: `vx = 0`. Tavan: `vy = 0`. Yere inme: `vy = 0`. `yerde` = `hareketEtY.yerde`.
Sayaçlar adım cinsinden tamsayıdır. Sürekli zıplama tuşu tek başına yeniden zıplama üretmez (yalnızca `ziplaYeniBasildi` tamponu kurar).

**Coyote ve tampon sınırları (kesin; KO-19, KO-21 "± 1 adım" payı bu kuralın içindedir).** `COYOTE_SURESI` = `TAMPON_SURESI` = 6 adım.
- *Coyote*: "ayrılma adımı" = `yerde` değerinin true'dan false'a döndüğü `oyuncuGuncelle` çağrısı (zıplamadan, kenardan yürüyerek). Ayrılma adımından sonraki k. adımda (k = 1, 2, …) `coyoteAdim` = 6 − k olur. `k` = 1…5 için (`coyoteAdim` 5…1 > 0) zıplama başlar; `k` ≥ 6 için (`coyoteAdim` 0) başlamaz. Yani yürüyerek ayrıldıktan sonra zıplamaya basış 5. adıma kadar kabul edilir, 6. adım ve sonrası reddedilir (6 adımlık pencere; ayrılma adımının kendisi zaten `yerde` sayılır). Zıplayarak ayrılınca `coyoteAdim = 0`'dır.
- *Tampon*: basış adımı `p` için `tamponAdim` = 6 olur ve her adım 1 azalır; `p + j` adımında 6 − j (j ≤ 5 iken > 0). Zıplama, `tamponAdim > 0` ve (adım başında `yerde` ya da `coyoteAdim > 0`) olan ilk adım `s`'de başlar. Koşul: `s − p ≤ 5` (basış adımı dahil 6 adımlık pencere). İnişi (`yerde` true olan adımı) izleyen ilk adımda `yerde` zaten başlangıçtadır; dolayısıyla inişi izleyen adımdan en çok 5 adım önce basılmış zıplama gerçekleşir, daha önce basılan gerçekleşmez.
- *Aşağı-iniş*: yukarıdaki adım 3'e bakın; `coyoteAdim` 0'lanır, `tamponAdim` 0'lanır.

**Animasyon adı** (`animasyonSec`, öncelik sırasıyla): `sonuk` → `"sonuk"`; `!yerde && vy < 0` → `"ziplama"`; `!yerde` → `"dusme"`; `vx !== 0` → `"yurume"`; aksi → `"durma"`.

**Işık kaynağı noktası**: `oyuncuIsikNoktasi(oyuncu)` (dünya pikseli). Işık yarıçapı `isikYaricapi(isik)` (bölüm 7.2). Işık sırttaki lambadan çıkar: nokta oyuncunun BAKIŞ YÖNÜNÜN TERSİNE kayar (`OyuncuDurumu.bakis` alanı: sağa bakarken +1 ⇒ nokta merkezin 2.0 px solunda; sola bakarken −1 ⇒ 2.0 px sağında) ve merkezden 7.5 px yukarıdadır (karar F, bölüm 14 madde 9). Sağa bakarken, kutu merkezi (kutu sol üst + (5, 7)) için nokta sprite içinde (6.0, 1.5) denk gelir (sola bakışta (10.0, 1.5)). "Aydınlık" ölçütü (düşman merkezi ile `dunya.isikMerkezi` arası ≤ `dunya.isikYaricapi`) ve ışık çizimi bu noktayı ve titremesiz yarıçapı kullanır. Düşman ALGILAMASI (KOVALA/bırakma) bu noktayı kullanmaz; oyuncu KUTU merkezini kullanır (bölüm 6; KO-70). `dunya.isikMerkezi` her adımın başında `oyuncuIsikNoktasi(oyuncu)` ile güncellenir (bölüm 7.1 adım 1); bu yüzden `bakis` değişince nokta bir sonraki adımda yer değiştirir.

**Örnek kullanım (testler için)**
```js
import { oyuncuOlustur, oyuncuGuncelle } from "../../src/player/oyuncu.js";
import { haritaAyristir } from "../../src/engine/harita.js";
const { harita } = haritaAyristir({ ad: "t", harita: [
  "##########", "#........#", "#........#", "#P.......#", "##########" ] });
// zemin üstü: satır 3'ün altı = y 64. Kutu y = 64 - 14 = 50.
const o = oyuncuOlustur(16, 50, { yerde: true });
const sag = { sol: false, sag: true, asagi: false, ziplaBasili: false, ziplaYeniBasildi: false, ziplaBirakildi: false };
oyuncuGuncelle(o, sag, harita);
// KO-07: o.vx ≈ HAREKET.YER_IVME * ZAMAN.ADIM (13.3333 ± 0.01)
// KO-13: ilk adımda ziplaYeniBasildi: true, ziplaBasili: true; sonraki adımlarda ziplaBasili: true.
//        kutunun alt kenarının (o.y + o.yukseklik) en küçük değeri başlangıçtan 50 ± 1 piksel yukarıda olur; tepe adımı 16 ± 1.
```

## 6. Düşmanlar (src/game/enemies/) — dusman-programcisi

**Dosyalar**: `yarasa.js`, `balcik.js`, `index.js`.

```js
// yarasa.js
export function yarasaOlustur(kx: number, ky: number): Yarasa
export function yarasaAlgilamaMesafesi(isikYaricapi: number): number   // YARASA.ALGILAMA_TABAN + ALGILAMA_ISIK_KATSAYISI * yaricap  (KO-38)
// balcik.js
export function balcikOlustur(kx: number, ky: number): Balcik
// index.js
export function dusmanOlustur(tur: "yarasa" | "balcik", kx, ky): Yarasa | Balcik
export function dusmanlariOlustur(ayristirilmis: Ayristirilmis): Dusman[]    // önce yarasalar sonra balçıklar, listedeki sırayla
```

**Ortak `Dusman` alanları ve yöntemleri** (Varlık arayüzü + ek):
```js
{ tur: "yarasa" | "balcik",
  durum: string,                       // aşağıdaki durum adları
  x, y, genislik, yukseklik, vx, vy,   // kutu sol üstü; boyutlar YARASA.* / BALCIK.* KUTU_*
  yon: 1 | -1,                         // yatay bakış/yürüme yönü; başlangıç 1 (sağ)
  baslangicX, baslangicY,              // oluşturulduğu kutu konumu (sifirla() buraya döner)
  update(dt, dunya): { temas: boolean, farkEtti: boolean },
  draw(ctx, kamera, zaman?): void,     // gövde; ışık dairesi dışında karanlık katmanı örter
  gozCiz(ctx, kamera): void,           // gözler: karanlık katmanından SONRA çizilir (her zaman görünür)
  kutu(): Kutu, merkez(): Nokta,
  sifirla(): void,                     // başlangıç konumu, DEVRIYE, tüm sayaçlar 0, yon = 1 (KO-37)
  hasarVerdi(): void }                 // oyuncuya hasar GERÇEKTEN uygulanınca oyun çağırır
```
- **Çarpışma bilgisi**: `update` `temas` döndürür = düşman kutusu bu adımın sonunda oyuncu kutusuyla (`kutuKesisirMi`) kesişiyor mu. Hasarı düşman değil oyun uygular (dokunulmazlık oyundadır); hasar uygulanınca `dusman.hasarVerdi()` çağrılır. `farkEtti`: bu adımda KOVALA durumuna girildiyse true (oyun `dusman-fark-etti` yayımlar).
- **Başlangıç konumu**: yarasa kutusu karo merkezine ortalanır; balçık kutusu karonun yatay ortasında, alt kenarı karo altında (zemine oturur).
- **Süre sayaçları** adım cinsinden tamsayıdır (`Math.round(saniye * ADIM_HZ)`): KO'lardaki 48, 36, 360, 120 adım bu yolla çıkar. Yarasa sayaç alanları: `kovalamaAdim`, `beklemeAdim` (yeniden algılama kapalı), `geriCekilAdim`, `salinimAdim`; balçık: `beklemeAdim` (DUR). Testler bu alanları okuyabilir.
- **Mesafeler**: algılama ve bırakma, düşman kutusu merkezi ile oyuncu **kutu** merkezi arasındadır. "Aydınlık" ise düşman merkezi ile `dunya.isikMerkezi` arası ≤ `dunya.isikYaricapi`.
- Katı karolara girme yasağı: yarasa `hareketEt` ile eksen eksen çarpışır (çarpan eksenin hızı 0); yerçekimi yok. Balçık `hareketEt` ile yerçekimi alır (`HAREKET.YERCEKIMI`, `MAKS_DUSME_HIZI`).

**Yarasa durum adları**: `"DEVRIYE"`, `"KOVALA"`, `"GERI_CEKIL"`, `"DONUS"`. Ek alanlar: `evX`, `evY` (ev = karo merkezi). Davranış ve geçişler tasarım belgesi 7.1 + KO-38…KO-42. DEVRIYE'de yatay hız `±YARASA.DEVRIYE_HIZI`, ev x'ine göre `±DEVRIYE_GENISLIGI`; dikey sapma ≤ `SALINIM_GENLIGI` (sinüs, periyot `SALINIM_PERIYODU`; `salinimAdim` ile deterministik).
**Balçık durum adları**: `"DEVRIYE"`, `"DUR"`, `"KOVALA"`. Duvar/kenar yoklaması `noktaKatiMi` ve `noktaZeminMi` ile (`BALCIK.KENAR_YOKLAMA`). Davranış: tasarım belgesi 7.2 + KO-43…KO-45.

`hasarVerdi()`: yarasa → `durum = "GERI_CEKIL"`, `geriCekilAdim = round(GERI_CEKILME_SURESI*a)`; balçık → durum değişmez.
Hiçbir düşman öldürülemez/silinmez (KO-46): `dunya.dusmanlar` uzunluğu oyun boyunca değişmez.

**Örnek (KO-38)**: `yarasaAlgilamaMesafesi(72)` = 84. `dunya = { harita, oyuncu: oyuncuOlustur(...), isikYaricapi: 72, isikMerkezi: {x,y} }`; yarasa ile oyuncu merkezi arası 84 iken `yarasa.update(ZAMAN.ADIM, dunya)` → `yarasa.durum === "KOVALA"`, `farkEtti === true`; 85 iken `"DEVRIYE"`.

## 7. Oyun mantığı (src/game/) — oynanis-programcisi

Tüm işlevler saf mantıktır: tarayıcı nesnesi yok, `ctx` yok (çizim yalnızca `oyunSahnesi.js`'te).

### 7.1 Dünya (src/game/dunya.js)

```js
export function dunyaOlustur(bolum: { ad, harita }, bolumIndeks: number, olaylar: OlayYayici,
                             secenek?: { gerekliKristal?: number }): Dunya
export function dunyaAdimla(dunya, girdi: OyuncuGirdisi): { sonme: null | "isik" | "can", bolumBitti: boolean }
export function dunyaSonmeAdimla(dunya): void          // sönme animasyonu adımı: yalnızca dunya.adim++
export function dunyaYenidenDogur(dunya): void
export function dunyaSureSaniye(dunya): number          // dunya.adim / ZAMAN.ADIM_HZ
```

`Dunya` alanları (tam liste; testler okur/yazar):
```js
{ bolumIndeks: number, bolumAdi: string,
  harita: KaroHaritasi, haritaGenislikPx: number, haritaYukseklikPx: number,
  oyuncu: OyuncuDurumu,
  can: number, isik: number,
  kristalSayisi: number, toplamKristal: number,        // toplamKristal: haritadaki kristal sayısı
  gerekliKristal: number,                              // BOLUMLER[bolumIndeks].gerekliKristal (ya da secenek)
  kristaller: Array<{ kx, ky, toplandi: boolean }>,
  kontrolNoktalari: Array<{ kx, ky, etkin: boolean }>, // etkin: bir kez etkinleşmiş (parlak kalır)
  sonKontrolNoktasi: number,                           // yeniden doğma noktasının kontrolNoktalari indeksi; -1 = P
  kapi: { kx, ky, acik: boolean, sesBeklemeAdim: number },
  sivriKayalar: Array<{ kx, ky }>,
  dusmanlar: Dusman[],
  baslangic: KaroKonumu,
  olumSayisi: number, adim: number,                    // adim: bölümde sayılan adımlar (süre = adim / ADIM_HZ)
  sonmeSebebi: null | "isik" | "can",
  isikYaricapi: number, isikMerkezi: Nokta,            // her adımın başında güncellenir; titremesiz
  dusukIsikSesAdim: number,                            // isik_az tekrar sayacı (adım)
  mesaj: null | { metin: string, kalanAdim: number },  // HUD ortası
  olaylar: OlayYayici }
```

`dunyaOlustur`: bölümü `haritaAyristir` ile ayrıştırır (geçersizse `Error`), oyuncuyu `oyuncuYerlestir(P)` ile koyar, `dusmanlariOlustur` çağırır; `can = CAN.MAKS`, `isik = ISIK.BASLANGIC`, `kristalSayisi = 0`, `olumSayisi = 0`, `adim = 0`, `sonKontrolNoktasi = -1`, `kapi.acik = false` (KO-23, KO-53). Olay yayımlamaz.

**`dunyaAdimla` adım sırası** (yalnızca OYNANIYOR durumunda çağrılır; bu sırayla):
1. `isikYaricapi`, `isikMerkezi = oyuncuIsikNoktasi(oyuncu)` güncelle; `mesaj.kalanAdim--` (0 olunca `mesaj = null`); `kapi.sesBeklemeAdim = max(0, ·-1)`.
2. `oyuncuGuncelle(oyuncu, girdi, harita)`; sonuca göre `oyuncu-ziplad`, `oyuncu-indi` yayımla; `yurudu` iken `SES.ADIM_ARALIGI` aralığıyla `oyuncu-adim` (sayaç `adim` üzerinden).
3. Her düşmanı `update(ZAMAN.ADIM, dunya)`; `farkEtti` ise `dusman-fark-etti { tur }`.
4. Işık: `isik = isikAzalt(isik)`.
5. `kristalleriTopla(dunya)`, `kontrolNoktalariniDenetle(dunya)`, `kapiyiDenetle(dunya)` (bölüm 7.3; `kapiyiDenetle` true dönerse `bolumBitti`).
6. Hasar: `sivriKayalariDenetle(dunya)`; her düşman için `temas` true ise `hasarUygula(dunya, tur, dusman.merkez().x)` ve uygulandıysa `dusman.hasarVerdi()`.
7. Düşük ışık uyarısı (7.2).
8. Sönme denetimi: `can <= 0` → `"can"`, aksi `isik <= 0` → `"isik"` (ikisi de ise `"can"`). Varsa `sonmeSebebi` atanır, `olumSayisi++`, `oyuncu.sonuk = true`, `oyuncu-sondu { sebep }` yayımlanır.
9. `adim++`.
**Kapı ve sönme aynı adımda**: 5. adımda `kapiyiDenetle` sonucu yerel bir değişkende tutulur. 8. adımda sönme tetiklendiyse dönüş `{ sonme: sebep, bolumBitti: false }` olur (sönme kazanır; bölüm bitmez). Aksi hâlde dönüş `{ sonme: null, bolumBitti: <yerel değişken> }`. (KO-68; karar bölüm 14, madde 7.)

**Sönme**: `dunyaAdimla` sönmeyi bildirdikten sonra oturum durumu `SONME`'ye geçer; `SONME` boyunca yalnızca `dunyaSonmeAdimla` çağrılır (oyuncu, düşmanlar, ışık, dokunulmazlık değişmez, KO-35).

**`dunyaYenidenDogur(dunya)`** (KO-36, KO-37, KO-48): konum = `kontrolNoktalari[sonKontrolNoktasi]` (−1 ise `baslangic`); `oyuncuYerlestir`; `can = CAN.MAKS`; `isik = ISIK.YENIDEN_DOGMA`; `dokunulmazlikBaslat(oyuncu, CAN.YENIDEN_DOGMA_DOKUNULMAZLIK)`; her düşman `sifirla()`; `sonmeSebebi = null`; `mesaj = null`; `dusukIsikSesAdim = 0`; `oyuncu-yeniden-dogdu { kx, ky, kontrolNoktasindan }` yayımlar. **Dokunmaz**: `kristaller[].toplandi`, `kristalSayisi`, `kontrolNoktalari[].etkin`, `adim`, `olumSayisi`, `bolumIndeks`. (`olumSayisi` sönme anında artmıştır.)

### 7.2 Işık (src/game/isik.js)

```js
export function isikYaricapi(isik: number): number
   // isik <= 0 ? 0 : ISIK.YARICAP_MIN + (ISIK.YARICAP_MAX - ISIK.YARICAP_MIN) * (isik / ISIK.MAKS)     (piksel; KO-26)
export function isikAzalt(isik: number, adimSayisi = 1): number   // max(0, isik - ISIK.AZALMA_HIZI * ZAMAN.ADIM * adimSayisi)   (KO-24)
export function isikEkle(isik: number, miktar: number): number    // min(ISIK.MAKS, isik + miktar)   (KO-27)
export function dusukIsikMi(isik: number): boolean                // isik <= ISIK.DUSUK_ISIK_ESIGI
```
**Düşük ışık sesi (KO-30)**: adım 7'de: `dusukIsikMi(isik) && isik > 0` iken `dusukIsikSesAdim` 0 ise `isik-az-uyarisi { isik }` yayımlanır ve `dusukIsikSesAdim = round(ISIK.DUSUK_ISIK_SES_TEKRARI * ADIM_HZ)` (240); sonraki adımlarda `max(0, ·-1)` ile azalır. Işık eşiğin üstüne çıkarsa sayaç 0'a kurulur (yeniden inince hemen çalar).
Oyun mantığı daima titremesiz `isikYaricapi`'yi kullanır; çizim `isikCizimYaricapi` (bölüm 10) ile titretir.

### 7.3 Nesneler (src/game/nesneler.js)

Hepsi `dunya`'yı yerinde değiştirir ve olayları `dunya.olaylar`'a yayımlar:
```js
export function kristalleriTopla(dunya): number          // toplanan kristal sayısı (bu adım)
export function kontrolNoktalariniDenetle(dunya): void
export function kapiyiDenetle(dunya): boolean            // kapı açıkken oyuncu kutusu kapı kutusuyla kesişiyorsa true
export function sivriKayalariDenetle(dunya): boolean     // hasar uygulandıysa true
export function kristalKutusu(k: {kx,ky}): Kutu          // karo ortasında KRISTAL.KUTU × KRISTAL.KUTU
export function kontrolNoktasiKutusu(c): Kutu            // karo alt-ortasında KONTROL_NOKTASI.KUTU
export function kapiKutusu(kapi): Kutu                   // karo ortasında KAPI.KUTU
export function sivriKayaKutusu(s): Kutu                 // karo + (KUTU_X, KUTU_Y), KUTU_GENISLIK × KUTU_YUKSEKLIK
```
- **Kristal** (KO-27/28): `kutuKesisirMi(oyuncuKutusu, kristalKutusu)` ise `toplandi = true`, `kristalSayisi++`, `isik = isikEkle(isik, KRISTAL.KAZANC)`, `kristal-toplandi { kx, ky, isik, kristalSayisi, gerekli }`. Işık doluyken de toplanır.
- **Kontrol noktası** (KO-47): kutu kesişimi ve `etkin === false` ise `etkin = true`, `sonKontrolNoktasi = o indeks`, `isik = isikEkle(isik, KONTROL_NOKTASI.ISIK_ODULU)`, `can = CAN.MAKS`, `mesaj = { metin: "Kontrol noktası!", kalanAdim: round(HUD.MESAJ_SURESI*ADIM_HZ) }`, `kontrol-noktasi-etkin { kx, ky, isik, can }`. Etkin olan noktaya tekrar değinmek hiçbir şey yapmaz.
- **Kapı** (KO-49): `kristalSayisi >= gerekliKristal` ve `kapi.acik === false` ise `kapi.acik = true`, `mesaj = { metin: "Kapı açıldı!", ... KAPI.KAPALI_MESAJ_SURESI }`, `kapi-acildi { kristalSayisi }` (bir kez). Kapı açıkken kutu kesişimi → `true`. Kapalıyken kesişim: `mesaj = { metin: "Kapı kapalı: N kristal daha", ... }` (`N = gerekliKristal - kristalSayisi`) ve `sesBeklemeAdim === 0` ise `kapi-kapali-temas { eksik: N }` yayımlanır, `sesBeklemeAdim = round(KAPI.KAPALI_SES_ARALIGI*ADIM_HZ)` (60).
- **Sivri kaya** (KO-31): `kutuKesisirMi(oyuncuKutusu, sivriKayaKutusu)` ise `hasarUygula(dunya, "sivri", merkezX)`; uygulandıysa `sivriKayaZiplat(oyuncu)`.

### 7.4 Hasar (src/game/hasar.js)

```js
export function hasarUygula(dunya, kaynak: "sivri" | "yarasa" | "balcik", kaynakMerkezX: number): boolean
```
`dunya.sonmeSebebi !== null` ise `false`, hiçbir şey değişmez. `oyuncuDokunulmazMi(dunya.oyuncu)` ise (EL-07): `kaynak === "sivri"` VE `dunya.oyuncu.vy >= 0` ise `sivriKayaZiplat(oyuncu)` çağrılır (`vy = SIVRI_KAYA.ZIPLATMA_HIZI`, `yerde = false`); `can`, `isik`, dokunulmazlık sayacı, `vx` değişmez; olay yayımlanmaz; her durumda `false` döner (hasar uygulanmadı; dönüş değeri "hasar uygulandı mı" anlamını korur). Düşman kaynaklarında dokunulmazken hiçbir şey değişmez. Gerekçe: düşman geri tepmesi oyuncuyu sivri kayaya itince dokunulmazken kayanın içinde takılıp dokunulmazlık bitince ikinci hasarı almak önlenir. Dokunulmaz değilse: `can -= CAN.HASAR`; `isik = max(0, isik - ISIK.HASAR_KAYBI)`; `dokunulmazlikBaslat(oyuncu, CAN.DOKUNULMAZLIK)` (90 adım); düşman kaynağı ise `geriTepmeUygula(oyuncu, kaynakMerkezX)`; `sivri` ise `sivriKayaZiplat(oyuncu)`; `oyuncu-hasar-aldi { kaynak, can, isik }`; `true`. Sönme tetiklemez (`dunyaAdimla` 8. adım yapar). Dokunulmazlık sayacı 90'a kurulur ve sonraki `oyuncuGuncelle` çağrılarında adım başına 1 azalır: hasar adımından sonraki 89. adımda sayaç 0 olur; temas sürüyorsa o adım yeni hasar alınır (KO-32; test ±1 adım).

### 7.5 Oyun durumları (src/game/durumlar.js)

```js
export const DURUM = { BASLIK: "BASLIK", OYNANIYOR: "OYNANIYOR", DURAKLATMA: "DURAKLATMA",
                       SONME: "SONME", OLUM: "OLUM", BOLUM_SONU: "BOLUM_SONU", OYUN_SONU: "OYUN_SONU" }
export const GECIS_TABLOSU: Record<string, string[]>       // durum -> geçebileceği durumlar
export function durumGecisiGecerliMi(onceki: string, yeni: string): boolean
```
Geçişler (tek doğru):
| Önceki | Tetik | Yeni |
|---|---|---|
| BASLIK | `ONAY` basıldı | OYNANIYOR (bölüm 1 yüklenir) |
| OYNANIYOR | `DURAKLAT` basıldı | DURAKLATMA |
| DURAKLATMA | `DURAKLAT` basıldı | OYNANIYOR |
| DURAKLATMA | `BASLIGA_DON` basıldı | BASLIK (oturum sıfırlanır) |
| OYNANIYOR | `dunyaAdimla` → `sonme` ≠ null | SONME |
| SONME | `round(GECIS.SONME_ANIMASYONU*ADIM_HZ)` (72) adım doldu | OLUM |
| OLUM | `ONAY` basıldı ve `durumAdimi >= round(GECIS.ONAY_BEKLEMESI*ADIM_HZ)` (48) | OYNANIYOR (`dunyaYenidenDogur`) |
| OYNANIYOR | `bolumBitti`, son bölüm değil | BOLUM_SONU |
| OYNANIYOR | `bolumBitti`, son bölüm | OYUN_SONU |
| BOLUM_SONU | `ONAY` basıldı ve `durumAdimi >= 48` | OYNANIYOR (sonraki bölüm yüklenir) |
| OYUN_SONU | `ONAY` basıldı ve `durumAdimi >= round(GECIS.OYUN_SONU_ONAY_BEKLEMESI*ADIM_HZ)` (90) | BASLIK |

### 7.6 Oturum (src/game/oyun.js)

```js
export class OyunOturumu {
  constructor({ olaylar: OlayYayici, bolumler?: Bolum[] /* varsayılan src/levels/index.js */, depo?: Depo /* ui/kayit.js */ })
  durum: string                     // DURUM.*; başlangıç "BASLIK"
  durumAdimi: number                // mevcut durumda geçen güncelleme adımı (girişte 0; her guncelle() başında +1)
  bolumIndeks: number
  dunya: Dunya | null               // BASLIK'ta null
  bolumSureleri: number[]           // biten bölümlerin süresi, saniye
  toplamOlum: number                // biten bölümlerin ölümleri + mevcut dunya.olumSayisi (okuma yöntemi: toplamOlumSayisi())
  guncelle(girdi: Girdi): void      // BİR sabit adım; durum makinesini ve dünyayı ilerletir
  toplamSure(): number              // saniye: bolumSureleri toplamı + mevcut dunya süresi
  toplamOlumSayisi(): number
  enIyiSure: number | null          // kayıttan okunan (oturum başında) ya da güncel rekor
  yeniRekor: boolean                // OYUN_SONU'nda
}
```
`guncelle(girdi)` her çağrıda: `durumAdimi++`; `SESI_KAPAT` basıldıysa (her durumda) `ses-ac-kapat` yayımla; sonra duruma göre: OYNANIYOR → `DURAKLAT` kontrolü, değilse `dunyaAdimla(dunya, girdi.oyuncuGirdisi())`; SONME → `dunyaSonmeAdimla`; diğerleri yalnızca tetikleri (bölüm 7.5) yoklar. Durum değişimi her zaman `durum-degisti { onceki, yeni }` yayımlar; onay kabul edilince `menu-onay` yayımlar (OLUM/BOLUM_SONU/OYUN_SONU/BASLIK onayları); duraklatma `duraklatildi`, devam `devam-edildi`.
- **Süre** (KO-50): `dunya.adim` yalnızca OYNANIYOR ve SONME adımlarında artar; DURAKLATMA, OLUM, BOLUM_SONU, BASLIK'ta artmaz; yeniden doğma süreyi sıfırlamaz.
- **Bölüm sonu**: `bolum-bitti { bolumIndeks, ad, sure, kristal, toplamKristal, olum, sonBolum }`; `bolumSureleri.push(süre)`. Son bölümde `sonBolum: true`, ardından `OYUN_SONU`'na geçilir; orada rekor değerlendirmesi (`yeniRekorMu`, `enIyiSureYaz`), `oyun-bitti { toplamSure, toplamOlum, enIyiSure, yeniRekor }` ve (yeni rekorsa) `yeni-rekor { sure }` yayımlanır (KO-52). Son bölümde BOLUM_SONU ekranı **gösterilmez** (KO-69; karar bölüm 14, madde 1).
- Bölüm yükleme: `dunyaOlustur(bolumler[i], i, olaylar)` + `bolum-yuklendi { bolumIndeks, ad }`; ışık 100, can 3, kristal 0, ölüm 0 (KO-53).
- Başlığa dönünce oturum sıfırlanır (`bolumIndeks = 0`, `bolumSureleri = []`, `dunya = null`).
- Sekme arka plana geçince `main.js` `document.visibilitychange`'te, durum OYNANIYOR ise `oturum.duraklat()` çağırır (`DURAKLATMA`'ya geçirir; `DURAKLAT` tuşuyla aynı etki).

### 7.7 Bölümler (src/levels/)

- Dosyalar: `bolum1.js`, `bolum2.js`, `bolum3.js`; her biri `export default { ad, harita }` (CLAUDE.md "Bölüm biçimi").
- `src/levels/index.js`: `export const bolumler = [bolum1, bolum2, bolum3]` (sıra = bölüm numarası; `BOLUMLER[i].ad` ile aynı `ad`), `export function bolumGetir(i: number): { ad, harita }` (geçersiz indekste `RangeError`: tamsayı olmayan, negatif ya da `>= bolumler.length` her değer; doğrulandı, kod bu maddeyle uyumlu).
- Boyut, sayı ve erişilebilirlik kuralları `BOLUMLER[i]` ve tasarım belgesi bölüm 9'dan gelir (KO-54…KO-58). Haritadan varlık listesine dönüşüm `haritaAyristir` (bölüm 2.8) işlevindedir.

### 7.8 Oyun sahnesi (src/game/oyunSahnesi.js)

`OyunSahnesi` Sahne arayüzünü sağlar (bölüm 4). Çizim sırası bölüm 10.3'tedir. `src/main.js` bölüm 12'de anlatılan bağlantıyı kurar. Kamera: `enter`/yeniden doğma/bölüm yükleme sonrası `kamera.haritaAyarla(...)` + `kamera.odakla(oyuncuMerkezi)`; her `update`'te OYNANIYOR/SONME dışında da `takipEt` çağrılabilir; DURAKLATMA'da kamera donar.

## 8. Olay sistemi

Olaylar `OlayYayici` ile yayımlanır; adlar `OLAY` sabitlerindedir. Yük (`yuk`) her zaman düz nesnedir (olmayan veri için `{}`).

| `OLAY.` sabiti | Olay adı | Yük | Yayımlayan | Dinleyen |
|---|---|---|---|---|
| `KULLANICI_ETKILESIMI` | `kullanici-etkilesimi` | `{}` | main.js (`ilkEtkilesim`) | audio |
| `DURUM_DEGISTI` | `durum-degisti` | `{ onceki, yeni }` | oturum | audio (müziği kıs/aç), main |
| `BOLUM_YUKLENDI` | `bolum-yuklendi` | `{ bolumIndeks, ad }` | oturum | main (kamera) |
| `OYUNCU_ZIPLADI` | `oyuncu-ziplad` | `{}` | dunyaAdimla | audio |
| `OYUNCU_INDI` | `oyuncu-indi` | `{}` | dunyaAdimla | audio |
| `OYUNCU_ADIM` | `oyuncu-adim` | `{}` | dunyaAdimla | audio |
| `KRISTAL_TOPLANDI` | `kristal-toplandi` | `{ kx, ky, isik, kristalSayisi, gerekli }` | nesneler | audio, ui |
| `ISIK_AZ_UYARISI` | `isik-az-uyarisi` | `{ isik }` | dunyaAdimla | audio |
| `OYUNCU_HASAR_ALDI` | `oyuncu-hasar-aldi` | `{ kaynak: "sivri"\|"yarasa"\|"balcik", can, isik }` | hasarUygula | audio |
| `OYUNCU_SONDU` | `oyuncu-sondu` | `{ sebep: "isik"\|"can" }` | dunyaAdimla | audio, ui |
| `OYUNCU_YENIDEN_DOGDU` | `oyuncu-yeniden-dogdu` | `{ kx, ky, kontrolNoktasindan: boolean }` | dunyaYenidenDogur | audio, main (kamera) |
| `KONTROL_NOKTASI_ETKIN` | `kontrol-noktasi-etkin` | `{ kx, ky, isik, can }` | nesneler | audio |
| `KAPI_ACILDI` | `kapi-acildi` | `{ kristalSayisi }` | nesneler | audio |
| `KAPI_KAPALI_TEMAS` | `kapi-kapali-temas` | `{ eksik }` | nesneler | audio |
| `BOLUM_BITTI` | `bolum-bitti` | `{ bolumIndeks, ad, sure, kristal, toplamKristal, olum, sonBolum }` | oturum | audio, ui |
| `OYUN_BITTI` | `oyun-bitti` | `{ toplamSure, toplamOlum, enIyiSure, yeniRekor }` | oturum | audio |
| `YENI_REKOR` | `yeni-rekor` | `{ sure }` | oturum | audio |
| `DUSMAN_FARK_ETTI` | `dusman-fark-etti` | `{ tur: "yarasa"\|"balcik" }` | dunyaAdimla | audio |
| `MENU_ONAY` | `menu-onay` | `{}` | oturum | audio |
| `DURAKLATILDI` | `duraklatildi` | `{}` | oturum | audio |
| `DEVAM_EDILDI` | `devam-edildi` | `{}` | oturum | audio |
| `SES_AC_KAPAT` | `ses-ac-kapat` | `{}` | oturum (`KeyM`) | audio |

`ses` ve `ui` modülleri yalnızca bu olayları dinleyerek çalışır; oyun mantığını çağırmaz. Yayımlama sırası aynı adımda belirleyicidir (bölüm 7).

## 9. Sprite çizimi (src/engine/sprite.js) ve sanat adları (src/art/)

### 9.1 Biçim ve çizim

Sprite biçimi CLAUDE.md'dedir: `{ palet: { "a": "#rrggbb", ... }, kareler: [ [satır, ...], ... ] }`; `.` saydamdır; palet anahtarı tek karakterdir (`.` olamaz); tüm kareler aynı boyutta, satırlar eşit uzunlukta; tüm renkler `PALET` değerlerinden biridir (KO-06). Karakter ve karo sprite'ları 16×16'dır. Sprite dosyası ya tek sprite ya da `{ ad: sprite, ... }` biçiminde TEK düzey gruplanmış nesne dışa aktarır (önizleme aracıyla uyumlu).

Çizim akışı: `spriteCiz(ctx, sprite, kareIndeksi, x, y, { ayna, renkler, onbellek })`. İlk çağrıda kare bir ara tuvale (offscreen canvas) piksel piksel çizilir ve `(sprite, kare, ayna, renkler)` anahtarıyla saklanır; sonraki çağrılar yalnızca `ctx.drawImage(araTuval, Math.round(x), Math.round(y))` yapar. Aynalı (`ayna: true`) sürüm ayrı ara tuvale çizilir (`ctx.scale` kullanılmaz). `SpriteOnbellegi.olusturmaSayisi`, kaç ara tuval üretildiğini verir (aynı kare iki kez çizilince 1 kalır). `tuvalUretici(genislik, yukseklik)` enjekte edilebilir (Node'da sahte bir `getContext("2d")` nesnesi döndüren işlev); varsayılanı `OffscreenCanvas`/`document.createElement("canvas")`'ı yalnızca çağrılınca arar. Oyun kodu sprite'ı her karede `spriteCiz` ile çizer; elle piksel döngüsü yazmaz.

Animasyon karesi: `kareIndeksi(zaman, kareSayisi, kareSuresi)`. Kare süreleri `ANIMASYON` grubundadır (saniye; kare başına); hangi sprite hangisini kullanır:

| Sprite | Sabit |
|---|---|
| `fener.durma` | `ANIMASYON.DURMA_KARE_SURESI` |
| `fener.yurume` | `ANIMASYON.YURUME_KARE_SURESI` |
| `fener.ziplama`, `dusme`, `sonuk` | tek kare; süre sabiti yok (indeks 0) |
| `dusmanlar.yarasa` | `ANIMASYON.YARASA_KARE_SURESI` |
| `dusmanlar.balcik` | `ANIMASYON.BALCIK_KARE_SURESI` |
| `nesneler.kristal` | `ANIMASYON.KRISTAL_KARE_SURESI` |
| `nesneler.kontrolNoktasiAktif` | `ANIMASYON.ISARET_FENERI_KARE_SURESI` |
| `nesneler.kapiAcik` | `ANIMASYON.KAPI_KARE_SURESI` |
| `kontrolNoktasiPasif`, `kapiKapali`, `platform`, `sivriKaya`, `simgeler.*` | tek kare; süre sabiti yok |
| `karolar.kaya`, `kayaUst` | kare = karo varyantı (`karoVaryanti`); animasyon değil |

`zaman` = çizim zamanı (saniye). Kare = `kareIndeksi(zaman, kareSayisi, ANIMASYON.X_KARE_SURESI)`. Bu işlev `kareSuresi <= 0` ya da tek kareli sprite için yalnızca savunma amacıyla 0 döndürür; oyun kodu animasyonlu sprite'ı 0. karede sabit çizmez.

### 9.2 Dışa aktarılacak sprite adları (piksel-sanatcisi) — kodcular bu adları kullanır

Tüm kareler **16×16**. Çizim sağa bakar; sola bakış için `ayna: true`.

| Dosya | Dışa aktarım | Alt sprite | Kare sayısı | Açıklama |
|---|---|---|---|---|
| `src/art/fener.js` | `fener` | `durma` | 2 | durağan (hafif nefes) |
| | | `yurume` | 4 | yürüme döngüsü |
| | | `ziplama` | 1 | yükselirken |
| | | `dusme` | 1 | düşerken |
| | | `sonuk` | 1 | ampul `KAYA_ORTA` (söndü) |
| `src/art/dusmanlar.js` | `dusmanlar` | `yarasa` | 2 | kanat yukarı / aşağı; sprite kutu merkezine ortalanır |
| | | `balcik` | 2 | iki karelik jöle yayılma; yatay ortalı, alt kenar kutu altında |
| `src/art/karolar.js` | `karolar` | `kaya` | 4 | dört varyant (`karoVaryanti(kx, ky, 4)`) |
| | | `kayaUst` | 4 | üstü açık (üstündeki karo `#` değil) kaya; aynı varyant indeksi |
| | | `platform` | 1 | tek yönlü platform (`=`) |
| | | `sivriKaya` | 1 | sivri kaya (`^`) |
| `src/art/nesneler.js` | `nesneler` | `kristal` | 4 | parıltı animasyonu |
| | | `kontrolNoktasiPasif` | 1 | işaret feneri, sönük |
| | | `kontrolNoktasiAktif` | 2 | işaret feneri, yanık (alev) |
| | | `kapiKapali` | 1 | çıkış kapısı kapalı |
| | | `kapiAcik` | 2 | çıkış kapısı açık |
| `src/ui/simgeler.js` | `simgeler` | `kalp` | 1 | 8×8 (UI simgeleri 16×16 olmak zorunda değil) |
| | | `kristal` | 1 | 8×8 HUD kristal simgesi |

**Sprite olmayan yardımcı veri**: `src/art/fener.js` ek olarak `export const fenerLambaNoktasi = { x: 6.0, y: 1.5, aynaX: 10.0 }` dışa aktarır: lamba ampulünün 16×16 `fener` sprite'ı içindeki merkezi (sağa bakan çizimde `x`; `ayna: true` çizimde `aynaX`; sprite sol üst köşesine göre piksel). Bu bir sprite DEĞİLDİR (`palet`/`kareler` yok): sprite denetimleri (KO-06, `spriteDogrula`) ve önizleme aracı `{ palet, kareler }` biçimi taşımayan dışa aktarımları atlar. Oyun mantığı bunu KULLANMAZ; ışık merkezi her zaman `oyuncuIsikNoktasi`'dır (bölüm 5.2), ve bu nokta lambayla çakışacak biçimde `ayarlar.js`'ten türetilir (sağa bakışta sprite içinde (6.0, 1.5)). Yalnızca çizim süsü (ör. lamba çevresi ışıltı) için okunabilir. Koordinatlar sürekli (kenar) koordinattır: lamba sütun 4–7, satır 0–2 ⇒ merkez (6.0, 1.5); `aynaX = 16 − x` = 10.0 (önceki `aynaX` tutarsızlığı giderildi). Başka `src/art/` dosyalarında sprite olmayan dışa aktarım yoktur; yenisi sözleşme değişikliği ister.

Sprite-kutu ilişkileri (çizim konumları): Fener `oyuncuSpriteKonumu`; yarasa sprite sol üstü = kutu merkezi − (`EKRAN.KARO`/2, `EKRAN.KARO`/2); balçık sprite sol üstü = (kutu merkezi x − `KARO`/2, kutu alt kenarı − `KARO`); karolar `kamera.ekranX(kx*KARO)`; kristal `kristal` karo konumunda, dikey salınım `KRISTAL.SALINIM_GENLIGI`/`SALINIM_PERIYODU` ile; kontrol noktası/kapı/sivri kaya kendi karolarında. Çizim işlevlerini `oyunSahnesi.js` (oynanis) ve düşman `draw` yöntemleri (dusman) yazar; piksel-sanatcisi yalnızca veri verir.

## 10. Işık/karanlık katmanı (src/engine/karanlik.js)

### 10.1 Yöntem

Karanlık, ayrı bir ara tuvalde (ekran boyutunda) `PALET.ZIFIRI` ile dolu bir katman olarak tutulur; her ışık bu katmanda bir "delik" açar; sonuç ana `ctx`'e dünya çizildikten sonra `drawImage` ile basılır. Delik, piksel başına `ImageData` alfa kanalı yazılarak açılır (görüntü yumuşatma kullanılmaz, kenar yumuşatması piksel sanatı uyumlu tramlıdır).

- `isikAlfasi(uzaklik, yaricap, yumusakKenar, x, y)`: `yaricap <= 0` ya da `uzaklik >= yaricap` → 255 (tam karanlık). `uzaklik <= yaricap − bant` → 0 (tam açık), `bant = min(yumusakKenar, yaricap)`. Aradaki bantta `t = (uzaklik − (yaricap − bant)) / bant` hesaplanır ve 2×2 Bayer eşik tablosuyla (`[0.125, 0.625, 0.875, 0.375]`, indeks `(y&1)*2 + (x&1)`) `t > eşik ? 255 : 0` döner: iki uç arasında dört yoğunluklu tramlı geçiş. Dönen değer yalnızca 0 ya da 255'tir. `yumusakKenar = ISIK.YUMUSAK_KENAR`.
- `karanlikAlfaDizisi(genislik, yukseklik, isiklar, yumusakKenar, hedef?)`: her piksel için piksel merkezinin `(px + 0.5, py + 0.5)` ışık merkezine uzaklığıyla tüm ışıkların alfa değerlerinin en küçüğü (birleşim). Dizi satır-öncelikli, `genislik*yukseklik` uzunluğundadır.
- `isikCizimYaricapi(yaricap, isik, zaman)`: `0 < isik <= ISIK.DUSUK_ISIK_ESIGI` iken `yaricap * (1 + ISIK.KIRPISMA_GENLIGI * sin(ISIK.KIRPISMA_HIZI * zaman))`, yoksa `yaricap`. Yalnızca çizim içindir.
- `sonmeYaricapi(yaricap0, gecenSure, GECIS.SONME_ANIMASYONU)`: `max(0, yaricap0 * (1 − gecenSure / süre))` (sönme animasyonunda daire kapanır).
- `KaranlikKatmani.ciz(ctx, isiklar)`: `isiklar` ekran koordinatlarındadır (kamera çıkarılmış tamsayı merkez, piksel yarıçap).

### 10.2 Işık listesi (oyunSahnesi.js üretir)

Her karede `isiklar` şunlardan oluşur (ekran koordinatı):
1. Oyuncu ışığı: merkez = `oyuncuIsikNoktasi` (kamera ile dönüştürülmüş), yarıçap = `isikCizimYaricapi(isikYaricapi(dunya.isik), dunya.isik, sureSaniye)`; SONME durumunda `sonmeYaricapi(...)`. OLUM durumunda oyuncu ışığı listeye eklenmez (tam karanlık).
2. Toplanmamış her kristal: `KRISTAL.PARLAMA_YARICAPI`.
3. Her kontrol noktası: etkinse `KONTROL_NOKTASI.PARLAMA_YARICAPI_AKTIF`, değilse `PARLAMA_YARICAPI_PASIF`.
4. Kapı: kapalı `KAPI.PARLAMA_YARICAPI_KAPALI`, açık `PARLAMA_YARICAPI_ACIK`.
Yalnızca ekrana (kenar payı dahil) düşenler eklenir.

### 10.3 Çizim sırası (`OyunSahnesi.draw`)

1. Arka plan `PALET.ZIFIRI`.
2. Karolar (`karolar.kaya`/`kayaUst`/`platform`) yalnızca `gorunurKaroAraligi` içinde.
3. Sivri kayalar, kapı, kontrol noktaları, kristaller.
4. Düşman gövdeleri (`draw`).
5. Oyuncu (`oyuncuGorunurMu` ise; `animasyonSec` kareleri; `bakis < 0` ise `ayna`).
6. **Karanlık katmanı** (`KaranlikKatmani.ciz`).
7. Düşman gözleri (`gozCiz`) — ışık dairesine bakmaksızın görünür (yarıçap `YARASA/BALCIK.GOZ_PARLAMA_YARICAPI`).
8. HUD (`hudCiz`) ve iletiler.
9. Duruma göre ekran katmanları (`duraklatmaCiz`, `olumCiz`, `bolumSonuCiz`, `baslikCiz`, `oyunSonuCiz`) ve kararma (`GECIS.KARARMA_SURESI`).

## 11. Ses (src/audio/) ve arayüz (src/ui/)

### 11.1 Ses (src/audio/ses.js) — ses-tasarimcisi

```js
export const SENTEZLEYICILER: Record<string, (ctx: AudioContext, hedef: AudioNode, t0: number, duzey: number) => void>
   // anahtarlar tam olarak Object.keys(SES.OLAYLAR) içindeki 19 ad: ziplama, inis, adim, kristal, isik_az, hasar, sonme,
   // yeniden_dogma, kontrol_noktasi, kapi_acildi, kapi_kapali, bolum_bitti, oyun_bitti, yeni_rekor, yarasa_fark_etti,
   // balcik_fark_etti, menu_onay, duraklat, devam
export const OLAY_SES_ESLEMESI: Record<string, string | ((yuk) => string | null)>   // olay adı -> ses adı
export function sesAdiBul(olayAdi: string, yuk?: object): string | null             // eşleme yoksa null
export function muzikDongusuSuresi(): number    // saniye: OLCU_SAYISI * VURU_SAYISI_OLCUDE * 60 / BPM
export function sesSistemiOlustur(secenek?: { audioContextUretici?: () => AudioContext }): SesSistemi
SesSistemi = {
  etkinlestir(): boolean            // AudioContext yoksa oluşturur, askıdaysa resume(); yalnızca kullanıcı etkileşiminden sonra çağrılmalı. Başarılıysa true; AudioContext yoksa false (hata yok)
  cal(ad: string, secenek?: { duzey?: number }): boolean   // bilinmeyen ad ya da etkin değilken false, hata YOK (KO-64). Düzey = SES.ANA_DUZEY * SES.EFEKT_DUZEYI * SES.OLAYLAR[ad]
  muzikBaslat(): void; muzikDurdur(): void
  muzikKis(kisik: boolean): void    // duraklatmada true (müzik düzeyi = `SES.MUZIK_DUZEYI * SES.MUZIK_KISMA_CARPANI`; false iken `SES.MUZIK_DUZEYI`)
  sessizAcKapat(): boolean          // yeni sessiz durumu
  sessizMi(): boolean
  olaylaraBagla(olaylar: OlayYayici): () => void   // bölüm 8 tablosundaki dinlemeleri kurar; çözücü döner
}
```
- Modül yüklenince hiçbir `AudioContext` oluşturulmaz (KO-64). `audioContextUretici` verilmezse `globalThis.AudioContext ?? globalThis.webkitAudioContext` çağrı anında aranır.
- **Olay → ses eşlemesi** (`OLAY_SES_ESLEMESI`; KO-65): `oyuncu-ziplad`→`ziplama`; `oyuncu-indi`→`inis`; `oyuncu-adim`→`adim`; `kristal-toplandi`→`kristal`; `isik-az-uyarisi`→`isik_az`; `oyuncu-hasar-aldi`→`hasar`; `oyuncu-sondu`→`sonme`; `oyuncu-yeniden-dogdu`→`yeniden_dogma`; `kontrol-noktasi-etkin`→`kontrol_noktasi`; `kapi-acildi`→`kapi_acildi`; `kapi-kapali-temas`→`kapi_kapali`; `bolum-bitti`→`bolum_bitti` (yalnızca `yuk.sonBolum` false iken; `sonBolum` true ise `sesAdiBul` `null` döner, SES ÇALINMAZ); `oyun-bitti`→`oyun_bitti`. **Tek kural: son bölümde `bolum_bitti` ASLA çalmaz; yalnızca `oyun-bitti` olayı `oyun_bitti` çalar** (doğrulandı: `sesAdiBul('bolum-bitti', {sonBolum:true})` → null); `yeni-rekor`→`yeni_rekor`; `dusman-fark-etti`→ `yuk.tur === "yarasa"` ? `yarasa_fark_etti` : `balcik_fark_etti`; `menu-onay`→`menu_onay`; `duraklatildi`→`duraklat`; `devam-edildi`→`devam`. Ayrıca `kullanici-etkilesimi` → `etkinlestir()` + `muzikBaslat()` (ilk seferde); `durum-degisti` → `muzikKis(yeni === "DURAKLATMA")`; `ses-ac-kapat` → `sessizAcKapat()`.
- **İçe aktarma kuralı**: `src/audio/` modülleri yalnızca `src/ayarlar.js` ve `src/audio/` içindeki dosyaları içe aktarır (`ses.js` → `sesTanimlari.js`); `engine`, `game`, `ui` vb. içe aktarılmaz.
- **`src/audio/sesTanimlari.js`** (saf veri; `AudioContext`'e dokunmaz; yalnızca `ayarlar.js` içe aktarır): `DUZEY_SINIRI` (1), `SESSIZ`, `BITIS_PAYI`, `notaHz(yarimSes)` (440·2^(n/12)), `EFEKT_TANIMLARI` (anahtarları tam olarak `Object.keys(SES.OLAYLAR)`; her biri katman dizisi), `MUZIK_TABAN_YARIM_SES`, `MUZIK_DONGU_VURUSU`, `MUZIK_EZGISI`, `MUZIK_BAS`, `MUZIK_AYRINTI`, `SISTEM_AYRINTI`. Frekans/zarf gibi ses-iç sayıları buradadır ve "sihirli sayı" sayılmaz (yalnızca düzeyler `ayarlar.js`'te kalır). Modüller arası kullanım yalnızca `ses.js`'in dışa aktarımlarıdır; testler `sesTanimlari.js`'i doğrudan içe aktarabilir.
- **Ek dışa aktarım** `export function vuruSuresi(): number` — bir müzik vuruşunun süresi, saniye: `60 / SES.MUZIK.BPM`. `muzikDongusuSuresi() = OLCU_SAYISI * VURU_SAYISI_OLCUDE * vuruSuresi()`.
- **Yumuşak geçiş ve test gözlemi**: `muzikKis(kisik)` ve `sessizAcKapat()` ses düzeyini `param.cancelScheduledValues(ctx.currentTime)` + `param.setTargetAtTime(hedef, ctx.currentTime, zamanSabiti)` ile değiştirir (`zamanSabiti` = `MUZIK_AYRINTI.KISMA_GECISI`, 0.08 sn); `AudioParam` üzerinde `setTargetAtTime` yoksa `param.value = hedef` atar. Yalnızca etkinleştirilmiş (`etkinlestir()` sonrası, `ctx` oluşmuş) sistemde çalışır; etkinleştirmeden önce çağrılan `muzikKis`/`sessizAcKapat` durumu saklar, graf kurulunca ilk değer doğrudan `gain.value` olarak yazılır. Testlerde sahte `AudioContext`'in `createGain()` işlevi her çağrıda `{ gain: { value, setTargetAtTime(hedef, t, tau) { kayit.push({ hedef, t, tau }) }, cancelScheduledValues(t) {} }, connect() {} }` döndürmeli ve tüm gain düğümlerini bir diziye toplamalıdır. Gözlem: (a) `muzikKis(true)` → herhangi bir gain'in son `setTargetAtTime` hedefi `SES.MUZIK_DUZEYI * SES.MUZIK_KISMA_CARPANI`; `muzikKis(false)` → `SES.MUZIK_DUZEYI`; (b) `sessizAcKapat()` ilk çağrı → hedef `0` (ve dönüş `true`, `sessizMi()` true), ikinci çağrı → hedef `1`; (c) tüm çağrılarda `tau` = `0.08`. Hangi düğümün hangisi olduğuna BAĞLI KALINMAZ (düğüm oluşturma sırası sözleşme değildir); testler hedef değerlerini tüm düğümlerin kayıtları üzerinde arar. Başlangıç değerleri `createGain` sonrası `gain.value`: ana çıkış 1 (sessizse 0), müzik kanalı `MUZIK_DUZEYI` (kısıksa × çarpan). Ayrıca `muzikBaslat()` etkin sistemde `globalThis.setInterval` ile planlayıcı kurar (kapatılmaz ise Node'u canlı tutmaz: `unref` edilir); testler `muzikDurdur()` çağırarak temizler.

### 11.2 Arayüz (src/ui/) — arayuz-programcisi

Çizim işlevleri yalnızca `ctx` parametresini kullanır; `window`/`document` yok. Ekran koordinatı 320×180.

```js
// yazi.js — piksel yazı tipi (Türkçe karakterler dahil: ç ğ ı i ö ş ü Ç Ğ I İ Ö Ş Ü); bilinmeyen karakter kutu glifi ("�") çizer, hata fırlatmaz
export const YAZI_YUKSEKLIGI: number          // satır (hücre) yüksekliği, ölçek 1: 11 (aksan alanı + büyük harf + alt uzantı)
export const YAZI_UST_BOSLUK: number          // 2: büyük harfin üstünde hücre tepesinden boşluk; büyük harf y + YAZI_UST_BOSLUK*olcek'ten başlar
export const YAZI_BUYUK_HARF_YUKSEKLIGI: number   // 7: büyük harf/rakam yüksekliği (Ç Ş çengeli ve g j p q y alt uzantısı hariç)
export const YAZI_HARF_ARALIGI: number        // 1: iki harf arası, piksel (ölçek 1)
export const YAZI_BOSLUK_GENISLIGI: number    // 3: boşluk karakteri genişliği (ölçek 1)
export function yaziGenisligi(metin: string, olcek = 1): number                  // piksel; ölçek tamsayıya yuvarlanır, < 1 ya da sayı değilse 1
export function yaziCiz(ctx, metin: string, x: number, y: number,
                        secenek?: { renk?: string /* PALET değeri; varsayılan PALET.METIN */, hiza?: "sol" | "orta" | "sag", olcek?: number,
                                    golge?: string /* verilirse metnin (olcek, olcek) piksel sağ-altına bu renkle gölge */ }): void
   // x,y: metnin üst-sol (hiza "sol"), üst-orta ("orta") ya da üst-sağ ("sag") noktası; y hücre tepesidir
// yazitipi.js — yazı tipi verisi (sprite biçimi: { palet, karakterler, kareler }; her karakter bir kare, kare sırası `karakterler` dizgesidir).
export const HUCRE_GENISLIGI: number; export const HUCRE_YUKSEKLIGI: number     // 5 × 11; "16×16 karo/karakter" kuralı yazı tipine UYGULANMAZ (KO-06'da yalnızca palet ⊂ PALET denetlenir)
export const karakterler: string; export const yazitipi: { palet, karakterler, kareler }
// yerlesim.js — ortak öğe modeli (ekran/HUD yerleşimleri saf öğe listesi olarak hesaplanır, çizim listeyi gezer)
Oge = { tur: "yazi", metin, x, y, hiza?, olcek?, renk?, golge? } | { tur: "dikdortgen", x, y, genislik, yukseklik, renk, alfa? }
    | { tur: "daire", cx, cy, yaricap, renk, alfa?, dekor: true } | { tur: "simge", ad: "kalp" | "kristal", x, y }
export function rgba(hex: string, alfa = 1): string                                // "rgba(r,g,b,a)"; alfa 0..1'e kırpılır
export function ogeKutusu(oge): Kutu                                              // öğenin kapladığı kutu (saf)
export function yerlesimSorunlari(ogeler: Oge[]): string[]                        // boş dizi = sorun yok: dekor olmayan öğe 320×180 dışına taşmaz; yazı/simge öğeleri çakışmaz
export function ogeleriCiz(ctx, ogeler: Oge[], secenek?: { onbellek?: SpriteOnbellegi }): void

// hud.js
export function isikCubuguGenisligi(isik: number): number                       // Math.round(isik / ISIK.MAKS * HUD.ISIK_CUBUGU_GENISLIK)   (KO-62)
export function kalpSayisi(can: number): number                                  // max(0, can)
export function kristalMetni(kristal: number, gerekli: number): string          // "2/3"
export function cubukGorunurMu(isik: number, sureSaniye: number): boolean        // isik <= DUSUK_ISIK_ESIGI iken floor(sure / CUBUK_YANIP_SONME_ARALIGI) çift ise true; yoksa true
export function hudVerisiOlustur(dunya: Dunya): HudVeri
export function hudCiz(ctx, hud: HudVeri, secenek?: Secenek): void
export function hudOgeleri(hud: HudVeri): Oge[]                                  // saf yerleşim; hudCiz yalnızca bunu çizer (ctx'siz denetlenebilir)
export function isikCubuguRenkleri(isik: number): { dolgu: string, parlak: string }   // isik <= DUSUK_ISIK_ESIGI → TEHLIKE/LAMBA_TURUNCU; <= MAKS/2 → LAMBA_TURUNCU/LAMBA; aksi LAMBA/LAMBA_CEKIRDEK
Secenek = { onbellek?: SpriteOnbellegi }   // TÜM ...Ciz işlevlerinin (kararmaCiz hariç) son, isteğe bağlı parametresi; yalnızca simge sprite'ları için kullanılan önbellek (testlerde sahte tuval üreticili önbellek geçirilir); verilmezse ortak önbellek
HudVeri = { isik: number, can: number, kristal: number, gerekli: number, kapiAcik: boolean,
            sureSaniye: number, mesaj: string | null }

// ekranlar.js
export function baslikCiz(ctx, v: { enIyiSure: number | null, zaman: number }, secenek?: Secenek): void
export function duraklatmaCiz(ctx, v?: { sessiz?: boolean }, secenek?: Secenek): void
   // v.sessiz verilirse ses satırı durumu gösterir: true → "M: sesi aç (ses kapalı)", false → "M: sesi kapat (ses açık)"; v yoksa/sessiz tanımsızsa "M: sesi aç/kapat".
   // oyunSahnesi: duraklatmaCiz(ctx, { sessiz: sesSistemi.sessizMi() }); `sesSistemi` OyunSahnesi'ne isteğe bağlı kurucu parametresidir (bölüm 4); verilmezse `v` geçirilmez.
export function olumCiz(ctx, v: { sebep: "isik" | "can", onayHazir: boolean, zaman?: number }, secenek?: Secenek): void
export function bolumSonuCiz(ctx, v: { bolumAdi: string, sure: number, kristal: number, toplamKristal: number, olum: number, onayHazir: boolean, zaman?: number }, secenek?: Secenek): void
export function oyunSonuCiz(ctx, v: { toplamSure: number, toplamOlum: number, enIyiSure: number | null, yeniRekor: boolean, onayHazir: boolean, zaman?: number }, secenek?: Secenek): void
export function kararmaCiz(ctx, oran: number): void                             // 0..1; PALET.ZIFIRI üstü yarı saydam
// Saf yerleşim işlevleri (ctx'siz; Oge[] döner): baslikOgeleri(v), duraklatmaOgeleri(v?), olumOgeleri(v), bolumSonuOgeleri(v), oyunSonuOgeleri(v);
// EKRAN_OGELERI = { baslik, duraklatma, olum, bolumSonu, oyunSonu } → ilgili ...Ogeleri işlevi. Her ...Ciz = ogeleriCiz(ctx, ...Ogeleri(v), secenek).
// v.zaman (saniye, isteğe bağlı; tanımsız/sonlu değilse 0): "onay ipucu" (onayHazir true iken) ve başlıktaki "Başlamak için Enter" ipucunun yanıp sönmesi için, 0.6 sn aralıkla; çizim zamanıdır (oyunSahnesi.draw'a verilen zaman).

// bicim.js
export function sureBicimle(saniye: number): string                              // "M:SS.d", kesilir, ondalık KAYIT.SURE_ONDALIK; 83.57→"1:23.5", 5→"0:05.0", 0→"0:00.0", 600.04→"10:00.0"  (KO-51)

// kayit.js
export function enIyiSureOku(depo?: Depo): number | null          // yoksa/bozuksa/negatifse/sayı değilse null. depo verilmezse globalThis.localStorage çağrıda aranır; erişim hata verirse null
export function enIyiSureYaz(saniye: number, depo?: Depo): boolean   // yazıldı mı; erişim yok/hata → false (oyun çökmez)
export function yeniRekorMu(sure: number, kayitli: number | null): boolean       // kayitli null ise true; sure < kayitli ise true; eşit/büyük false
Depo = { getItem(anahtar: string): string | null, setItem(anahtar: string, deger: string): void }
```
Anahtar `KAYIT.ANAHTAR`, değer saniye (sayı) metin olarak. Node'da `localStorage` yoksa `enIyiSureOku` → `null`, `enIyiSureYaz` → `false` (hata yok). Testler sahte `Depo` verir (KO-52).
HUD yerleşimi (`HUD.*` sabitleriyle): ışık çubuğu (`ISIK_CUBUGU_X/Y/GENISLIK/YUKSEKLIK`), altta kristal sayacı (`KRISTAL_X/Y`), sağ üstte kalpler (`CAN_SAG_BOSLUK`, `CAN_Y`, `CAN_ARALIK`), üst ortada süre (`SURE_Y`), ortada ileti (`MESAJ_Y`). Düşük ışıkta çubuk `cubukGorunurMu` ile yanıp söner.
**Ekran verisinin kaynağı (oyunSahnesi.draw)**: `zaman` = çizim zamanı (sn). `baslikCiz`: `enIyiSure = oturum.enIyiSure`. `olumCiz`: `sebep = oturum.dunya.sonmeSebebi` ya da son `oyuncu-sondu.sebep` (`dunyaYenidenDogur` onu null'lar, ama OLUM durumunda yeniden doğma henüz olmamıştır); `onayHazir = oturum.durumAdimi >= round(GECIS.ONAY_BEKLEMESI*ADIM_HZ)`. `bolumSonuCiz`: alanlar son `bolum-bitti` yükünden (`bolumAdi = ad`, `sure`, `kristal`, `toplamKristal`, `olum`); `onayHazir` aynı eşikle; oyunSahnesi `olaylar` üzerinden `bolum-bitti`'yi dinleyip yükü saklar. `oyunSonuCiz`: `toplamSure = oturum.toplamSure()`, `toplamOlum = oturum.toplamOlumSayisi()`, **`enIyiSure = oturum.enIyiSure` ve `yeniRekor = oturum.yeniRekor` (oturum geçirmek ZORUNDADIR; ekran bunları kendisi hesaplamaz/okumaz)**, `onayHazir = oturum.durumAdimi >= round(GECIS.OYUN_SONU_ONAY_BEKLEMESI*ADIM_HZ)`. OYUN_SONU'nda `oturum.enIyiSure` güncel rekordur (`yeniRekor` true ise yeni süre).

Metin içeriği: başlık adı "Fener: Karanlık Mağara", "Başlamak için Enter" (onay tuşları `KONTROL.ONAY` = Enter ve Space'tir ve ikisi de başlatır; ipucu yalnızca birincil tuşu, Enter'ı, anar — karar: bölüm 14 madde 10), kontrol özeti, "En iyi süre" (yoksa "—"); duraklatma "Duraklatıldı" + "Esc / P: devam et" + ses satırı (yukarı) + "Q: başlığa dön"; ölüm "Fener söndü", sebep "ışık bitti"/"can bitti", "Onay: son kontrol noktasından devam" (`onayHazir` false iken onay ipucu gizli/sönük); bölüm sonu: bölüm adı, süre, `kristal/toplamKristal`, ölüm sayısı; oyun sonu: toplam süre, toplam ölüm, en iyi süre, `yeniRekor` ise "Yeni rekor!".

## 12. main.js bağlantısı (oynanis-programcisi, Faz 3)

`src/main.js` tek tarayıcıya bağlı dosyadır. Sırayla: tuvali al (`#oyun`), `ctxHazirla`, `tuvaliPencereyeUydur` (+ `resize`), `OlayYayici`, `Girdi` (`olayBagla(window, { ilkEtkilesim })` → `kullanici-etkilesimi` yayımla), `sesSistemiOlustur()` + `olaylaraBagla`, `OyunOturumu`, `Kamera`, `OyunSahnesi`, `SahneYoneticisi.kaydet("oyun", ...)` + `gec("oyun", null, { aninda: true })`, `OyunDongusu({ guncelle: dt => sahneler.update(dt), adimSonrasi: () => girdi.adimSonu(), ciz: () => sahneler.draw(ctx) }).baslat()`. `visibilitychange`'te gizlenince oturumu duraklat.

## 13. Kabul ölçütü eşleme tablosu

Test dosyaları `tests/**/*.test.js`; testler yalnızca bu belgedeki işlevleri çağırır. "Girdi" = `OyuncuGirdisi`, harita = `haritaAyristir(...).harita` ya da elle `KaroHaritasi`.

| KO | Test edilen modül · işlev | Yöntem (özet) |
|---|---|---|
| 01 | `src/ayarlar.js` | `import` et; anahtar listesi; kaynak metninde modül düzeyi `window/document/localStorage/AudioContext` yok |
| 02 | `src/ayarlar.js` | sabit değerleri doğrudan karşılaştır |
| 03 | `src/ayarlar.js` | özyinelemeli gezip `Number.isFinite`, işaret denetimi |
| 04 | `engine/ekran.js` · `tamSayiOlcek` | bölüm 2.6 örnekleri |
| 05 | `engine/dongu.js` · `adimHesapla` / `OyunDongusu.kare` | 10 × ADIM → 10 adım; `kare(…)` ile 5 sn → ≤ 16 (15) |
| 06 | `ayarlar.PALET`; `src/art/*`, `src/ui/simgeler.js` · `spriteDogrula` | palet renkleri ⊂ PALET; karakter/karo sprite 16×16 |
| 07–10 | `player/oyuncu.js` · `oyuncuGuncelle` | `yerde: true` oyuncu, girdi dizisi, `vx` izle |
| 11 | `oyuncuGuncelle` | yüksek, boş harita, `yerde: false`, 20 adım serbest düşüş `vy` izle |
| 12 | `oyuncuGuncelle` + `physics/karo.js` · `kutuKatiKesisiyorMu` | duvar/tavan; 10 000 adım sahte-rastgele (tohumlu) girdi, her adım kesişim yok |
| 13–14 | `oyuncuGuncelle` | zıplama tepe yüksekliği/adımı; bölüm 5.2 örneği |
| 15–16 | `oyuncuGuncelle` | 3/4 karo basamak; 2 karo boşluk |
| 17–18 | `oyuncuGuncelle`, `physics/carpisma.js` · `hareketEtY`, `zeminTuru` | tek yönlü platform |
| 19–22 | `oyuncuGuncelle` | coyote, tampon, çift zıplama yok, basılı tutma |
| 23 | `game/dunya.js` · `dunyaOlustur` | başlangıç can/ışık/kristal |
| 24–25 | `game/isik.js` · `isikAzalt`; `game/oyun.js` · `OyunOturumu.guncelle` | 60/2400 adım; durumlarda 600 adım |
| 26 | `game/isik.js` · `isikYaricapi` | örnekler, tekdüzelik |
| 27–28 | `game/nesneler.js` · `kristalleriTopla`, `kristalKutusu`; `isikEkle` | oyuncu konumlanıp çağır |
| 29 | `game/dunya.js` · `dunyaAdimla` | dönüş `sonme: "isik"` |
| 30 | `dunyaAdimla` + `OlayYayici` | `isik-az-uyarisi` sayısı/aralığı |
| 31–32, 34 | `game/hasar.js` · `hasarUygula`, `nesneler.js` · `sivriKayalariDenetle`, `dunyaAdimla` | |
| 33 | `hasarUygula` + `oyuncuGuncelle` | `vx = ±140`, 12 adım girdi etkisiz |
| 35 | `OyunOturumu` + `dunyaSonmeAdimla` | konumlar sabit, 72 adım sonra OLUM |
| 36–37 | `game/dunya.js` · `dunyaYenidenDogur` | |
| 38 | `enemies/yarasa.js` · `yarasaAlgilamaMesafesi`, `update` | |
| 39–42 | `enemies/yarasa.js` · `update` | durum/alan izleme |
| 43–45 | `enemies/balcik.js` · `update` | |
| 46 | `dunyaAdimla` | `dusmanlar.length` değişmez |
| 47–49 | `nesneler.js` · `kontrolNoktalariniDenetle`, `kapiyiDenetle`; `dunyaYenidenDogur` | |
| 50 | `OyunOturumu` | durum başına adım sayısı → `dunyaSureSaniye` |
| 51 | `ui/bicim.js` · `sureBicimle` | |
| 52 | `OyunOturumu` + `ui/kayit.js` · `enIyiSureOku/Yaz`, `yeniRekorMu` | sahte `Depo`; hata fırlatan `Depo` |
| 53 | `OyunOturumu` | bölüm 2-3 yükleme |
| 54–56 | `src/levels/*`, `engine/harita.js` · `haritaDogrula`, `haritaAyristir`, `karakterSayilari` | `BOLUMLER[i]` aralıkları, ışık kaynağı mesafesi |
| 57 | `src/levels/*` + `engine/harita.js` | test içinde erişilebilirlik çözücü (`tools/` ya da test dosyası) |
| 58 | `haritaAyristir` + `dunyaOlustur` | düşman/hasar kutusu/kontrol noktası sayıları; `S` altında zemin |
| 59 | `OyunOturumu.guncelle` | `Girdi` ile `tusIndi("Escape")` vb. |
| 60 | `OyunOturumu` | `durumAdimi` ve `ONAY` |
| 61 | `engine/girdi.js` · `Girdi` | `tusIndi`/`eylem*` |
| 62 | `ui/hud.js` | `isikCubuguGenisligi`, `kalpSayisi`, `kristalMetni` |
| 63 | `engine/kamera.js` · `kameraSinirla`, `kameraAdimla`, `Kamera` | |
| 64 | `audio/ses.js` · `SENTEZLEYICILER`, `cal` | 19 ad; bilinmeyen ad hata fırlatmaz; yüklemede AudioContext yok |
| 65 | `audio/ses.js` · `OLAY_SES_ESLEMESI`/`sesAdiBul`, `olaylaraBagla` | `OlayYayici` + sahte `sesSistemi.cal`; `bolum-bitti {sonBolum:false}` → `bolum_bitti`, `{sonBolum:true}` → hiçbir ses, `oyun-bitti` → `oyun_bitti`; ayrıca `dunyaAdimla`/`OyunOturumu` olay yayımları |
| 66 | `src/ayarlar.js` | `HUD.MESAJ_SURESI` = 2, `SES.MUZIK_KISMA_CARPANI` = 0.5, `ANIMASYON` yedi sabit (0.5, 0.12, 0.1, 0.25, 0.2, 0.15, 0.2), hepsi sayı ve > 0 |
| 67 | `game/isik.js` · `dusukIsikMi`; `dunyaAdimla` | ışık 25 → true, 25.01 → false; uyarı olayı aynı eşikle |
| 68 | `game/dunya.js` · `dunyaAdimla` | kapı açık, oyuncu kapı kutusunda, ışık adım sonunda 0'a iner → dönüş `{ sonme: "isik", bolumBitti: false }` |
| 69 | `game/oyun.js` · `OyunOturumu` | bölüm 1-2 bitince `durum-degisti` yeni = BOLUM_SONU; bölüm 3 bitince doğrudan OYUN_SONU (BOLUM_SONU hiç görülmez); `bolum-bitti.sonBolum` true |
| 70 | `enemies/yarasa.js` · `update` | oyuncu kutu merkezi uzaklığı = `yarasaAlgilamaMesafesi` → KOVALA; `dunya.isikMerkezi` farklı (−2 px) verilince sonuç aynı |

Sahte `AudioContext` gerektiren testler `audioContextUretici` ile kayıt tutan bir sahte nesne geçirir.

## 14. Açık sorular (yanıtlandı)

Yedi açık sorunun tümü oyun-tasarimcisi ve denetçi tarafından yanıtlandı; kararlar sözleşmeye işlendi.

1. **Son bölümde BOLUM_SONU**: atlanır, doğrudan OYUN_SONU; `bolum-bitti` yine `sonBolum: true` ile yayımlanır (bölüm 7.5, 7.6; KO-69).
2. **İleti süresi**: "Kontrol noktası!" iletisi `HUD.MESAJ_SURESI` (2 sn) kullanır; kapı iletileri `KAPI.KAPALI_MESAJ_SURESI` (bölüm 7.3; KO-66).
3. **Animasyon kare süreleri**: `ANIMASYON` grubu eklendi; sprite-sabit eşlemesi bölüm 9.1'de (KO-66).
4. **Müzik kısma**: `muzikKis` `SES.MUZIK_KISMA_CARPANI` (0.5) kullanır (bölüm 11.1; KO-66).
5. **Algılamada oyuncu noktası**: oyuncu kutu merkezi; ışık merkezi yalnızca "aydınlık" ölçütündedir (bölüm 6; KO-70).
6. **Düşük ışık eşiği**: `<=` (bölüm 7.2; KO-67).
7. **Aynı adımda kapı ve sönme**: sönme kazanır, bölüm bitmez (bölüm 7.1; KO-68).

Faz 2 sonrası kararlar:

8. **Aşağı-inişte coyote**: aşağı-iniş başlayınca `coyoteAdim = 0` (bölüm 5.2 adım 3). Gerekçe: aksi hâlde iniş sonrası 5 adım boyunca havada coyote zıplaması mümkün olur, KO-20 ilkesine ters.
9. **Işık noktası lambada** (kullanıcı kararı F): bölüm 5.2.
10. **Başlık ipucu**: "Başlamak için Enter" olduğu gibi kalır (Enter ve Space ikisi de çalışır); ipucu birincil tuşu anar.

11. **Geri tepme kilidi**: tam 12 `oyuncuGuncelle` çağrısı (KO-33 metni DEĞİŞMEZ); kod değişir (bölüm 5.2 adım 2).
12. **KO-58 uygulayıcısı**: `haritaDogrula` (bölüm 2.8); `haritaAyristir`/`dunyaOlustur` `Error` fırlatır.
13. **`kameraOdakla`**: `YUKARI_BAKIS_OFSETI` uygulanır (bölüm 2.5).
14. **Son bölüm sesi**: yalnızca `oyun_bitti` (bölüm 11.1, KO-65).

## 15. Değişiklik günlüğü

| Tarih | Değişen | Neden | Etkilenen modüller |
|---|---|---|---|
| 2026-12-06 | İlk sürüm | Faz 1 sözleşmesi | tümü |
| 2026-12-07 | Faz 1 kapanışı: 14. bölüm "yanıtlandı"; 7.1, 7.3, 7.6, 9.1, 11.1 düzeltildi; 13. bölüme KO-66…KO-70 eklendi; "geçici" kurallar (kontrol noktası iletisi için `KAPI.KAPALI_MESAJ_SURESI`, animasyonu 0. karede sabit çizme) kaldırıldı | Açık soru yanıtları; `HUD.MESAJ_SURESI`, `ANIMASYON.*`, `SES.MUZIK_KISMA_CARPANI` ayarlara eklendi | game (dunya, nesneler, oyun), game/enemies, audio (muzikKis), ui, test-muhendisi |
| 2026-12-07 | Faz 2 sonrası uyum (A1): `duraklatmaCiz(ctx, { sessiz? }, secenek?)`; `OyunSahnesi` kurucusuna isteğe bağlı `sesSistemi` | Ses durumu duraklatma ekranında gösterilecek | ui, game (oyunSahnesi) |
| 2026-12-07 | A2: tüm `...Ciz` işlevlerine (kararmaCiz hariç) isteğe bağlı `secenek: { onbellek }`; 11.2'ye `Secenek` tipi | Sahte tuvalli testler | ui, test |
| 2026-12-07 | A3-A4: `bolumSonuCiz`/`oyunSonuCiz`/`olumCiz` verisine isteğe bağlı `zaman`; ekran verisinin kaynağı tablosu (`enIyiSure`, `yeniRekor` oturumdan geçirilmeli) | Yanıp sönen ipucu; belirsizlik giderildi | ui, game (oyunSahnesi), test |
| 2026-12-07 | A5: dosya haritasına `src/ui/yazitipi.js`, `src/ui/yerlesim.js`; ek dışa aktarımlar (`YAZI_*`, `yaziCiz.golge`, `hudOgeleri`, `isikCubuguRenkleri`, `...Ogeleri`, `EKRAN_OGELERI`, `rgba`, `ogeKutusu`, `yerlesimSorunlari`, `ogeleriCiz`) sözleşmeye işlendi; 1.1'de ui→engine bağımlılığına izin | Kod ile tutarlılık | ui, test |
| 2026-12-07 | A6: başlık ipucu metni korundu (gerekçe 14. madde 10) | Enter birincil onay tuşu | ui |
| 2026-12-07 | B1-B3: `src/audio/sesTanimlari.js` eklendi; 11.1 içe aktarma kuralı "ayarlar.js ve src/audio/ içi"; `vuruSuresi`; `setTargetAtTime` gözlem yöntemi | Kod ile tutarlılık; test yazımı | audio, test |
| 2026-12-07 | C1: `durumSec`, `animasyonKaresi` sözleşmeye işlendi | Kod ile tutarlılık | player, game, test |
| 2026-12-07 | C2: coyote/tampon sınırı kesinleştirildi (coyote k=1..5 zıplar, k>=6 zıplamaz; tampon 6 adımlık pencere) | "± 1" belirsizdi | player, test |
| 2026-12-07 | C3: aşağı-inişte `coyoteAdim = 0` (karar: sıfırla). Kod henüz yapmıyor | Havada coyote zıplaması önlenir | player (düzeltme gerekli), test |
| 2026-12-07 | D1: `fenerLambaNoktasi` "sprite olmayan yardımcı veri" olarak listelendi; `aynaX` tutarsızlığı SÖZLEŞME SORUNU | Önizleme/sprite denetimleri atlamalı | art, test |
| 2026-12-07 | E1: `bolumler`/`bolumGetir` 7.7 ile uyumlu bulundu; yalnızca netleştirme | — | levels, test |
| 2026-12-07 | F (kullanıcı kararı): `oyuncuIsikNoktasi` x = merkez.x − bakis·`ISIK_NOKTASI_OFSET_X` (2.5; 2026-12-07 sonrası 2.0, aşağıya bakın), y = merkez.y + `ISIK_NOKTASI_OFSET_Y` (−7.5); `dunya.isikMerkezi` = `oyuncuIsikNoktasi`; düşman algılaması kutu merkezinde kalır; `src/engine/demo.js` güncellendi | Işık sırttaki lambadan çıkıyor | player, game, engine/demo, test |
| 2026-12-07 | F düzeltmesi: lamba yeniden ölçüldü; `fenerLambaNoktasi = { x: 6.0, y: 1.5, aynaX: 10.0 }`, `OYUNCU.ISIK_NOKTASI_OFSET_X` = 2.0 (OFSET_Y −7.5 aynı); 5.2 ve 9.2 sayıları (2.5→2.0, 5.5→6.0, 9.5→10.0) güncellendi; `aynaX` SÖZLEŞME SORUNU kapandı; `src/engine/demo.js` sabiti ayarlardan aldığı için değişmedi | Lamba piksel merkezi ile ışık noktası çakışmalı | player, game, art, engine/demo, test |
| 2026-12-07 | Karar 11: geri tepme kilidi tam 12 çağrı; 5.2 adım 2 `kilitliydi` (azaltmadan önceki değer) ile yeniden tanımlandı. Kod henüz 11 adım uyguluyor | KO-33 belirsizliği | player (düzeltme: hareket-programcisi), test |
| 2026-12-07 | Karar 12: KO-58 `haritaDogrula`'da; `S` altı `#`/`=` değilse geçersiz. `src/engine/harita.js` güncellendi | Tek uygulayıcı | engine/harita, game (dunya), levels, test |
| 2026-12-07 | Karar 13: `kameraOdakla` `KAMERA.YUKARI_BAKIS_OFSETI`'ni uygular (kodla zaten uyumlu; yalnızca belgelendi) | Eksik belge | engine/kamera, test |
| 2026-12-07 | Karar 14: son bölümde `bolum_bitti` çalmaz, yalnızca `oyun_bitti` (kodla uyumlu); 13. bölüm KO-65 satırı netleştirildi | İki yer çelişiyordu | audio, game, test |
| 2026-12-07 | EL-07 (denetçi kararı, kullanıcı onayı): 7.4 `hasarUygula` dokunulmazken `sivri` kaynağında ve `vy >= 0` ise `sivriKayaZiplat` çağırır (can/ışık/sayaç/vx değişmez, olay yok, `false` döner); imza ve `nesneler.js` çağrı tarafı aynı | Geri tepmeyle sivri kayaya itilen dokunulmaz oyuncu kayada takılıp ikinci hasar almasın | game (hasar.js: oynanis-programcisi), test |
| 2026-12-07 | Dokunmatik girdi (kullanıcı isteği, denetçi kararı): 2.3 `Girdi`'ye `parmakIndi/parmakHareket/parmakKalktu/dokunmatikEtkin/basiliDugmeler`, `olayBagla` seçenekleri; `DUGME_KODLARI`, `BOS_DOKUNUS_KODU`, `istemcidenIce`, `dugmeBul`; yeni 2.3.1; `index.html` viewport/CSS/`#yatayUyari`; `DOKUNMATIK` ayar grubu (oyun-tasarimcisi) | Telefon/tablette oynama | engine/girdi, index.html, game (main.js: `tuval` geçirilecek), ui (düğme çizimi), test |
