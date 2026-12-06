// src/engine/demo.js
// Motor demosu: yalnızca src/engine/ ve src/ayarlar.js kullanır; oyun modüllerine bağımlı değildir.
// Modül düzeyinde tarayıcıya dokunmaz; demoBaslat() çağrılınca çalışır (demo.html çağırır).

import { EKRAN, HAREKET, ISIK, KRISTAL, OYUNCU, PALET } from "../ayarlar.js";
import {
  Girdi,
  Kamera,
  KaranlikKatmani,
  OLAY,
  OlayYayici,
  OyunDongusu,
  SahneYoneticisi,
  ctxHazirla,
  haritaAyristir,
  karoMerkezi,
  spriteCiz,
  tuvaliPencereyeUydur,
} from "./index.js";

/** Demo bölümü: kamera kaydırması görünsün diye ekrandan büyük. */
export function demoBolumuOlustur() {
  const g = 40;
  const y = 18;
  const satirlar = [];
  for (let r = 0; r < y; r++) {
    let satir = "";
    for (let c = 0; c < g; c++) {
      const cerceve = r === 0 || r === y - 1 || c === 0 || c === g - 1;
      satir += cerceve || (c % 9 === 5 && r > 4 && r < 12) ? "#" : ".";
    }
    satirlar.push(satir);
  }
  const koy = (kx, ky, ch) => {
    satirlar[ky] = satirlar[ky].slice(0, kx) + ch + satirlar[ky].slice(kx + 1);
  };
  koy(2, 2, "P");
  koy(g - 3, y - 3, "E");
  for (const [kx, ky] of [[8, 3], [14, 12], [20, 5], [26, 14], [33, 4]]) koy(kx, ky, "*");
  return { ad: "Demo", harita: satirlar };
}

// Yer tutucu sprite: 16x16 kare, "a" gövde, "b" göz. Ayna denemesi için asimetrik.
const KARE_SPRITE = {
  palet: { a: PALET.METAL, b: PALET.LAMBA, c: PALET.METAL_ACIK },
  kareler: [
    [
      "................",
      "................",
      "...cccccccccc...",
      "...caaaaaaaaac..",
      "...caaaaaaaaac..",
      "...caabbaabbac..",
      "...caabbaabbac..",
      "...caaaaaaaaac..",
      "...caaaaaaaaac..",
      "...caaaaaaaaac..",
      "...caaaaacaaac..",
      "...caaaaaaaaac..",
      "...cccccccccc...",
      "................",
      "................",
      "................",
    ],
  ],
};

