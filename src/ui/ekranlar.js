// src/ui/ekranlar.js
// Başlık, duraklatma, ölüm, bölüm sonu ve oyun sonu ekranları ile kararma katmanı.
// Her ekranın yerleşimi saf bir fonksiyondur (...Ogeleri, yerlesim.js öğe modeli); çizim yalnızca bu öğeleri gezer.
// Metinler docs/teknik-sozlesme.md 11.2 "Metin içeriği" ve tasarım belgesi bölüm 10'dandır.
import { EKRAN, EKRANLAR, PALET } from "../ayarlar.js";
import { sureBicimle } from "./bicim.js";
import { ogeleriCiz, rgba } from "./yerlesim.js";
import { YAZI_YUKSEKLIGI, yaziGenisligi } from "./yazi.js";

const ORTA_X = EKRAN.GENISLIK / 2;
const YAN_BOSLUK = 8; // yazının ekran kenarından en az uzaklığı, piksel
const YAZI_BASLIK_OLCEK = 2;
const YAZI_BUYUK_OLCEK = 3;
const SATIR_ARALIGI = 14; // sıradan metin satırları arası, piksel
const KONTROL_SATIR_ARALIGI = 12; // başlıktaki kontrol özeti satırları arası, piksel
const ISILTI_Y = 46; // başlık ışıltısının merkezi, piksel
const DURAKLATMA_SATIR_ARALIGI = SATIR_ARALIGI + 2; // duraklatma menüsü satırları arası, piksel

// Yerleşim koordinatları (yazı üst kenarı y, piksel), ekran başına.
const Y_BASLIK_IPUCU = 88;
const Y_BASLIK_EN_IYI = 106;
const Y_BASLIK_KONTROL = 126;
const Y_DURAKLATMA_BASLIK = 52;
const Y_DURAKLATMA_MENU = 92;
const Y_OLUM_BASLIK = 50;
const Y_OLUM_SEBEP = 94;
const Y_OLUM_ONAY = 128;
const Y_BOLUM_BASLIK = 20;
const Y_BOLUM_AD = 52;
const Y_BOLUM_SATIRLAR = 88; // süre; kristal ve ölüm SATIR_ARALIGI kadar aşağıda
const Y_BOLUM_ONAY = 140;
const Y_OYUN_BASLIK = 18;
const Y_OYUN_SATIRLAR = 66; // toplam süre; ölüm ve en iyi süre SATIR_ARALIGI kadar aşağıda
const Y_OYUN_REKOR = 112;
const Y_OYUN_ONAY = 150;

function yanipSonuyorMu(zaman) {
  return Math.floor((Number.isFinite(zaman) ? zaman : 0) / EKRANLAR.IPUCU_YANIP_SONME_ARALIGI) % 2 === 0;
}

/** Tercih edilen ölçekte yazı ekrana sığmıyorsa ölçeği düşürür (en az 1). */
function sigan(metin, olcek) {
  let o = olcek;
  while (o > 1 && yaziGenisligi(metin, o) > EKRAN.GENISLIK - 2 * YAN_BOSLUK) o--;
  return o;
}

function ortaYazi(metin, y, secenek = {}) {
  const olcek = sigan(metin, secenek.olcek ?? 1);
  return { tur: "yazi", metin, x: ORTA_X, y, hiza: "orta", olcek, renk: secenek.renk ?? PALET.METIN, golge: secenek.golge };
}

function ortaYaziDizisi(satirlar, y0, aralik, renk) {
  return satirlar.map((metin, i) => ortaYazi(metin, y0 + i * aralik, { renk }));
}

function zemin(alfa) {
  return { tur: "dikdortgen", x: 0, y: 0, genislik: EKRAN.GENISLIK, yukseklik: EKRAN.YUKSEKLIK, renk: PALET.ZIFIRI, alfa };
}

/** Dokunmatik etkinken "Onay: ..." ipuçlarındaki tuş/eylem adı "Dokun: ..." olur. */
function onayMetni(metin, dokunmatik) {
  return dokunmatik === true ? metin.replace(/^Onay:/, "Dokun:") : metin;
}

function onayIpucu(metin, y, onayHazir, zaman, dokunmatik) {
  metin = onayMetni(metin, dokunmatik);
  if (onayHazir) return yanipSonuyorMu(zaman) ? [ortaYazi(metin, y, { renk: PALET.METIN })] : [];
  return [ortaYazi(metin, y, { renk: PALET.METAL_ACIK })]; // hazır değilken yanıp sönmez; okunaklı kalır
}

const KONTROL_OZETI = [
  "A/D ya da ok tuşları: hareket",
  "Boşluk, W ya da Yukarı: zıpla",
  "Aşağı + zıpla: platformdan in",
  "Esc ya da P: duraklat    M: ses",
];

