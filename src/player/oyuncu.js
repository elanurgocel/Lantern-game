// src/player/oyuncu.js
// Oyuncu (Fener) kontrolcüsü: saf mantık. Girdiyi parametre olarak alır, çizim yapmaz.
// Sözleşme: docs/teknik-sozlesme.md bölüm 5.2; tasarım: docs/oyun-tasarim-belgesi.md bölüm 3-4.
//
// DURUM MAKİNESİ (türetilmiş durum; `durumSec(oyuncu)` öncelik sırasıyla):
//   1. HASAR    : geriTepmeAdim > 0 (düşman hasarı sonrası geri tepme kilidi).
//                 Çıkış: kilit sayacı 0 olunca aşağıdaki duruma düşülür.
//   2. ZIPLAMA  : !yerde && vy < 0.   Giriş: zıplama başladı / yukarı hız var. Çıkış: vy >= 0 (tepe) ya da yere inme.
//   3. DUSME    : !yerde && vy >= 0.  Giriş: kenardan ayrılma ya da tepe. Çıkış: yere inme (yerde = true).
//   4. YURUME   : yerde && vx !== 0.  Çıkış: vx 0 olunca (sürtünme) BEKLEME; zıplayınca ZIPLAMA.
//   5. BEKLEME  : yerde && vx === 0.  Çıkış: girdiyle vx !== 0 -> YURUME; zıplayınca ZIPLAMA.
// "sonuk" bayrağı durumların dışında, oyun tarafından ayarlanan bir geçersiz kılmadır (animasyon "sonuk").
//
// ANİMASYON (`animasyonSec`, sözleşmedeki ad kümesi): sonuk > ziplama > dusme > yurume > durma.
// HASAR durumu sözleşmede ayrı animasyon değildir; hasar sırasında hava durumuna göre ziplama/dusme
// karesi çizilir (dokunulmazlık yanıp sönmesi `oyuncuGorunurMu` ile).

import { EKRAN, ZAMAN, HAREKET, ZIPLAMA, OYUNCU, CAN, SIVRI_KAYA, ANIMASYON } from "../ayarlar.js";
import { hareketEt, zeminTuru } from "../physics/carpisma.js";
import { kareIndeksi } from "../engine/sprite.js";

const YARI = 2; // yatay ortalama için yarıya bölme (yapısal)

// Süre (sn) -> adım sayısı.
function adima(saniye) {
  return Math.round(saniye * ZAMAN.ADIM_HZ);
}

function azalt(n) {
  return Math.max(0, n - 1);
}

export function oyuncuOlustur(x, y, secenek = {}) {
  return {
    x,
    y,
    genislik: OYUNCU.KUTU_GENISLIK,
    yukseklik: OYUNCU.KUTU_YUKSEKLIK,
    vx: 0,
    vy: 0,
    yerde: secenek.yerde ?? false,
    bakis: secenek.bakis ?? 1,
    coyoteAdim: 0,
    tamponAdim: 0,
    dokunulmazlikAdim: 0,
    geriTepmeAdim: 0,
    asagiInisAdim: 0,
    sonuk: false,
  };
}

export function oyuncuYerlestir(oyuncu, kx, ky) {
  oyuncu.x = kx * EKRAN.KARO + EKRAN.KARO / YARI - oyuncu.genislik / YARI;
  oyuncu.y = (ky + 1) * EKRAN.KARO - oyuncu.yukseklik;
  oyuncu.vx = 0;
  oyuncu.vy = 0;
  oyuncu.coyoteAdim = 0;
  oyuncu.tamponAdim = 0;
  oyuncu.dokunulmazlikAdim = 0;
  oyuncu.geriTepmeAdim = 0;
  oyuncu.asagiInisAdim = 0;
  oyuncu.yerde = true;
  oyuncu.sonuk = false;
}

