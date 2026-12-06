// src/ui/yazi.js
// Piksel yazı çizimi. Yazı tipi verisi yazitipi.js'tedir (sprite biçimi, her karakter bir kare).
// Çizim yalnızca verilen ctx'in fillStyle ve fillRect'ini kullanır; her harf için yatay piksel dizileri birleştirilip tek fillRect olur.
// Hiçbir tarayıcı nesnesine dokunmaz.
import { PALET } from "../ayarlar.js";
import { yazitipi, karakterler, HUCRE_YUKSEKLIGI } from "./yazitipi.js";

/** Bir yazı satırının yüksekliği (yazı tipi hücresi): aksan alanı + büyük harf + alt uzantı. Ölçek 1'de piksel. */
export const YAZI_YUKSEKLIGI = HUCRE_YUKSEKLIGI;
/** Büyük harflerin üstündeki boş/aksan alanı; BÜYÜK HARFİN üstü hücre tepesinden bu kadar aşağıdadır. */
export const YAZI_UST_BOSLUK = 2;
/** Büyük harf ve rakam yüksekliği (Ç Ş alt çengeli ve g j p q y alt uzantısı hariç). */
export const YAZI_BUYUK_HARF_YUKSEKLIGI = 7;
/** İki karakter arasındaki boşluk (piksel, ölçek 1). */
export const YAZI_HARF_ARALIGI = 1;
/** Boşluk karakterinin genişliği (piksel, ölçek 1). */
export const YAZI_BOSLUK_GENISLIGI = 3;

const SAYDAM = ".";
const BILINMEYEN = "�";
// Yazı tipinde olmayan ama sık gelebilecek karakterler için yakın karşılıklar.
const TAKMA_ADLAR = new Map([
  ["’", "'"],
  ["‘", "'"],
  ["“", '"'],
  ["”", '"'],
  ["–", "-"],
  ["\t", " "],
  [" ", " "],
]);

// Karakter -> { genislik, parcalar: [[x, y, uzunluk], ...] }; modül yüklenirken saf hesapla kurulur.
const HARFLER = (() => {
  const harita = new Map();
  [...karakterler].forEach((ch, i) => {
    const kare = yazitipi.kareler[i];
    const parcalar = [];
    let sonSutun = -1;
    kare.forEach((satir, y) => {
      let baslangic = -1;
      for (let x = 0; x <= satir.length; x++) {
        const dolu = x < satir.length && satir[x] !== SAYDAM;
        if (dolu) {
          sonSutun = Math.max(sonSutun, x);
          if (baslangic < 0) baslangic = x;
        } else if (baslangic >= 0) {
          parcalar.push([baslangic, y, x - baslangic]);
          baslangic = -1;
        }
      }
    });
    harita.set(ch, { genislik: ch === " " ? YAZI_BOSLUK_GENISLIGI : sonSutun + 1, parcalar });
  });
  return harita;
})();

function harfBul(ch) {
  return HARFLER.get(ch) ?? HARFLER.get(TAKMA_ADLAR.get(ch)) ?? HARFLER.get(BILINMEYEN);
}

function olcekDuzelt(olcek) {
  return Number.isFinite(olcek) && olcek >= 1 ? Math.round(olcek) : 1;
}

/**
 * Metnin piksel genişliği (sondaki harf aralığı sayılmaz).
 * @param {string} metin
 * @param {number} [olcek=1] tam sayı ölçek
 */
export function yaziGenisligi(metin, olcek = 1) {
  const harfler = [...String(metin ?? "")];
  if (harfler.length === 0) return 0;
  let toplam = (harfler.length - 1) * YAZI_HARF_ARALIGI;
  for (const ch of harfler) toplam += harfBul(ch).genislik;
  return toplam * olcekDuzelt(olcek);
}

/**
 * Metni piksel yazı tipiyle çizer. (x, y): hiza "sol" ise üst-sol, "orta" ise üst-orta, "sag" ise üst-sağ nokta;
 * y yazı hücresinin tepesidir (büyük harfler y + YAZI_UST_BOSLUK * olcek'ten başlar).
 * Bilinmeyen karakter hata vermez, kutu çizilir.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} metin
 * @param {number} x
 * @param {number} y
 * @param {{ renk?: string, hiza?: "sol"|"orta"|"sag", olcek?: number, golge?: string }} [secenek]
 *   golge: verilirse metnin 1 ölçek piksel sağ-altına bu renkle gölge çizilir (okunaklılık için).
 */
export function yaziCiz(ctx, metin, x, y, secenek = {}) {
  const olcek = olcekDuzelt(secenek.olcek ?? 1);
  const genislik = yaziGenisligi(metin, olcek);
  let sol = x;
  if (secenek.hiza === "orta") sol = x - Math.floor(genislik / 2);
  else if (secenek.hiza === "sag") sol = x - genislik;
  sol = Math.round(sol);
  const ust = Math.round(y);
  const harfler = [...String(metin ?? "")];
  const gecis = (renk, dx, dy) => {
    ctx.fillStyle = renk;
    let imlec = sol + dx;
    for (const ch of harfler) {
      const harf = harfBul(ch);
      for (const [px, py, uzunluk] of harf.parcalar) ctx.fillRect(imlec + px * olcek, ust + dy + py * olcek, uzunluk * olcek, olcek);
      imlec += (harf.genislik + YAZI_HARF_ARALIGI) * olcek;
    }
  };
  if (secenek.golge) gecis(secenek.golge, olcek, olcek);
  gecis(secenek.renk ?? PALET.METIN, 0, 0);
}
