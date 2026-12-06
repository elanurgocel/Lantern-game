// tests/yardimci/hesap.js
// src/ayarlar.js sabitlerinden, tasarım belgesi bölüm 3-4'teki ayrık adım sırasıyla türetilen beklenen değerler.
// (Oyuncu koduna bakmadan, yalnızca belgedeki formülden: her adım önce vy += g*dt, sonra y += vy*dt.)

import { EKRAN, HAREKET, ZAMAN, ZIPLAMA } from "../../src/ayarlar.js";

/** Tuş sürekli basılıyken yükseklik tablosu: h[n] = zıplamadan n adım sonra yerden yükseklik (yukarı pozitif). */
export function ziplamaYukseklikleri(adimSayisi = 200) {
  let vy = -ZIPLAMA.ZIPLAMA_HIZI;
  const h = [0];
  const hizlar = [vy];
  for (let n = 1; n <= adimSayisi; n++) {
    vy = Math.min(vy + HAREKET.YERCEKIMI * ZAMAN.ADIM, HAREKET.MAKS_DUSME_HIZI);
    h.push(h[n - 1] - vy * ZAMAN.ADIM);
    hizlar.push(vy);
  }
  return { h, hizlar };
}

/** Tuş sürekli basılıyken tepe yüksekliği ve vy >= 0 olduğu ilk adım. */
export function ayrikTepe() {
  const { h, hizlar } = ziplamaYukseklikleri();
  let tepe = 0;
  let tepeAdimi = null;
  for (let n = 1; n < h.length; n++) {
    if (hizlar[n] >= 0) {
      tepeAdimi = n;
      break;
    }
    tepe = Math.max(tepe, h[n]);
  }
  return { tepe, tepeAdimi };
}

/** Zıplama adımında basılı, sonraki adımda bırakılırsa tepe yüksekliği (kısa zıplama kuralıyla). */
export function ayrikKisaTepe() {
  let vy = -ZIPLAMA.ZIPLAMA_HIZI;
  let y = 0;
  let tepe = 0;
  // adım 1: basılı (kırpma yok)
  vy = vy + HAREKET.YERCEKIMI * ZAMAN.ADIM;
  y -= vy * ZAMAN.ADIM; // y: yukarı pozitif yükseklik
  tepe = Math.max(tepe, y);
  for (let n = 2; n < 200; n++) {
    if (vy < 0) vy = Math.max(vy, -ZIPLAMA.KISA_ZIPLAMA_HIZ_SINIRI);
    vy = vy + HAREKET.YERCEKIMI * ZAMAN.ADIM;
    y -= vy * ZAMAN.ADIM;
    tepe = Math.max(tepe, y);
    if (vy > 0) break;
  }
  return tepe;
}

/**
 * Azami hızla koşarak yapılan zıplamada, `hedefYukseklikPx` yüksekliğine (zıplama başlangıç zeminine göre,
 * yukarı pozitif) İNİŞ sırasında ilk ulaşıldığı adım ve o ana kadar alınan yatay yol.
 */
export function ucusMesafesi(hedefYukseklikPx) {
  const { h, hizlar } = ziplamaYukseklikleri(400);
  for (let n = 1; n < h.length; n++) {
    if (hizlar[n] > 0 && h[n] <= hedefYukseklikPx + 1e-9) {
      return { adim: n, yol: HAREKET.MAKS_HIZ_X * n * ZAMAN.ADIM };
    }
  }
  return { adim: Infinity, yol: Infinity };
}

export const KARO = EKRAN.KARO;
