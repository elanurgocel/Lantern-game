// tests/yardimci/ortak.js
// Testlerin ortak yardımcıları. Dosya adı "test" ile başlamaz/bitmez (CLAUDE.md adlandırma kuralı).
//
// En önemli yardımcı `yukle(yol)`: bir modülü DİNAMİK içe aktarır. Modül henüz yoksa ya da içe aktarma
// hata verirse bütün test çalıştırıcısı çökmez; yalnızca o modülü kullanan testler anlaşılır bir mesajla
// başarısız olur. Mesaj öneki başarısızlığın türünü gösterir (tools/ozet.js bunu sınıflar):
//   MODUL_YOK:        dosya henüz yazılmamış (Faz 2'de beklenen)
//   IMPORT_HATASI:    dosya var ama içe aktarılamıyor (test edilebilirlik kuralı ihlali olabilir)
//   DISA_AKTARIM_YOK: dosya var ama sözleşmedeki ad dışa aktarılmıyor

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const KOK = fileURLToPath(new URL("../../", import.meta.url));

export async function yukle(goreli) {
  const tam = join(KOK, goreli);
  let modul = null;
  let hata = null;
  let durum = "tamam";
  if (!existsSync(tam)) {
    durum = "yok";
  } else {
    try {
      modul = await import(pathToFileURL(tam).href);
    } catch (e) {
      durum = "hatali";
      hata = e;
    }
  }
  return new Proxy(
    {},
    {
      get(_, ad) {
        if (ad === "__durum") return { durum, hata, modul };
        if (typeof ad === "symbol" || ad === "then") return undefined;
        if (durum === "yok") throw new Error(`MODUL_YOK: ${goreli} henüz yazılmamış ("${ad}" kullanılamadı)`);
        if (durum === "hatali")
          throw new Error(
            `IMPORT_HATASI: ${goreli} içe aktarılamadı: ${hata?.message} (modül düzeyinde tarayıcı nesnesi kullanılıyor olabilir: test edilebilirlik kuralı ihlali)`,
          );
        if (!(ad in modul)) throw new Error(`DISA_AKTARIM_YOK: ${goreli} "${ad}" dışa aktarmıyor (sözleşme 'bunu' bekliyor)`);
        return modul[ad];
      },
      has: (_, ad) => durum === "tamam" && ad in modul,
      ownKeys: () => (durum === "tamam" ? Reflect.ownKeys(modul) : []),
      getOwnPropertyDescriptor: (_, ad) =>
        durum === "tamam" && ad in modul ? { enumerable: true, configurable: true, value: modul[ad] } : undefined,
    },
  );
}

/** Modülün yüklenebilir olup olmadığını sınar (yoksa MODUL_YOK, bozuksa IMPORT_HATASI fırlatır). */
export function modulGerekli(M) {
  void M.__yok_olan_ad_yoklamasi__;
}

// ---------------------------------------------------------------------------
// Harita ve girdi yardımcıları
// ---------------------------------------------------------------------------

/** Elle KaroHaritasi (sözleşme 0.1). `duzenle(t)` iki boyutlu karakter dizisini değiştirir. */
export function haritaKur(g, y, duzenle) {
  const t = Array.from({ length: y }, (_, r) =>
    Array.from({ length: g }, (_, c) => (r === 0 || r === y - 1 || c === 0 || c === g - 1 ? "#" : ".")),
  );
  duzenle?.(t);
  return { genislik: g, yukseklik: y, satirlar: t.map((s) => s.join("")) };
}

/** t[r][c] = ch  (c0..c1, r0..r1 dahil) */
export function blok(t, c0, r0, c1, r1, ch) {
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) t[r][c] = ch;
}

/** İçi dolu açık oda: 40 × 30 karo; zemin üstü y = 464. */
export const ODA = { g: 40, y: 30, zeminUstu: 29 * 16 };
export function acikOda() {
  return haritaKur(ODA.g, ODA.y);
}

/**
 * Bölüm nesnesi üretir: her satır içerik satırı; sol/sağ '#' çerçeve eklenir, kısa satırlar '.' ile doldurulur,
 * üstte ve altta '#' satırı eklenir. İçerik satırı ky = 1, 2, ... olarak numaralanır (ky 0 üst çerçevedir).
 */
export function bolumYap(icSatirlar, ad = "deneme") {
  const g = Math.max(...icSatirlar.map((s) => s.length));
  const orta = icSatirlar.map((s) => "#" + s.padEnd(g, ".") + "#");
  const kenar = "#".repeat(g + 2);
  return { ad, harita: [kenar, ...orta, kenar] };
}

