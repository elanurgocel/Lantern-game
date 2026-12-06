// src/game/enemies/yarasa.js
// Yarasa: havada uçar, yerçekimi yok. Sözleşme bölüm 6, tasarım belgesi 7.1, KO-37…KO-42, KO-70.
//
// DURUM MAKİNESİ (saf fonksiyon: yarasaDurumGecisi)
//
//   DEVRIYE    Ev x'inin ±DEVRIYE_GENISLIGI yanında DEVRIYE_HIZI ile gidip gelir; dikeyde sinüs salınımı.
//              Duvara çarparsa yön değiştirir.
//              -> KOVALA    : yeniden algılama beklemesi yok VE oyuncu kutu merkezi uzaklığı
//                             <= ALGILAMA_TABAN + ALGILAMA_ISIK_KATSAYISI * ışıkYarıçapı
//
//   KOVALA     Oyuncu kutu merkezine doğru KOVALAMA_HIZI ile uçar.
//              -> GERI_CEKIL: oyun hasarVerdi() çağırınca (dış olay; update içinde geçiş yok)
//              -> DONUS     : oyuncu uzaklığı > algılama * BIRAKMA_CARPANI (bekleme başlamaz)
//              -> DONUS     : KOVALA süresi KOVALAMA_AZAMI_SURE doldu (YENIDEN_ALGILAMA_BEKLEMESI başlar)
//
//   GERI_CEKIL Oyuncudan uzağa GERI_CEKILME_HIZI ile uçar.
//              -> DONUS     : GERI_CEKILME_SURESI doldu
//
//   DONUS      Ev merkezine DONUS_HIZI ile uçar.
//              -> DEVRIYE   : ev ile uzaklık <= DONUS_VARIS_MESAFESI
//              -> KOVALA    : (bekleme yoksa) oyuncu algılandı
//
// Tüm mesafeler düşman kutu merkezi ile OYUNCU KUTU MERKEZİ arasındadır (KO-70); ışık merkezi kullanılmaz.
// Süre sayaçları adım cinsinden tamsayıdır. Rastgelelik yoktur.

import { YARASA, ZAMAN, EKRAN, PALET, ANIMASYON } from "../../ayarlar.js";
import { hareketEt, kutuKesisirMi } from "../../physics/carpisma.js";
import { kareIndeksi, spriteCiz } from "../../engine/sprite.js";
import { dusmanlar } from "../../art/dusmanlar.js";

const EPS = 1e-6; // kayan nokta toleransı (eşik karşılaştırmaları)
const YARIM_KARO = EKRAN.KARO / 2;
const IKI_PI = Math.PI * 2;
// Çizim: gözlerin kutu merkezine göre konumu (sprite karelerinin ortalaması; sprite 16x16, merkeze ortalı).
const GOZ_OFSET_X = 2;
const GOZ_OFSET_Y = -3.5;

export const YARASA_DURUMLARI = Object.freeze(["DEVRIYE", "KOVALA", "GERI_CEKIL", "DONUS"]);

const adim = (saniye) => Math.round(saniye * ZAMAN.ADIM_HZ);

export function yarasaAlgilamaMesafesi(isikYaricapi) {
  return YARASA.ALGILAMA_TABAN + YARASA.ALGILAMA_ISIK_KATSAYISI * isikYaricapi;
}

/**
 * Saf durum geçişi.
 * girdi: { oyuncuMesafesi, algilamaMesafesi, kovalamaAdim (tamamlanan KOVALA adımı), beklemeAdim (>0 ise algılama kapalı),
 *          geriCekilAdim (kalan), evMesafesi }
 * dönüş: { durum, farkEtti, beklemeBaslat } ; beklemeBaslat: yeni YENIDEN_ALGILAMA beklemesi (adım) ya da 0
 */
