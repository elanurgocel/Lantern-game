// tests/fizik.test.js — src/physics/karo.js ve carpisma.js (KO-12 fizik kısmı, KO-17, KO-18 fizik kısmı)
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, haritaKur, blok, rastgele, kutuKayaIcinde, kutuKesisir } from "./yardimci/ortak.js";
import { HAREKET, ZAMAN } from "../src/ayarlar.js";

const K = await yukle("src/physics/karo.js");
const C = await yukle("src/physics/carpisma.js");

// 10x6 harita: kenarlar '#'; (4,3) '#' blok; (6,2) '=' platform
const H = haritaKur(10, 6, (t) => {
  t[3][4] = "#";
  t[2][6] = "=";
});
const kutu = (x, y, g = 10, yy = 14) => ({ x, y, genislik: g, yukseklik: yy });

test("karo: karoTuru/katiMi/tekYonluMu ve harita dışı '#'", () => {
  assert.equal(K.karoTuru(H, 4, 3), "#");
  assert.equal(K.karoTuru(H, 6, 2), "=");
  assert.equal(K.karoTuru(H, 2, 2), ".");
  assert.equal(K.karoTuru(H, -1, 2), "#");
  assert.equal(K.karoTuru(H, 2, 99), "#");
  assert.equal(K.katiMi(H, 4, 3), true);
  assert.equal(K.katiMi(H, 6, 2), false);
  assert.equal(K.tekYonluMu(H, 6, 2), true);
  assert.equal(K.tekYonluMu(H, 4, 3), false);
});

test("karo: pikseldenKaroya (negatifte floor) ve noktaTuru/noktaKatiMi/noktaZeminMi", () => {
  assert.equal(K.pikseldenKaroya(0), 0);
  assert.equal(K.pikseldenKaroya(15.99), 0);
  assert.equal(K.pikseldenKaroya(16), 1);
  assert.equal(K.pikseldenKaroya(-0.01), -1);
  assert.equal(K.noktaTuru(H, 4 * 16 + 3, 3 * 16 + 3), "#");
  assert.equal(K.noktaKatiMi(H, 4 * 16 + 3, 3 * 16 + 3), true);
  assert.equal(K.noktaKatiMi(H, 6 * 16 + 3, 2 * 16 + 3), false);
  assert.equal(K.noktaZeminMi(H, 6 * 16 + 3, 2 * 16 + 3), true);
  assert.equal(K.noktaZeminMi(H, 4 * 16 + 3, 3 * 16 + 3), true);
  assert.equal(K.noktaZeminMi(H, 2 * 16, 2 * 16), false);
});

test("karo: kutuKatiKesisiyorMu yalnızca '#'; tek yönlü sayılmaz, kenar teması kesişim değil", () => {
  assert.equal(K.kutuKatiKesisiyorMu(H, kutu(4 * 16 + 1, 3 * 16 + 1)), true);
  assert.equal(K.kutuKatiKesisiyorMu(H, kutu(6 * 16 + 1, 2 * 16 + 1)), false);
  assert.equal(K.kutuKatiKesisiyorMu(H, kutu(4 * 16 - 10, 3 * 16)), false, "yan yüze değen kutu");
  assert.equal(K.kutuKatiKesisiyorMu(H, kutu(2 * 16, 3 * 16 - 14)), false, "üst yüze değen kutu");
});

test("carpisma: kutuKesisirMi katı kesişim ve kutuMerkezi", () => {
  assert.equal(C.kutuKesisirMi(kutu(0, 0), kutu(5, 5)), true);
  assert.equal(C.kutuKesisirMi(kutu(0, 0), kutu(10, 0)), false, "yalnızca kenar değiyor");
  assert.equal(C.kutuKesisirMi(kutu(0, 0), kutu(0, 14)), false);
  assert.equal(C.kutuKesisirMi(kutu(0, 0), kutu(9.999, 13.999)), true);
  assert.deepEqual(C.kutuMerkezi(kutu(10, 20)), { x: 15, y: 27 });
});