export function girdi(o = {}) {
  return {
    sol: false,
    sag: false,
    asagi: false,
    ziplaBasili: false,
    ziplaYeniBasildi: false,
    ziplaBirakildi: false,
    ...o,
  };
}
export const BOS = Object.freeze(girdi());
export const SAG = Object.freeze(girdi({ sag: true }));
export const SOL = Object.freeze(girdi({ sol: true }));
/** Zıplama: tuş basılı; `yeni` true ise bu adımda yeni basış. */
export const zipla = (yeni, ek = {}) => girdi({ ziplaBasili: true, ziplaYeniBasildi: !!yeni, ...ek });

// ---------------------------------------------------------------------------
// Sayısal yardımcılar
// ---------------------------------------------------------------------------

export function yakin(gercek, beklenen, tol, mesaj = "") {
  assert.ok(
    Number.isFinite(gercek) && Math.abs(gercek - beklenen) <= tol,
    `${mesaj} beklenen ${beklenen} ± ${tol}, gerçekleşen ${gercek}`.trim(),
  );
}

/** Tohumlu sahte rastgele sayı üreteci (mulberry32); testler deterministik kalır. */
export function rastgele(tohum) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Testin kendi, modülden bağımsız geometri denetimleri (sınanan koda güvenmemek için).
export function kutuKesisir(a, b) {
  return a.x < b.x + b.genislik && a.x + a.genislik > b.x && a.y < b.y + b.yukseklik && a.y + a.yukseklik > b.y;
}
export function karoCharKaya(harita, kx, ky) {
  if (kx < 0 || ky < 0 || kx >= harita.genislik || ky >= harita.yukseklik) return "#";
  return harita.satirlar[ky][kx];
}
/** Kutu herhangi bir '#' karosunun İÇİNDE mi (kenar teması kesişim değildir)? */
export function kutuKayaIcinde(harita, k, tol = 1e-9) {
  const kx0 = Math.floor((k.x + tol) / 16);
  const kx1 = Math.floor((k.x + k.genislik - tol) / 16);
  const ky0 = Math.floor((k.y + tol) / 16);
  const ky1 = Math.floor((k.y + k.yukseklik - tol) / 16);
  for (let ky = ky0; ky <= ky1; ky++) for (let kx = kx0; kx <= kx1; kx++) if (karoCharKaya(harita, kx, ky) === "#") return true;
  return false;
}

// ---------------------------------------------------------------------------
// Sahte nesneler
// ---------------------------------------------------------------------------

/** getItem/setItem'li sahte Depo. */
export function sahteDepo(baslangic = {}) {
  const veri = new Map(Object.entries(baslangic));
  return {
    veri,
    yazilanlar: [],
    getItem(k) {
      return veri.has(k) ? veri.get(k) : null;
    },
    setItem(k, d) {
      this.yazilanlar.push([k, d]);
      veri.set(k, String(d));
    },
  };
}
export function hataliDepo() {
  return {
    getItem() {
      throw new Error("depo okuma hatası");
    },
    setItem() {
      throw new Error("depo yazma hatası");
    },
  };
}

/** Her yöntemi kaydeden, her özelliği kabul eden sahte 2B bağlam. */
export function sahteCtx() {
  const cagrilar = [];
  const ozellikler = {};
  const ctx = new Proxy(
    {},
    {
      get(_, ad) {
        if (typeof ad === "symbol" || ad === "then") return undefined;
        if (ad in ozellikler) return ozellikler[ad];
        if (ad === "canvas") return { width: 320, height: 180 };
        return (...args) => {
          cagrilar.push({ ad, args });
          if (ad === "createImageData" || ad === "getImageData") {
            const g = typeof args[0] === "object" ? args[0].width : args[ad === "getImageData" ? 2 : 0];
            const y = typeof args[0] === "object" ? args[0].height : args[ad === "getImageData" ? 3 : 1];
            return { data: new Uint8ClampedArray(Math.max(1, g * y * 4)), width: g, height: y };
          }
          if (ad === "measureText") return { width: 0 };
          if (ad === "createLinearGradient" || ad === "createRadialGradient") return { addColorStop() {} };
          return undefined;
        };
      },
      set(_, ad, deger) {
        ozellikler[ad] = deger;
        return true;
      },
    },
  );
  return { ctx, cagrilar, ozellikler, say: (ad) => cagrilar.filter((c) => c.ad === ad).length };
}

/** SpriteOnbellegi / KaranlikKatmani için: her çağrıda yeni sahte tuval döndüren üretici. */
export function sahteTuvalUretici() {
  const uretici = (g, y) => {
    const { ctx, cagrilar } = sahteCtx();
    const tuval = { width: g, height: y, getContext: () => ctx, cagrilar };
    uretici.olusturulan.push(tuval);
    return tuval;
  };
  uretici.olusturulan = [];
  return uretici;
}

/** `globalThis.OffscreenCanvas`'i geçici olarak sahteyle değiştirir (varsayılanTuvalUretici testleri için). */
export function sahteOffscreenKur() {
  const onceki = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = class {
    constructor(g, y) {
      this.width = g;
      this.height = y;
      this._ctx = sahteCtx().ctx;
    }
    getContext() {
      return this._ctx;
    }
  };
  return () => {
    if (onceki === undefined) delete globalThis.OffscreenCanvas;
    else globalThis.OffscreenCanvas = onceki;
  };
}

