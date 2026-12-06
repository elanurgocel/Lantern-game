// src/game/oyun.js — oyun oturumu: durum makinesi, bölüm akışı, rekor (saf mantık; tarayıcı yok). Sözleşme 7.6.
import { GECIS, ZAMAN } from "../ayarlar.js";
import { OLAY } from "../engine/olaylar.js";
import { bolumler as VARSAYILAN_BOLUMLER } from "../levels/index.js";
import { enIyiSureOku, enIyiSureYaz, yeniRekorMu } from "../ui/kayit.js";
import { dunyaAdimla, dunyaOlustur, dunyaSonmeAdimla, dunyaSureSaniye, dunyaYenidenDogur } from "./dunya.js";
import { DURUM, durumGecisiGecerliMi } from "./durumlar.js";

const adima = (saniye) => Math.round(saniye * ZAMAN.ADIM_HZ);
const SONME_ADIMI = adima(GECIS.SONME_ANIMASYONU);
const ONAY_ADIMI = adima(GECIS.ONAY_BEKLEMESI);
const OYUN_SONU_ONAY_ADIMI = adima(GECIS.OYUN_SONU_ONAY_BEKLEMESI);
const topla = (dizi) => dizi.reduce((a, b) => a + b, 0);

export class OyunOturumu {
  /**
   * @param {{ olaylar: import("../engine/olaylar.js").OlayYayici, bolumler?: Array<{ad:string,harita:string[]}>,
   *           depo?: { getItem: Function, setItem: Function } }} parametre
   */
  constructor({ olaylar, bolumler = VARSAYILAN_BOLUMLER, depo } = {}) {
    this.olaylar = olaylar;
    this.bolumler = bolumler;
    this.depo = depo;
    this.durum = DURUM.BASLIK;
    this.durumAdimi = 0;
    this.bolumIndeks = 0;
    this.dunya = null;
    this.bolumSureleri = [];
    this.bolumOlumleri = [];
    this.bolumTamam = false; // mevcut dünya bitti mi (BOLUM_SONU / OYUN_SONU): süresi bolumSureleri'nde
    this.enIyiSure = enIyiSureOku(depo);
    this.yeniRekor = false;
  }

  /** Biten bölümlerin ölümleri + mevcut bölümün ölümleri (okuma yöntemi; sözleşmedeki `toplamOlum`). */
  get toplamOlum() {
    return this.toplamOlumSayisi();
  }

  toplamSure() {
    const mevcut = this.dunya && !this.bolumTamam ? dunyaSureSaniye(this.dunya) : 0;
    return topla(this.bolumSureleri) + mevcut;
  }

  toplamOlumSayisi() {
    const mevcut = this.dunya && !this.bolumTamam ? this.dunya.olumSayisi : 0;
    return topla(this.bolumOlumleri) + mevcut;
  }

  /** Sekme arka plana geçince main.js çağırır; DURAKLAT tuşuyla aynı etki. */
  duraklat() {
    if (this.durum !== DURUM.OYNANIYOR) return false;
    this.olaylar.yayimla(OLAY.DURAKLATILDI, {});
    this._gec(DURUM.DURAKLATMA);
    return true;
  }

