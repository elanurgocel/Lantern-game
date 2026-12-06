// src/ui/kayit.js
// En iyi süre kaydı. localStorage'a YALNIZCA fonksiyonların içinden erişilir; her erişim try/catch içindedir.
// Depo yoksa (Node) ya da erişim hata verirse oyun çökmez: okuma null, yazma false döner.
import { KAYIT } from "../ayarlar.js";

/**
 * Kullanılacak depoyu bulur: verilmişse o, yoksa çağrı anında globalThis.localStorage. Bulunamazsa ya da erişim hata verirse null.
 * @param {{ getItem: Function, setItem: Function }} [depo]
 */
function depoBul(depo) {
  if (depo) return depo;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // örn. gizlilik ayarları localStorage erişimini SecurityError ile engelleyebilir
  }
}

/**
 * Kayıtlı en iyi süreyi (saniye) okur. Kayıt yoksa, bozuksa, sayı değilse ya da negatifse null.
 * @param {{ getItem(anahtar: string): string | null, setItem(anahtar: string, deger: string): void }} [depo]
 * @returns {number | null}
 */
export function enIyiSureOku(depo) {
  try {
    const d = depoBul(depo);
    if (!d) return null;
    const ham = d.getItem(KAYIT.ANAHTAR);
    if (typeof ham !== "string" || ham.trim() === "") return null;
    const sayi = Number(ham);
    if (!Number.isFinite(sayi) || sayi < 0) return null;
    return sayi;
  } catch {
    return null;
  }
}

/**
 * En iyi süreyi kaydeder (karşılaştırma yapmaz; bunu yeniRekorMu ile çağıran yapar).
 * @param {number} saniye
 * @param {{ getItem: Function, setItem(anahtar: string, deger: string): void }} [depo]
 * @returns {boolean} yazıldı mı; geçersiz süre, depo yok ya da hata -> false
 */
export function enIyiSureYaz(saniye, depo) {
  if (typeof saniye !== "number" || !Number.isFinite(saniye) || saniye < 0) return false;
  try {
    const d = depoBul(depo);
    if (!d) return false;
    d.setItem(KAYIT.ANAHTAR, String(saniye));
    return true;
  } catch {
    return false; // kota dolu, özel gezinti vb.: sessizce geç
  }
}

/**
 * Bu süre kayıtlıdan daha iyi mi? Kayıt yoksa (null) geçerli her süre rekordur; eşit ya da büyük süre rekor değildir.
 * @param {number} sure
 * @param {number | null} kayitli
 */
export function yeniRekorMu(sure, kayitli) {
  if (typeof sure !== "number" || !Number.isFinite(sure) || sure < 0) return false;
  if (kayitli === null || kayitli === undefined || !Number.isFinite(kayitli)) return true;
  return sure < kayitli;
}