test("carpisma: zeminTuru — altındaki satır; '#' önceliği; sınırda sonraki satır; boşluk null", () => {
  const h = haritaKur(10, 6, (t) => {
    t[3][3] = "=";
    t[3][4] = "#";
  });
  // kutu (3,2) karosunda duruyor: alt kenar = 48 = karo sınırı -> bir sonraki satır (3. satır)
  assert.equal(C.zeminTuru(h, kutu(3 * 16 + 3, 48 - 14)), "=");
  assert.equal(C.zeminTuru(h, kutu(4 * 16 + 3, 48 - 14)), "#");
  assert.equal(C.zeminTuru(h, kutu(3 * 16 + 11, 48 - 14)), "#", "iki karoya yayılırsa '#' önceliklidir");
  assert.equal(C.zeminTuru(h, kutu(1 * 16 + 3, 48 - 14)), null);
  assert.equal(C.zeminTuru(h, kutu(3 * 16 + 3, 48 - 14 + 5e-7)), "=", "1e-6 toleransı");
  assert.equal(C.zeminTuru(h, kutu(3 * 16 + 3, 20)), null, "havada (altı boş)");
});

test("carpisma: hareketEtX duvara yapışır, carpti/yon, '=' yatayda engel değil, girdi değişmez", () => {
  const k = kutu(2 * 16, 3 * 16 + 1);
  const kopya = { ...k };
  const s = C.hareketEtX(H, k, 40);
  assert.equal(s.carpti, true);
  assert.equal(s.yon, 1);
  assert.equal(s.x, 4 * 16 - 10);
  assert.deepEqual(k, kopya, "girdi kutusu değiştirilmemeli");
  const sol = C.hareketEtX(H, kutu(5 * 16 + 4, 3 * 16 + 1), -40);
  assert.equal(sol.carpti, true);
  assert.equal(sol.yon, -1);
  assert.equal(sol.x, 5 * 16);
  const serbest = C.hareketEtX(H, kutu(2 * 16, 16 + 1), 5);
  assert.equal(serbest.carpti, false);
  assert.equal(serbest.yon, 0);
  assert.equal(serbest.x, 2 * 16 + 5);
  const platform = C.hareketEtX(H, kutu(5 * 16 + 2, 2 * 16 + 1, 10, 10), 12);
  assert.equal(platform.carpti, false, "'=' yandan geçilir");
  const dis = C.hareketEtX(H, kutu(16 + 1, 16 + 1), -100);
  assert.equal(dis.x, 16, "harita dışı '#': sol çerçeve");
});

test("KO-12: hareketEtY tavana çarpar ve yere iner", () => {
  const yukari = C.hareketEtY(H, kutu(2 * 16, 16 + 4), -10);
  assert.equal(yukari.tavan, true);
  assert.equal(yukari.yerde, false);
  assert.equal(yukari.y, 16, "üstteki çerçeve karosunun alt yüzüne yapışır");
  const asagi = C.hareketEtY(H, kutu(2 * 16, 5 * 16 - 14 - 3), 8);
  assert.equal(asagi.yerde, true);
  assert.equal(asagi.tavan, false);
  assert.equal(asagi.y, 5 * 16 - 14);
  const sifir = C.hareketEtY(H, kutu(2 * 16, 5 * 16 - 14), 0);
  assert.deepEqual(sifir, { y: 5 * 16 - 14, yerde: false, tavan: false });
  const blokUstu = C.hareketEtY(H, kutu(4 * 16 + 3, 3 * 16 - 14 - 2), 6);
  assert.equal(blokUstu.yerde, true);
  assert.equal(blokUstu.y, 3 * 16 - 14);
});

test("KO-17: tek yönlü platform — yukarıdan inerken durdurur, alttan geçilir", () => {
  const h = haritaKur(10, 8, (t) => blok(t, 3, 4, 6, 4, "="));
  const ust = 4 * 16;
  const iner = C.hareketEtY(h, kutu(4 * 16, ust - 14 - 2), 6);
  assert.equal(iner.yerde, true);
  assert.equal(iner.y, ust - 14);
  const tam = C.hareketEtY(h, kutu(4 * 16, ust - 14), 4);
  assert.equal(tam.yerde, true, "tam üstünde duran kutu (önceki alt == üst) durur");
  const alttan = C.hareketEtY(h, kutu(4 * 16, 5 * 16 + 2), -10);
  assert.equal(alttan.tavan, false, "alttan yükselen platformdan geçer");
  assert.equal(alttan.y, 5 * 16 + 2 - 10);
  const icinde = C.hareketEtY(h, kutu(4 * 16, ust - 5), 3);
  assert.equal(icinde.yerde, false, "önceki alt kenarı platform üstünden aşağıdaysa (içeride) tutulmaz");
  const yandan = C.hareketEt(h, kutu(2 * 16, 4 * 16 + 1, 10, 10), 30, 0);
  assert.equal(yandan.duvar, 0);
  assert.ok(yandan.x > 2 * 16 + 29, "yandan girilirse geçer");
});

