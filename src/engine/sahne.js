// src/engine/sahne.js
// Sahne yöneticisi: kayıtlı sahneler arasında geçiş (isteğe bağlı kararma ile).
// Sahne arayüzü: { enter(veri?), exit(), update(dt), draw(ctx) }.

import { EKRAN, GECIS, PALET, ZAMAN } from "../ayarlar.js";

const EN_AZ_GECIS_ADIMI = 2; // kararma ve açılma yarılarının her biri en az 1 adım (yapısal)
const IKI_YARI = 2; // geçiş iki yarıya bölünür: kararma + açılma

export class SahneYoneticisi {
  constructor() {
    this._sahneler = new Map();
    this._aktifAd = null;
    this._gecis = null; // { faz: "kararma"|"acilma", adim, hedef, veri }
  }

  /** Sahneyi ada bağlar. enter/exit/update/draw işlevlerinden biri eksikse hata fırlatır. */
  kaydet(ad, sahne) {
    for (const yontem of ["enter", "exit", "update", "draw"]) {
      if (typeof sahne?.[yontem] !== "function") throw new TypeError(`sahne "${ad}" için ${yontem}() yok`);
    }
    this._sahneler.set(ad, sahne);
  }

  get aktifAd() {
    return this._aktifAd;
  }
  get aktif() {
    return this._aktifAd === null ? null : this._sahneler.get(this._aktifAd);
  }
  get gecisDevamEdiyor() {
    return this._gecis !== null;
  }

  /**
   * Sahneye geçer. aninda=true: hemen exit() sonra enter(veri). Aksi hâlde GECIS.KARARMA_SURESI
   * boyunca kararır (ilk yarı: eski sahne güncellenir, ekran kararır; ortada exit/enter; ikinci yarı: açılır).
   * Geçiş sürerken yeni gec() çağrısı yok sayılır.
   * @returns {boolean} istek kabul edildi mi
   */
  gec(ad, veri, secenek = {}) {
    if (!this._sahneler.has(ad)) throw new Error(`kayıtsız sahne: ${ad}`);
    if (this._gecis) return false;
    if (secenek.aninda || this._aktifAd === null) {
      this._degistir(ad, veri);
      return true;
    }
    this._gecis = { faz: "kararma", adim: 0, hedef: ad, veri };
    return true;
  }

  _degistir(ad, veri) {
    if (this._aktifAd !== null) this._sahneler.get(this._aktifAd).exit();
    this._aktifAd = ad;
    this._sahneler.get(ad).enter(veri);
  }

  /** Kararma (ilk yarı) ve açılma (ikinci yarı) adım sayıları; toplamları round(KARARMA_SURESI * ADIM_HZ), en az EN_AZ_GECIS_ADIMI. */
  _yarimAdimlar() {
    const toplam = Math.max(EN_AZ_GECIS_ADIMI, Math.round(GECIS.KARARMA_SURESI * ZAMAN.ADIM_HZ));
    const kararma = Math.ceil(toplam / IKI_YARI);
    return { kararma, acilma: toplam - kararma };
  }

  /** Geçiş durumuna göre kararma oranı, 0 (açık) – 1 (tam karanlık). */
  kararmaOrani() {
    if (!this._gecis) return 0;
    const y = this._yarimAdimlar();
    if (this._gecis.faz === "kararma") return Math.min(1, this._gecis.adim / y.kararma);
    return 1 - Math.min(1, this._gecis.adim / y.acilma);
  }

  /** Geçiş adım sayacıyla ilerler (dt her zaman ZAMAN.ADIM'dır; süre değil adım sayılır). */
  update(dt) {
    this.aktif?.update(dt);
    const g = this._gecis;
    if (!g) return;
    g.adim++;
    const y = this._yarimAdimlar();
    if (g.faz === "kararma" && g.adim >= y.kararma) {
      try {
        this._degistir(g.hedef, g.veri);
      } catch (hata) {
        this._gecis = null; // enter() fırlatsa da geçiş takılı kalmaz
        throw hata;
      }
      g.faz = "acilma";
      g.adim = 0;
    } else if (g.faz === "acilma" && g.adim >= y.acilma) {
      this._gecis = null;
    }
  }

  draw(ctx) {
    this.aktif?.draw(ctx);
    const oran = this.kararmaOrani();
    if (oran > 0) {
      ctx.save();
      ctx.globalAlpha = oran;
      ctx.fillStyle = PALET.ZIFIRI;
      ctx.fillRect(0, 0, EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
      ctx.restore();
    }
  }
}
