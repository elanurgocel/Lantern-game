// src/game/oyunSahnesi.js — oyun sahnesi: güncelleme + kamera + çizim (sözleşme 4, 7.8, 10).
// Çizim yalnızca parametre olarak verilen ctx ile yapılır; tarayıcı nesnesine dokunulmaz.
import { ANIMASYON, EKRAN, GECIS, ISIK, KAPI, KONTROL_NOKTASI, KRISTAL, PALET, ZAMAN } from "../ayarlar.js";
import { fener } from "../art/fener.js";
import { karolar } from "../art/karolar.js";
import { nesneler } from "../art/nesneler.js";
import { karoMerkezi, karoVaryanti } from "../engine/harita.js";
import { KaranlikKatmani, isikCizimYaricapi, sonmeYaricapi } from "../engine/karanlik.js";
import { OLAY } from "../engine/olaylar.js";
import { kareIndeksi, spriteCiz } from "../engine/sprite.js";
import { animasyonKaresi, animasyonSec, oyuncuGorunurMu, oyuncuIsikNoktasi, oyuncuMerkezi, oyuncuSpriteKonumu } from "../player/oyuncu.js";
import { baslikCiz, bolumSonuCiz, duraklatmaCiz, kararmaCiz, olumCiz, oyunSonuCiz } from "../ui/ekranlar.js";
import { dokunmatikCiz } from "../ui/dokunmatik.js";
import { hudCiz, hudVerisiOlustur } from "../ui/hud.js";
import { DURUM } from "./durumlar.js";
import { isikYaricapi } from "./isik.js";

const ADIM_HZ = ZAMAN.ADIM_HZ;
const KARARMA_ADIMI = Math.round(GECIS.KARARMA_SURESI * ADIM_HZ);
const ONAY_ADIMI = Math.round(GECIS.ONAY_BEKLEMESI * ADIM_HZ);
const OYUN_SONU_ONAY_ADIMI = Math.round(GECIS.OYUN_SONU_ONAY_BEKLEMESI * ADIM_HZ);
const IKI_PI = Math.PI * 2;
const KENAR_PAYI = EKRAN.KARO; // ekran dışı ışık elemesinde ek pay (piksel)
const KARO = EKRAN.KARO;
const DUNYA_DURUMLARI = new Set([DURUM.OYNANIYOR, DURUM.DURAKLATMA, DURUM.SONME, DURUM.OLUM, DURUM.BOLUM_SONU, DURUM.OYUN_SONU]);
const HUD_DURUMLARI = new Set([DURUM.OYNANIYOR, DURUM.DURAKLATMA, DURUM.SONME]);

export class OyunSahnesi {
  /**
   * @param {{ oturum: import("./oyun.js").OyunOturumu, girdi: object, kamera: object, olaylar: object,
   *           sesSistemi?: { sessizMi(): boolean },
   *           tuvalUretici?: Function, spriteOnbellegi?: object }} p
   *   tuvalUretici / spriteOnbellegi yalnızca testler içindir (sahte tuval).
   */
  constructor({ oturum, girdi, kamera, olaylar, sesSistemi, tuvalUretici, spriteOnbellegi } = {}) {
    this.oturum = oturum;
    this.girdi = girdi;
    this.kamera = kamera;
    this.olaylar = olaylar;
    this.sesSistemi = sesSistemi ?? null;
    this.tuvalUretici = tuvalUretici;
    this.secenek = spriteOnbellegi ? { onbellek: spriteOnbellegi } : {};
    this.katman = null; // KaranlikKatmani: ilk çizimde tembel oluşturulur
    this.zaman = 0; // saniye; çizim/animasyon zamanı (duraklatmada donar)
    this.sonBolumVerisi = null; // son bolum-bitti yükü
    this.sonSebep = "isik"; // son oyuncu-sondu sebebi
    this.sonGecis = null; // son durum-degisti yükü (kararma efekti için)
    this.sonmeYaricap0 = 0; // sönme animasyonunun başlangıç yarıçapı
    this._cozuculer = [];
  }

