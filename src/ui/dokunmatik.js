// src/ui/dokunmatik.js
// Dokunmatik ekran düğmelerinin çizimi (tasarım belgesi 2.1, sözleşme 2.3.1).
// Konumlar DOKUNMATIK.DUGMELER'den, saydamlıklar DOKUNMATIK.SAYDAMLIK / BASILI_SAYDAMLIK'tan gelir; renkler PALET'tendir.
// Yerleşim saf bir fonksiyondur (dokunmatikDugmeOgeleri); çizim yalnızca ctx kullanır. Modül düzeyinde tarayıcı nesnesine erişmez.
import { DOKUNMATIK, PALET } from "../ayarlar.js";
import { ogeleriCiz } from "./yerlesim.js";
import { simgeler } from "./simgeler.js";
import { YAZI_YUKSEKLIGI } from "./yazi.js";

/** Oyun durumu adı: "baslik" düğmesi yalnızca bu durumda çizilir (src/game/durumlar.js DURUM.DURAKLATMA ile aynı metin). */
export const DURAKLATMA_DURUMU = "DURAKLATMA";

const KENAR = 1; // düğme kenar çizgisinin kalınlığı, piksel
const BASLIK_YAZISI = "BAŞLIK";
const SIMGE_ADLARI = { sol: "sol", sag: "sag", asagi: "asagi", zipla: "zipla", duraklat: "duraklat", ses: "ses" };

function basiliMi(basili, ad) {
  if (!basili) return false;
  if (typeof basili.has === "function") return basili.has(ad);
  if (Array.isArray(basili)) return basili.includes(ad);
  return false;
}

function simgeBoyutu(ad) {
  const kare = simgeler[ad].kareler[0];
  return { genislik: kare[0].length, yukseklik: kare.length };
}

/**
 * Bir düğmenin öğeleri (saf): zemin, kenar, simge ya da yazı. Öğe modeli yerlesim.js ile aynıdır.
 * Hepsi düğme dikdörtgeninin içinde kalır.
 */
export function dugmeOgeleri(ad, d, v = {}) {
  const ogeler = [
    { tur: "dikdortgen", x: d.x, y: d.y, genislik: d.genislik, yukseklik: d.yukseklik, renk: PALET.METAL_ACIK },
    { tur: "dikdortgen", x: d.x + KENAR, y: d.y + KENAR, genislik: d.genislik - 2 * KENAR, yukseklik: d.yukseklik - 2 * KENAR, renk: PALET.KAYA_KOYU },
  ];
  if (ad === "baslik") {
    ogeler.push({
      tur: "yazi", metin: BASLIK_YAZISI, x: d.x + Math.floor(d.genislik / 2), y: d.y + Math.floor((d.yukseklik - YAZI_YUKSEKLIGI) / 2), hiza: "orta", renk: PALET.METIN,
    });
    return ogeler;
  }
  const simgeAdi = ad === "ses" && v.sessiz === true ? "sesKapali" : SIMGE_ADLARI[ad];
  const b = simgeBoyutu(simgeAdi);
  ogeler.push({ tur: "simge", ad: simgeAdi, x: d.x + Math.floor((d.genislik - b.genislik) / 2), y: d.y + Math.floor((d.yukseklik - b.yukseklik) / 2) });
  return ogeler;
}

/**
 * Çizilecek düğmelerin listesi (saf): [{ ad, alfa, basili, ogeler }]. etkin false ise boş.
 * @param {{ etkin: boolean, basili?: Set<string>, durum?: string, sessiz?: boolean }} v
 */
export function dokunmatikOgeleri(v = {}) {
  if (v.etkin !== true) return [];
  const liste = [];
  for (const [ad, d] of Object.entries(DOKUNMATIK.DUGMELER)) {
    if (ad === "baslik" && v.durum !== DURAKLATMA_DURUMU) continue;
    const basili = basiliMi(v.basili, ad);
    liste.push({ ad, basili, alfa: basili ? DOKUNMATIK.BASILI_SAYDAMLIK : DOKUNMATIK.SAYDAMLIK, ogeler: dugmeOgeleri(ad, d, v) });
  }
  return liste;
}

/**
 * Dokunmatik düğmeleri çizer. Karartma/ışık katmanından SONRA, ekranların (duraklatma vb.) üstünde çağrılmalıdır.
 * etkin false ise hiçbir şey çizmez (ctx'e dokunmaz). globalAlpha çizimden sonra eski değerine döner.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ etkin: boolean, basili?: Set<string>, durum?: string, sessiz?: boolean }} v
 *   etkin: girdi.dokunmatikEtkin(); basili: girdi.basiliDugmeler(); durum: geçerli oyun durumu adı ("DURAKLATMA" iken baslik düğmesi çizilir);
 *   sessiz: ses kapalıysa true (sesSistemi.sessizMi()); verilmezse ses simgesi "açık" görünür.
 * @param {{ onbellek?: object }} [secenek] sprite önbelleği (testler için)
 */
export function dokunmatikCiz(ctx, v = {}, secenek = {}) {
  const dugmeler = dokunmatikOgeleri(v);
  if (dugmeler.length === 0) return;
  const eski = ctx.globalAlpha;
  try {
    for (const d of dugmeler) {
      ctx.globalAlpha = d.alfa;
      ogeleriCiz(ctx, d.ogeler, secenek);
    }
  } finally {
    ctx.globalAlpha = eski;
  }
}
