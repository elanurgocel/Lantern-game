// src/engine/harita.js
// Bölüm verisini (src/levels/) doğrulama ve karo haritası + varlık listesine ayrıştırma. Saf fonksiyonlar.

import { EKRAN } from "../ayarlar.js";

/** Bölüm harita karakterleri. */
export const KARO = Object.freeze({
  KAYA: "#",
  BOS: ".",
  PLATFORM: "=",
  OYUNCU: "P",
  KAPI: "E",
  KRISTAL: "*",
  KONTROL_NOKTASI: "C",
  SIVRI_KAYA: "^",
  YARASA: "B",
  BALCIK: "S",
});

// karoVaryanti karma sabitleri (algoritmik; oyun değeri değil)
const KARMA_ASAL_X = 73856093;
const KARMA_ASAL_Y = 19349663;
const KARMA_KAYDIR_1 = 16;
const KARMA_KAYDIR_2 = 13;
const KARMA_CARPAN_1 = 0x85ebca6b;
const KARMA_CARPAN_2 = 0xc2b2ae35;

const GECERLI_KARAKTERLER = new Set(Object.values(KARO));

/**
 * Bölümün biçimsel kurallarını denetler (CLAUDE.md "Bölüm biçimi"): satırlar eşit uzunlukta, dış çerçeve '#',
 * tam bir P ve bir E, yalnızca tanımlı karakterler. İçerik sayıları (BOLUMLER aralıkları) denetlenmez.
 * @returns {{ gecerli: boolean, hatalar: string[] }}
 */
export function haritaDogrula(bolum) {
  const hatalar = [];
  const harita = bolum?.harita;
  if (!Array.isArray(harita) || harita.length === 0) return { gecerli: false, hatalar: ["harita dizisi yok ya da boş"] };
  if (!harita.every((s) => typeof s === "string")) return { gecerli: false, hatalar: ["harita satırları metin olmalı"] };
  const g = harita[0].length;
  harita.forEach((s, y) => {
    if (s.length !== g) hatalar.push(`${y}. satır uzunluğu ${s.length}, beklenen ${g}`);
  });
  const sayac = {};
  harita.forEach((s, y) => {
    [...s].forEach((c, x) => {
      sayac[c] = (sayac[c] ?? 0) + 1;
      if (!GECERLI_KARAKTERLER.has(c)) hatalar.push(`(${x},${y}) tanımsız karakter "${c}"`);
      const cerceve = y === 0 || y === harita.length - 1 || x === 0 || x === s.length - 1;
      if (cerceve && c !== KARO.KAYA) hatalar.push(`(${x},${y}) dış çerçevede '#' olmayan karakter "${c}"`);
    });
  });
  // KO-58: balçık (S) karosunun hemen altında katı ya da tek yönlü platform olmalı.
  harita.forEach((s, y) => {
    [...s].forEach((c, x) => {
      if (c !== KARO.BALCIK) return;
      const alt = harita[y + 1]?.[x];
      if (alt !== KARO.KAYA && alt !== KARO.PLATFORM) hatalar.push(`(${x},${y}) S karosunun altında zemin yok`);
    });
  });
  if ((sayac[KARO.OYUNCU] ?? 0) !== 1) hatalar.push(`P sayısı ${sayac[KARO.OYUNCU] ?? 0}, olması gereken 1`);
  if ((sayac[KARO.KAPI] ?? 0) !== 1) hatalar.push(`E sayısı ${sayac[KARO.KAPI] ?? 0}, olması gereken 1`);
  return { gecerli: hatalar.length === 0, hatalar };
}

/** Haritadaki her karakterin sayısı: { "#": 120, "*": 8, ... } (saf). */
export function karakterSayilari(satirlar) {
  const sayac = {};
  for (const s of satirlar) for (const c of s) sayac[c] = (sayac[c] ?? 0) + 1;
  return sayac;
}

