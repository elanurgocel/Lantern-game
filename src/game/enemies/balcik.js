// src/game/enemies/balcik.js
// Balçık: platform üzerinde devriye gezer, yerçekimi alır, yalnızca yatay yürür.
// Sözleşme bölüm 6, tasarım belgesi 7.2, KO-37, KO-43…KO-45.
//
// DURUM MAKİNESİ (saf fonksiyon: balcikDurumGecisi)
//
//   DEVRIYE  DEVRIYE_HIZI ile yürür (aydınlıkta x ISIK_HIZ_CARPANI).
//            -> KOVALA : |dx| <= ALGILAMA_X ve |dy| <= ALGILAMA_Y (oyuncu KUTU merkezi, merkezler arası)
//            -> DUR    : önünde duvar ya da kenar var (KOVALA koşulu yoksa); DONUS_BEKLEMESI başlar
//
//   DUR      Hız 0; DONUS_BEKLEMESI bekler.
//            -> KOVALA  : oyuncu algılandı
//            -> DEVRIYE : bekleme bitti; yön çevrilir
//
//   KOVALA   Oyuncuya doğru (|dx| yönü) KOVALAMA_HIZI ile yürür (aydınlıkta x ISIK_HIZ_CARPANI).
//            Önünde duvar/kenar varsa hız 0 olur, durum KOVALA'da kalır (dönmez, düşmez).
//            -> DEVRIYE : |dx| > BIRAKMA_X ya da |dy| > BIRAKMA_Y (yön korunur)
//
// Aydınlık: düşman merkezi ile dunya.isikMerkezi arası <= dunya.isikYaricapi.
// Duvar/kenar yoklaması: noktaKatiMi / noktaZeminMi, BALCIK.KENAR_YOKLAMA uzaklığında.
// Balçık hasar verince durum değişmez. Rastgelelik yoktur.

import { BALCIK, HAREKET, ZAMAN, EKRAN, PALET, ANIMASYON } from "../../ayarlar.js";
import { hareketEt, kutuKesisirMi } from "../../physics/carpisma.js";
import { noktaKatiMi, noktaZeminMi } from "../../physics/karo.js";
import { kareIndeksi, spriteCiz } from "../../engine/sprite.js";
import { dusmanlar } from "../../art/dusmanlar.js";

const EPS = 1e-6; // kayan nokta toleransı (eşik karşılaştırmaları)
const KARO = EKRAN.KARO;
// Çizim: gözlerin konumu (sağa bakan sprite karesi 0'a göre; kutu merkezi x'ine ve kutu altına göre).
const GOZ_OFSET_X = [-1, 3]; // sağa bakarken; sola bakışta işaret çevrilir
const GOZ_OFSET_ALT = -5;

export const BALCIK_DURUMLARI = Object.freeze(["DEVRIYE", "DUR", "KOVALA"]);

const adim = (saniye) => Math.round(saniye * ZAMAN.ADIM_HZ);

/**
 * Saf durum geçişi.
 * girdi: { dx, dy (oyuncu kutu merkezi - balçık merkezi), onundeEngel (duvar ya da kenar), beklemeAdim (DUR için kalan) }
 * dönüş: { durum, farkEtti, beklemeBaslat (adım; 0 ise yok), yonuCevir }
 */
export function balcikDurumGecisi(durum, girdi) {
  const ax = Math.abs(girdi.dx);
  const ay = Math.abs(girdi.dy);
  const algila = ax <= BALCIK.ALGILAMA_X + EPS && ay <= BALCIK.ALGILAMA_Y + EPS;
  let yeni = durum;
  let beklemeBaslat = 0;
  let yonuCevir = false;
  switch (durum) {
    case "DEVRIYE":
      if (algila) yeni = "KOVALA";
      else if (girdi.onundeEngel) {
        yeni = "DUR";
        beklemeBaslat = adim(BALCIK.DONUS_BEKLEMESI);
      }
      break;
    case "DUR":
      if (algila) yeni = "KOVALA";
      else if (girdi.beklemeAdim <= 0) {
        yeni = "DEVRIYE";
        yonuCevir = true;
      }
      break;
    case "KOVALA":
      if (ax > BALCIK.BIRAKMA_X + EPS || ay > BALCIK.BIRAKMA_Y + EPS) yeni = "DEVRIYE";
      break;
    default:
      break;
  }
  return { durum: yeni, farkEtti: yeni === "KOVALA" && durum !== "KOVALA", beklemeBaslat, yonuCevir };
}

