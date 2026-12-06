// src/engine/kamera.js
// Kamera: oyuncuyu ölü bölgeyle ve yumuşatmayla izler, harita sınırında durur.
// Saf fonksiyonlar + ince bir Kamera sınıfı. Koordinatlar piksel; kamera (x, y) = ekranın sol üstünün dünya konumu.

import { EKRAN, KAMERA } from "../ayarlar.js";

/**
 * Kamera konumunu [0, max(0, haritaPx - ekranPx)] aralığına kırpar.
 * @returns {{ x: number, y: number }}
 */
export function kameraSinirla(
  x,
  y,
  haritaGenislikPx,
  haritaYukseklikPx,
  ekranGenislik = EKRAN.GENISLIK,
  ekranYukseklik = EKRAN.YUKSEKLIK,
) {
  const enBuyukX = Math.max(0, haritaGenislikPx - ekranGenislik);
  const enBuyukY = Math.max(0, haritaYukseklikPx - ekranYukseklik);
  return { x: Math.min(Math.max(x, 0), enBuyukX), y: Math.min(Math.max(y, 0), enBuyukY) };
}

/**
 * Kameranın bu adım yaklaşacağı hedef konum (kırpılmamış).
 * Ölü bölge ekran merkezindedir (OLU_BOLGE_GENISLIK x OLU_BOLGE_YUKSEKLIK). Oyuncu (dikeyde
 * merkez.y - YUKARI_BAKIS_OFSETI) bu bölgenin içindeyse o eksende hedef = mevcut konum;
 * dışındaysa hedef = oyuncuyu (yukarı bakış ofsetiyle) ekran merkezine alan konum.
 * @param {{x:number,y:number}} kamera
 * @param {{x:number,y:number}} merkez  oyuncu kutusu merkezi (dünya, piksel)
 */
export function kameraHedefi(kamera, merkez) {
  const yarimG = EKRAN.GENISLIK / 2;
  const yarimY = EKRAN.YUKSEKLIK / 2;
  const odakY = merkez.y - KAMERA.YUKARI_BAKIS_OFSETI;
  const dx = merkez.x - (kamera.x + yarimG);
  const dy = odakY - (kamera.y + yarimY);
  return {
    x: Math.abs(dx) <= KAMERA.OLU_BOLGE_GENISLIK / 2 ? kamera.x : merkez.x - yarimG,
    y: Math.abs(dy) <= KAMERA.OLU_BOLGE_YUKSEKLIK / 2 ? kamera.y : odakY - yarimY,
  };
}

/**
 * Bir güncelleme adımı: kamera += (hedef - kamera) * YUMUSAKLIK, sonra harita sınırlarına kırpma.
 * @returns {{ x: number, y: number }} yeni (kesirli) kamera konumu
 */
export function kameraAdimla(kamera, merkez, haritaGenislikPx, haritaYukseklikPx) {
  const hedef = kameraHedefi(kamera, merkez);
  return kameraSinirla(
    kamera.x + (hedef.x - kamera.x) * KAMERA.YUMUSAKLIK,
    kamera.y + (hedef.y - kamera.y) * KAMERA.YUMUSAKLIK,
    haritaGenislikPx,
    haritaYukseklikPx,
  );
}

/** Kamerayı hiç yumuşatmadan oyuncuya odaklar (bölüm başı, yeniden doğma), sınırlara kırpar. */
export function kameraOdakla(merkez, haritaGenislikPx, haritaYukseklikPx) {
  return kameraSinirla(
    merkez.x - EKRAN.GENISLIK / 2,
    merkez.y - KAMERA.YUKARI_BAKIS_OFSETI - EKRAN.YUKSEKLIK / 2,
    haritaGenislikPx,
    haritaYukseklikPx,
  );
}

export class Kamera {
  /** @param {number} haritaGenislikPx @param {number} haritaYukseklikPx */
  constructor(haritaGenislikPx, haritaYukseklikPx) {
    this.haritaGenislikPx = haritaGenislikPx;
    this.haritaYukseklikPx = haritaYukseklikPx;
    this.x = 0;
    this.y = 0;
    this.gorunenX = 0; // Math.round(x); çizimde bu kullanılır
    this.gorunenY = 0;
  }

  /** Yeni bölüm için harita boyutunu ayarlar; konumu kırpar. */
  haritaAyarla(haritaGenislikPx, haritaYukseklikPx) {
    this.haritaGenislikPx = haritaGenislikPx;
    this.haritaYukseklikPx = haritaYukseklikPx;
    this._ata(kameraSinirla(this.x, this.y, haritaGenislikPx, haritaYukseklikPx));
  }

  /** Yumuşatmasız odaklanma. */
  odakla(merkez) {
    this._ata(kameraOdakla(merkez, this.haritaGenislikPx, this.haritaYukseklikPx));
  }

  /** Her güncelleme adımında bir kez çağrılır. */
  takipEt(merkez) {
    this._ata(kameraAdimla(this, merkez, this.haritaGenislikPx, this.haritaYukseklikPx));
  }

  _ata(k) {
    this.x = k.x;
    this.y = k.y;
    this.gorunenX = Math.round(k.x);
    this.gorunenY = Math.round(k.y);
  }

  /** Dünya x'ini ekran x'ine çevirir (tam sayı çıktı): Math.round(dunyaX) - gorunenX. */
  ekranX(dunyaX) {
    return Math.round(dunyaX) - this.gorunenX;
  }
  ekranY(dunyaY) {
    return Math.round(dunyaY) - this.gorunenY;
  }

  /** Ekranda görünen karo aralığı (taşan karolar dahil, harita içine kırpılmış, uçlar dahil). */
  gorunurKaroAraligi(haritaKaroGenislik, haritaKaroYukseklik) {
    const karo = EKRAN.KARO;
    return {
      kx0: Math.max(0, Math.floor(this.gorunenX / karo)),
      ky0: Math.max(0, Math.floor(this.gorunenY / karo)),
      kx1: Math.min(haritaKaroGenislik - 1, Math.floor((this.gorunenX + EKRAN.GENISLIK - 1) / karo)),
      ky1: Math.min(haritaKaroYukseklik - 1, Math.floor((this.gorunenY + EKRAN.YUKSEKLIK - 1) / karo)),
    };
  }
}
