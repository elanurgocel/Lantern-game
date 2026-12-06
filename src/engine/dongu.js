// src/engine/dongu.js
// Sabit zaman adımlı oyun döngüsü (biriktirici yöntemi).
// Adım hesabı saf fonksiyondur; OyunDongusu tarayıcı işlevlerini yalnızca baslat() içinde arar.

import { ZAMAN } from "../ayarlar.js";

const ADIM_TOLERANSI = 1e-9; // algoritmik kayan nokta toleransı (oyun değeri değil)
const MS_SANIYE = 1000; // birim dönüşümü: milisaniye -> saniye

/**
 * Saf adım hesabı.
 * @param {number} birikim  önceki karelerden kalan süre, saniye (0 <= birikim < ADIM)
 * @param {number} kareSuresi  bu karenin gerçek süresi, saniye; negatif/NaN 0 sayılır,
 *   ZAMAN.MAKS_KARE_SURESI'nden büyükse o değere kırpılır (spiral önleme)
 * @returns {{ birikim: number, adimSayisi: number, alfa: number }}
 *   adimSayisi: bu karede çalıştırılacak güncelleme sayısı; birikim: kalan süre; alfa: birikim / ADIM
 */
export function adimHesapla(birikim, kareSuresi) {
  let kare = Number.isFinite(kareSuresi) ? kareSuresi : 0;
  if (kare < 0) kare = 0;
  if (kare > ZAMAN.MAKS_KARE_SURESI) kare = ZAMAN.MAKS_KARE_SURESI;
  let toplam = (Number.isFinite(birikim) && birikim > 0 ? birikim : 0) + kare;
  const adimSayisi = Math.floor(toplam / ZAMAN.ADIM + ADIM_TOLERANSI);
  toplam -= adimSayisi * ZAMAN.ADIM;
  if (toplam < 0) toplam = 0;
  return { birikim: toplam, adimSayisi, alfa: toplam / ZAMAN.ADIM };
}

/** İki zaman damgası (milisaniye) arasındaki süre, saniye; negatif olamaz. */
export function kareSuresiHesapla(simdiMs, oncekiMs) {
  const fark = (simdiMs - oncekiMs) / MS_SANIYE;
  return Number.isFinite(fark) && fark > 0 ? fark : 0;
}

export class OyunDongusu {
  /**
   * @param {object} secenek
   * @param {(dt: number) => void} secenek.guncelle  her sabit adımda; dt = ZAMAN.ADIM
   * @param {(alfa: number) => void} secenek.ciz  karede bir kez
   * @param {() => void} [secenek.adimSonrasi]  her güncelleme adımından hemen sonra (girdi.adimSonu burada çağrılır)
   * @param {() => number} [secenek.zamanKaynagi]  milisaniye; varsayılan performance.now (baslat'ta aranır).
   *   YALNIZCA kareIsteyici geri çağrıyı zaman damgasız (undefined) çağırırsa kullanılır; requestAnimationFrame
   *   damga verdiği için tarayıcıda hiç çağrılmaz.
   * @param {(cb: (ms: number) => void) => unknown} [secenek.kareIsteyici]  varsayılan requestAnimationFrame
   * @param {(kimlik: unknown) => void} [secenek.kareIptal]  varsayılan cancelAnimationFrame
   * @param {(hata: unknown) => void} [secenek.hataIsleyici]  baslat() ile sürülen döngüde bir karede fırlayan istisna için;
   *   verilmezse console.error. Aynı iletiyle art arda gelen hatalar yalnızca ilk seferde bildirilir.
   */
  constructor(secenek) {
    this._guncelle = secenek.guncelle;
    this._ciz = secenek.ciz;
    this._adimSonrasi = secenek.adimSonrasi ?? null;
    this._zamanKaynagi = secenek.zamanKaynagi ?? null;
    this._kareIsteyici = secenek.kareIsteyici ?? null;
    this._kareIptal = secenek.kareIptal ?? null;
    this._hataIsleyici = secenek.hataIsleyici ?? null;
    this.birikim = 0;
    this.toplamAdim = 0;
    this._oncekiMs = null;
    this._kimlik = null;
    this._calisiyor = false;
    this._nesil = 0; // baslat() çağrı sayısı; eski rAF zincirini ayırt eder
    this._durdurSayisi = 0; // durdur() çağrı sayısı; adım içinden durdurmayı algılar
    this._sonHata = null;
  }

  get calisiyor() {
    return this._calisiyor;
  }

  /** Döngüyü başlatır. Tarayıcı işlevleri burada, çağrı anında aranır. */
  baslat() {
    if (this._calisiyor) return;
    this._calisiyor = true;
    this._oncekiMs = null;
    const nesil = ++this._nesil;
    const zaman = this._zamanKaynagi ?? (() => globalThis.performance.now());
    const iste = this._kareIsteyici ?? ((cb) => globalThis.requestAnimationFrame(cb));
    const surer = () => this._calisiyor && nesil === this._nesil;
    const dongu = (ms) => {
      if (!surer()) return;
      try {
        this.kare(ms ?? zaman());
        this._sonHata = null;
      } catch (hata) {
        this._hataBildir(hata);
      }
      // İstisna olsa da sonraki kare istenir: oyun donmaz.
      if (surer()) this._kimlik = iste(dongu);
    };
    this._kimlik = iste(dongu);
  }

  durdur() {
    this._calisiyor = false;
    this._durdurSayisi++;
    if (this._kimlik !== null) {
      const iptal = this._kareIptal ?? ((k) => globalThis.cancelAnimationFrame?.(k));
      iptal(this._kimlik);
      this._kimlik = null;
    }
    this._oncekiMs = null;
  }

  _hataBildir(hata) {
    const ileti = hata?.message ?? String(hata);
    if (ileti === this._sonHata) return;
    this._sonHata = ileti;
    if (this._hataIsleyici) this._hataIsleyici(hata);
    else globalThis.console?.error?.("oyun döngüsü karede hata verdi (döngü sürüyor)", hata);
  }

  /**
   * Tek kare: zaman damgasından süreyi hesaplar, adımları çalıştırır, bir kez çizer.
   * Doğrudan çağrılabilir (Node'da elle sürmek için). Güncelleme/çizim istisnası çağırana yayılır
   * (birikim ve toplamAdim tutarlı kalır); baslat() ile sürülen döngü bunu yakalar ve sürer.
   * Bir adımın içinden durdur() çağrılırsa kalan adımlar ve çizim atlanır.
   * @param {number} simdiMs
   * @returns {number} çalıştırılan güncelleme sayısı
   */
  kare(simdiMs) {
    const sure = this._oncekiMs === null ? 0 : kareSuresiHesapla(simdiMs, this._oncekiMs);
    this._oncekiMs = simdiMs;
    const sonuc = adimHesapla(this.birikim, sure);
    this.birikim = sonuc.birikim;
    const durdurBaslangic = this._durdurSayisi;
    let calisan = 0;
    for (let i = 0; i < sonuc.adimSayisi; i++) {
      this._guncelle(ZAMAN.ADIM);
      this.toplamAdim++;
      calisan++;
      if (this._adimSonrasi) this._adimSonrasi();
      if (this._durdurSayisi !== durdurBaslangic) return calisan;
    }
    this._ciz(sonuc.alfa);
    return calisan;
  }
}