  enter() {
    const ol = this.olaylar;
    this._cozuculer = [
      ol.dinle(OLAY.BOLUM_YUKLENDI, () => this._kameraOdakla()),
      ol.dinle(OLAY.OYUNCU_YENIDEN_DOGDU, () => this._kameraOdakla()),
      ol.dinle(OLAY.BOLUM_BITTI, (yuk) => {
        this.sonBolumVerisi = yuk;
      }),
      ol.dinle(OLAY.OYUNCU_SONDU, (yuk) => {
        this.sonSebep = yuk.sebep;
        const d = this.oturum.dunya;
        // Işık 0'a indiyse daire zaten 0'dır; kapanış animasyonu görünsün diye en küçük yarıçaptan başlatılır.
        this.sonmeYaricap0 = d ? Math.max(isikYaricapi(d.isik), ISIK.YARICAP_MIN) : 0;
      }),
      ol.dinle(OLAY.DURUM_DEGISTI, (yuk) => {
        this.sonGecis = yuk;
      }),
    ];
    this._kameraOdakla();
  }

  exit() {
    for (const coz of this._cozuculer) coz();
    this._cozuculer = [];
  }

  _kameraOdakla() {
    const d = this.oturum.dunya;
    if (!d) return;
    this.kamera.haritaAyarla(d.haritaGenislikPx, d.haritaYukseklikPx);
    this.kamera.odakla(oyuncuMerkezi(d.oyuncu));
  }

  update() {
    const o = this.oturum;
    o.guncelle(this.girdi);
    if (o.durum !== DURUM.DURAKLATMA) this.zaman += ZAMAN.ADIM;
    const d = o.dunya;
    if (d && (o.durum === DURUM.OYNANIYOR || o.durum === DURUM.SONME)) this.kamera.takipEt(oyuncuMerkezi(d.oyuncu));
  }

  // ------------------------------------------------------------------ çizim

