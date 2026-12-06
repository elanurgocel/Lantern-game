// src/ui/yerlesim.js
// Arayüz öğe modeli: ekran/HUD yerleşimleri SAF fonksiyonlarla öğe listesi olarak hesaplanır, çizim bu listeyi gezer.
// Böylece konumlar ctx olmadan Node'da denetlenebilir (hiçbir öğe 320x180 dışına taşmamalı).
//
// Öğe türleri (hepsi ekran piksel koordinatındadır):
//   { tur: "yazi", metin, x, y, hiza?, olcek?, renk?, golge? }       yaziCiz ile
//   { tur: "dikdortgen", x, y, genislik, yukseklik, renk, alfa? }    fillRect
//   { tur: "daire", cx, cy, yaricap, renk, alfa?, dekor: true }      satır satır fillRect (ışıltı; kutu denetiminden muaf)
//   { tur: "simge", ad: "kalp" | "kristal", x, y }                   simgeler.js sprite'ı, spriteCiz ile
import { EKRAN } from "../ayarlar.js";
import { spriteCiz } from "../engine/sprite.js";
import { hexRenkCoz } from "../engine/karanlik.js";
import { simgeler } from "./simgeler.js";
import { yaziCiz, yaziGenisligi, YAZI_YUKSEKLIGI } from "./yazi.js";

/** "#rrggbb" rengini "rgba(r,g,b,alfa)" metnine çevirir (saf). alfa 0..1 aralığına kırpılır. */
export function rgba(hex, alfa = 1) {
  const [r, g, b] = hexRenkCoz(hex);
  const a = Math.min(1, Math.max(0, Number.isFinite(alfa) ? alfa : 1));
  return `rgba(${r},${g},${b},${a})`;
}

function simgeBoyutu(ad) {
  const sprite = simgeler[ad];
  if (!sprite) return { genislik: 0, yukseklik: 0 };
  const kare = sprite.kareler[0];
  return { genislik: kare[0].length, yukseklik: kare.length };
}

/**
 * Öğenin kapladığı kutu (saf). Yazı için hücre kutusu (aksan ve alt uzantı payı dahil).
 * @returns {{ x: number, y: number, genislik: number, yukseklik: number }}
 */
export function ogeKutusu(oge) {
  switch (oge.tur) {
    case "yazi": {
      const olcek = oge.olcek ?? 1;
      const g = yaziGenisligi(oge.metin, olcek);
      let x = oge.x;
      if (oge.hiza === "orta") x = oge.x - Math.floor(g / 2);
      else if (oge.hiza === "sag") x = oge.x - g;
      const golge = oge.golge ? olcek : 0;
      return { x, y: oge.y, genislik: g + golge, yukseklik: YAZI_YUKSEKLIGI * olcek + golge };
    }
    case "dikdortgen":
      return { x: oge.x, y: oge.y, genislik: oge.genislik, yukseklik: oge.yukseklik };
    case "daire":
      return { x: oge.cx - oge.yaricap, y: oge.cy - oge.yaricap, genislik: 2 * oge.yaricap + 1, yukseklik: 2 * oge.yaricap + 1 };
    case "simge": {
      const b = simgeBoyutu(oge.ad);
      return { x: oge.x, y: oge.y, genislik: b.genislik, yukseklik: b.yukseklik };
    }
    default:
      return { x: 0, y: 0, genislik: 0, yukseklik: 0 };
  }
}

function icerdeMi(k) {
  return k.x >= 0 && k.y >= 0 && k.x + k.genislik <= EKRAN.GENISLIK && k.y + k.yukseklik <= EKRAN.YUKSEKLIK;
}

function kesisirMi(a, b) {
  return a.x < b.x + b.genislik && b.x < a.x + a.genislik && a.y < b.y + b.yukseklik && b.y < a.y + a.yukseklik;
}

/**
 * Öğe listesindeki yerleşim sorunlarını yazı olarak döndürür (saf; boş dizi = sorun yok).
 * Denetler: dekor olmayan her öğe ekranın içinde mi; yazı öğeleri birbiriyle ve simgelerle çakışıyor mu.
 */
export function yerlesimSorunlari(ogeler) {
  const sorunlar = [];
  const gorunenler = [];
  ogeler.forEach((o, i) => {
    if (o.dekor) return;
    const k = ogeKutusu(o);
    const ad = o.tur === "yazi" ? `yazı "${o.metin}"` : o.tur === "simge" ? `simge ${o.ad}` : `${o.tur} #${i}`;
    if (!icerdeMi(k)) sorunlar.push(`${ad} ekran dışına taşıyor: x ${k.x}, y ${k.y}, ${k.genislik}x${k.yukseklik}`);
    if (o.tur === "yazi" || o.tur === "simge") gorunenler.push({ ad, k });
  });
  for (let i = 0; i < gorunenler.length; i++) {
    for (let j = i + 1; j < gorunenler.length; j++) {
      if (kesisirMi(gorunenler[i].k, gorunenler[j].k)) sorunlar.push(`${gorunenler[i].ad} ile ${gorunenler[j].ad} çakışıyor`);
    }
  }
  return sorunlar;
}

function daireDoldur(ctx, cx, cy, yaricap, renk) {
  ctx.fillStyle = renk;
  for (let dy = -yaricap; dy <= yaricap; dy++) {
    const yarim = Math.floor(Math.sqrt(yaricap * yaricap - dy * dy));
    ctx.fillRect(cx - yarim, cy + dy, 2 * yarim + 1, 1);
  }
}

/**
 * Öğe listesini ctx'e çizer. Yalnızca ctx.fillStyle, ctx.fillRect (ve simgeler için spriteCiz'in ctx.drawImage'ı) kullanılır.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<object>} ogeler
 * @param {{ onbellek?: import("../engine/sprite.js").SpriteOnbellegi }} [secenek]  sprite önbelleği (testlerde sahte tuval için)
 */
export function ogeleriCiz(ctx, ogeler, secenek = {}) {
  for (const o of ogeler) {
    switch (o.tur) {
      case "yazi":
        yaziCiz(ctx, o.metin, o.x, o.y, { renk: o.renk, hiza: o.hiza, olcek: o.olcek, golge: o.golge });
        break;
      case "dikdortgen":
        ctx.fillStyle = o.alfa !== undefined && o.alfa < 1 ? rgba(o.renk, o.alfa) : o.renk;
        ctx.fillRect(o.x, o.y, o.genislik, o.yukseklik);
        break;
      case "daire":
        daireDoldur(ctx, Math.round(o.cx), Math.round(o.cy), Math.round(o.yaricap), o.alfa !== undefined && o.alfa < 1 ? rgba(o.renk, o.alfa) : o.renk);
        break;
      case "simge":
        if (simgeler[o.ad]) spriteCiz(ctx, simgeler[o.ad], 0, o.x, o.y, secenek.onbellek ? { onbellek: secenek.onbellek } : {});
        break;
      default:
        break;
    }
  }
}
