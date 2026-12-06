// src/ui/hud.js
// Oyun içi gösterge (HUD): ışık çubuğu, kristal sayacı, canlar, bölüm süresi, iletiler.
// Değerler HudVeri nesnesinden (hudVerisiOlustur(dunya) ile üretilir) okunur; oyun mantığı yoktur.
// Yerleşim saf bir fonksiyondur (hudOgeleri) ve ctx olmadan denetlenebilir; hudCiz yalnızca onu çizer.
import { CAN, EKRAN, HUD, ISIK, PALET, ZAMAN } from "../ayarlar.js";
import { sureBicimle } from "./bicim.js";
import { ogeleriCiz } from "./yerlesim.js";
import { simgeler } from "./simgeler.js";
import { YAZI_UST_BOSLUK, YAZI_YUKSEKLIGI, yaziGenisligi } from "./yazi.js";

const KALP_GENISLIGI = simgeler.kalp.kareler[0][0].length;
const KRISTAL_SIMGE_GENISLIGI = simgeler.kristal.kareler[0][0].length;
const KRISTAL_YAZI_BOSLUGU = 2; // simge ile sayı arası, piksel
const CUBUK_CERCEVE = 1; // ışık çubuğunun çevresindeki çerçeve kalınlığı, piksel
const MESAJ_KENAR_PAYI = 4; // ileti kutusunun yazıdan taşma payı, piksel
const YANIP_SONME_TOLERANSI = 1e-9;

/**
 * @typedef {{ isik: number, can: number, kristal: number, gerekli: number, kapiAcik: boolean, sureSaniye: number, mesaj: string | null }} HudVeri
 */

/** Işık çubuğunun dolu kısmının piksel genişliği: round(ışık / MAKS * ISIK_CUBUGU_GENISLIK). Aralık dışı ışık kırpılır. */
export function isikCubuguGenisligi(isik) {
  const sayi = Number.isFinite(isik) ? Math.min(ISIK.MAKS, Math.max(0, isik)) : 0;
  return Math.round((sayi / ISIK.MAKS) * HUD.ISIK_CUBUGU_GENISLIK);
}

/** Gösterilecek kalp sayısı: max(0, can). */
export function kalpSayisi(can) {
  return Number.isFinite(can) ? Math.max(0, can) : 0;
}

/** Kristal sayacı metni, örn. "2/3". */
export function kristalMetni(kristal, gerekli) {
  return `${kristal}/${gerekli}`;
}

/**
 * Işık çubuğu şu an çizilsin mi? Işık <= DUSUK_ISIK_ESIGI iken floor(sure / CUBUK_YANIP_SONME_ARALIGI) çift ise true (yanıp söner);
 * eşiğin üstünde her zaman true.
 */
export function cubukGorunurMu(isik, sureSaniye) {
  if (!(isik <= ISIK.DUSUK_ISIK_ESIGI)) return true;
  const sure = Number.isFinite(sureSaniye) ? sureSaniye : 0;
  return Math.floor(sure / HUD.CUBUK_YANIP_SONME_ARALIGI + YANIP_SONME_TOLERANSI) % 2 === 0;
}

/** Işık azaldıkça renk değiştirir: yüksek LAMBA, orta LAMBA_TURUNCU, düşük (<= DUSUK_ISIK_ESIGI) TEHLIKE. { dolgu, parlak } */
export function isikCubuguRenkleri(isik) {
  if (isik <= ISIK.DUSUK_ISIK_ESIGI) return { dolgu: PALET.TEHLIKE, parlak: PALET.LAMBA_TURUNCU };
  if (isik <= ISIK.MAKS * HUD.ORTA_ISIK_ORANI) return { dolgu: PALET.LAMBA_TURUNCU, parlak: PALET.LAMBA };
  return { dolgu: PALET.LAMBA, parlak: PALET.LAMBA_CEKIRDEK };
}

/**
 * Dünya durumundan HUD verisi üretir (okur, değiştirmez). Süre = dunya.adim / ZAMAN.ADIM_HZ.
 * @returns {HudVeri}
 */
export function hudVerisiOlustur(dunya) {
  return {
    isik: dunya.isik,
    can: dunya.can,
    kristal: dunya.kristalSayisi,
    gerekli: dunya.gerekliKristal,
    kapiAcik: dunya.kapi?.acik === true,
    sureSaniye: dunya.adim / ZAMAN.ADIM_HZ,
    mesaj: dunya.mesaj ? dunya.mesaj.metin : null,
  };
}

/**
 * HUD öğeleri (saf; yerlesim.js öğe modeli). Konumlar HUD.* sabitlerinden gelir.
 * Yazılar büyük harf üstü, ilgili simge/çubukla aynı hizadan başlayacak biçimde YAZI_UST_BOSLUK kadar yukarı kaydırılır.
 * @param {HudVeri} hud
 */
