// src/engine/ekran.js
// Tam sayı katıyla ölçekleme ve bağlam hazırlığı.

import { EKRAN } from "../ayarlar.js";

const PIKSEL_ORANI_VARSAYILAN = 1; // devicePixelRatio bilinmiyorsa ya da geçersizse

/** Pencerenin devicePixelRatio değeri; yoksa/geçersizse 1 (saf). */
function pikselOrani(pencere) {
  const oran = pencere?.devicePixelRatio;
  return Number.isFinite(oran) && oran > 0 ? oran : PIKSEL_ORANI_VARSAYILAN;
}

/**
 * Tam sayı ölçek: max(EN_AZ_OLCEK, min(floor(G/320), floor(Y/180))).
 * Geçersiz (NaN/negatif) boyutlarda EKRAN.EN_AZ_OLCEK döner.
 */
export function tamSayiOlcek(pencereGenislik, pencereYukseklik) {
  const g = Math.floor(pencereGenislik / EKRAN.GENISLIK);
  const y = Math.floor(pencereYukseklik / EKRAN.YUKSEKLIK);
  const olcek = Math.min(g, y);
  return Number.isFinite(olcek) ? Math.max(EKRAN.EN_AZ_OLCEK, olcek) : EKRAN.EN_AZ_OLCEK;
}

/**
 * Tuvalin CSS boyutunu ayarlar; iç çözünürlük 320x180 kalır.
 * Ölçek CİHAZ pikselinde tam sayıdır: olcek = tamSayiOlcek(innerWidth * dpr, innerHeight * dpr);
 * CSS boyutu = 320 * olcek / dpr (dpr = pencere.devicePixelRatio, yoksa 1). dpr 1 iken önceki davranışla aynıdır.
 * Tuval width/height yalnızca iç çözünürlükten FARKLIYSA atanır (atama bağlam durumunu sıfırlar); atama
 * yapıldıysa bağlam ctxHazirla ile yeniden hazırlanır (ctx verilmezse tuval.getContext("2d") kullanılır).
 * @param {{ width?: number, height?: number, style: object, getContext?: Function }} tuval
 * @param {{ innerWidth: number, innerHeight: number, devicePixelRatio?: number }} pencere  genellikle window
 * @param {{ ctx?: object }} [secenek]
 * @returns {number} uygulanan ölçek (cihaz pikseli başına iç piksel katı)
 */
export function tuvaliPencereyeUydur(tuval, pencere, secenek = {}) {
  const oran = pikselOrani(pencere);
  const olcek = tamSayiOlcek(pencere.innerWidth * oran, pencere.innerHeight * oran);
  if (tuval.width !== EKRAN.GENISLIK || tuval.height !== EKRAN.YUKSEKLIK) {
    tuval.width = EKRAN.GENISLIK;
    tuval.height = EKRAN.YUKSEKLIK;
    const ctx = secenek.ctx ?? tuval.getContext?.("2d");
    if (ctx) ctxHazirla(ctx);
  }
  tuval.style.width = `${(EKRAN.GENISLIK * olcek) / oran}px`;
  tuval.style.height = `${(EKRAN.YUKSEKLIK * olcek) / oran}px`;
  return olcek;
}

/** 2D bağlamı piksel sanatı için hazırlar (yumuşatma kapalı). */
export function ctxHazirla(ctx) {
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
