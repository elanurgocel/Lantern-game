// src/ui/bicim.js
// Süre biçimlendirme (saf). Yalnızca ayarlar.js'ten içe aktarır.
import { KAYIT } from "../ayarlar.js";

const DAKIKA_SANIYE = 60; // birim dönüşümü (yapısal sayı)
const ONDALIK_TOLERANSI = 1e-9; // kayan nokta toleransı (örn. 0.3 * 10 = 3.0000000000000004 / 2.9999999999999996)

/**
 * Süreyi "M:SS.d" biçiminde yazar. Ondalık basamak sayısı KAYIT.SURE_ONDALIK'tır; değer YUVARLANMAZ, KESİLİR.
 * 83.57 -> "1:23.5", 5 -> "0:05.0", 0 -> "0:00.0", 600.04 -> "10:00.0".
 * Sayı olmayan, sonsuz ya da negatif girdi 0 sayılır. Dakika sınırsızdır (ör. "125:00.0").
 * @param {number} saniye
 * @returns {string}
 */
export function sureBicimle(saniye) {
  const ondalik = Math.max(0, Math.floor(KAYIT.SURE_ONDALIK));
  const carpan = 10 ** ondalik;
  const gecerli = typeof saniye === "number" && Number.isFinite(saniye) && saniye > 0;
  const birim = gecerli ? Math.floor(saniye * carpan + ONDALIK_TOLERANSI) : 0; // 1/carpan saniye cinsinden
  const dakikaBirimi = DAKIKA_SANIYE * carpan;
  const dakika = Math.floor(birim / dakikaBirimi);
  const kalan = birim - dakika * dakikaBirimi;
  const sn = Math.floor(kalan / carpan);
  const kesir = kalan - sn * carpan;
  const snMetni = String(sn).padStart(2, "0");
  if (ondalik === 0) return `${dakika}:${snMetni}`;
  return `${dakika}:${snMetni}.${String(kesir).padStart(ondalik, "0")}`;
}
