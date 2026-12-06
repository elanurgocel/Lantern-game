// src/engine/olaylar.js
// Olay yayıcı ve olay adı sabitleri. Tarayıcıya bağımlı değildir.
// Sahibi: teknik-direktor. Sözleşme: docs/teknik-sozlesme.md, bölüm 8.

/** Tüm olay adları. Dize değerleri sözleşmededir; kodda bu sabitler kullanılır. */
export const OLAY = Object.freeze({
  KULLANICI_ETKILESIMI: "kullanici-etkilesimi",
  DURUM_DEGISTI: "durum-degisti",
  BOLUM_YUKLENDI: "bolum-yuklendi",
  OYUNCU_ZIPLADI: "oyuncu-ziplad",
  OYUNCU_INDI: "oyuncu-indi",
  OYUNCU_ADIM: "oyuncu-adim",
  KRISTAL_TOPLANDI: "kristal-toplandi",
  ISIK_AZ_UYARISI: "isik-az-uyarisi",
  OYUNCU_HASAR_ALDI: "oyuncu-hasar-aldi",
  OYUNCU_SONDU: "oyuncu-sondu",
  OYUNCU_YENIDEN_DOGDU: "oyuncu-yeniden-dogdu",
  KONTROL_NOKTASI_ETKIN: "kontrol-noktasi-etkin",
  KAPI_ACILDI: "kapi-acildi",
  KAPI_KAPALI_TEMAS: "kapi-kapali-temas",
  BOLUM_BITTI: "bolum-bitti",
  OYUN_BITTI: "oyun-bitti",
  YENI_REKOR: "yeni-rekor",
  DUSMAN_FARK_ETTI: "dusman-fark-etti",
  MENU_ONAY: "menu-onay",
  DURAKLATILDI: "duraklatildi",
  DEVAM_EDILDI: "devam-edildi",
  SES_AC_KAPAT: "ses-ac-kapat",
});

export class OlayYayici {
  /**
   * @param {{ hataIsleyici?: (hata: unknown, ad: string) => void }} [secenek]
   *   hataIsleyici verilmezse bir dinleyicinin hatası console.error ile bildirilir
   *   (console çağrı anında aranır); diğer dinleyiciler çalışmaya devam eder.
   */
  constructor(secenek = {}) {
    this._dinleyiciler = new Map(); // ad -> Array<{ fn, birKez }>
    this._hataIsleyici = secenek.hataIsleyici ?? null;
  }

  /** Dinleyici ekler. "*" adı her olayı dinler. Döndürdüğü işlev dinleyiciyi kaldırır. */
  dinle(ad, fn) {
    return this._ekle(ad, fn, false);
  }

  /** Yalnızca ilk olayda çağrılan dinleyici. */
  birKezDinle(ad, fn) {
    return this._ekle(ad, fn, true);
  }

  _ekle(ad, fn, birKez) {
    if (typeof fn !== "function") throw new TypeError("dinleyici bir işlev olmalı");
    if (!this._dinleyiciler.has(ad)) this._dinleyiciler.set(ad, []);
    const kayit = { fn, birKez, kullanildi: false };
    this._dinleyiciler.get(ad).push(kayit);
    return () => {
      const liste = this._dinleyiciler.get(ad);
      if (!liste) return;
      const i = liste.indexOf(kayit);
      if (i >= 0) liste.splice(i, 1);
    };
  }

  /** Verilen işlevle eklenmiş ilk dinleyiciyi kaldırır. */
  birak(ad, fn) {
    const liste = this._dinleyiciler.get(ad);
    if (!liste) return;
    const i = liste.findIndex((k) => k.fn === fn);
    if (i >= 0) liste.splice(i, 1);
  }

  /**
   * Olayı yayımlar: önce `ad` dinleyicileri, sonra "*" dinleyicileri, kayıt sırasıyla.
   * Her dinleyici (yuk, ad) ile çağrılır. Dönüş: çağrılan dinleyici sayısı.
   */
  yayimla(ad, yuk = {}) {
    let sayi = 0;
    const gruplar = ad === "*" ? [ad] : [ad, "*"];
    for (const grup of gruplar) {
      const liste = this._dinleyiciler.get(grup);
      if (!liste || liste.length === 0) continue;
      for (const kayit of [...liste]) {
        if (kayit.birKez) {
          // Anlık kopya kuralı: yayım sırasında kaldırılmış olsa bile bu yayımda çağrılır;
          // ama bir kez çalışır (yeniden yayımlamada ikinci kez çağrılmaz).
          if (kayit.kullanildi) continue;
          kayit.kullanildi = true;
          const i = liste.indexOf(kayit);
          if (i >= 0) liste.splice(i, 1);
        }
        sayi++;
        try {
          kayit.fn(yuk, ad);
        } catch (hata) {
          if (this._hataIsleyici) this._hataIsleyici(hata, ad);
          else globalThis.console?.error?.(`olay dinleyicisi hata verdi (${ad})`, hata);
        }
      }
    }
    return sayi;
  }

  dinleyiciSayisi(ad) {
    return this._dinleyiciler.get(ad)?.length ?? 0;
  }

  /** Ad verilirse o olayın, verilmezse tüm dinleyicileri kaldırır. */
  temizle(ad) {
    if (ad === undefined) this._dinleyiciler.clear();
    else this._dinleyiciler.delete(ad);
  }
}
