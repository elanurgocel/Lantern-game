// src/game/dunya.js — dünya durumu ve adım mantığı (saf; çizim yok). Sözleşme 7.1.
import { BOLUMLER, CAN, ISIK, SES, ZAMAN } from "../ayarlar.js";
import { haritaAyristir } from "../engine/harita.js";
import { OLAY } from "../engine/olaylar.js";
import {
  dokunulmazlikBaslat,
  oyuncuGuncelle,
  oyuncuIsikNoktasi,
  oyuncuOlustur,
  oyuncuYerlestir,
} from "../player/oyuncu.js";
import { dusmanlariOlustur } from "./enemies/index.js";
import { hasarUygula } from "./hasar.js";
import { dusukIsikMi, isikAzalt, isikYaricapi } from "./isik.js";
import { kapiyiDenetle, kontrolNoktalariniDenetle, kristalleriTopla, sivriKayalariDenetle } from "./nesneler.js";

const adima = (saniye) => Math.round(saniye * ZAMAN.ADIM_HZ);
const SIFIR = 0;
const BIR = 1;

/**
 * Bölümden yeni bir dünya kurar. Olay yayımlamaz. Geçersiz bölüm için haritaAyristir Error fırlatır.
 * @param {{ ad: string, harita: string[] }} bolum
 * @param {number} bolumIndeks
 * @param {import("../engine/olaylar.js").OlayYayici} olaylar
 * @param {{ gerekliKristal?: number }} [secenek]
 */
export function dunyaOlustur(bolum, bolumIndeks, olaylar, secenek = {}) {
  const a = haritaAyristir(bolum);
  const oyuncu = oyuncuOlustur(SIFIR, SIFIR);
  oyuncuYerlestir(oyuncu, a.baslangic.kx, a.baslangic.ky);
  return {
    bolumIndeks,
    bolumAdi: a.ad,
    harita: a.harita,
    haritaGenislikPx: a.haritaGenislikPx,
    haritaYukseklikPx: a.haritaYukseklikPx,
    oyuncu,
    can: CAN.MAKS,
    isik: ISIK.BASLANGIC,
    kristalSayisi: SIFIR,
    toplamKristal: a.kristaller.length,
    gerekliKristal: secenek.gerekliKristal ?? BOLUMLER[bolumIndeks]?.gerekliKristal ?? a.kristaller.length,
    kristaller: a.kristaller.map((k) => ({ kx: k.kx, ky: k.ky, toplandi: false })),
    kontrolNoktalari: a.kontrolNoktalari.map((c) => ({ kx: c.kx, ky: c.ky, etkin: false })),
    sonKontrolNoktasi: -BIR,
    kapi: { kx: a.kapi.kx, ky: a.kapi.ky, acik: false, sesBeklemeAdim: SIFIR },
    sivriKayalar: a.sivriKayalar.map((s) => ({ kx: s.kx, ky: s.ky })),
    dusmanlar: dusmanlariOlustur(a),
    baslangic: { kx: a.baslangic.kx, ky: a.baslangic.ky },
    olumSayisi: SIFIR,
    adim: SIFIR,
    sonmeSebebi: null,
    isikYaricapi: isikYaricapi(ISIK.BASLANGIC),
    isikMerkezi: oyuncuIsikNoktasi(oyuncu),
    dusukIsikSesAdim: SIFIR,
    mesaj: null,
    olaylar,
  };
}

/** Bölümde geçen süre, saniye (adım / ADIM_HZ). */
export function dunyaSureSaniye(dunya) {
  return dunya.adim / ZAMAN.ADIM_HZ;
}

/** Sönme animasyonu adımı: yalnızca süre sayacı ilerler (KO-35, KO-50). */
export function dunyaSonmeAdimla(dunya) {
  dunya.adim++;
}

/**
 * Oyuncuyu son kontrol noktasında (yoksa P'de) yeniden doğurur (KO-36, KO-37, KO-48).
 * Kristaller, kontrol noktası işaretleri, süre ve ölüm sayısı korunur.
 */