  draw(ctx) {
    const o = this.oturum;
    ctx.fillStyle = PALET.ZIFIRI;
    ctx.fillRect(0, 0, EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
    const d = o.dunya;
    if (o.durum === DURUM.BASLIK || !d || !DUNYA_DURUMLARI.has(o.durum)) {
      baslikCiz(ctx, { enIyiSure: o.enIyiSure, zaman: this.zaman, dokunmatik: this._dokunmatik() }, this.secenek);
    } else {
      this._dunyaCiz(ctx, d);
      if (HUD_DURUMLARI.has(o.durum)) hudCiz(ctx, hudVerisiOlustur(d), this.secenek);
      this._ekranCiz(ctx, d);
    }
    const oran = this._kararmaOrani();
    if (oran > 0) kararmaCiz(ctx, oran);
    this._dokunmatikCiz(ctx);
  }

  _dokunmatik() {
    return this.girdi?.dokunmatikEtkin?.() === true;
  }

  /** Dokunmatik düğmeler: karartma ve ekran katmanlarının üstünde, ekran koordinatında (kamera dönüşümü yok; dönüşüm sıfırlanır). */
  _dokunmatikCiz(ctx) {
    if (!this._dokunmatik()) return;
    ctx.save?.();
    ctx.setTransform?.(1, 0, 0, 1, 0, 0);
    dokunmatikCiz(
      ctx,
      {
        etkin: true,
        basili: this.girdi.basiliDugmeler(),
        durum: this.oturum.durum,
        sessiz: this.sesSistemi ? this.sesSistemi.sessizMi() : false,
      },
      this.secenek,
    );
    ctx.restore?.();
  }

  /** Durum başında GECIS.KARARMA_SURESI boyunca siyahtan açılır (duraklatma/sönme geçişlerinde yok). */
  _kararmaOrani() {
    const g = this.sonGecis;
    const o = this.oturum;
    if (g) {
      if (g.yeni === DURUM.SONME || g.yeni === DURUM.DURAKLATMA) return 0;
      if (g.onceki === DURUM.DURAKLATMA && g.yeni === DURUM.OYNANIYOR) return 0;
    }
    return Math.max(0, 1 - o.durumAdimi / KARARMA_ADIMI);
  }

  _ekranCiz(ctx, d) {
    const o = this.oturum;
    const dok = this._dokunmatik();
    switch (o.durum) {
      case DURUM.DURAKLATMA:
        duraklatmaCiz(ctx, { ...(this.sesSistemi ? { sessiz: this.sesSistemi.sessizMi() } : {}), dokunmatik: dok }, this.secenek);
        break;
      case DURUM.OLUM:
        olumCiz(ctx, { sebep: d.sonmeSebebi ?? this.sonSebep, onayHazir: o.durumAdimi >= ONAY_ADIMI, zaman: this.zaman, dokunmatik: dok }, this.secenek);
        break;
      case DURUM.BOLUM_SONU: {
        const b = this.sonBolumVerisi ?? { ad: d.bolumAdi, sure: o.toplamSure(), kristal: d.kristalSayisi, toplamKristal: d.toplamKristal, olum: d.olumSayisi };
        bolumSonuCiz(
          ctx,
          { bolumAdi: b.ad, sure: b.sure, kristal: b.kristal, toplamKristal: b.toplamKristal, olum: b.olum, onayHazir: o.durumAdimi >= ONAY_ADIMI, zaman: this.zaman, dokunmatik: dok },
          this.secenek,
        );
        break;
      }
      case DURUM.OYUN_SONU:
        oyunSonuCiz(
          ctx,
          {
            toplamSure: o.toplamSure(),
            toplamOlum: o.toplamOlumSayisi(),
            enIyiSure: o.enIyiSure,
            yeniRekor: o.yeniRekor,
            onayHazir: o.durumAdimi >= OYUN_SONU_ONAY_ADIMI,
            zaman: this.zaman,
            dokunmatik: dok,
          },
          this.secenek,
        );
        break;
      default:
    }
  }

  /** Sözleşme 10.3: karolar, nesneler, düşmanlar, oyuncu, karanlık katmanı, düşman gözleri. */
  _dunyaCiz(ctx, d) {
    const kam = this.kamera;
    const t = this.zaman;
    const sec = this.secenek;
    const h = d.harita;

    // 2. Karolar
    const a = kam.gorunurKaroAraligi(h.genislik, h.yukseklik);
    for (let ky = a.ky0; ky <= a.ky1; ky++) {
      for (let kx = a.kx0; kx <= a.kx1; kx++) {
        const c = h.satirlar[ky][kx];
        if (c === "#") {
          const ustuAcik = ky > 0 && h.satirlar[ky - 1][kx] !== "#";
          const sprite = ustuAcik ? karolar.kayaUst : karolar.kaya;
          spriteCiz(ctx, sprite, karoVaryanti(kx, ky, sprite.kareler.length), kam.ekranX(kx * KARO), kam.ekranY(ky * KARO), sec);
        } else if (c === "=") {
          spriteCiz(ctx, karolar.platform, 0, kam.ekranX(kx * KARO), kam.ekranY(ky * KARO), sec);
        }
      }
    }

    // 3. Sivri kayalar, kapı, kontrol noktaları, kristaller
    for (const s of d.sivriKayalar) spriteCiz(ctx, karolar.sivriKaya, 0, kam.ekranX(s.kx * KARO), kam.ekranY(s.ky * KARO), sec);
    const kapiSprite = d.kapi.acik ? nesneler.kapiAcik : nesneler.kapiKapali;
    const kapiKare = d.kapi.acik ? kareIndeksi(t, kapiSprite.kareler.length, ANIMASYON.KAPI_KARE_SURESI) : 0;
    spriteCiz(ctx, kapiSprite, kapiKare, kam.ekranX(d.kapi.kx * KARO), kam.ekranY(d.kapi.ky * KARO), sec);
    for (const c of d.kontrolNoktalari) {
      const sprite = c.etkin ? nesneler.kontrolNoktasiAktif : nesneler.kontrolNoktasiPasif;
      const kare = c.etkin ? kareIndeksi(t, sprite.kareler.length, ANIMASYON.ISARET_FENERI_KARE_SURESI) : 0;
      spriteCiz(ctx, sprite, kare, kam.ekranX(c.kx * KARO), kam.ekranY(c.ky * KARO), sec);
    }
    const salinim = Math.sin((IKI_PI * t) / KRISTAL.SALINIM_PERIYODU) * KRISTAL.SALINIM_GENLIGI;
    for (const k of d.kristaller) {
      if (k.toplandi) continue;
      const kare = kareIndeksi(t, nesneler.kristal.kareler.length, ANIMASYON.KRISTAL_KARE_SURESI);
      spriteCiz(ctx, nesneler.kristal, kare, kam.ekranX(k.kx * KARO), kam.ekranY(k.ky * KARO + salinim), sec);
    }

    // 4. Düşman gövdeleri
    for (const e of d.dusmanlar) e.draw(ctx, kam, t);

    // 5. Oyuncu
    const o = d.oyuncu;
    if (o.sonuk || oyuncuGorunurMu(o)) {
      const ad = animasyonSec(o);
      const sprite = fener[ad];
      const p = oyuncuSpriteKonumu(o);
      spriteCiz(ctx, sprite, animasyonKaresi(ad, sprite.kareler.length, t), kam.ekranX(p.x), kam.ekranY(p.y), { ...sec, ayna: o.bakis < 0 });
    }

    // 6. Karanlık katmanı
    this.katman ??= new KaranlikKatmani(EKRAN.GENISLIK, EKRAN.YUKSEKLIK, ...(this.tuvalUretici ? [this.tuvalUretici] : []));
    this.katman.ciz(ctx, this._isiklar(d));

    // 7. Düşman gözleri
    for (const e of d.dusmanlar) e.gozCiz(ctx, kam);
  }

  /** Sözleşme 10.2: ekran koordinatlı ışık listesi. */
  _isiklar(d) {
    const kam = this.kamera;
    const durum = this.oturum.durum;
    const isiklar = [];
    const ekle = (x, y, yaricap) => {
      const ex = kam.ekranX(x);
      const ey = kam.ekranY(y);
      if (ex + yaricap + KENAR_PAYI < 0 || ex - yaricap - KENAR_PAYI > EKRAN.GENISLIK) return;
      if (ey + yaricap + KENAR_PAYI < 0 || ey - yaricap - KENAR_PAYI > EKRAN.YUKSEKLIK) return;
      isiklar.push({ x: ex, y: ey, yaricap });
    };
    if (durum !== DURUM.OLUM) {
      const nokta = oyuncuIsikNoktasi(d.oyuncu);
      let r;
      if (durum === DURUM.SONME) r = sonmeYaricapi(this.sonmeYaricap0, this.oturum.durumAdimi * ZAMAN.ADIM, GECIS.SONME_ANIMASYONU);
      else r = isikCizimYaricapi(isikYaricapi(d.isik), d.isik, this.zaman);
      ekle(nokta.x, nokta.y, r);
    }
    for (const k of d.kristaller) {
      if (!k.toplandi) {
        const m = karoMerkezi(k.kx, k.ky);
        ekle(m.x, m.y, KRISTAL.PARLAMA_YARICAPI);
      }
    }
    for (const c of d.kontrolNoktalari) {
      const m = karoMerkezi(c.kx, c.ky);
      ekle(m.x, m.y, c.etkin ? KONTROL_NOKTASI.PARLAMA_YARICAPI_AKTIF : KONTROL_NOKTASI.PARLAMA_YARICAPI_PASIF);
    }
    const km = karoMerkezi(d.kapi.kx, d.kapi.ky);
    ekle(km.x, km.y, d.kapi.acik ? KAPI.PARLAMA_YARICAPI_ACIK : KAPI.PARLAMA_YARICAPI_KAPALI);
    return isiklar;
  }
}