/**
 * Bölümü ayrıştırır. Geçersizse Error fırlatır (mesaj: hatalar birleşimi).
 * Dönen `harita` KaroHaritası'dır: yalnızca '#', '=', '.' içerir (varlık karakterleri '.' olur).
 * Varlık listeleri satır-öncelikli sıradadır (önce y, sonra x artan). Konumlar karo koordinatıdır (kx, ky).
 * @returns {{
 *   ad: string,
 *   harita: { genislik: number, yukseklik: number, satirlar: string[] },
 *   haritaGenislikPx: number, haritaYukseklikPx: number,
 *   baslangic: {kx:number,ky:number}, kapi: {kx:number,ky:number},
 *   kristaller: Array<{kx:number,ky:number}>, kontrolNoktalari: Array<{kx:number,ky:number}>,
 *   sivriKayalar: Array<{kx:number,ky:number}>, yarasalar: Array<{kx:number,ky:number}>,
 *   balciklar: Array<{kx:number,ky:number}>
 * }}
 */
export function haritaAyristir(bolum) {
  const d = haritaDogrula(bolum);
  if (!d.gecerli) throw new Error(`geçersiz bölüm: ${d.hatalar.join("; ")}`);
  const kaynak = bolum.harita;
  const cikti = {
    ad: bolum.ad,
    harita: null,
    haritaGenislikPx: kaynak[0].length * EKRAN.KARO,
    haritaYukseklikPx: kaynak.length * EKRAN.KARO,
    baslangic: null,
    kapi: null,
    kristaller: [],
    kontrolNoktalari: [],
    sivriKayalar: [],
    yarasalar: [],
    balciklar: [],
  };
  const satirlar = kaynak.map((s, ky) =>
    [...s]
      .map((c, kx) => {
        const konum = { kx, ky };
        switch (c) {
          case KARO.OYUNCU:
            cikti.baslangic = konum;
            break;
          case KARO.KAPI:
            cikti.kapi = konum;
            break;
          case KARO.KRISTAL:
            cikti.kristaller.push(konum);
            break;
          case KARO.KONTROL_NOKTASI:
            cikti.kontrolNoktalari.push(konum);
            break;
          case KARO.SIVRI_KAYA:
            cikti.sivriKayalar.push(konum);
            break;
          case KARO.YARASA:
            cikti.yarasalar.push(konum);
            break;
          case KARO.BALCIK:
            cikti.balciklar.push(konum);
            break;
          default:
        }
        return c === KARO.KAYA || c === KARO.PLATFORM ? c : KARO.BOS;
      })
      .join(""),
  );
  cikti.harita = { genislik: kaynak[0].length, yukseklik: kaynak.length, satirlar };
  return cikti;
}

/** Karonun merkezi, piksel: { x: kx*16+8, y: ky*16+8 }. */
export function karoMerkezi(kx, ky) {
  return { x: kx * EKRAN.KARO + EKRAN.KARO / 2, y: ky * EKRAN.KARO + EKRAN.KARO / 2 };
}

/** Karonun sol üst köşesi, piksel. */
export function karoKosesi(kx, ky) {
  return { x: kx * EKRAN.KARO, y: ky * EKRAN.KARO };
}

/**
 * Kaya karolarında sprite varyantı seçmek için deterministik karma: [0, n) aralığında tam sayı.
 * Aynı (kx, ky) her zaman aynı sonucu verir (çizimde titreme olmaz).
 */
export function karoVaryanti(kx, ky, n) {
  if (!(n > 1)) return 0;
  let h = (Math.imul(kx, KARMA_ASAL_X) ^ Math.imul(ky, KARMA_ASAL_Y)) >>> 0;
  // murmur3 son karıştırıcısı: her bit tüm sonuca yayılır (dikeyde/yatayda şerit oluşmaz)
  h = (h ^ (h >>> KARMA_KAYDIR_1)) >>> 0;
  h = Math.imul(h, KARMA_CARPAN_1) >>> 0;
  h = (h ^ (h >>> KARMA_KAYDIR_2)) >>> 0;
  h = Math.imul(h, KARMA_CARPAN_2) >>> 0;
  h = (h ^ (h >>> KARMA_KAYDIR_1)) >>> 0;
  return h % n;
}