export function dunyaYenidenDogur(dunya) {
  const kontrolden = dunya.sonKontrolNoktasi >= SIFIR;
  const konum = kontrolden ? dunya.kontrolNoktalari[dunya.sonKontrolNoktasi] : dunya.baslangic;
  oyuncuYerlestir(dunya.oyuncu, konum.kx, konum.ky);
  dunya.can = CAN.MAKS;
  dunya.isik = ISIK.YENIDEN_DOGMA;
  dokunulmazlikBaslat(dunya.oyuncu, CAN.YENIDEN_DOGMA_DOKUNULMAZLIK);
  for (const d of dunya.dusmanlar) d.sifirla();
  dunya.sonmeSebebi = null;
  dunya.mesaj = null;
  dunya.dusukIsikSesAdim = SIFIR;
  dunya.kapi.sesBeklemeAdim = SIFIR;
  dunya.isikYaricapi = isikYaricapi(dunya.isik);
  dunya.isikMerkezi = oyuncuIsikNoktasi(dunya.oyuncu);
  dunya.olaylar.yayimla(OLAY.OYUNCU_YENIDEN_DOGDU, { kx: konum.kx, ky: konum.ky, kontrolNoktasindan: kontrolden });
}

/**
 * Bir sabit adım ilerletir (yalnızca OYNANIYOR durumunda çağrılır). Sıra sözleşme 7.1'dedir.
 * @returns {{ sonme: null | "isik" | "can", bolumBitti: boolean }}
 */
export function dunyaAdimla(dunya, girdi) {
  const olaylar = dunya.olaylar;
  const oyuncu = dunya.oyuncu;

  // 1. Işık yarıçapı ve merkezi; ileti ve ses bekleme sayaçları.
  dunya.isikYaricapi = isikYaricapi(dunya.isik);
  dunya.isikMerkezi = oyuncuIsikNoktasi(oyuncu);
  if (dunya.mesaj) {
    dunya.mesaj.kalanAdim--;
    if (dunya.mesaj.kalanAdim <= SIFIR) dunya.mesaj = null;
  }
  dunya.kapi.sesBeklemeAdim = Math.max(SIFIR, dunya.kapi.sesBeklemeAdim - BIR);

  // 2. Oyuncu.
  const sonuc = oyuncuGuncelle(oyuncu, girdi, dunya.harita);
  if (sonuc.ziplad) olaylar.yayimla(OLAY.OYUNCU_ZIPLADI, {});
  if (sonuc.indi) olaylar.yayimla(OLAY.OYUNCU_INDI, {});
  if (sonuc.yurudu && dunya.adim % adima(SES.ADIM_ARALIGI) === SIFIR) olaylar.yayimla(OLAY.OYUNCU_ADIM, {});

  // 3. Düşmanlar.
  const temaslar = [];
  for (const d of dunya.dusmanlar) {
    const s = d.update(ZAMAN.ADIM, dunya);
    if (s?.farkEtti) olaylar.yayimla(OLAY.DUSMAN_FARK_ETTI, { tur: d.tur });
    temaslar.push(s?.temas === true);
  }

  // 4. Işık azalır.
  dunya.isik = isikAzalt(dunya.isik);

  // 5. Nesneler.
  kristalleriTopla(dunya);
  kontrolNoktalariniDenetle(dunya);
  const kapidan = kapiyiDenetle(dunya);

  // 6. Hasar.
  sivriKayalariDenetle(dunya);
  dunya.dusmanlar.forEach((d, i) => {
    if (temaslar[i] && hasarUygula(dunya, d.tur, d.merkez().x)) d.hasarVerdi();
  });

  // 7. Düşük ışık uyarısı.
  if (dunya.isik > SIFIR && dusukIsikMi(dunya.isik)) {
    if (dunya.dusukIsikSesAdim > SIFIR) dunya.dusukIsikSesAdim--;
    if (dunya.dusukIsikSesAdim === SIFIR) {
      olaylar.yayimla(OLAY.ISIK_AZ_UYARISI, { isik: dunya.isik });
      dunya.dusukIsikSesAdim = adima(ISIK.DUSUK_ISIK_SES_TEKRARI);
    }
  } else if (!dusukIsikMi(dunya.isik)) {
    dunya.dusukIsikSesAdim = SIFIR;
  }

  // 8. Sönme: ikisi de ise "can"; sönme bölüm bitişinden önce gelir (KO-68).
  let sonme = null;
  if (dunya.can <= SIFIR) sonme = "can";
  else if (dunya.isik <= SIFIR) sonme = "isik";
  if (sonme) {
    dunya.sonmeSebebi = sonme;
    dunya.olumSayisi++;
    oyuncu.sonuk = true;
    olaylar.yayimla(OLAY.OYUNCU_SONDU, { sebep: sonme });
  }

  // 9. Adım sayacı.
  dunya.adim++;
  return sonme ? { sonme, bolumBitti: false } : { sonme: null, bolumBitti: kapidan };
}