export function yarasaDurumGecisi(durum, girdi) {
  const algila = girdi.beklemeAdim <= 0 && girdi.oyuncuMesafesi <= girdi.algilamaMesafesi + EPS;
  let yeni = durum;
  let beklemeBaslat = 0;
  switch (durum) {
    case "DEVRIYE":
      if (algila) yeni = "KOVALA";
      break;
    case "KOVALA":
      if (girdi.kovalamaAdim >= adim(YARASA.KOVALAMA_AZAMI_SURE)) {
        yeni = "DONUS";
        beklemeBaslat = adim(YARASA.YENIDEN_ALGILAMA_BEKLEMESI);
      } else if (girdi.oyuncuMesafesi > girdi.algilamaMesafesi * YARASA.BIRAKMA_CARPANI + EPS) {
        yeni = "DONUS";
      }
      break;
    case "GERI_CEKIL":
      if (girdi.geriCekilAdim <= 0) yeni = "DONUS";
      break;
    case "DONUS":
      if (girdi.evMesafesi <= YARASA.DONUS_VARIS_MESAFESI + EPS) yeni = "DEVRIYE";
      else if (algila) yeni = "KOVALA";
      break;
    default:
      break;
  }
  return { durum: yeni, farkEtti: yeni === "KOVALA" && durum !== "KOVALA", beklemeBaslat };
}

function birimVektor(dx, dy) {
  const u = Math.hypot(dx, dy);
  return u > EPS ? { x: dx / u, y: dy / u } : { x: 0, y: 0 };
}

