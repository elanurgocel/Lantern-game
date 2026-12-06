// src/engine/girdi.js
// Klavye girdisi: basılı / bu adımda yeni basıldı / bu adımda bırakıldı.
// "Adım" = 1/60 sn güncelleme. Kenar bayrakları adimSonu() çağrılana dek durur.
// Tuş kodları KeyboardEvent.code değerleridir; eşleme src/ayarlar.js KONTROL'den gelir.

import { KONTROL } from "../ayarlar.js";

export class Girdi {
  /** @param {Record<string, string[]>} [eslesme]  eylem adı -> tuş kodları; varsayılan KONTROL */
  constructor(eslesme = KONTROL) {
    this.eslesme = eslesme;
    this._basili = new Set();
    this._basildi = new Set();
    this._birakildi = new Set();
  }

  // --- Olay besleme (DOM'dan bağımsız; testler doğrudan çağırabilir) ---

  /** Tuş aşağı. Zaten basılıysa (klavye tekrarı) yeni basış sayılmaz. */
  tusIndi(kod) {
    if (this._basili.has(kod)) return;
    this._basili.add(kod);
    this._basildi.add(kod);
  }

  /** Tuş yukarı. Basılı değilse etkisizdir. */
  tusKalktu(kod) {
    if (!this._basili.has(kod)) return;
    this._basili.delete(kod);
    this._birakildi.add(kod);
  }

  /** Tüm basılı tuşları bırakılmış sayar (pencere odağı kaybolunca). */
  hepsiniBirak() {
    for (const kod of [...this._basili]) this.tusKalktu(kod);
  }

  /** Adım bitince çağrılır: basildi ve birakildi bayraklarını siler. */
  adimSonu() {
    this._basildi.clear();
    this._birakildi.clear();
  }

  // --- Tuş sorguları ---
  tusBasili(kod) {
    return this._basili.has(kod);
  }
  tusBasildi(kod) {
    return this._basildi.has(kod);
  }
  tusBirakildi(kod) {
    return this._birakildi.has(kod);
  }

  // --- Eylem sorguları (eylem adı: "SOL", "SAG", "ZIPLA", "ASAGI", "DURAKLAT", "ONAY", "BASLIGA_DON", "SESI_KAPAT") ---
  _kodlar(eylem) {
    return this.eslesme[eylem] ?? [];
  }
  /** Eylemin tuşlarından en az biri basılıysa true. */
  eylemBasili(eylem) {
    return this._kodlar(eylem).some((k) => this._basili.has(k));
  }
  /** Bu adımda eylemin tuşlarından biri yeni basıldıysa true. */
  eylemBasildi(eylem) {
    return this._kodlar(eylem).some((k) => this._basildi.has(k));
  }
  /** Bu adımda eylemin bir tuşu bırakıldıysa true. */
  eylemBirakildi(eylem) {
    return this._kodlar(eylem).some((k) => this._birakildi.has(k));
  }

  /** Yatay yön: sağ - sol; ikisi birden basılıysa 0. -1, 0 ya da 1. */
  yatayYon() {
    return (this.eylemBasili("SAG") ? 1 : 0) - (this.eylemBasili("SOL") ? 1 : 0);
  }

  /**
   * Oyuncu güncellemesine verilen soyut girdi nesnesi (sözleşme bölüm 5.2).
   * @returns {{ sol: boolean, sag: boolean, asagi: boolean,
   *   ziplaBasili: boolean, ziplaYeniBasildi: boolean, ziplaBirakildi: boolean }}
   */
  oyuncuGirdisi() {
    return {
      sol: this.eylemBasili("SOL"),
      sag: this.eylemBasili("SAG"),
      asagi: this.eylemBasili("ASAGI"),
      ziplaBasili: this.eylemBasili("ZIPLA"),
      ziplaYeniBasildi: this.eylemBasildi("ZIPLA"),
      ziplaBirakildi: this.eylemBirakildi("ZIPLA"),
    };
  }

  /**
   * DOM dinleyicilerini bağlar (keydown, keyup, blur, pointerdown, pointerup). Yalnızca çağrılınca
   * hedefe dokunur; modül yüklenirken hiçbir şey yapılmaz.
   * @param {{ addEventListener: Function, removeEventListener: Function }} hedef  genellikle window
   * @param {{ ilkEtkilesim?: () => void, etkilesim?: () => void }} [secenek]
   *   ilkEtkilesim: ilk kullanıcı jestinde (keydown/pointerdown/pointerup) bir kez çağrılır.
   *   etkilesim: HER kullanıcı jestinde çağrılır (keydown [klavye tekrarı hariç], pointerdown, pointerup); çok sık
   *   çağrıldığı için ucuz olmalıdır (ör. olay yayımlamak). Ses etkinleştirme için bu kullanılır.
   * @returns {() => void} dinleyicileri kaldıran işlev
   */
  olayBagla(hedef, secenek = {}) {
    const oyunTuslari = new Set(Object.values(this.eslesme).flat());
    let ilkYapildi = false;
    const jest = () => {
      if (!ilkYapildi) {
        ilkYapildi = true;
        if (secenek.ilkEtkilesim) secenek.ilkEtkilesim();
      }
      if (secenek.etkilesim) secenek.etkilesim();
    };
    const asagi = (e) => {
      // Ctrl/Meta/Alt kombinasyonları (Ctrl+S, Alt+Sol vb.) tarayıcıya bırakılır.
      const birlesim = e.ctrlKey || e.metaKey || e.altKey;
      if (oyunTuslari.has(e.code) && !birlesim && e.preventDefault) e.preventDefault();
      this.tusIndi(e.code);
      if (!e.repeat) jest();
    };
    const yukari = (e) => {
      this.tusKalktu(e.code);
    };
    const odak = () => this.hepsiniBirak();
    hedef.addEventListener("keydown", asagi);
    hedef.addEventListener("keyup", yukari);
    hedef.addEventListener("blur", odak);
    hedef.addEventListener("pointerdown", jest);
    hedef.addEventListener("pointerup", jest);
    return () => {
      hedef.removeEventListener("keydown", asagi);
      hedef.removeEventListener("keyup", yukari);
      hedef.removeEventListener("blur", odak);
      hedef.removeEventListener("pointerdown", jest);
      hedef.removeEventListener("pointerup", jest);
    };
  }
}