/**
 * Başlık ekranı öğeleri. v: { enIyiSure: number | null, zaman: number, dokunmatik?: boolean }
 * dokunmatik true ise (varsayılan false): "Başlamak için dokun" gösterilir, klavye kontrol özeti gizlenir (düğmelerle çakışmasın).
 */
export function baslikOgeleri(v = {}) {
  const zaman = Number.isFinite(v.zaman) ? v.zaman : 0;
  const nefes = Math.round(Math.sin(zaman * EKRANLAR.ISILTI_NEFES_HIZI) * EKRANLAR.ISILTI_NEFES_GENLIGI);
  const dokunmatik = v.dokunmatik === true;
  const ogeler = [zemin(1)];
  ogeler.push(...EKRANLAR.ISILTI_YARICAPLARI.map((yaricap, i) => ({ tur: "daire", cx: ORTA_X, cy: ISILTI_Y, yaricap: yaricap + nefes, renk: PALET.LAMBA, alfa: EKRANLAR.ISILTI_ALFALARI[i], dekor: true })));
  ogeler.push(ortaYazi("Fener: Karanlık Mağara", ISILTI_Y - YAZI_YUKSEKLIGI, { olcek: YAZI_BASLIK_OLCEK, renk: PALET.LAMBA_CEKIRDEK, golge: PALET.ZIFIRI }));
  if (yanipSonuyorMu(zaman)) ogeler.push(ortaYazi(dokunmatik ? "Başlamak için dokun" : "Başlamak için Enter", Y_BASLIK_IPUCU, { renk: PALET.METIN }));
  const enIyi = v.enIyiSure === null || v.enIyiSure === undefined ? "—" : sureBicimle(v.enIyiSure);
  ogeler.push(ortaYazi(`En iyi süre: ${enIyi}`, Y_BASLIK_EN_IYI, { renk: PALET.LAMBA }));
  if (!dokunmatik) ogeler.push(...ortaYaziDizisi(KONTROL_OZETI, Y_BASLIK_KONTROL, KONTROL_SATIR_ARALIGI, PALET.METAL_ACIK));
  return ogeler;
}

/**
 * Duraklatma ekranı öğeleri. v (isteğe bağlı): { sessiz?: boolean, dokunmatik?: boolean } — sessiz verilirse ses satırı mevcut durumu gösterir;
 * dokunmatik true ise menü tuş adları yerine düğme adlarını söyler.
 */
export function duraklatmaOgeleri(v = {}) {
  const sesSatiri = v.sessiz === true ? "M: sesi aç (ses kapalı)" : v.sessiz === false ? "M: sesi kapat (ses açık)" : "M: sesi aç/kapat";
  const satirlar =
    v.dokunmatik === true
      ? ["Sağ üst düğme: devam et", v.sessiz === true ? "Ses düğmesi: aç (ses kapalı)" : v.sessiz === false ? "Ses düğmesi: kapat (ses açık)" : "Ses düğmesi: aç/kapat", "BAŞLIK düğmesi: başlığa dön"]
      : ["Esc / P: devam et", sesSatiri, "Q: başlığa dön"];
  return [
    zemin(EKRANLAR.KARARTMA_DURAKLATMA),
    ortaYazi("Duraklatıldı", Y_DURAKLATMA_BASLIK, { olcek: YAZI_BASLIK_OLCEK, renk: PALET.LAMBA_CEKIRDEK, golge: PALET.ZIFIRI }),
    ...ortaYaziDizisi(satirlar, Y_DURAKLATMA_MENU, DURAKLATMA_SATIR_ARALIGI, PALET.METIN),
  ];
}

/** Ölüm ekranı öğeleri. v: { sebep: "isik" | "can", onayHazir: boolean, zaman: number } */
export function olumOgeleri(v = {}) {
  const sebep = v.sebep === "can" ? "can bitti" : "ışık bitti";
  return [
    zemin(EKRANLAR.KARARTMA_OLUM),
    ortaYazi("Fener söndü", Y_OLUM_BASLIK, { olcek: YAZI_BUYUK_OLCEK, renk: PALET.LAMBA_TURUNCU, golge: PALET.ZIFIRI }),
    ortaYazi(sebep, Y_OLUM_SEBEP, { renk: PALET.METAL_ACIK }),
    ...onayIpucu("Onay: son kontrol noktasından devam", Y_OLUM_ONAY, v.onayHazir === true, v.zaman, v.dokunmatik),
  ];
}