export function yarasaOlustur(kx, ky) {
  const evX = kx * EKRAN.KARO + YARIM_KARO;
  const evY = ky * EKRAN.KARO + YARIM_KARO;
  const baslangicX = evX - YARASA.KUTU_GENISLIK / 2;
  const baslangicY = evY - YARASA.KUTU_YUKSEKLIK / 2;

  const yarasa = {
    tur: "yarasa",
    durum: "DEVRIYE",
    x: baslangicX,
    y: baslangicY,
    genislik: YARASA.KUTU_GENISLIK,
    yukseklik: YARASA.KUTU_YUKSEKLIK,
    vx: 0,
    vy: 0,
    yon: 1,
    baslangicX,
    baslangicY,
    evX,
    evY,
    kovalamaAdim: 0,
    beklemeAdim: 0,
    geriCekilAdim: 0,
    salinimAdim: 0,

    kutu() {
      return { x: this.x, y: this.y, genislik: this.genislik, yukseklik: this.yukseklik };
    },
    merkez() {
      return { x: this.x + this.genislik / 2, y: this.y + this.yukseklik / 2 };
    },
    sifirla() {
      this.x = this.baslangicX;
      this.y = this.baslangicY;
      this.vx = 0;
      this.vy = 0;
      this.durum = "DEVRIYE";
      this.yon = 1;
      this.kovalamaAdim = 0;
      this.beklemeAdim = 0;
      this.geriCekilAdim = 0;
      this.salinimAdim = 0;
    },
    hasarVerdi() {
      this.durum = "GERI_CEKIL";
      this.geriCekilAdim = adim(YARASA.GERI_CEKILME_SURESI);
      this.kovalamaAdim = 0;
    },

    update(dt, dunya) {
      const harita = dunya.harita;
      const o = dunya.oyuncu;
      const m = this.merkez();

      // Sayaçlar
      const beklemeVardi = this.beklemeAdim > 0;
      if (beklemeVardi) this.beklemeAdim -= 1;
      if (this.durum === "GERI_CEKIL" && this.geriCekilAdim > 0) this.geriCekilAdim -= 1;

      // Oyuncu KUTU merkezi (KO-70)
      const px = o.x + o.genislik / 2;
      const py = o.y + o.yukseklik / 2;
      const fx = px - m.x;
      const fy = py - m.y;

      const gecis = yarasaDurumGecisi(this.durum, {
        oyuncuMesafesi: Math.hypot(fx, fy),
        algilamaMesafesi: yarasaAlgilamaMesafesi(dunya.isikYaricapi),
        kovalamaAdim: this.kovalamaAdim,
        beklemeAdim: beklemeVardi ? 1 : 0,
        geriCekilAdim: this.geriCekilAdim,
        evMesafesi: Math.hypot(this.evX - m.x, this.evY - m.y),
      });
      if (gecis.durum !== this.durum) {
        this.durum = gecis.durum;
        if (this.durum === "KOVALA") this.kovalamaAdim = 0;
      }
      if (gecis.beklemeBaslat > 0) this.beklemeAdim = gecis.beklemeBaslat;

      // Hız
      let vx = 0;
      let vy = 0;
      switch (this.durum) {
        case "DEVRIYE": {
          if (m.x - this.evX >= YARASA.DEVRIYE_GENISLIGI) this.yon = -1;
          else if (m.x - this.evX <= -YARASA.DEVRIYE_GENISLIGI) this.yon = 1;
          vx = this.yon * YARASA.DEVRIYE_HIZI;
          const hedefY = this.evY + YARASA.SALINIM_GENLIGI * Math.sin((IKI_PI * this.salinimAdim * ZAMAN.ADIM) / YARASA.SALINIM_PERIYODU);
          const azami = YARASA.DONUS_HIZI;
          vy = Math.max(-azami, Math.min(azami, (hedefY - m.y) / dt));
          this.salinimAdim += 1;
          break;
        }
        case "KOVALA": {
          const u = birimVektor(fx, fy);
          vx = u.x * YARASA.KOVALAMA_HIZI;
          vy = u.y * YARASA.KOVALAMA_HIZI;
          if (Math.abs(u.x) > EPS) this.yon = u.x > 0 ? 1 : -1;
          this.kovalamaAdim += 1;
          break;
        }
        case "GERI_CEKIL": {
          const u = birimVektor(-fx, -fy);
          const yedek = u.x === 0 && u.y === 0 ? { x: -this.yon, y: 0 } : u;
          vx = yedek.x * YARASA.GERI_CEKILME_HIZI;
          vy = yedek.y * YARASA.GERI_CEKILME_HIZI;
          if (Math.abs(yedek.x) > EPS) this.yon = yedek.x > 0 ? 1 : -1;
          break;
        }
        case "DONUS": {
          const u = birimVektor(this.evX - m.x, this.evY - m.y);
          vx = u.x * YARASA.DONUS_HIZI;
          vy = u.y * YARASA.DONUS_HIZI;
          if (Math.abs(u.x) > EPS) this.yon = u.x > 0 ? 1 : -1;
          break;
        }
        default:
          break;
      }

      // Hareket: eksen eksen çarpışma; yarasa tek yönlü platformlardan geçer.
      const s = hareketEt(harita, this.kutu(), vx * dt, vy * dt, { tekYonluYokSay: true });
      this.x = s.x;
      this.y = s.y;
      this.vx = s.duvar !== 0 ? 0 : vx;
      this.vy = s.yerde || s.tavan ? 0 : vy;
      if (s.duvar !== 0 && this.durum === "DEVRIYE") this.yon = -s.duvar;

      return { temas: kutuKesisirMi(this.kutu(), o), farkEtti: gecis.farkEtti };
    },

    draw(ctx, kamera, zaman = 0) {
      const m = this.merkez();
      const kare = kareIndeksi(zaman, dusmanlar.yarasa.kareler.length, ANIMASYON.YARASA_KARE_SURESI);
      spriteCiz(ctx, dusmanlar.yarasa, kare, kamera.ekranX(m.x - YARIM_KARO), kamera.ekranY(m.y - YARIM_KARO), { ayna: this.yon < 0 });
    },

    gozCiz(ctx, kamera) {
      const m = this.merkez();
      const r = YARASA.GOZ_PARLAMA_YARICAPI;
      ctx.fillStyle = PALET.TEHLIKE;
      for (const isaret of [-1, 1]) {
        const ex = kamera.ekranX(m.x + isaret * GOZ_OFSET_X);
        const ey = kamera.ekranY(m.y + GOZ_OFSET_Y);
        ctx.fillRect(ex - r / 2, ey - r / 2, r, r);
      }
    },
  };
  return yarasa;
}