// Önünde (yon yönünde) duvar ya da kenar var mı?
function onundeEngelMi(harita, kutu, yon) {
  const onX = yon > 0 ? kutu.x + kutu.genislik + BALCIK.KENAR_YOKLAMA : kutu.x - BALCIK.KENAR_YOKLAMA;
  const duvar = noktaKatiMi(harita, onX, kutu.y + kutu.yukseklik / 2);
  const kenar = !noktaZeminMi(harita, onX, kutu.y + kutu.yukseklik + BALCIK.KENAR_YOKLAMA);
  return duvar || kenar;
}

export function balcikOlustur(kx, ky) {
  const baslangicX = kx * KARO + KARO / 2 - BALCIK.KUTU_GENISLIK / 2;
  const baslangicY = (ky + 1) * KARO - BALCIK.KUTU_YUKSEKLIK;

  return {
    tur: "balcik",
    durum: "DEVRIYE",
    x: baslangicX,
    y: baslangicY,
    genislik: BALCIK.KUTU_GENISLIK,
    yukseklik: BALCIK.KUTU_YUKSEKLIK,
    vx: 0,
    vy: 0,
    yon: 1,
    baslangicX,
    baslangicY,
    beklemeAdim: 0,
    yerde: true,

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
      this.beklemeAdim = 0;
      this.yerde = true;
    },
    hasarVerdi() {
      // Balçık hasar verince durum değişmez.
    },

    update(dt, dunya) {
      const harita = dunya.harita;
      const o = dunya.oyuncu;
      const m = this.merkez();

      if (this.durum === "DUR" && this.beklemeAdim > 0) this.beklemeAdim -= 1;

      const dx = o.x + o.genislik / 2 - m.x; // oyuncu KUTU merkezi (KO-70)
      const dy = o.y + o.yukseklik / 2 - m.y;
      const isik = dunya.isikMerkezi;
      const aydinlik = Math.hypot(m.x - isik.x, m.y - isik.y) <= dunya.isikYaricapi + EPS;

      const gecis = balcikDurumGecisi(this.durum, {
        dx,
        dy,
        onundeEngel: onundeEngelMi(harita, this.kutu(), this.yon),
        beklemeAdim: this.beklemeAdim,
      });
      this.durum = gecis.durum;
      this.beklemeAdim = gecis.durum === "DUR" ? (gecis.beklemeBaslat || this.beklemeAdim) : 0;
      if (gecis.yonuCevir) this.yon = -this.yon;

      // Yatay hız (yalnızca zemindeyken yürür)
      const carpan = aydinlik ? BALCIK.ISIK_HIZ_CARPANI : 1;
      let vx = 0;
      if (this.yerde) {
        if (this.durum === "DEVRIYE") {
          vx = onundeEngelMi(harita, this.kutu(), this.yon) ? 0 : this.yon * BALCIK.DEVRIYE_HIZI * carpan;
        } else if (this.durum === "KOVALA") {
          if (Math.abs(dx) > EPS) this.yon = dx > 0 ? 1 : -1;
          if (!onundeEngelMi(harita, this.kutu(), this.yon)) {
            // oyuncunun tam altına/üstüne gelince titremesin: adım, kalan mesafeyi aşmaz
            vx = this.yon * Math.min(BALCIK.KOVALAMA_HIZI * carpan, Math.abs(dx) / dt);
          }
        }
      }

      // Yerçekimi ve hareket
      const vy = Math.min(this.vy + HAREKET.YERCEKIMI * dt, HAREKET.MAKS_DUSME_HIZI);
      const s = hareketEt(harita, this.kutu(), vx * dt, vy * dt);
      this.x = s.x;
      this.y = s.y;
      this.yerde = s.yerde;
      this.vx = s.duvar !== 0 ? 0 : vx;
      this.vy = s.yerde || s.tavan ? 0 : vy;

      return { temas: kutuKesisirMi(this.kutu(), o), farkEtti: gecis.farkEtti };
    },

    draw(ctx, kamera, zaman = 0) {
      const m = this.merkez();
      const kare = kareIndeksi(zaman, dusmanlar.balcik.kareler.length, ANIMASYON.BALCIK_KARE_SURESI);
      spriteCiz(ctx, dusmanlar.balcik, kare, kamera.ekranX(m.x - KARO / 2), kamera.ekranY(this.y + this.yukseklik - KARO), {
        ayna: this.yon < 0,
      });
    },

    gozCiz(ctx, kamera) {
      const m = this.merkez();
      const r = BALCIK.GOZ_PARLAMA_YARICAPI;
      ctx.fillStyle = PALET.LAMBA;
      for (const ofs of GOZ_OFSET_X) {
        const ex = kamera.ekranX(m.x + this.yon * ofs);
        const ey = kamera.ekranY(this.y + this.yukseklik + GOZ_OFSET_ALT);
        ctx.fillRect(ex - r / 2, ey - r / 2, r, r);
      }
    },
  };
}
