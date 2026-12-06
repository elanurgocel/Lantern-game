// src/game/nesneler.js — kristal, kontrol noktası, çıkış kapısı, sivri kaya (saf mantık). Sözleşme 7.3.
import { CAN, EKRAN, HUD, KAPI, KONTROL_NOKTASI, KRISTAL, SIVRI_KAYA, ZAMAN } from "../ayarlar.js";
import { OLAY } from "../engine/olaylar.js";
import { kutuKesisirMi } from "../physics/carpisma.js";
import { oyuncuKutusu } from "../player/oyuncu.js";
import { hasarUygula } from "./hasar.js";
import { isikEkle } from "./isik.js";

const KARO = EKRAN.KARO;
const YARI = 2;
const adima = (saniye) => Math.round(saniye * ZAMAN.ADIM_HZ);

/** Karo ortasında KRISTAL.KUTU × KRISTAL.KUTU. */
export function kristalKutusu(k) {
  return {
    x: k.kx * KARO + (KARO - KRISTAL.KUTU) / YARI,
    y: k.ky * KARO + (KARO - KRISTAL.KUTU) / YARI,
    genislik: KRISTAL.KUTU,
    yukseklik: KRISTAL.KUTU,
  };
}

/** Karo alt-ortasında KONTROL_NOKTASI.KUTU × KUTU (alt kenar karo altında). */
export function kontrolNoktasiKutusu(c) {
  return {
    x: c.kx * KARO + (KARO - KONTROL_NOKTASI.KUTU) / YARI,
    y: (c.ky + 1) * KARO - KONTROL_NOKTASI.KUTU,
    genislik: KONTROL_NOKTASI.KUTU,
    yukseklik: KONTROL_NOKTASI.KUTU,
  };
}

/** Karo ortasında KAPI.KUTU × KAPI.KUTU. */
export function kapiKutusu(kapi) {
  return {
    x: kapi.kx * KARO + (KARO - KAPI.KUTU) / YARI,
    y: kapi.ky * KARO + (KARO - KAPI.KUTU) / YARI,
    genislik: KAPI.KUTU,
    yukseklik: KAPI.KUTU,
  };
}

/** Karo + (KUTU_X, KUTU_Y), KUTU_GENISLIK × KUTU_YUKSEKLIK. */
export function sivriKayaKutusu(s) {
  return {
    x: s.kx * KARO + SIVRI_KAYA.KUTU_X,
    y: s.ky * KARO + SIVRI_KAYA.KUTU_Y,
    genislik: SIVRI_KAYA.KUTU_GENISLIK,
    yukseklik: SIVRI_KAYA.KUTU_YUKSEKLIK,
  };
}

/** Oyuncu kutusuyla kesişen toplanmamış kristalleri toplar; bu adımda toplananların sayısını döndürür. */
export function kristalleriTopla(dunya) {
  const ok = oyuncuKutusu(dunya.oyuncu);
  let toplanan = 0;
  for (const k of dunya.kristaller) {
    if (k.toplandi || !kutuKesisirMi(ok, kristalKutusu(k))) continue;
    k.toplandi = true;
    dunya.kristalSayisi++;
    dunya.isik = isikEkle(dunya.isik, KRISTAL.KAZANC);
    toplanan++;
    dunya.olaylar.yayimla(OLAY.KRISTAL_TOPLANDI, {
      kx: k.kx,
      ky: k.ky,
      isik: dunya.isik,
      kristalSayisi: dunya.kristalSayisi,
      gerekli: dunya.gerekliKristal,
    });
  }
  return toplanan;
}

/** Etkin olmayan bir kontrol noktasına değilirse etkinleştirir; son etkin nokta yeniden doğma noktası olur. */
export function kontrolNoktalariniDenetle(dunya) {
  const ok = oyuncuKutusu(dunya.oyuncu);
  dunya.kontrolNoktalari.forEach((c, indeks) => {
    if (c.etkin || !kutuKesisirMi(ok, kontrolNoktasiKutusu(c))) return;
    c.etkin = true;
    dunya.sonKontrolNoktasi = indeks;
    dunya.isik = isikEkle(dunya.isik, KONTROL_NOKTASI.ISIK_ODULU);
    dunya.can = CAN.MAKS;
    dunya.mesaj = { metin: "Kontrol noktası!", kalanAdim: adima(HUD.MESAJ_SURESI) };
    dunya.olaylar.yayimla(OLAY.KONTROL_NOKTASI_ETKIN, { kx: c.kx, ky: c.ky, isik: dunya.isik, can: dunya.can });
  });
}

/**
 * Kapıyı gerekirse açar; kapı açıkken oyuncu kutusu kapı kutusuyla kesişiyorsa true döndürür (bölüm biter).
 * Kapalıyken temas: ileti + (sınırlı sıklıkta) kapi-kapali-temas.
 */
export function kapiyiDenetle(dunya) {
  const kapi = dunya.kapi;
  if (!kapi.acik && dunya.kristalSayisi >= dunya.gerekliKristal) {
    kapi.acik = true;
    dunya.mesaj = { metin: "Kapı açıldı!", kalanAdim: adima(KAPI.KAPALI_MESAJ_SURESI) };
    dunya.olaylar.yayimla(OLAY.KAPI_ACILDI, { kristalSayisi: dunya.kristalSayisi });
  }
  if (!kutuKesisirMi(oyuncuKutusu(dunya.oyuncu), kapiKutusu(kapi))) return false;
  if (kapi.acik) return true;
  const eksik = dunya.gerekliKristal - dunya.kristalSayisi;
  dunya.mesaj = { metin: `Kapı kapalı: ${eksik} kristal daha`, kalanAdim: adima(KAPI.KAPALI_MESAJ_SURESI) };
  if (kapi.sesBeklemeAdim === 0) {
    dunya.olaylar.yayimla(OLAY.KAPI_KAPALI_TEMAS, { eksik });
    kapi.sesBeklemeAdim = adima(KAPI.KAPALI_SES_ARALIGI);
  }
  return false;
}

/** Sivri kayaya değilirse hasar uygular (hasarUygula sivri kaya zıplatmasını da yapar); hasar uygulandıysa true. */
export function sivriKayalariDenetle(dunya) {
  const ok = oyuncuKutusu(dunya.oyuncu);
  for (const s of dunya.sivriKayalar) {
    const kutu = sivriKayaKutusu(s);
    if (!kutuKesisirMi(ok, kutu)) continue;
    if (hasarUygula(dunya, "sivri", kutu.x + kutu.genislik / YARI)) return true;
  }
  return false;
}
