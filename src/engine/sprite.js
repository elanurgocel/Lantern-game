// src/engine/sprite.js
// Sprite çizimi: { palet, kareler } verisini bir kez ara tuvale (offscreen canvas) çizip önbelleğe alır.
// Tuvali üreten işlev enjekte edilebilir; varsayılan işlev tarayıcıyı yalnızca çağrılınca arar.

/** Saydam piksel karakteri. */
export const SAYDAM = ".";

/**
 * Sprite verisini denetler (saf).
 * @returns {{ gecerli: boolean, hatalar: string[], genislik: number, yukseklik: number, kareSayisi: number }}
 */
export function spriteDogrula(sprite) {
  const hatalar = [];
  let genislik = 0;
  let yukseklik = 0;
  const paletGecerli = sprite && typeof sprite.palet === "object" && sprite.palet !== null;
  if (!paletGecerli) hatalar.push("palet nesnesi yok");
  const kareler = sprite?.kareler;
  if (!Array.isArray(kareler) || kareler.length === 0) {
    hatalar.push("kareler boş ya da dizi değil");
    return { gecerli: false, hatalar, genislik, yukseklik, kareSayisi: 0 };
  }
  if (paletGecerli) {
    for (const [anahtar, renk] of Object.entries(sprite.palet)) {
      if (anahtar.length !== 1 || anahtar === SAYDAM) hatalar.push(`palet anahtarı "${anahtar}" tek karakter olmalı ve "." olmamalı`);
      if (typeof renk !== "string" || !/^#[0-9a-fA-F]{3,8}$/.test(renk)) hatalar.push(`"${anahtar}" rengi geçersiz: ${renk}`);
    }
  }
  kareler.forEach((kare, k) => {
    if (!Array.isArray(kare) || kare.length === 0) {
      hatalar.push(`${k}. kare satır dizisi değil`);
      return;
    }
    const g = String(kare[0]).length;
    if (k === 0) {
      genislik = g;
      yukseklik = kare.length;
    }
    if (kare.length !== yukseklik) hatalar.push(`${k}. karenin yüksekliği (${kare.length}) ilk kareyle (${yukseklik}) aynı değil`);
    kare.forEach((satir, y) => {
      const s = String(satir);
      if (s.length !== genislik) hatalar.push(`${k}. kare, ${y}. satır uzunluğu ${s.length}, beklenen ${genislik}`);
      for (const c of s) {
        if (c !== SAYDAM && paletGecerli && !(c in sprite.palet)) hatalar.push(`${k}. kare, ${y}. satır: palette olmayan "${c}"`);
      }
    });
  });
  return { gecerli: hatalar.length === 0, hatalar, genislik, yukseklik, kareSayisi: kareler.length };
}

/**
 * Bir karenin saydam olmayan piksellerini döndürür (saf).
 * @param {object} sprite
 * @param {number} [kareIndeksi=0]
 * @param {Record<string,string>|null} [renkler]  palet anahtarı -> renk geçersiz kılma
 * @returns {Array<{ x: number, y: number, renk: string }>}
 */
export function spritePikselleri(sprite, kareIndeksi = 0, renkler = null) {
  const kare = sprite.kareler[kareIndeksi];
  if (!kare) throw new RangeError(`kare yok: ${kareIndeksi}`);
  const cikti = [];
  kare.forEach((satir, y) => {
    [...String(satir)].forEach((c, x) => {
      if (c === SAYDAM) return;
      const renk = renkler?.[c] ?? sprite.palet[c];
      if (renk !== undefined) cikti.push({ x, y, renk });
    });
  });
  return cikti;
}

/** Animasyon kare indeksi (saf). kareSuresi <= 0 ya da tek kare ise 0. zaman saniye. */
export function kareIndeksi(zaman, kareSayisi, kareSuresi) {
  if (!(kareSayisi > 1) || !(kareSuresi > 0)) return 0;
  const n = Math.floor(zaman / kareSuresi);
  return ((n % kareSayisi) + kareSayisi) % kareSayisi;
}

/**
 * Varsayılan ara tuval üretici: OffscreenCanvas varsa ve 2d bağlamı verirse onu, yoksa belgede bir canvas üretir.
 * Çağrılınca tarayıcıyı arar.
 */
export function varsayilanTuvalUretici(genislik, yukseklik) {
  if (typeof globalThis.OffscreenCanvas === "function") {
    const aday = new globalThis.OffscreenCanvas(genislik, yukseklik);
    if (aday.getContext("2d")) return aday; // null ise (eski/kısıtlı tarayıcı) createElement yoluna düşülür
  }
  const tuval = globalThis.document.createElement("canvas");
  tuval.width = genislik;
  tuval.height = yukseklik;
  return tuval;
}

export class SpriteOnbellegi {
  /** @param {(genislik: number, yukseklik: number) => { getContext: Function }} [tuvalUretici] */
  constructor(tuvalUretici = varsayilanTuvalUretici) {
    this._uretici = tuvalUretici;
    this._harita = new WeakMap(); // sprite -> Map<anahtar, tuval>
    this.olusturmaSayisi = 0; // kaç ara tuval üretildi (önbellek denetimi için; temizle() sıfırlar)
    this._renkAnahtarlari = new WeakMap(); // renkler nesnesi -> JSON metni (her çağrıda stringify yapılmasın)
  }

  _renkAnahtari(renkler) {
    if (!renkler) return "";
    let a = this._renkAnahtarlari.get(renkler);
    if (a === undefined) {
      a = JSON.stringify(renkler);
      this._renkAnahtarlari.set(renkler, a);
    }
    return a;
  }

  /**
   * Sprite karesinin ara tuvalini döndürür; ilk istekte çizilir, sonra önbellekten gelir.
   * @param {object} sprite
   * @param {number} [kareIndeksi=0]
   * @param {{ ayna?: boolean, renkler?: Record<string,string> }} [secenek]
   *   ayna: yatay çevrilmiş çizim (soldaki yüz yönü); renkler: palet geçersiz kılma
   */
  kare(sprite, kareIndeksi = 0, secenek = {}) {
    const ayna = secenek.ayna === true;
    const renkler = secenek.renkler ?? null;
    const anahtar = `${kareIndeksi}|${ayna ? 1 : 0}|${this._renkAnahtari(renkler)}`;
    let altHarita = this._harita.get(sprite);
    if (!altHarita) {
      altHarita = new Map();
      this._harita.set(sprite, altHarita);
    }
    let tuval = altHarita.get(anahtar);
    if (tuval) return tuval;
    const bilgi = spriteDogrula(sprite);
    if (!bilgi.gecerli) throw new Error(`geçersiz sprite: ${bilgi.hatalar[0]}`);
    tuval = this._uretici(bilgi.genislik, bilgi.yukseklik);
    const c = tuval.getContext("2d");
    for (const { x, y, renk } of spritePikselleri(sprite, kareIndeksi, renkler)) {
      c.fillStyle = renk;
      c.fillRect(ayna ? bilgi.genislik - 1 - x : x, y, 1, 1);
    }
    this.olusturmaSayisi++;
    altHarita.set(anahtar, tuval);
    return tuval;
  }

  /** Önbelleği boşaltır (WeakMap yeniden başlar) ve olusturmaSayisi'ni sıfırlar. */
  temizle() {
    this._harita = new WeakMap();
    this._renkAnahtarlari = new WeakMap();
    this.olusturmaSayisi = 0;
  }
}

let ortakOnbellek = null;

/** Paylaşılan varsayılan önbellek; ilk çağrıda tembel oluşturulur. */
export function ortakSpriteOnbellegi() {
  if (!ortakOnbellek) ortakOnbellek = new SpriteOnbellegi();
  return ortakOnbellek;
}

/**
 * Sprite karesini ctx'e çizer: ara tuvali bir kez üretir, sonra ctx.drawImage ile basar.
 * Konum tam sayıya yuvarlanır. Yalnızca verilen ctx'e dokunur.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} sprite  { palet, kareler }
 * @param {number} kareIndeksi
 * @param {number} x  ekran x (sol üst), piksel
 * @param {number} y  ekran y (sol üst), piksel
 * @param {{ ayna?: boolean, renkler?: Record<string,string>, onbellek?: SpriteOnbellegi }} [secenek]
 */
export function spriteCiz(ctx, sprite, kareIndeksi, x, y, secenek = {}) {
  const onbellek = secenek.onbellek ?? ortakSpriteOnbellegi();
  const tuval = onbellek.kare(sprite, kareIndeksi, secenek);
  ctx.drawImage(tuval, Math.round(x), Math.round(y));
}
