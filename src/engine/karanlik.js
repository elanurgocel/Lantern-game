// src/engine/karanlik.js
// Işık/karanlık katmanı: ayrı bir ara tuvalde ZIFIRI koyu katman; ışık yarıçapı kadar delik,
// kenarda ISIK.YUMUSAK_KENAR piksellik tramlı (2x2 sıralı dither) geçiş.
// Alfa hesabı saf fonksiyondur; KaranlikKatmani yalnızca ara tuvali ve verilen ctx'i kullanır.

import { EKRAN, ISIK, PALET } from "../ayarlar.js";
import { varsayilanTuvalUretici } from "./sprite.js";

// 2x2 Bayer eşikleri (algoritmik tablo): indeks = (y & 1) * 2 + (x & 1).
const BAYER_ESIKLERI = [0.125, 0.625, 0.875, 0.375];
const PIKSEL_MERKEZI = 0.5; // piksel (px, py) karesinin merkezi (px + 0.5, py + 0.5)

/** "#rrggbb" -> [r, g, b] (saf). */
export function hexRenkCoz(hex) {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) throw new Error(`geçersiz renk: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Tek bir piksel için karanlık alfası: 0 (tam açık) ya da 255 (tam karanlık) (saf).
 * @param {number} uzaklik  piksel merkezinin ışık merkezine uzaklığı, piksel
 * @param {number} yaricap  ışık yarıçapı, piksel (<= 0 ise ışık yok, 255)
 * @param {number} yumusakKenar  geçiş bandı kalınlığı, piksel (ISIK.YUMUSAK_KENAR)
 * @param {number} x  piksel sütunu (dither deseni için, tam sayı)
 * @param {number} y  piksel satırı
 */
export function isikAlfasi(uzaklik, yaricap, yumusakKenar, x, y) {
  if (!(yaricap > 0) || uzaklik >= yaricap) return 255;
  const bant = Math.min(yumusakKenar, yaricap);
  const ic = yaricap - bant;
  if (uzaklik <= ic) return 0;
  const t = (uzaklik - ic) / bant; // 0..1
  return t > BAYER_ESIKLERI[(y & 1) * 2 + (x & 1)] ? 255 : 0;
}

/**
 * Tüm ışıkların birleşik alfa dizisi (satır-öncelikli, uzunluk genislik*yukseklik); her piksel için
 * ışıkların alfa değerlerinin en küçüğü (saf).
 * @param {number} genislik
 * @param {number} yukseklik
 * @param {Array<{x:number,y:number,yaricap:number}>} isiklar  ekran koordinatı (piksel)
 * @param {number} [yumusakKenar=ISIK.YUMUSAK_KENAR]
 * @param {Uint8ClampedArray} [hedef]  verilirse içine yazılır (uzunluk genislik*yukseklik)
 * @returns {Uint8ClampedArray}
 */
export function karanlikAlfaDizisi(genislik, yukseklik, isiklar, yumusakKenar = ISIK.YUMUSAK_KENAR, hedef) {
  const alfa = hedef ?? new Uint8ClampedArray(genislik * yukseklik);
  alfa.fill(255);
  for (const isik of isiklar) {
    if (!(isik.yaricap > 0)) continue;
    const x0 = Math.max(0, Math.floor(isik.x - isik.yaricap));
    const x1 = Math.min(genislik - 1, Math.ceil(isik.x + isik.yaricap));
    const y0 = Math.max(0, Math.floor(isik.y - isik.yaricap));
    const y1 = Math.min(yukseklik - 1, Math.ceil(isik.y + isik.yaricap));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const i = py * genislik + px;
        if (alfa[i] === 0) continue;
        const dx = px + PIKSEL_MERKEZI - isik.x;
        const dy = py + PIKSEL_MERKEZI - isik.y;
        const a = isikAlfasi(Math.sqrt(dx * dx + dy * dy), isik.yaricap, yumusakKenar, px, py);
        if (a < alfa[i]) alfa[i] = a;
      }
    }
  }
  return alfa;
}

/**
 * Düşük ışıkta ÇİZİLEN yarıçap (titreme). Oyun mantığı bunu kullanmaz (saf).
 * 0 < isik <= ISIK.DUSUK_ISIK_ESIGI ise yaricap * (1 + KIRPISMA_GENLIGI * sin(KIRPISMA_HIZI * zaman)); aksi hâlde yaricap.
 * @param {number} yaricap  titremesiz yarıçap, piksel
 * @param {number} isik  ışık puanı
 * @param {number} zaman  saniye (sürekli artan, ör. oyun süresi)
 */
export function isikCizimYaricapi(yaricap, isik, zaman) {
  if (isik > 0 && isik <= ISIK.DUSUK_ISIK_ESIGI) return yaricap * (1 + ISIK.KIRPISMA_GENLIGI * Math.sin(ISIK.KIRPISMA_HIZI * zaman));
  return yaricap;
}

/**
 * Sönme animasyonunda ışık dairesinin kapanan yarıçapı (saf): doğrusal olarak 0'a iner.
 * @param {number} baslangicYaricapi  sönme anındaki yarıçap, piksel
 * @param {number} gecenSure  sönme başlayalı geçen süre, saniye
 * @param {number} animasyonSuresi  GECIS.SONME_ANIMASYONU
 */
export function sonmeYaricapi(baslangicYaricapi, gecenSure, animasyonSuresi) {
  if (!(animasyonSuresi > 0)) return 0;
  return Math.max(0, baslangicYaricapi * (1 - gecenSure / animasyonSuresi));
}

export class KaranlikKatmani {
  /**
   * @param {number} [genislik=EKRAN.GENISLIK]
   * @param {number} [yukseklik=EKRAN.YUKSEKLIK]
   * @param {(g: number, y: number) => { getContext: Function }} [tuvalUretici]
   */
  constructor(genislik = EKRAN.GENISLIK, yukseklik = EKRAN.YUKSEKLIK, tuvalUretici = varsayilanTuvalUretici) {
    this.genislik = genislik;
    this.yukseklik = yukseklik;
    this.tuval = tuvalUretici(genislik, yukseklik);
    this._ctx = this.tuval.getContext("2d");
    this._veri = this._ctx.createImageData(genislik, yukseklik);
    const [r, g, b] = hexRenkCoz(PALET.ZIFIRI);
    const d = this._veri.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
    this._alfa = new Uint8ClampedArray(genislik * yukseklik);
  }

  /**
   * Karanlık katmanını ctx üzerine (0,0)'a çizer. Dünya ve düşman gövdeleri çizildikten SONRA çağrılır.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<{x:number,y:number,yaricap:number}>} isiklar  ekran koordinatları (kamera çıkarılmış, tam sayı), piksel
   */
  ciz(ctx, isiklar) {
    karanlikAlfaDizisi(this.genislik, this.yukseklik, isiklar, ISIK.YUMUSAK_KENAR, this._alfa);
    const d = this._veri.data;
    for (let i = 0; i < this._alfa.length; i++) d[i * 4 + 3] = this._alfa[i];
    this._ctx.putImageData(this._veri, 0, 0);
    ctx.drawImage(this.tuval, 0, 0);
  }
}