export function hudOgeleri(hud) {
  const ogeler = [];
  const golge = PALET.ZIFIRI;

  // Işık çubuğu: çerçeve, zemin, dolgu (düşük ışıkta dolgu yanıp söner), üst parlak satır
  ogeler.push({
    tur: "dikdortgen",
    x: HUD.ISIK_CUBUGU_X - CUBUK_CERCEVE,
    y: HUD.ISIK_CUBUGU_Y - CUBUK_CERCEVE,
    genislik: HUD.ISIK_CUBUGU_GENISLIK + 2 * CUBUK_CERCEVE,
    yukseklik: HUD.ISIK_CUBUGU_YUKSEKLIK + 2 * CUBUK_CERCEVE,
    renk: PALET.KAYA_ACIK,
  });
  ogeler.push({
    tur: "dikdortgen",
    x: HUD.ISIK_CUBUGU_X,
    y: HUD.ISIK_CUBUGU_Y,
    genislik: HUD.ISIK_CUBUGU_GENISLIK,
    yukseklik: HUD.ISIK_CUBUGU_YUKSEKLIK,
    renk: PALET.ZIFIRI,
  });
  const dolu = isikCubuguGenisligi(hud.isik);
  if (dolu > 0 && cubukGorunurMu(hud.isik, hud.sureSaniye)) {
    const renkler = isikCubuguRenkleri(hud.isik);
    ogeler.push({ tur: "dikdortgen", x: HUD.ISIK_CUBUGU_X, y: HUD.ISIK_CUBUGU_Y, genislik: dolu, yukseklik: HUD.ISIK_CUBUGU_YUKSEKLIK, renk: renkler.dolgu });
    ogeler.push({ tur: "dikdortgen", x: HUD.ISIK_CUBUGU_X, y: HUD.ISIK_CUBUGU_Y, genislik: dolu, yukseklik: 1, renk: renkler.parlak });
  }

  // Kristal sayacı: simge + "N/gerekli"; kapı açılınca sayı KRISTAL renginde vurgulanır
  ogeler.push({ tur: "simge", ad: "kristal", x: HUD.KRISTAL_X, y: HUD.KRISTAL_Y });
  ogeler.push({
    tur: "yazi",
    metin: kristalMetni(hud.kristal, hud.gerekli),
    x: HUD.KRISTAL_X + KRISTAL_SIMGE_GENISLIGI + KRISTAL_YAZI_BOSLUGU,
    y: HUD.KRISTAL_Y - YAZI_UST_BOSLUK,
    renk: hud.kapiAcik ? PALET.KRISTAL : PALET.METIN,
    golge,
  });

  // Canlar: sağ kenardan CAN_SAG_BOSLUK içeride, sağdan sola CAN_ARALIK aralıkla
  const kalp = Math.min(Math.floor(kalpSayisi(hud.can)), CAN.MAKS);
  for (let i = 0; i < kalp; i++) {
    ogeler.push({ tur: "simge", ad: "kalp", x: EKRAN.GENISLIK - HUD.CAN_SAG_BOSLUK - KALP_GENISLIGI - i * HUD.CAN_ARALIK, y: HUD.CAN_Y });
  }

  // Bölüm süresi: üst orta
  ogeler.push({
    tur: "yazi",
    metin: sureBicimle(hud.sureSaniye),
    x: EKRAN.GENISLIK / 2,
    y: HUD.SURE_Y - YAZI_UST_BOSLUK,
    hiza: "orta",
    renk: PALET.METIN,
    golge,
  });

  // Ortada ileti: yarı saydam zemin + yazı
  if (hud.mesaj) {
    const g = yaziGenisligi(hud.mesaj);
    const x0 = Math.floor((EKRAN.GENISLIK - g) / 2);
    ogeler.push({
      tur: "dikdortgen",
      x: Math.max(0, x0 - MESAJ_KENAR_PAYI),
      y: HUD.MESAJ_Y - MESAJ_KENAR_PAYI / 2,
      genislik: Math.min(EKRAN.GENISLIK, g + 2 * MESAJ_KENAR_PAYI),
      yukseklik: YAZI_YUKSEKLIGI + MESAJ_KENAR_PAYI,
      renk: PALET.ZIFIRI,
      alfa: HUD.MESAJ_KUTU_ALFASI,
    });
    ogeler.push({ tur: "yazi", metin: hud.mesaj, x: EKRAN.GENISLIK / 2, y: HUD.MESAJ_Y, hiza: "orta", renk: PALET.LAMBA_CEKIRDEK, golge });
  }
  return ogeler;
}

/**
 * HUD'u çizer (320x180 iç çözünürlükte; yalnızca verilen ctx ile).
 * @param {CanvasRenderingContext2D} ctx
 * @param {HudVeri} hud
 * @param {{ onbellek?: object }} [secenek] testlerde sahte tuval üreten sprite önbelleği
 */
export function hudCiz(ctx, hud, secenek = {}) {
  ogeleriCiz(ctx, hudOgeleri(hud), secenek);
}
