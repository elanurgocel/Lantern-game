// src/engine/girdi.js
// Klavye girdisi: basılı / bu adımda yeni basıldı / bu adımda bırakıldı.
// "Adım" = 1/60 sn güncelleme. Kenar bayrakları adimSonu() çağrılana dek durur.
// Tuş kodları KeyboardEvent.code değerleridir; eşleme src/ayarlar.js KONTROL'den gelir.

import { KONTROL, DOKUNMATIK } from "../ayarlar.js";

/** Dokunmatik düğme adı -> taklit ettiği klavye kodu (sözleşme 2.3.1). */
export const DUGME_KODLARI = Object.freeze({
  sol: "ArrowLeft",
  sag: "ArrowRight",
  asagi: "ArrowDown",
  zipla: "Space",
  duraklat: "Escape",
  baslik: "KeyQ",
  ses: "KeyM",
});

/** Hiçbir düğmeye denk gelmeyen dokunuşun taklit ettiği kod. */
export const BOS_DOKUNUS_KODU = "Enter";

/**
 * İstemci (CSS piksel) koordinatını iç çözünürlük koordinatına çevirir (saf).
 * @param {number} clientX
 * @param {number} clientY
 * @param {{ left: number, top: number, width: number, height: number }} rect  tuval.getBoundingClientRect()
 * @param {number} icGenislik  ör. 320
 * @param {number} icYukseklik  ör. 180
 * @returns {{ x: number, y: number }}  rect boyutu 0 ise {x:-1, y:-1} (hiçbir düğmeye denk gelmez)
 */
export function istemcidenIce(clientX, clientY, rect, icGenislik, icYukseklik) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return { x: -1, y: -1 };
  return {
    x: ((clientX - rect.left) * icGenislik) / rect.width,
    y: ((clientY - rect.top) * icYukseklik) / rect.height,
  };
}

/**
 * İç koordinattaki noktanın hangi düğmede olduğunu bulur (saf). Sınır: x >= x0 ve x < x0+genislik
 * (y için aynı). Üst üste binen düğmelerde nesnedeki ilk sıradaki kazanır.
 * @param {number} x
 * @param {number} y
 * @param {Record<string, {x:number,y:number,genislik:number,yukseklik:number}>} dugmeler
 * @returns {string | null}  düğme adı ("sol"...) ya da hiçbirinde değilse null
 */
export function dugmeBul(x, y, dugmeler) {
  for (const ad of Object.keys(dugmeler ?? {})) {
    const d = dugmeler[ad];
    if (x >= d.x && x < d.x + d.genislik && y >= d.y && y < d.y + d.yukseklik) return ad;
  }
  return null;
}

export class Girdi {
  /** @param {Record<string, string[]>} [eslesme]  eylem adı -> tuş kodları; varsayılan KONTROL */
  constructor(eslesme = KONTROL) {
    this.eslesme = eslesme;
    this._basili = new Set(); // türetilmiş: klavye VEYA en az bir sanal basış
    this._klavye = new Set(); // gerçek klavyenin basılı tuttuğu kodlar
    this._sanal = new Map(); // kod -> o kodu basılı tutan parmak sayısı
    this._parmaklar = new Map(); // pointerId -> { ad: string|null, kod: string }
    this._dokunmatik = false;
    this._basildi = new Set();
    this._birakildi = new Set();
  }

  // --- Olay besleme (DOM'dan bağımsız; testler doğrudan çağırabilir) ---

  /** Tuş aşağı. Zaten basılıysa (klavye tekrarı) yeni basış sayılmaz. */
  tusIndi(kod) {
    this._klavye.add(kod);
    this._esitle(kod);
  }

  /** Tuş yukarı. Basılı değilse etkisizdir. Sanal (dokunmatik) basış sürüyorsa kod basılı kalır. */
  tusKalktu(kod) {
    this._klavye.delete(kod);
    this._esitle(kod);
  }

  /** Basılı durumunu kaynaklardan (klavye, sanal sayaç) türetir; kenar bayraklarını yalnızca geçişte koyar. */
  _esitle(kod) {
    const olmali = this._klavye.has(kod) || (this._sanal.get(kod) ?? 0) > 0;
    const var_ = this._basili.has(kod);
    if (olmali && !var_) {
      this._basili.add(kod);
      this._basildi.add(kod);
    } else if (!olmali && var_) {
      this._basili.delete(kod);
      this._birakildi.add(kod);
    }
  }

  /** Tüm basılı tuşları ve parmakları bırakılmış sayar (pencere odağı kaybolunca). */
  hepsiniBirak() {
    for (const kod of [...this._klavye]) this._klavye.delete(kod);
    this._sanal.clear();
    this._parmaklar.clear();
    for (const kod of [...this._basili]) this._esitle(kod);
  }

  // --- Dokunmatik (DOM'dan bağımsız; koordinatlar iç çözünürlükte) ---

  _sanalBas(kod) {
    this._sanal.set(kod, (this._sanal.get(kod) ?? 0) + 1);
    this._esitle(kod);
  }
  _sanalBirak(kod) {
    const n = (this._sanal.get(kod) ?? 0) - 1;
    if (n > 0) this._sanal.set(kod, n);
    else this._sanal.delete(kod);
    this._esitle(kod);
  }