test("KO-18: tekYonluYokSay seçeneği '=' platformu yok sayar, '#' engel kalır", () => {
  const h = haritaKur(10, 10, (t) => {
    blok(t, 3, 4, 6, 4, "=");
    blok(t, 3, 8, 6, 8, "#");
  });
  const k = kutu(4 * 16, 4 * 16 - 14);
  const normal = C.hareketEtY(h, k, 8);
  assert.equal(normal.yerde, true);
  const yoksay = C.hareketEtY(h, k, 8, { tekYonluYokSay: true });
  assert.equal(yoksay.yerde, false);
  assert.equal(yoksay.y, k.y + 8);
  const kaya = C.hareketEtY(h, kutu(4 * 16, 8 * 16 - 14 - 2), 8, { tekYonluYokSay: true });
  assert.equal(kaya.yerde, true, "'#' tekYonluYokSay ile de engel");
});

test("hareketEt = önce X sonra Y; duvar alanı X çarpışma yönü", () => {
  const s = C.hareketEt(H, kutu(2 * 16 + 4, 3 * 16 + 1), 40, 6);
  assert.equal(s.duvar, 1);
  assert.equal(s.x, 4 * 16 - 10);
  assert.equal(s.yerde, false, "x'te kaya karosuna yapıştıktan sonra y: karonun yanında, altı boş");
});

test("tünelleme: azami düşme adımı (8 px) ile 1 karo kalınlığında zemini geçmek mümkün değil", () => {
  const adim = HAREKET.MAKS_DUSME_HIZI * ZAMAN.ADIM;
  assert.ok(adim < 16, "adım karo boyutundan küçük olmalı");
  const h = haritaKur(8, 12, (t) => {
    blok(t, 1, 8, 6, 8, "#"); // tek karo kalınlığında zemin
    blok(t, 1, 9, 6, 10, ".");
  });
  const r = rastgele(7);
  for (let deneme = 0; deneme < 300; deneme++) {
    let k = kutu(20 + r() * 60, 20 + r() * 40);
    for (let n = 0; n < 60; n++) {
      const s = C.hareketEtY(h, k, adim);
      k = { ...k, y: s.y };
      assert.ok(k.y + k.yukseklik <= 8 * 16 + 1e-9, `deneme ${deneme}: zemini geçti (y=${k.y})`);
    }
  }
});

test("tünelleme: azami yatay hızda 1 karo kalınlığında duvarı geçmek mümkün değil", () => {
  const adim = HAREKET.MAKS_HIZ_X * ZAMAN.ADIM;
  const h = haritaKur(16, 6, (t) => blok(t, 8, 1, 8, 4, "#"));
  let x = 20;
  for (let n = 0; n < 200; n++) x = C.hareketEtX(h, kutu(x, 2 * 16), adim).x;
  assert.ok(x + 10 <= 8 * 16 + 1e-9);
});

test("KO-12: rastgele hareketle 10 000 adım boyunca kutu hiçbir '#' ile kesişmez (hareketEt)", () => {
  const h = haritaKur(30, 20, (t) => {
    blok(t, 5, 12, 9, 14, "#");
    blok(t, 14, 6, 14, 17, "#");
    blok(t, 18, 10, 24, 10, "=");
    blok(t, 20, 3, 26, 4, "#");
    t[15][12] = "#";
  });
  const r = rastgele(12345);
  let k = kutu(40, 200);
  assert.equal(kutuKayaIcinde(h, k), false);
  for (let n = 0; n < 10000; n++) {
    const dx = (r() - 0.5) * 6;
    const dy = (r() - 0.45) * 16;
    const s = C.hareketEt(h, k, dx, dy, r() < 0.2 ? { tekYonluYokSay: true } : undefined);
    k = { ...k, x: s.x, y: s.y };
    assert.equal(kutuKayaIcinde(h, k), false, `adım ${n}: kutu kayanın içinde (${k.x}, ${k.y})`);
    assert.equal(kutuKesisir(k, { x: -100, y: -100, genislik: 1, yukseklik: 1 }), false);
  }
});

test("hareketEtY: kutu argümanı değiştirilmez", () => {
  const k = kutu(2 * 16, 20);
  const kopya = { ...k };
  C.hareketEtY(H, k, 30);
  assert.deepEqual(k, kopya);
});
