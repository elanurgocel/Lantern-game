// src/physics/carpisma.js
// AABB - karo haritası çarpışması. Saf mantık; tarayıcı nesnesi yok.
// Sözleşme: docs/teknik-sozlesme.md bölüm 5.1.
//
// Tünelleme: hareketEtX/Y hedef konuma değil, hareket yolu üzerindeki TÜM karo
// sütunlarını/satırlarını sırayla tarar ve ilk engelde durur. Bu yüzden dx/dy bir
// karodan büyük olsa bile engel atlanmaz (alt adıma bölmekle eşdeğer, daha kesin).

import { EKRAN } from "../ayarlar.js";
import { karoTuru, katiMi, tekYonluMu, pikseldenKaroya } from "./karo.js";

const EPS = 1e-6; // kayan nokta toleransı
const KARO = EKRAN.KARO;

// Kesin kesişim: yalnızca kenarı değen kutular kesişmez.
export function kutuKesisirMi(a, b) {
  return (
    a.x < b.x + b.genislik &&
    b.x < a.x + a.genislik &&
    a.y < b.y + b.yukseklik &&
    b.y < a.y + a.yukseklik
  );
}

export function kutuMerkezi(k) {
  return { x: k.x + k.genislik / 2, y: k.y + k.yukseklik / 2 };
}

// Kutunun kapsadığı karo aralığı (kenar teması sayılmaz).
function sutunAraligi(kutu) {
  return [pikseldenKaroya(kutu.x + EPS), pikseldenKaroya(kutu.x + kutu.genislik - EPS)];
}
function satirAraligi(kutu) {
  return [pikseldenKaroya(kutu.y + EPS), pikseldenKaroya(kutu.y + kutu.yukseklik - EPS)];
}

export function zeminTuru(harita, kutu) {
  const ky = pikseldenKaroya(kutu.y + kutu.yukseklik + EPS);
  const [kx0, kx1] = sutunAraligi(kutu);
  let platform = false;
  for (let kx = kx0; kx <= kx1; kx++) {
    const t = karoTuru(harita, kx, ky);
    if (t === "#") return "#";
    if (t === "=") platform = true;
  }
  return platform ? "=" : null;
}

export function hareketEtX(harita, kutu, dx) {
  if (dx === 0) return { x: kutu.x, carpti: false, yon: 0 };
  const [ky0, ky1] = satirAraligi(kutu);
  const sutunKati = (kx) => {
    for (let ky = ky0; ky <= ky1; ky++) if (katiMi(harita, kx, ky)) return true;
    return false;
  };
  if (dx > 0) {
    const eskiSag = kutu.x + kutu.genislik;
    const yeniSag = eskiSag + dx;
    const ilk = pikseldenKaroya(eskiSag - EPS);
    const son = pikseldenKaroya(yeniSag - EPS);
    for (let kx = ilk; kx <= son; kx++) {
      if (kx * KARO < eskiSag - EPS) continue; // zaten içinde olduğumuz sütun
      if (sutunKati(kx)) return { x: kx * KARO - kutu.genislik, carpti: true, yon: 1 };
    }
    return { x: kutu.x + dx, carpti: false, yon: 0 };
  }
  const eskiSol = kutu.x;
  const yeniSol = eskiSol + dx;
  const ilk = pikseldenKaroya(eskiSol + EPS) - 1;
  const son = pikseldenKaroya(yeniSol + EPS);
  for (let kx = ilk; kx >= son; kx--) {
    if ((kx + 1) * KARO > eskiSol + EPS) continue;
    if (sutunKati(kx)) return { x: (kx + 1) * KARO, carpti: true, yon: -1 };
  }
  return { x: kutu.x + dx, carpti: false, yon: 0 };
}

export function hareketEtY(harita, kutu, dy, secenek) {
  const tekYonluYokSay = !!(secenek && secenek.tekYonluYokSay);
  if (dy === 0) return { y: kutu.y, yerde: false, tavan: false };
  const [kx0, kx1] = sutunAraligi(kutu);
  if (dy > 0) {
    const eskiAlt = kutu.y + kutu.yukseklik;
    const yeniAlt = eskiAlt + dy;
    const ilk = pikseldenKaroya(eskiAlt - EPS);
    const son = pikseldenKaroya(yeniAlt - EPS);
    for (let ky = ilk; ky <= son; ky++) {
      const ust = ky * KARO;
      if (ust < eskiAlt - EPS) continue; // üstünde bulunduğumuz/içinde olduğumuz satır
      for (let kx = kx0; kx <= kx1; kx++) {
        // "=" yalnızca önceki alt kenar karonun üstündeyse (ust >= eskiAlt - EPS) engeldir.
        if (katiMi(harita, kx, ky) || (!tekYonluYokSay && tekYonluMu(harita, kx, ky))) {
          return { y: ust - kutu.yukseklik, yerde: true, tavan: false };
        }
      }
    }
    return { y: kutu.y + dy, yerde: false, tavan: false };
  }
  const eskiUst = kutu.y;
  const yeniUst = eskiUst + dy;
  const ilk = pikseldenKaroya(eskiUst + EPS) - 1;
  const son = pikseldenKaroya(yeniUst + EPS);
  for (let ky = ilk; ky >= son; ky--) {
    if ((ky + 1) * KARO > eskiUst + EPS) continue;
    for (let kx = kx0; kx <= kx1; kx++) {
      if (katiMi(harita, kx, ky)) return { y: (ky + 1) * KARO, yerde: false, tavan: true };
    }
  }
  return { y: kutu.y + dy, yerde: false, tavan: false };
}

export function hareketEt(harita, kutu, dx, dy, secenek) {
  const rx = hareketEtX(harita, kutu, dx);
  const kutuX = { x: rx.x, y: kutu.y, genislik: kutu.genislik, yukseklik: kutu.yukseklik };
  const ry = hareketEtY(harita, kutuX, dy, secenek);
  return { x: rx.x, y: ry.y, yerde: ry.yerde, tavan: ry.tavan, duvar: rx.yon };
}