export function oyuncuKutusu(oyuncu) {
  return { x: oyuncu.x, y: oyuncu.y, genislik: oyuncu.genislik, yukseklik: oyuncu.yukseklik };
}

export function oyuncuMerkezi(oyuncu) {
  return { x: oyuncu.x + oyuncu.genislik / YARI, y: oyuncu.y + oyuncu.yukseklik / YARI };
}

export function oyuncuIsikNoktasi(oyuncu) {
  const m = oyuncuMerkezi(oyuncu);
  // Lamba sırtta: nokta bakış yönünün tersine kayar.
  return { x: m.x - oyuncu.bakis * OYUNCU.ISIK_NOKTASI_OFSET_X, y: m.y + OYUNCU.ISIK_NOKTASI_OFSET_Y };
}

export function oyuncuSpriteKonumu(oyuncu) {
  return { x: oyuncu.x - OYUNCU.SPRITE_OFSET_X, y: oyuncu.y - OYUNCU.SPRITE_OFSET_Y };
}

export function oyuncuGuncelle(oyuncu, girdi, harita) {
  const ADIM = ZAMAN.ADIM;
  const sonuc = { ziplad: false, indi: false, yurudu: false, duvar: 0, tavan: false };
  const oncekiYerde = oyuncu.yerde;

  // 1. Zamanlayıcılar
  oyuncu.coyoteAdim = oncekiYerde ? adima(ZIPLAMA.COYOTE_SURESI) : azalt(oyuncu.coyoteAdim);
  oyuncu.tamponAdim = girdi.ziplaYeniBasildi ? adima(ZIPLAMA.TAMPON_SURESI) : azalt(oyuncu.tamponAdim);
  oyuncu.dokunulmazlikAdim = azalt(oyuncu.dokunulmazlikAdim);
  const kilitliydi = oyuncu.geriTepmeAdim > 0; // azaltmadan önceki değer (KO-33)
  oyuncu.geriTepmeAdim = azalt(oyuncu.geriTepmeAdim);
  oyuncu.asagiInisAdim = azalt(oyuncu.asagiInisAdim);

  // 2. Yatay hız
  let d = (girdi.sag ? 1 : 0) - (girdi.sol ? 1 : 0);
  if (kilitliydi) d = 0;
  if (d !== 0) {
    oyuncu.bakis = d;
    const ivme = oncekiYerde ? HAREKET.YER_IVME : HAREKET.HAVA_IVME;
    const v = oyuncu.vx + d * ivme * ADIM;
    oyuncu.vx = Math.max(-HAREKET.MAKS_HIZ_X, Math.min(HAREKET.MAKS_HIZ_X, v));
  } else {
    const surtunme = (oncekiYerde ? HAREKET.YER_SURTUNME : HAREKET.HAVA_SURTUNME) * ADIM;
    if (oyuncu.vx > 0) oyuncu.vx = Math.max(0, oyuncu.vx - surtunme);
    else if (oyuncu.vx < 0) oyuncu.vx = Math.min(0, oyuncu.vx + surtunme);
  }

  // 3. Zıplama başlatma (tampon + zemin ya da coyote)
  if (oyuncu.tamponAdim > 0 && (oncekiYerde || oyuncu.coyoteAdim > 0)) {
    if (girdi.asagi && zeminTuru(harita, oyuncuKutusu(oyuncu)) === "=") {
      oyuncu.asagiInisAdim = adima(HAREKET.ASAGI_INIS_SURESI);
      oyuncu.tamponAdim = 0;
      oyuncu.coyoteAdim = 0; // inişten sonra havada coyote zıplaması olmasın (KO-20 ilkesi)
    } else {
      oyuncu.vy = -ZIPLAMA.ZIPLAMA_HIZI;
      oyuncu.tamponAdim = 0;
      oyuncu.coyoteAdim = 0;
      oyuncu.yerde = false;
      sonuc.ziplad = true;
    }
  }

  // 4. Kısa zıplama (yalnızca yükselirken ve tuş bırakılmışsa)
  if (oyuncu.vy < 0 && !girdi.ziplaBasili) {
    oyuncu.vy = Math.max(oyuncu.vy, -ZIPLAMA.KISA_ZIPLAMA_HIZ_SINIRI);
  }

  // 5. Yerçekimi
  oyuncu.vy = Math.min(oyuncu.vy + HAREKET.YERCEKIMI * ADIM, HAREKET.MAKS_DUSME_HIZI);

  // 6. Hareket ve çarpışma
  const r = hareketEt(harita, oyuncuKutusu(oyuncu), oyuncu.vx * ADIM, oyuncu.vy * ADIM, {
    tekYonluYokSay: oyuncu.asagiInisAdim > 0,
  });
  oyuncu.x = r.x;
  oyuncu.y = r.y;
  if (r.duvar !== 0) oyuncu.vx = 0;
  if (r.tavan) oyuncu.vy = 0;
  if (r.yerde) oyuncu.vy = 0;
  oyuncu.yerde = r.yerde;

  sonuc.duvar = r.duvar;
  sonuc.tavan = r.tavan;
  sonuc.indi = !oncekiYerde && r.yerde;
  sonuc.yurudu = oyuncu.yerde && oyuncu.vx !== 0;
  return sonuc;
}