  /** BİR sabit adım: durum makinesini ve dünyayı ilerletir. */
  guncelle(girdi) {
    this.durumAdimi++;
    if (girdi.eylemBasildi("SESI_KAPAT")) this.olaylar.yayimla(OLAY.SES_AC_KAPAT, {});
    const onay = girdi.eylemBasildi("ONAY");
    switch (this.durum) {
      case DURUM.BASLIK:
        if (onay) {
          this.olaylar.yayimla(OLAY.MENU_ONAY, {});
          this._yeniOyun();
        }
        break;
      case DURUM.OYNANIYOR:
        if (girdi.eylemBasildi("DURAKLAT")) this.duraklat();
        else this._oyunAdimi(girdi);
        break;
      case DURUM.DURAKLATMA:
        if (girdi.eylemBasildi("DURAKLAT")) {
          this.olaylar.yayimla(OLAY.DEVAM_EDILDI, {});
          this._gec(DURUM.OYNANIYOR);
        } else if (girdi.eylemBasildi("BASLIGA_DON")) {
          this._oturumuSifirla();
          this._gec(DURUM.BASLIK);
        }
        break;
      case DURUM.SONME:
        dunyaSonmeAdimla(this.dunya);
        if (this.durumAdimi >= SONME_ADIMI) this._gec(DURUM.OLUM);
        break;
      case DURUM.OLUM:
        if (onay && this.durumAdimi >= ONAY_ADIMI) {
          this.olaylar.yayimla(OLAY.MENU_ONAY, {});
          dunyaYenidenDogur(this.dunya);
          this._gec(DURUM.OYNANIYOR);
        }
        break;
      case DURUM.BOLUM_SONU:
        if (onay && this.durumAdimi >= ONAY_ADIMI) {
          this.olaylar.yayimla(OLAY.MENU_ONAY, {});
          this._bolumYukle(this.bolumIndeks + 1);
          this._gec(DURUM.OYNANIYOR);
        }
        break;
      case DURUM.OYUN_SONU:
        if (onay && this.durumAdimi >= OYUN_SONU_ONAY_ADIMI) {
          this.olaylar.yayimla(OLAY.MENU_ONAY, {});
          this._oturumuSifirla();
          this._gec(DURUM.BASLIK);
        }
        break;
      default:
    }
  }

  _oyunAdimi(girdi) {
    const sonuc = dunyaAdimla(this.dunya, girdi.oyuncuGirdisi());
    if (sonuc.sonme) this._gec(DURUM.SONME);
    else if (sonuc.bolumBitti) this._bolumBitir();
  }

  _gec(yeni) {
    const onceki = this.durum;
    if (!durumGecisiGecerliMi(onceki, yeni)) throw new Error(`Geçersiz durum geçişi: ${onceki} -> ${yeni}`);
    this.durum = yeni;
    this.durumAdimi = 0;
    this.olaylar.yayimla(OLAY.DURUM_DEGISTI, { onceki, yeni });
  }

  _oturumuSifirla() {
    this.bolumIndeks = 0;
    this.bolumSureleri = [];
    this.bolumOlumleri = [];
    this.bolumTamam = false;
    this.dunya = null;
  }

  _yeniOyun() {
    this._oturumuSifirla();
    this.yeniRekor = false;
    this.enIyiSure = enIyiSureOku(this.depo) ?? this.enIyiSure;
    this._bolumYukle(0);
    this._gec(DURUM.OYNANIYOR);
  }

  _bolumYukle(indeks) {
    this.bolumIndeks = indeks;
    this.bolumTamam = false;
    this.dunya = dunyaOlustur(this.bolumler[indeks], indeks, this.olaylar);
    this.olaylar.yayimla(OLAY.BOLUM_YUKLENDI, { bolumIndeks: indeks, ad: this.dunya.bolumAdi });
  }

  _bolumBitir() {
    const d = this.dunya;
    const sure = dunyaSureSaniye(d);
    const sonBolum = this.bolumIndeks >= this.bolumler.length - 1;
    this.bolumSureleri.push(sure);
    this.bolumOlumleri.push(d.olumSayisi);
    this.bolumTamam = true;
    this.olaylar.yayimla(OLAY.BOLUM_BITTI, {
      bolumIndeks: this.bolumIndeks,
      ad: d.bolumAdi,
      sure,
      kristal: d.kristalSayisi,
      toplamKristal: d.toplamKristal,
      olum: d.olumSayisi,
      sonBolum,
    });
    if (!sonBolum) {
      this._gec(DURUM.BOLUM_SONU);
      return;
    }
    const toplam = this.toplamSure();
    this.yeniRekor = yeniRekorMu(toplam, this.enIyiSure);
    if (this.yeniRekor) {
      enIyiSureYaz(toplam, this.depo);
      this.enIyiSure = toplam;
    }
    this._gec(DURUM.OYUN_SONU);
    this.olaylar.yayimla(OLAY.OYUN_BITTI, {
      toplamSure: toplam,
      toplamOlum: this.toplamOlumSayisi(),
      enIyiSure: this.enIyiSure,
      yeniRekor: this.yeniRekor,
    });
    if (this.yeniRekor) this.olaylar.yayimla(OLAY.YENI_REKOR, { sure: toplam });
  }
}