function kesisir(a, b) {
  return a.x < b.x + b.g && a.x + a.g > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

class BaslikSahnesi {
  constructor(demo) {
    this.demo = demo;
  }
  enter() {}
  exit() {}
  update() {
    if (this.demo.girdi.eylemBasildi("ONAY")) this.demo.sahneler.gec("oyun");
  }
  draw(ctx) {
    ctx.fillStyle = PALET.ZIFIRI;
    ctx.fillRect(0, 0, EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
    ctx.fillStyle = PALET.METIN;
    ctx.font = "12px monospace";
    ctx.fillText("Motor demosu", 100, 70);
    ctx.font = "8px monospace";
    ctx.fillText("Enter / Space: basla  -  Ok tuslari: hareket", 40, 100);
  }
}

class OyunSahnesi {
  constructor(demo) {
    this.demo = demo;
    this.bolum = haritaAyristir(demoBolumuOlustur());
    this.kamera = new Kamera(this.bolum.haritaGenislikPx, this.bolum.haritaYukseklikPx);
    this.karanlik = null;
    this.zaman = 0;
  }
  enter() {
    const b = this.bolum;
    const m = karoMerkezi(b.baslangic.kx, b.baslangic.ky);
    this.kutu = { x: m.x - OYUNCU.KUTU_GENISLIK / 2, y: m.y - OYUNCU.KUTU_YUKSEKLIK / 2, g: OYUNCU.KUTU_GENISLIK, h: OYUNCU.KUTU_YUKSEKLIK };
    this.kristaller = b.kristaller.map((k) => ({ ...k, alindi: false }));
    this.sayac = 0;
    this.sonMesaj = "";
    this.bakis = 1;
    this.zaman = 0;
    this.kamera.odakla({ x: m.x, y: m.y });
    this._coz = this.demo.olaylar.dinle(OLAY.KRISTAL_TOPLANDI, (yuk) => {
      this.sayac = yuk.sayac;
      this.sonMesaj = `olay: ${OLAY.KRISTAL_TOPLANDI} (${yuk.sayac})`;
    });
  }
  exit() {
    this._coz?.();
  }
  _katiMi(kx, ky) {
    const { genislik, yukseklik, satirlar } = this.bolum.harita;
    return kx < 0 || ky < 0 || kx >= genislik || ky >= yukseklik || satirlar[ky][kx] === "#";
  }
  _carpar(kutu) {
    const k = EKRAN.KARO;
    for (let ky = Math.floor(kutu.y / k); ky <= Math.floor((kutu.y + kutu.h - 1e-6) / k); ky++)
      for (let kx = Math.floor(kutu.x / k); kx <= Math.floor((kutu.x + kutu.g - 1e-6) / k); kx++)
        if (this._katiMi(kx, ky)) return true;
    return false;
  }
  update(dt) {
    const girdi = this.demo.girdi;
    this.zaman += dt;
    const yon = girdi.yatayYon();
    const dikey = (girdi.tusBasili("ArrowDown") ? 1 : 0) - (girdi.tusBasili("ArrowUp") ? 1 : 0);
    if (yon !== 0) this.bakis = yon;
    const hiz = HAREKET.MAKS_HIZ_X;
    const nx = { ...this.kutu, x: this.kutu.x + yon * hiz * dt };
    if (!this._carpar(nx)) this.kutu = nx;
    const ny = { ...this.kutu, y: this.kutu.y + dikey * hiz * dt };
    if (!this._carpar(ny)) this.kutu = ny;
    for (const k of this.kristaller) {
      if (k.alindi) continue;
      const m = karoMerkezi(k.kx, k.ky);
      const kk = { x: m.x - KRISTAL.KUTU / 2, y: m.y - KRISTAL.KUTU / 2, g: KRISTAL.KUTU, h: KRISTAL.KUTU };
      if (kesisir(this.kutu, kk)) {
        k.alindi = true;
        this.demo.olaylar.yayimla(OLAY.KRISTAL_TOPLANDI, { sayac: this.kristaller.filter((c) => c.alindi).length });
      }
    }
    if (girdi.eylemBasildi("ZIPLA")) this.sonMesaj = "girdi: ZIPLA bu adimda yeni basildi (kenar)";
    this.kamera.takipEt({ x: this.kutu.x + this.kutu.g / 2, y: this.kutu.y + this.kutu.h / 2 });
  }
  draw(ctx) {
    const kam = this.kamera;
    ctx.fillStyle = PALET.KAYA_KOYU;
    ctx.fillRect(0, 0, EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
    const { genislik, yukseklik, satirlar } = this.bolum.harita;
    const a = kam.gorunurKaroAraligi(genislik, yukseklik);
    for (let ky = a.ky0; ky <= a.ky1; ky++) {
      for (let kx = a.kx0; kx <= a.kx1; kx++) {
        if (satirlar[ky][kx] === "#") {
          ctx.fillStyle = PALET.KAYA_ORTA;
          ctx.fillRect(kam.ekranX(kx * EKRAN.KARO), kam.ekranY(ky * EKRAN.KARO), EKRAN.KARO, EKRAN.KARO);
        }
      }
    }
    const kapi = karoMerkezi(this.bolum.kapi.kx, this.bolum.kapi.ky);
    ctx.fillStyle = PALET.LAMBA_TURUNCU;
    ctx.fillRect(kam.ekranX(kapi.x - 6), kam.ekranY(kapi.y - 8), 12, 16);
    const isiklar = [];
    const merkezX = kam.ekranX(this.kutu.x + this.kutu.g / 2 - this.bakis * OYUNCU.ISIK_NOKTASI_OFSET_X);
    const merkezY = kam.ekranY(this.kutu.y + this.kutu.h / 2 + OYUNCU.ISIK_NOKTASI_OFSET_Y);
    isiklar.push({ x: merkezX, y: merkezY, yaricap: ISIK.YARICAP_MAX * (0.75 + 0.25 * Math.sin(this.zaman)) });
    for (const k of this.kristaller) {
      if (k.alindi) continue;
      const m = karoMerkezi(k.kx, k.ky);
      ctx.fillStyle = PALET.KRISTAL;
      ctx.fillRect(kam.ekranX(m.x - 3), kam.ekranY(m.y - 4), 6, 8);
      isiklar.push({ x: kam.ekranX(m.x), y: kam.ekranY(m.y), yaricap: KRISTAL.PARLAMA_YARICAPI });
    }
    spriteCiz(ctx, KARE_SPRITE, 0, kam.ekranX(this.kutu.x) - OYUNCU.SPRITE_OFSET_X, kam.ekranY(this.kutu.y) - OYUNCU.SPRITE_OFSET_Y, {
      ayna: this.bakis < 0,
    });
    if (!this.karanlik) this.karanlik = new KaranlikKatmani();
    this.karanlik.ciz(ctx, isiklar);
    ctx.fillStyle = PALET.METIN;
    ctx.font = "8px monospace";
    ctx.fillText(`kristal ${this.sayac}/${this.kristaller.length}  kamera ${kam.gorunenX},${kam.gorunenY}`, 4, 10);
    ctx.fillText(this.sonMesaj, 4, EKRAN.YUKSEKLIK - 6);
  }
}

/**
 * Demoyu başlatır.
 * @param {HTMLCanvasElement} tuval
 * @param {Window} pencere  innerWidth/innerHeight ve addEventListener sağlayan nesne (window)
 * @returns {{ dongu: OyunDongusu, girdi: Girdi, sahneler: SahneYoneticisi, olaylar: OlayYayici }}
 */
export function demoBaslat(tuval, pencere) {
  // Sıra (sözleşme 12): önce boyut, sonra bağlam hazırlığı. tuvaliPencereyeUydur boyutu yalnızca farklıysa atar ve
  // atarsa bağlamı kendisi yeniden hazırlar; ctx'i vermek ek güvence içindir.
  const ctx = tuval.getContext("2d");
  const uydur = () => tuvaliPencereyeUydur(tuval, pencere, { ctx });
  uydur();
  ctxHazirla(ctx);
  const demo = { girdi: new Girdi(), olaylar: new OlayYayici(), sahneler: new SahneYoneticisi() };
  demo.sahneler.kaydet("baslik", new BaslikSahnesi(demo));
  demo.sahneler.kaydet("oyun", new OyunSahnesi(demo));
  demo.sahneler.gec("baslik", null, { aninda: true });
  demo.girdi.olayBagla(pencere);
  pencere.addEventListener("resize", uydur);
  demo.dongu = new OyunDongusu({
    guncelle: (dt) => demo.sahneler.update(dt),
    adimSonrasi: () => demo.girdi.adimSonu(),
    ciz: () => demo.sahneler.draw(ctx),
  });
  demo.dongu.baslat();
  return demo;
}