  /**
   * Bir parmak indi. Düğmedeyse düğmenin kodu, değilse "Enter" sanal olarak basılır.
   * Aynı pointerId zaten izleniyorsa önce bırakılır.
   * @param {number|string} id  pointerId
   * @param {number} x  iç koordinat
   * @param {number} y
   * @param {Record<string, object>} [dugmeler]  varsayılan DOKUNMATIK.DUGMELER
   */
  parmakIndi(id, x, y, dugmeler = DOKUNMATIK.DUGMELER) {
    this.parmakKalktu(id);
    this._dokunmatik = true;
    const ad = dugmeBul(x, y, dugmeler);
    const kod = ad === null ? BOS_DOKUNUS_KODU : DUGME_KODLARI[ad];
    this._parmaklar.set(id, { ad, kod });
    this._sanalBas(kod);
  }

  /**
   * Parmak kaydı. Düğmeyle başlayan parmak bölge değiştirirse eski kod bırakılır, yenisi basılır
   * (düğme dışına çıkarsa yalnızca bırakılır, Enter ÜRETMEZ). Enter parmağı (düğme dışında inen)
   * kaydırılınca hiçbir şey değişmez. İzlenmeyen id yok sayılır.
   */
  parmakHareket(id, x, y, dugmeler = DOKUNMATIK.DUGMELER) {
    const p = this._parmaklar.get(id);
    if (!p || p.ad === undefined) return;
    if (p.kod === BOS_DOKUNUS_KODU && p.ad === null) return; // Enter parmağı
    const yeni = dugmeBul(x, y, dugmeler);
    if (yeni === p.ad) return;
    if (p.kod !== null) this._sanalBirak(p.kod);
    p.ad = yeni;
    p.kod = yeni === null ? null : DUGME_KODLARI[yeni];
    if (p.kod !== null) this._sanalBas(p.kod);
  }

  /** Parmak kalktı ya da iptal edildi: tuttuğu kod bırakılır. İzlenmeyen id yok sayılır. */
  parmakKalktu(id) {
    const p = this._parmaklar.get(id);
    if (!p) return;
    this._parmaklar.delete(id);
    if (p.kod !== null) this._sanalBirak(p.kod);
  }

  /** İlk touch pointerdown'dan beri true (fare etkinleştirmez). */
  dokunmatikEtkin() {
    return this._dokunmatik;
  }

  /** Şu an parmakla basılı düğme adları ("sol", "zipla"...). Düğme dışı (Enter) parmaklar dahil değildir. Yeni Set döner. */
  basiliDugmeler() {
    const k = new Set();
    for (const p of this._parmaklar.values()) if (p.ad) k.add(p.ad);
    return k;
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
   * @param {{ ilkEtkilesim?: () => void, etkilesim?: () => void,
   *   tuval?: { getBoundingClientRect: Function }, icGenislik?: number, icYukseklik?: number,
   *   dugmeler?: object }} [secenek]
   *   tuval verilirse dokunmatik (pointerType "touch") düğmeleri etkinleşir; yoksa yalnızca ses kilidi jesti.
   *   icGenislik/icYukseklik verilmezse tuval.width/height (iç çözünürlük) kullanılır.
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
    const dugmeler = secenek.dugmeler ?? DOKUNMATIK.DUGMELER;
    const nokta = (e) => {
      const t = secenek.tuval;
      const gen = secenek.icGenislik ?? t.width;
      const yuk = secenek.icYukseklik ?? t.height;
      return istemcidenIce(e.clientX, e.clientY, t.getBoundingClientRect(), gen, yuk);
    };
    const dokunuyor = (e) => !!secenek.tuval && e.pointerType === "touch";
    const pAsagi = (e) => {
      if (dokunuyor(e)) {
        if (e.preventDefault) e.preventDefault();
        const n = nokta(e);
        this.parmakIndi(e.pointerId, n.x, n.y, dugmeler);
      }
      jest();
    };
    const pHareket = (e) => {
      if (!dokunuyor(e)) return;
      if (e.preventDefault) e.preventDefault();
      const n = nokta(e);
      this.parmakHareket(e.pointerId, n.x, n.y, dugmeler);
    };
    const pYukari = (e) => {
      if (dokunuyor(e)) {
        if (e.preventDefault) e.preventDefault();
        this.parmakKalktu(e.pointerId);
      }
      jest();
    };
    const pIptal = (e) => {
      if (dokunuyor(e)) this.parmakKalktu(e.pointerId);
    };
    const dokunKaydirma = (e) => {
      if (secenek.tuval && e.cancelable !== false && e.preventDefault) e.preventDefault();
    };
    const pasifDegil = { passive: false };
    hedef.addEventListener("keydown", asagi);
    hedef.addEventListener("keyup", yukari);
    hedef.addEventListener("blur", odak);
    hedef.addEventListener("pointerdown", pAsagi);
    hedef.addEventListener("pointermove", pHareket);
    hedef.addEventListener("pointerup", pYukari);
    hedef.addEventListener("pointercancel", pIptal);
    hedef.addEventListener("touchstart", dokunKaydirma, pasifDegil);
    hedef.addEventListener("touchmove", dokunKaydirma, pasifDegil);
    return () => {
      hedef.removeEventListener("keydown", asagi);
      hedef.removeEventListener("keyup", yukari);
      hedef.removeEventListener("blur", odak);
      hedef.removeEventListener("pointerdown", pAsagi);
      hedef.removeEventListener("pointermove", pHareket);
      hedef.removeEventListener("pointerup", pYukari);
      hedef.removeEventListener("pointercancel", pIptal);
      hedef.removeEventListener("touchstart", dokunKaydirma, pasifDegil);
      hedef.removeEventListener("touchmove", dokunKaydirma, pasifDegil);
    };
  }
}
