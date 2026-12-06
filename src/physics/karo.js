// src/physics/karo.js
// Karo sorguları. Saf mantık; tarayıcı nesnesi yok. Harita dışı her karo "#" sayılır.
// Sözleşme: docs/teknik-sozlesme.md bölüm 5.1.

import { EKRAN } from "../ayarlar.js";

// Karo türü karakterleri (harita.js KARO ile aynı değerler; fizik yalnızca bu üçünü bilir).
const KAYA = "#";
const PLATFORM = "=";
const BOS = ".";

export function pikseldenKaroya(px) {
  return Math.floor(px / EKRAN.KARO);
}

export function karoTuru(harita, kx, ky) {
  if (!harita || !Number.isInteger(kx) || !Number.isInteger(ky)) return KAYA;
  if (kx < 0 || ky < 0 || kx >= harita.genislik || ky >= harita.yukseklik) return KAYA;
  const satir = harita.satirlar[ky];
  if (satir === undefined) return KAYA;
  const c = satir[kx];
  if (c === KAYA || c === PLATFORM) return c;
  if (c === undefined) return KAYA;
  return BOS;
}

export function katiMi(harita, kx, ky) {
  return karoTuru(harita, kx, ky) === KAYA;
}

export function tekYonluMu(harita, kx, ky) {
  return karoTuru(harita, kx, ky) === PLATFORM;
}

export function noktaTuru(harita, px, py) {
  return karoTuru(harita, pikseldenKaroya(px), pikseldenKaroya(py));
}

export function noktaKatiMi(harita, px, py) {
  return noktaTuru(harita, px, py) === KAYA;
}

export function noktaZeminMi(harita, px, py) {
  const t = noktaTuru(harita, px, py);
  return t === KAYA || t === PLATFORM;
}

const EPS = 1e-6; // kayan nokta toleransı

// Kutu yalnızca "#" karolarıyla (kenar teması hariç) kesişiyor mu.
export function kutuKatiKesisiyorMu(harita, kutu) {
  const kx0 = pikseldenKaroya(kutu.x + EPS);
  const kx1 = pikseldenKaroya(kutu.x + kutu.genislik - EPS);
  const ky0 = pikseldenKaroya(kutu.y + EPS);
  const ky1 = pikseldenKaroya(kutu.y + kutu.yukseklik - EPS);
  for (let ky = ky0; ky <= ky1; ky++) {
    for (let kx = kx0; kx <= kx1; kx++) {
      if (katiMi(harita, kx, ky)) return true;
    }
  }
  return false;
}