/** Bölüm sonu ekranı öğeleri. v: { bolumAdi, sure, kristal, toplamKristal, olum, onayHazir } */
export function bolumSonuOgeleri(v = {}) {
  return [
    zemin(EKRANLAR.KARARTMA_BOLUM_SONU),
    ortaYazi("Bölüm tamamlandı", Y_BOLUM_BASLIK, { olcek: YAZI_BASLIK_OLCEK, renk: PALET.LAMBA, golge: PALET.ZIFIRI }),
    ortaYazi(String(v.bolumAdi ?? ""), Y_BOLUM_AD, { olcek: YAZI_BASLIK_OLCEK, renk: PALET.KRISTAL }),
    ortaYazi(`Süre: ${sureBicimle(v.sure)}`, Y_BOLUM_SATIRLAR, { renk: PALET.METIN }),
    ortaYazi(`Kristal: ${v.kristal ?? 0}/${v.toplamKristal ?? 0}`, Y_BOLUM_SATIRLAR + SATIR_ARALIGI, { renk: PALET.METIN }),
    ortaYazi(`Ölüm: ${v.olum ?? 0}`, Y_BOLUM_SATIRLAR + 2 * SATIR_ARALIGI, { renk: PALET.METIN }),
    ...onayIpucu("Onay: sonraki bölüm", Y_BOLUM_ONAY, v.onayHazir === true, v.zaman, v.dokunmatik),
  ];
}

/** Oyun sonu ekranı öğeleri. v: { toplamSure, toplamOlum, enIyiSure, yeniRekor, onayHazir } */
export function oyunSonuOgeleri(v = {}) {
  const enIyi = v.enIyiSure === null || v.enIyiSure === undefined ? "—" : sureBicimle(v.enIyiSure);
  const ogeler = [
    zemin(EKRANLAR.KARARTMA_OYUN_SONU),
    ortaYazi("Oyun bitti", Y_OYUN_BASLIK, { olcek: YAZI_BUYUK_OLCEK, renk: PALET.LAMBA_CEKIRDEK, golge: PALET.ZIFIRI }),
    ortaYazi(`Toplam süre: ${sureBicimle(v.toplamSure)}`, Y_OYUN_SATIRLAR, { renk: PALET.METIN }),
    ortaYazi(`Toplam ölüm: ${v.toplamOlum ?? 0}`, Y_OYUN_SATIRLAR + SATIR_ARALIGI, { renk: PALET.METIN }),
    ortaYazi(`En iyi süre: ${enIyi}`, Y_OYUN_SATIRLAR + 2 * SATIR_ARALIGI, { renk: PALET.LAMBA }),
  ];
  if (v.yeniRekor === true) ogeler.push(ortaYazi("Yeni rekor!", Y_OYUN_REKOR, { olcek: YAZI_BASLIK_OLCEK, renk: PALET.KRISTAL, golge: PALET.ZIFIRI }));
  ogeler.push(...onayIpucu("Onay: başlığa dön", Y_OYUN_ONAY, v.onayHazir === true, v.zaman, v.dokunmatik));
  return ogeler;
}

/** Ad -> öğe fonksiyonu (denetim ve araçlar için). */
export const EKRAN_OGELERI = {
  baslik: baslikOgeleri,
  duraklatma: duraklatmaOgeleri,
  olum: olumOgeleri,
  bolumSonu: bolumSonuOgeleri,
  oyunSonu: oyunSonuOgeleri,
};

/** @param {{ enIyiSure: number | null, zaman: number, dokunmatik?: boolean }} v */
export function baslikCiz(ctx, v, secenek) {
  ogeleriCiz(ctx, baslikOgeleri(v), secenek);
}

/** @param {{ sessiz?: boolean, dokunmatik?: boolean }} [v] isteğe bağlı: ses durumu, dokunmatik metinler */
export function duraklatmaCiz(ctx, v, secenek) {
  ogeleriCiz(ctx, duraklatmaOgeleri(v), secenek);
}

/** @param {{ sebep: "isik" | "can", onayHazir: boolean, zaman: number, dokunmatik?: boolean }} v */
export function olumCiz(ctx, v, secenek) {
  ogeleriCiz(ctx, olumOgeleri(v), secenek);
}

/** @param {{ bolumAdi: string, sure: number, kristal: number, toplamKristal: number, olum: number, onayHazir: boolean, dokunmatik?: boolean }} v */
export function bolumSonuCiz(ctx, v, secenek) {
  ogeleriCiz(ctx, bolumSonuOgeleri(v), secenek);
}

/** @param {{ toplamSure: number, toplamOlum: number, enIyiSure: number | null, yeniRekor: boolean, onayHazir: boolean }} v */
export function oyunSonuCiz(ctx, v, secenek) {
  ogeleriCiz(ctx, oyunSonuOgeleri(v), secenek);
}

/**
 * Kararma katmanı: PALET.ZIFIRI ile tüm ekranı yarı saydam örter.
 * @param {number} oran 0 (şeffaf) .. 1 (tam karanlık); aralık dışı kırpılır
 */
export function kararmaCiz(ctx, oran) {
  const o = Number.isFinite(oran) ? Math.min(1, Math.max(0, oran)) : 0;
  if (o <= 0) return;
  ctx.fillStyle = rgba(PALET.ZIFIRI, o);
  ctx.fillRect(0, 0, EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
}
