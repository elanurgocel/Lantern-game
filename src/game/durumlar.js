// src/game/durumlar.js — oyun durumları ve geçiş tablosu (sözleşme 7.5). Saf veri.

export const DURUM = Object.freeze({
  BASLIK: "BASLIK",
  OYNANIYOR: "OYNANIYOR",
  DURAKLATMA: "DURAKLATMA",
  SONME: "SONME",
  OLUM: "OLUM",
  BOLUM_SONU: "BOLUM_SONU",
  OYUN_SONU: "OYUN_SONU",
});

/** durum -> geçebileceği durumlar */
export const GECIS_TABLOSU = Object.freeze({
  [DURUM.BASLIK]: [DURUM.OYNANIYOR],
  [DURUM.OYNANIYOR]: [DURUM.DURAKLATMA, DURUM.SONME, DURUM.BOLUM_SONU, DURUM.OYUN_SONU],
  [DURUM.DURAKLATMA]: [DURUM.OYNANIYOR, DURUM.BASLIK],
  [DURUM.SONME]: [DURUM.OLUM],
  [DURUM.OLUM]: [DURUM.OYNANIYOR],
  [DURUM.BOLUM_SONU]: [DURUM.OYNANIYOR],
  [DURUM.OYUN_SONU]: [DURUM.BASLIK],
});

export function durumGecisiGecerliMi(onceki, yeni) {
  return (GECIS_TABLOSU[onceki] ?? []).includes(yeni);
}
