// src/game/isik.js — ışık mekaniği (saf fonksiyonlar). Sözleşme 7.2.
import { ISIK, ZAMAN } from "../ayarlar.js";

/** Işık puanından ışık yarıçapı (piksel). Işık <= 0 ise 0 (KO-26). Titremesizdir; çizim titremesi engine/karanlik.js'tedir. */
export function isikYaricapi(isik) {
  if (!(isik > 0)) return 0;
  return ISIK.YARICAP_MIN + (ISIK.YARICAP_MAX - ISIK.YARICAP_MIN) * (isik / ISIK.MAKS);
}

/** Işığı `adimSayisi` sabit adım kadar azaltır; 0'ın altına inmez (KO-24). */
export function isikAzalt(isik, adimSayisi = 1) {
  return Math.max(0, isik - ISIK.AZALMA_HIZI * ZAMAN.ADIM * adimSayisi);
}

/** Işığa miktar ekler; ISIK.MAKS ile sınırlar (KO-27). */
export function isikEkle(isik, miktar) {
  return Math.min(ISIK.MAKS, isik + miktar);
}

/** Düşük ışık eşiği: isik <= ISIK.DUSUK_ISIK_ESIGI (KO-67). */
export function dusukIsikMi(isik) {
  return isik <= ISIK.DUSUK_ISIK_ESIGI;
}