const PARAM_ADLARI = new Set([
  "gain", "frequency", "detune", "Q", "pan", "delayTime", "threshold", "knee", "ratio", "attack", "release",
  "playbackRate", "offset", "positionX", "positionY", "positionZ",
]);

/**
 * Sahte AudioContext: çağrıları ve parametre yazımlarını kaydeder.
 * kayit.baslatilan / durdurulan: start()/stop() sayıları; kayit.gainYazimlari: gain parametresine yazılan değerler.
 */
export function sahteAudioContext({ durum = "running" } = {}) {
  const kayit = {
    olusturulan: [],
    baslatilan: 0,
    durdurulan: 0,
    baslatmaZamanlari: [],
    durdurmaZamanlari: [],
    gainYazimlari: [],
    tumYazimlar: [],
    resumeSayisi: 0,
    kapatmaSayisi: 0,
    simdi: 0,
    durum,
  };

  function param(ad) {
    const depo = { value: 0 };
    const yaz = (yontem, deger, zaman) => {
      const k = { param: ad, yontem, deger, zaman };
      kayit.tumYazimlar.push(k);
      if (ad === "gain") kayit.gainYazimlari.push(k);
      if (yontem === "value") depo.value = deger;
    };
    return new Proxy(function () {}, {
      get(_, p) {
        if (typeof p === "symbol" || p === "then") return undefined;
        if (p === "value") return depo.value;
        if (p === "defaultValue") return 0;
        return (v, t) => {
          if (p === "setValueCurveAtTime") yaz(p, Array.isArray(v) || ArrayBuffer.isView(v) ? v[0] : v, t);
          else if (p.startsWith("cancel")) return undefined;
          else yaz(p, v, t);
          return undefined;
        };
      },
      set(_, p, v) {
        if (p === "value") yaz("value", v, kayit.simdi);
        return true;
      },
    });
  }

  function dugum(tur, args = []) {
    const depo = {};
    if (tur === "createBuffer") {
      depo.numberOfChannels = args[0] ?? 1;
      depo.length = args[1] ?? 1;
      depo.sampleRate = args[2] ?? 44100;
      depo.duration = depo.length / depo.sampleRate;
    }
    const kendisi = new Proxy(function () {}, {
      get(_, p) {
        if (typeof p === "symbol" || p === "then") return undefined;
        if (p in depo) return depo[p];
        if (p === "start") return (t = 0) => { kayit.baslatilan++; kayit.baslatmaZamanlari.push(t); };
        if (p === "stop") return (t = 0) => { kayit.durdurulan++; kayit.durdurmaZamanlari.push(t); };
        if (p === "connect") return (x) => x;
        if (p === "disconnect") return () => undefined;
        if (p === "getChannelData") return () => (depo.__veri ??= new Float32Array(Math.max(1, depo.length ?? 1)));
        if (PARAM_ADLARI.has(p)) return (depo[p] = param(p));
        if (p === "addEventListener" || p === "removeEventListener") return () => undefined;
        return (...a) => dugum(String(p), a);
      },
      set(_, p, v) {
        depo[p] = v;
        return true;
      },
    });
    return kendisi;
  }

  const hedef = dugum("destination");
  const ctx = new Proxy(
    {},
    {
      get(_, p) {
        if (typeof p === "symbol" || p === "then") return undefined;
        if (p === "currentTime") return kayit.simdi;
        if (p === "sampleRate") return 44100;
        if (p === "state") return kayit.durum;
        if (p === "destination") return hedef;
        if (p === "resume")
          return () => {
            kayit.resumeSayisi++;
            kayit.durum = "running";
            return Promise.resolve();
          };
        if (p === "suspend") return () => Promise.resolve();
        if (p === "close")
          return () => {
            kayit.kapatmaSayisi++;
            return Promise.resolve();
          };
        if (typeof p === "string" && p.startsWith("create"))
          return (...a) => {
            kayit.olusturulan.push(p);
            return dugum(p, a);
          };
        return undefined;
      },
      set() {
        return true;
      },
    },
  );
  return { ctx, kayit };
}

/** Bir `OlayYayici`'ya "*" ile bağlanıp tüm olayları sırayla kaydeder. */
export function olayKaydet(olaylar) {
  const liste = [];
  olaylar.dinle("*", (yuk, ad) => liste.push({ ad, yuk }));
  liste.say = (ad) => liste.filter((o) => o.ad === ad).length;
  liste.bul = (ad) => liste.filter((o) => o.ad === ad);
  return liste;
}

/** Olay adı tablosu (sözleşme bölüm 8; birebir). */
export const OLAY_TABLOSU = {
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
};
