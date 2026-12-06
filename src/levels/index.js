// Bölümleri sırayla dışa aktarır (sıra = bölüm numarası). Saf veri; tarayıcı API'si yok.
import bolum1 from "./bolum1.js";
import bolum2 from "./bolum2.js";
import bolum3 from "./bolum3.js";

export const bolumler = [bolum1, bolum2, bolum3];

/** i. bölümü döndürür; geçersiz indekste RangeError fırlatır. */
export function bolumGetir(i) {
  if (!Number.isInteger(i) || i < 0 || i >= bolumler.length) {
    throw new RangeError("Geçersiz bölüm indeksi: " + i);
  }
  return bolumler[i];
}