// Türetilmiş durum makinesi adı (dosya başındaki açıklamaya bakın).
export function durumSec(oyuncu) {
  if (oyuncu.geriTepmeAdim > 0) return "hasar";
  if (!oyuncu.yerde) return oyuncu.vy < 0 ? "ziplama" : "dusme";
  return oyuncu.vx !== 0 ? "yurume" : "bekleme";
}

export function animasyonSec(oyuncu) {
  if (oyuncu.sonuk) return "sonuk";
  if (!oyuncu.yerde && oyuncu.vy < 0) return "ziplama";
  if (!oyuncu.yerde) return "dusme";
  if (oyuncu.vx !== 0) return "yurume";
  return "durma";
}

// Saf kare seçimi: animasyon adı + sprite'taki kare sayısı + çizim zamanı (sn) -> kare indeksi.
// Tek kareli animasyonlar (ziplama, dusme, sonuk) her zaman 0.
export function animasyonKaresi(ad, kareSayisi, zaman) {
  if (ad === "durma") return kareIndeksi(zaman, kareSayisi, ANIMASYON.DURMA_KARE_SURESI);
  if (ad === "yurume") return kareIndeksi(zaman, kareSayisi, ANIMASYON.YURUME_KARE_SURESI);
  return 0;
}

export function oyuncuDokunulmazMi(oyuncu) {
  return oyuncu.dokunulmazlikAdim > 0;
}

export function dokunulmazlikBaslat(oyuncu, saniye) {
  oyuncu.dokunulmazlikAdim = adima(saniye);
}

export function oyuncuGorunurMu(oyuncu) {
  if (!oyuncuDokunulmazMi(oyuncu)) return true;
  return Math.floor((oyuncu.dokunulmazlikAdim * ZAMAN.ADIM) / CAN.YANIP_SONME_ARALIGI) % 2 === 0;
}

export function geriTepmeUygula(oyuncu, kaynakMerkezX) {
  const fark = oyuncuMerkezi(oyuncu).x - kaynakMerkezX;
  const yon = fark > 0 ? 1 : fark < 0 ? -1 : -oyuncu.bakis;
  oyuncu.vx = yon * CAN.DUSMAN_GERI_TEPME_X;
  oyuncu.vy = CAN.DUSMAN_GERI_TEPME_Y;
  oyuncu.geriTepmeAdim = adima(CAN.GERI_TEPME_KILIDI);
  oyuncu.yerde = false;
}

export function sivriKayaZiplat(oyuncu) {
  oyuncu.vy = SIVRI_KAYA.ZIPLATMA_HIZI;
  oyuncu.yerde = false;
}
