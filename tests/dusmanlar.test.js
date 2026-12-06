// tests/dusmanlar.test.js — src/game/enemies/: KO-37 (sifirla), KO-38…KO-46, KO-70
// Düşmanlar yalnızca sözleşmedeki asgari dunya alanlarıyla (harita, oyuncu kutusu, isikYaricapi, isikMerkezi) sürülür.
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, haritaKur, blok, rastgele, kutuKayaIcinde, yakin, sahteOffscreenKur, sahteCtx } from "./yardimci/ortak.js";
import { YARASA, BALCIK, ISIK, ZAMAN, OYUNCU, HAREKET } from "../src/ayarlar.js";

const Y = await yukle("src/game/enemies/yarasa.js");
const B = await yukle("src/game/enemies/balcik.js");
const X = await yukle("src/game/enemies/index.js");
const Ka = await yukle("src/engine/kamera.js");

const A = ZAMAN.ADIM_HZ;
const adimSayisi = (s) => Math.round(s * A);
const isikYaricapi = (isik) => (isik <= 0 ? 0 : ISIK.YARICAP_MIN + (ISIK.YARICAP_MAX - ISIK.YARICAP_MIN) * (isik / ISIK.MAKS));

// Oyuncu: yalnızca kutu alanları. merkez (cx, cy) verilir.
function oyuncuMerkezde(cx, cy) {
  return { x: cx - OYUNCU.KUTU_GENISLIK / 2, y: cy - OYUNCU.KUTU_YUKSEKLIK / 2, genislik: OYUNCU.KUTU_GENISLIK, yukseklik: OYUNCU.KUTU_YUKSEKLIK };
}
function dunyaYap(harita, { oyuncu, isikYaricapi: r = 72, isikMerkezi } = {}) {
  const o = oyuncu ?? oyuncuMerkezde(-5000, -5000);
  return { harita, oyuncu: o, isikYaricapi: r, isikMerkezi: isikMerkezi ?? { x: o.x + o.genislik / 2, y: o.y + o.yukseklik / 2 + OYUNCU.ISIK_NOKTASI_OFSET_Y } };
}
function oyuncuyuKoy(dunya, cx, cy, isikAyri = true) {
  const o = dunya.oyuncu;
  o.x = cx - o.genislik / 2;
  o.y = cy - o.yukseklik / 2;
  if (isikAyri) dunya.isikMerkezi = { x: cx, y: cy + OYUNCU.ISIK_NOKTASI_OFSET_Y };
}
const merkez = (d) => ({ x: d.x + d.genislik / 2, y: d.y + d.yukseklik / 2 });
const kutuOf = (d) => ({ x: d.x, y: d.y, genislik: d.genislik, yukseklik: d.yukseklik });

// Geniş açık oda: 60 x 20 karo
const ACIK = haritaKur(60, 20);
const ACIK_DUNYA = () => dunyaYap(ACIK);

// ---------------------------------------------------------------- oluşturma

test("yarasaOlustur: kutu karo merkezine ortalı, DEVRIYE, yon 1, ev = karo merkezi, 12x8", () => {
  const y = Y.yarasaOlustur(10, 5);
  assert.equal(y.tur, "yarasa");
  assert.equal(y.durum, "DEVRIYE");
  assert.equal(y.yon, 1);
  assert.equal(y.genislik, YARASA.KUTU_GENISLIK);
  assert.equal(y.yukseklik, YARASA.KUTU_YUKSEKLIK);
  yakin(merkez(y).x, 10 * 16 + 8, 1e-9);
  yakin(merkez(y).y, 5 * 16 + 8, 1e-9);
  assert.equal(y.evX, 10 * 16 + 8);
  assert.equal(y.evY, 5 * 16 + 8);
  assert.equal(y.baslangicX, y.x);
  assert.equal(y.baslangicY, y.y);
  assert.deepEqual(y.kutu(), kutuOf(y));
  assert.deepEqual(y.merkez(), merkez(y));
});

test("balcikOlustur: kutu karonun yatay ortasında, alt kenar karo altında (zemine oturur), 12x10, DEVRIYE, yon 1", () => {
  const b = B.balcikOlustur(7, 4);
  assert.equal(b.tur, "balcik");
  assert.equal(b.durum, "DEVRIYE");
  assert.equal(b.yon, 1);
  assert.equal(b.genislik, BALCIK.KUTU_GENISLIK);
  assert.equal(b.yukseklik, BALCIK.KUTU_YUKSEKLIK);
  yakin(merkez(b).x, 7 * 16 + 8, 1e-9);
  yakin(b.y + b.yukseklik, 5 * 16, 1e-9);
});

test("dusmanOlustur / dusmanlariOlustur: önce yarasalar sonra balçıklar, listedeki sırayla", () => {
  const bolum = {
    yarasalar: [{ kx: 2, ky: 2 }, { kx: 5, ky: 2 }],
    balciklar: [{ kx: 3, ky: 4 }, { kx: 9, ky: 4 }],
  };
  const liste = X.dusmanlariOlustur(bolum);
  assert.deepEqual(liste.map((d) => d.tur), ["yarasa", "yarasa", "balcik", "balcik"]);
  assert.deepEqual(liste.map((d) => Math.round(merkez(d).x)), [2 * 16 + 8, 5 * 16 + 8, 3 * 16 + 8, 9 * 16 + 8]);
  assert.equal(X.dusmanOlustur("yarasa", 1, 1).tur, "yarasa");
  assert.equal(X.dusmanOlustur("balcik", 1, 1).tur, "balcik");
});

test("KO-37 (düşman düzeyi): sifirla() başlangıç konumu, DEVRIYE, sayaçlar 0, yon 1", () => {
  const y = Y.yarasaOlustur(10, 5);
  Object.assign(y, { x: y.x + 20, y: y.y - 9, durum: "GERI_CEKIL", yon: -1, vx: 5, vy: 5, kovalamaAdim: 33, beklemeAdim: 9, geriCekilAdim: 7, salinimAdim: 13 });
  y.sifirla();
  assert.deepEqual([y.x, y.y], [y.baslangicX, y.baslangicY]);
  assert.equal(y.durum, "DEVRIYE");
  assert.equal(y.yon, 1);
  for (const a of ["kovalamaAdim", "beklemeAdim", "geriCekilAdim", "salinimAdim"]) assert.equal(y[a], 0, a);
  const b = B.balcikOlustur(3, 4);
  Object.assign(b, { x: b.x + 30, durum: "KOVALA", yon: -1, beklemeAdim: 8 });
  b.sifirla();
  assert.deepEqual([b.x, b.y], [b.baslangicX, b.baslangicY]);
  assert.equal(b.durum, "DEVRIYE");
  assert.equal(b.yon, 1);
  assert.equal(b.beklemeAdim, 0);
});

// ---------------------------------------------------------------- KO-38, KO-70 yarasa algılama

test("KO-38: yarasaAlgilamaMesafesi = 48 + 0.5 x yarıçap: ışık 100 -> 84; ışık 25 -> 61.5; ışık 1 -> 54.3", () => {
  yakin(Y.yarasaAlgilamaMesafesi(isikYaricapi(100)), 84, 1e-9);
  yakin(Y.yarasaAlgilamaMesafesi(isikYaricapi(25)), 61.5, 0.1);
  yakin(Y.yarasaAlgilamaMesafesi(isikYaricapi(1)), 54.3, 0.1);
  assert.equal(Y.yarasaAlgilamaMesafesi(72), YARASA.ALGILAMA_TABAN + YARASA.ALGILAMA_ISIK_KATSAYISI * 72);
});

function yarasaAlgila(mesafe, isik, yonX = true) {
  const harita = ACIK;
  const y = Y.yarasaOlustur(30, 10);
  const d = dunyaYap(harita, { isikYaricapi: isikYaricapi(isik) });
  const m = merkez(y);
  oyuncuyuKoy(d, yonX ? m.x + mesafe : m.x, yonX ? m.y : m.y + mesafe);
  const s = y.update(ZAMAN.ADIM, d);
  return { y, s };
}

test("KO-38: oyuncu algılama mesafesi içindeyse (<=) 1 adımda KOVALA, farkEtti true; +1 piksel dışındaysa geçmez", () => {
  for (const isik of [100, 25, 1]) {
    const mesafe = Y.yarasaAlgilamaMesafesi(isikYaricapi(isik));
    for (const yonX of [true, false]) {
      const ic = yarasaAlgila(mesafe - 0.05, isik, yonX);
      assert.equal(ic.y.durum, "KOVALA", `ışık ${isik} yonX=${yonX} içeride`);
      assert.equal(ic.s.farkEtti, true);
      const dis = yarasaAlgila(mesafe + 1, isik, yonX);
      assert.equal(dis.y.durum, "DEVRIYE", `ışık ${isik} yonX=${yonX} dışarıda`);
      assert.equal(dis.s.farkEtti, false);
    }
  }
});

test("KO-38: ışık 100'de tam 84 px (merkezler arası) KOVALA, 85 DEVRIYE (sözleşme örneği)", () => {
  assert.equal(yarasaAlgila(84, 100).y.durum, "KOVALA");
  assert.equal(yarasaAlgila(85, 100).y.durum, "DEVRIYE");
});

test("KO-70: algılama oyuncu KUTU merkezini kullanır (ışık merkezi -/+ ofset sonucu değiştirmez)", () => {
  const mesafe = Y.yarasaAlgilamaMesafesi(isikYaricapi(100));
  // yarasa oyuncunun ALTINDA: kutu merkezi uzaklığı tam eşik; ışık merkezi (yukarıda) olsaydı 84 + ofset olurdu.
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  const m = merkez(y);
  d.oyuncu = oyuncuMerkezde(m.x, m.y - mesafe);
  d.isikMerkezi = { x: m.x, y: m.y - mesafe + OYUNCU.ISIK_NOKTASI_OFSET_Y };
  y.update(ZAMAN.ADIM, d);
  assert.equal(y.durum, "KOVALA", "kutu merkezi tam eşikte algılamalı");
  // ışık merkezi uzak olsa bile aynı sonuç
  const y2 = Y.yarasaOlustur(30, 10);
  const d2 = ACIK_DUNYA();
  d2.oyuncu = oyuncuMerkezde(m.x, m.y - mesafe);
  d2.isikMerkezi = { x: m.x + 500, y: m.y - 500 };
  y2.update(ZAMAN.ADIM, d2);
  assert.equal(y2.durum, "KOVALA", "algılama isikMerkezi'ne bakmamalı");
  // 1 px dışarıda ise ışık merkezi yakın olsa da algılamaz
  const y3 = Y.yarasaOlustur(30, 10);
  const d3 = ACIK_DUNYA();
  d3.oyuncu = oyuncuMerkezde(m.x, m.y - mesafe - 1);
  d3.isikMerkezi = { x: m.x, y: m.y - 5 };
  y3.update(ZAMAN.ADIM, d3);
  assert.equal(y3.durum, "DEVRIYE");
});

// ---------------------------------------------------------------- KO-39 devriye

test("KO-39: yarasa DEVRIYE: ev x'ine göre ±40 (±1) içinde kalır, yatay hız 30, dikey sapma <= 4 + 0.01", () => {
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  let enSag = -Infinity, enSol = Infinity, enYuksek = 0;
  for (let n = 0; n < 2000; n++) {
    y.update(ZAMAN.ADIM, d);
    assert.equal(y.durum, "DEVRIYE");
    const m = merkez(y);
    enSag = Math.max(enSag, m.x - y.evX);
    enSol = Math.min(enSol, m.x - y.evX);
    enYuksek = Math.max(enYuksek, Math.abs(m.y - y.evY));
    assert.ok(Math.abs(m.x - y.evX) <= YARASA.DEVRIYE_GENISLIGI + 1, `adım ${n}: ev x'inden ${m.x - y.evX}`);
    assert.ok(Math.abs(m.y - y.evY) <= YARASA.SALINIM_GENLIGI + 0.01, `adım ${n}: dikey sapma`);
  }
  assert.ok(enSag >= YARASA.DEVRIYE_GENISLIGI - 1, `sağ uç ${enSag}`);
  assert.ok(enSol <= -(YARASA.DEVRIYE_GENISLIGI - 1), `sol uç ${enSol}`);
  assert.ok(enYuksek >= YARASA.SALINIM_GENLIGI - 0.5, `salınım genliği ${enYuksek}`);
});

test("KO-39: devriye sırasında yatay hız büyüklüğü 30'dur", () => {
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  for (let n = 0; n < 200; n++) {
    y.update(ZAMAN.ADIM, d);
    if (n > 10 && n < 100) yakin(Math.abs(y.vx), YARASA.DEVRIYE_HIZI, 0.01, `adım ${n}`);
  }
});

test("KO-39: duvara çarpınca yön değiştirir ve duvarın içine girmez", () => {
  const h = haritaKur(30, 12, (t) => blok(t, 8, 1, 8, 10, "#"));
  const y = Y.yarasaOlustur(6, 5); // ev x = 104; duvarın sol yüzü 128: kutu sağ kenarı ev+6+... 18 px sonra çarpar
  const d = dunyaYap(h);
  let negatifGoruldu = false;
  for (let n = 0; n < 600; n++) {
    y.update(ZAMAN.ADIM, d);
    assert.ok(y.x + y.genislik <= 8 * 16 + 1e-9, `adım ${n}: duvara girdi`);
    if (y.vx < 0) negatifGoruldu = true;
  }
  assert.ok(negatifGoruldu, "duvardan sonra sola dönmeli");
  assert.equal(kutuKayaIcinde(h, kutuOf(y)), false);
});

// ---------------------------------------------------------------- KO-40 kovalama

test("KO-40: KOVALA'da hız büyüklüğü 55 (±0.01) ve yönü oyuncu merkezine doğrudur", () => {
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  const m = merkez(y);
  oyuncuyuKoy(d, m.x + 30, m.y + 40);
  y.update(ZAMAN.ADIM, d);
  assert.equal(y.durum, "KOVALA");
  for (let n = 0; n < 5; n++) {
    y.update(ZAMAN.ADIM, d);
    const hiz = Math.hypot(y.vx, y.vy);
    yakin(hiz, YARASA.KOVALAMA_HIZI, 0.01, `adım ${n}`);
    const mm = merkez(y);
    const hx = d.oyuncu.x + d.oyuncu.genislik / 2 - mm.x;
    const hy = d.oyuncu.y + d.oyuncu.yukseklik / 2 - mm.y;
    const cos = (y.vx * hx + y.vy * hy) / (hiz * Math.hypot(hx, hy));
    assert.ok(cos > 0.999, `yön oyuncuya doğru değil (cos=${cos})`);
  }
});

test("KO-40: 10 000 adım rastgele oyuncu hareketiyle yarasa katı karoların içine girmez", () => {
  const h = haritaKur(40, 14, (t) => {
    blok(t, 5, 4, 7, 9, "#");
    blok(t, 15, 1, 16, 7, "#");
    blok(t, 22, 6, 30, 7, "#");
    blok(t, 10, 11, 12, 12, "#");
  });
  const r = rastgele(99);
  const y = Y.yarasaOlustur(9, 3);
  const d = dunyaYap(h);
  let px = 200, py = 100;
  oyuncuyuKoy(d, px, py);
  let kovalaSayisi = 0;
  for (let n = 0; n < 10000; n++) {
    px = Math.min(600, Math.max(30, px + (r() - 0.5) * 6));
    py = Math.min(170, Math.max(30, py + (r() - 0.5) * 6));
    oyuncuyuKoy(d, px, py);
    y.update(ZAMAN.ADIM, d);
    if (y.durum === "KOVALA") kovalaSayisi++;
    assert.ok(Number.isFinite(y.x) && Number.isFinite(y.y), `adım ${n}: NaN konum`);
    assert.equal(kutuKayaIcinde(h, kutuOf(y)), false, `adım ${n}: yarasa kayanın içinde (${y.x}, ${y.y}, ${y.durum})`);
  }
  assert.ok(kovalaSayisi > 100, "kovalama hiç sınanmadı");
});

// ---------------------------------------------------------------- KO-41, KO-42

test("KO-41: KOVALA'da oyuncu algılamanın 1.5 katını aşarsa DONUS'a geçer", () => {
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  const m = merkez(y);
  oyuncuyuKoy(d, m.x + 50, m.y);
  y.update(ZAMAN.ADIM, d);
  assert.equal(y.durum, "KOVALA");
  const sinir = Y.yarasaAlgilamaMesafesi(d.isikYaricapi) * YARASA.BIRAKMA_CARPANI;
  const mm = merkez(y);
  oyuncuyuKoy(d, mm.x + sinir - 1, mm.y);
  y.update(ZAMAN.ADIM, d);
  assert.equal(y.durum, "KOVALA", "sınırın içinde kalır");
  const m2 = merkez(y);
  oyuncuyuKoy(d, m2.x + sinir + 3, m2.y);
  y.update(ZAMAN.ADIM, d);
  assert.equal(y.durum, "DONUS");
});

test("KO-41: KOVALA 6 sn (360 adım) sürerse DONUS; sonraki 2 sn (120 adım) KOVALA'ya girmez", () => {
  const y = Y.yarasaOlustur(5, 10);
  const d = ACIK_DUNYA();
  let m = merkez(y);
  oyuncuyuKoy(d, m.x + 60, m.y);
  y.update(ZAMAN.ADIM, d);
  assert.equal(y.durum, "KOVALA");
  let kovalaAdimi = 0;
  while (y.durum === "KOVALA" && kovalaAdimi < 500) {
    m = merkez(y);
    oyuncuyuKoy(d, m.x + 60, m.y); // oyuncu hep 60 px önde: algılama içinde, bırakma dışında
    y.update(ZAMAN.ADIM, d);
    kovalaAdimi++;
  }
  const hedef = adimSayisi(YARASA.KOVALAMA_AZAMI_SURE);
  assert.equal(y.durum, "DONUS");
  assert.ok(Math.abs(kovalaAdimi - hedef) <= 2, `KOVALA ${kovalaAdimi} adım sürdü (≈ ${hedef})`);
  // sonraki 120 adım: oyuncu yarasanın yanında kalıyor ama algılama kapalı
  const bekleme = adimSayisi(YARASA.YENIDEN_ALGILAMA_BEKLEMESI);
  let yenidenKovala = null;
  for (let n = 1; n <= bekleme + 10; n++) {
    m = merkez(y);
    oyuncuyuKoy(d, m.x + 60, m.y);
    y.update(ZAMAN.ADIM, d);
    if (y.durum === "KOVALA" && yenidenKovala === null) yenidenKovala = n;
  }
  assert.ok(yenidenKovala === null || yenidenKovala >= bekleme - 2, `bekleme bitmeden KOVALA'ya girdi (${yenidenKovala}. adım)`);
});

test("KO-41: DONUS'ta hız 50; ev ile uzaklık <= 2 olunca DEVRIYE", () => {
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  y.x += 30;
  y.durum = "DONUS";
  let adim = 0;
  while (y.durum === "DONUS" && adim < 400) {
    y.update(ZAMAN.ADIM, d);
    adim++;
    if (y.durum === "DONUS") yakin(Math.hypot(y.vx, y.vy), YARASA.DONUS_HIZI, 0.01, `adım ${adim}`);
  }
  assert.equal(y.durum, "DEVRIYE");
  const m = merkez(y);
  assert.ok(Math.hypot(m.x - y.evX, m.y - y.evY) <= YARASA.DONUS_VARIS_MESAFESI + 1, "ev yakınında");
  const beklenen = Math.ceil((30 - YARASA.DONUS_VARIS_MESAFESI) / (YARASA.DONUS_HIZI * ZAMAN.ADIM));
  assert.ok(Math.abs(adim - beklenen) <= 3, `${adim} adımda döndü (≈ ${beklenen})`);
});

test("KO-42: hasarVerdi() -> GERI_CEKIL, 48 adım oyuncudan uzağa hız 80, sonra DONUS", () => {
  const y = Y.yarasaOlustur(30, 10);
  const d = ACIK_DUNYA();
  const m = merkez(y);
  oyuncuyuKoy(d, m.x + 10, m.y + 3);
  y.update(ZAMAN.ADIM, d);
  y.hasarVerdi();
  assert.equal(y.durum, "GERI_CEKIL");
  assert.equal(y.geriCekilAdim, adimSayisi(YARASA.GERI_CEKILME_SURESI));
  let adim = 0;
  while (y.durum === "GERI_CEKIL" && adim < 100) {
    y.update(ZAMAN.ADIM, d);
    adim++;
    if (y.durum === "GERI_CEKIL") {
      yakin(Math.hypot(y.vx, y.vy), YARASA.GERI_CEKILME_HIZI, 0.01, `adım ${adim}`);
      const mm = merkez(y);
      const uzak = { x: mm.x - (d.oyuncu.x + d.oyuncu.genislik / 2), y: mm.y - (d.oyuncu.y + d.oyuncu.yukseklik / 2) };
      assert.ok(y.vx * uzak.x + y.vy * uzak.y > 0, `adım ${adim}: oyuncudan uzaklaşmıyor`);
    }
  }
  assert.ok(Math.abs(adim - 48) <= 2, `GERI_CEKIL ${adim} adım sürdü`);
  assert.equal(y.durum, "DONUS");
});

// ---------------------------------------------------------------- balçık

// Zemin: 30 karo; yüzey y=160 (satır 10). Balçık (kx, 9) karosunda.
const duzZemin = () => haritaKur(32, 12, (t) => blok(t, 1, 10, 30, 10, "#"));
function balcikYap(kx = 3, h = duzZemin()) {
  const b = B.balcikOlustur(kx, 9);
  return { b, h, d: dunyaYap(h) };
}
const adimlaBalcik = (b, d, n) => {
  for (let i = 0; i < n; i++) b.update(ZAMAN.ADIM, d);
};

test("KO-43: balçık DEVRIYE hızı 28 (ışık dışında) ve 14 (merkez uzaklığı <= yarıçap)", () => {
  const { b, d } = balcikYap();
  adimlaBalcik(b, d, 2);
  const x0 = b.x;
  d.isikMerkezi = { x: merkez(b).x + 1000, y: merkez(b).y }; // ışık çok uzakta
  adimlaBalcik(b, d, 30);
  assert.equal(b.durum, "DEVRIYE");
  yakin(b.x - x0, BALCIK.DEVRIYE_HIZI * 30 * ZAMAN.ADIM, 0.01, "karanlıkta 28");
  const { b: c, d: d2 } = balcikYap();
  adimlaBalcik(c, d2, 2);
  const c0 = c.x;
  d2.isikYaricapi = 72;
  d2.isikMerkezi = { x: merkez(c).x + 70, y: merkez(c).y }; // oyuncu (kutu) çok uzakta, ışık merkezi 70 px
  adimlaBalcik(c, d2, 30);
  assert.equal(c.durum, "DEVRIYE");
  yakin(c.x - c0, BALCIK.DEVRIYE_HIZI * BALCIK.ISIK_HIZ_CARPANI * 30 * ZAMAN.ADIM, 0.01, "aydınlıkta 14");
});

test("KO-43: ışık merkezi uzaklığı tam yarıçapa eşitken de (<=) aydınlık sayılır", () => {
  const { b, d } = balcikYap();
  adimlaBalcik(b, d, 2);
  const x0 = b.x;
  d.isikYaricapi = 50;
  d.isikMerkezi = { x: merkez(b).x + 50, y: merkez(b).y };
  b.update(ZAMAN.ADIM, d);
  yakin(b.x - x0, BALCIK.DEVRIYE_HIZI * BALCIK.ISIK_HIZ_CARPANI * ZAMAN.ADIM, 1e-6);
});

test("KO-43: balçık KOVALA hızı 44 (karanlıkta) ve 22 (aydınlıkta)", () => {
  const dene = (isikYaricapi) => {
    const { b, d } = balcikYap(10);
    adimlaBalcik(b, d, 2);
    const m = merkez(b);
    oyuncuyuKoy(d, m.x + 50, m.y, false);
    d.isikYaricapi = isikYaricapi;
    d.isikMerkezi = { x: m.x + 50, y: m.y };
    b.update(ZAMAN.ADIM, d); // KOVALA'ya geçiş
    assert.equal(b.durum, "KOVALA");
    const x0 = b.x;
    for (let i = 0; i < 20; i++) {
      b.update(ZAMAN.ADIM, d);
      d.oyuncu.x += 0; // yerinde
    }
    return (b.x - x0) / (20 * ZAMAN.ADIM);
  };
  yakin(dene(12), BALCIK.KOVALAMA_HIZI, 0.05, "karanlık (ışık yarıçapı 12 < 50 px)");
  yakin(dene(72), BALCIK.KOVALAMA_HIZI * BALCIK.ISIK_HIZ_CARPANI, 0.05, "aydınlık");
});

test("KO-44: balçık platform kenarında DUR'a geçer, 36 adım (±1) bekler, yön çevirir ve DEVRIYE'ye döner; hiç düşmez", () => {
  const h = haritaKur(20, 14, (t) => blok(t, 5, 10, 8, 10, "#")); // 4 karoluk platform, her iki yanı boş
  const b = B.balcikOlustur(6, 9);
  const d = dunyaYap(h);
  const zemin = 10 * 16;
  let durAdimi = 0;
  let yonOnce = b.yon;
  let gecis = null;
  for (let n = 0; n < 400; n++) {
    b.update(ZAMAN.ADIM, d);
    yakin(b.y + b.yukseklik, zemin, 1e-6, `adım ${n}: zeminden ayrıldı`);
    if (b.durum === "DUR") durAdimi++;
    else if (durAdimi > 0 && gecis === null) {
      gecis = { sure: durAdimi, yon: b.yon, durum: b.durum };
    }
  }
  assert.ok(gecis, "DUR durumu görülmedi");
  assert.ok(Math.abs(gecis.sure - adimSayisi(BALCIK.DONUS_BEKLEMESI)) <= 1, `DUR ${gecis.sure} adım sürdü`);
  assert.equal(gecis.durum, "DEVRIYE");
  assert.equal(gecis.yon, -yonOnce, "yön çevrilmeli");
});

test("KO-44: duvar önünde de DUR'a geçer; 10 000 adım platformdan düşmez", () => {
  const h = haritaKur(20, 14, (t) => {
    blok(t, 1, 10, 18, 10, "#");
    blok(t, 8, 8, 8, 9, "#");
  });
  const b = B.balcikOlustur(5, 9);
  const d = dunyaYap(h);
  let durGoruldu = false;
  for (let n = 0; n < 10000; n++) {
    b.update(ZAMAN.ADIM, d);
    if (b.durum === "DUR") durGoruldu = true;
    yakin(b.y + b.yukseklik, 10 * 16, 1e-6, `adım ${n}: zeminsiz kaldı`);
    assert.equal(kutuKayaIcinde(h, kutuOf(b)), false, `adım ${n}: kayanın içinde`);
  }
  assert.ok(durGoruldu);
});

test("KO-44: tek yönlü platformun kenarında da düşmez (kenar yoklaması '=' ya da '#')", () => {
  const h = haritaKur(20, 14, (t) => blok(t, 5, 10, 10, 10, "="));
  const b = B.balcikOlustur(7, 9);
  const d = dunyaYap(h);
  for (let n = 0; n < 3000; n++) {
    b.update(ZAMAN.ADIM, d);
    yakin(b.y + b.yukseklik, 10 * 16, 1e-6, `adım ${n}`);
  }
});

function algilamaDene(dx, dy) {
  const { b, d } = balcikYap(12);
  adimlaBalcik(b, d, 1);
  const m = merkez(b);
  oyuncuyuKoy(d, m.x + dx, m.y + dy, false);
  d.isikMerkezi = { x: m.x + 1000, y: m.y };
  const s = b.update(ZAMAN.ADIM, d);
  return { durum: b.durum, s };
}

test("KO-45: algılama |dx| <= 64 ve |dy| <= 20 iken KOVALA; |dx| = 65 ya da |dy| = 21 iken DEVRIYE", () => {
  assert.equal(algilamaDene(BALCIK.ALGILAMA_X, 0).durum, "KOVALA");
  assert.equal(algilamaDene(BALCIK.ALGILAMA_X, 0).s.farkEtti, true);
  assert.equal(algilamaDene(BALCIK.ALGILAMA_X + 1, 0).durum, "DEVRIYE");
  assert.equal(algilamaDene(10, BALCIK.ALGILAMA_Y).durum, "KOVALA");
  assert.equal(algilamaDene(10, -BALCIK.ALGILAMA_Y).durum, "KOVALA");
  assert.equal(algilamaDene(10, BALCIK.ALGILAMA_Y + 1).durum, "DEVRIYE");
  assert.equal(algilamaDene(10, -BALCIK.ALGILAMA_Y - 1).durum, "DEVRIYE");
});

test("KO-45: KOVALA'da |dx| > 96 ya da |dy| > 32 olursa DEVRIYE; sınırda KOVALA'da kalır", () => {
  const dene = (dx, dy) => {
    const { b, d } = balcikYap(12);
    adimlaBalcik(b, d, 1);
    const m = merkez(b);
    oyuncuyuKoy(d, m.x + 40, m.y, false);
    d.isikMerkezi = { x: m.x + 1000, y: m.y };
    b.update(ZAMAN.ADIM, d);
    assert.equal(b.durum, "KOVALA");
    const mm = merkez(b);
    oyuncuyuKoy(d, mm.x + dx, mm.y + dy, false);
    b.update(ZAMAN.ADIM, d);
    return b.durum;
  };
  assert.equal(dene(BALCIK.BIRAKMA_X, 0), "KOVALA");
  assert.equal(dene(BALCIK.BIRAKMA_X + 1, 0), "DEVRIYE");
  assert.equal(dene(10, BALCIK.BIRAKMA_Y), "KOVALA");
  assert.equal(dene(10, BALCIK.BIRAKMA_Y + 1), "DEVRIYE");
});

test("KO-45: KOVALA'da kenar önünde hız 0 olur, durum KOVALA'da kalır, düşmez", () => {
  const h = haritaKur(30, 14, (t) => blok(t, 5, 10, 10, 10, "#")); // platform 5..10; sağda boşluk
  const b = B.balcikOlustur(9, 9);
  const d = dunyaYap(h);
  const m0 = merkez(b);
  oyuncuyuKoy(d, 12 * 16 + 8, m0.y, false); // boşluğun ötesinde, 40 px sağda
  d.isikMerkezi = { x: 5000, y: 0 };
  let kovalaDurdu = 0;
  for (let n = 0; n < 300; n++) {
    b.update(ZAMAN.ADIM, d);
    yakin(b.y + b.yukseklik, 10 * 16, 1e-6, `adım ${n}: düştü`);
    if (n > 150) {
      assert.equal(b.durum, "KOVALA", `adım ${n}: durum ${b.durum}`);
      assert.equal(b.vx, 0, `adım ${n}: kenarda hız 0 olmalı`);
      kovalaDurdu++;
    }
  }
  assert.ok(kovalaDurdu > 0);
  assert.ok(b.x + b.genislik <= 11 * 16 + 1e-6, "platformun dışına taşmamalı");
});

test("KO-45: KOVALA'da duvar önünde hız 0, KOVALA'da kalır", () => {
  const h = haritaKur(30, 14, (t) => {
    blok(t, 1, 10, 28, 10, "#");
    blok(t, 12, 7, 12, 9, "#");
  });
  const b = B.balcikOlustur(9, 9);
  const d = dunyaYap(h);
  oyuncuyuKoy(d, 14 * 16, merkez(b).y, false); // duvarın ardında, 80 px: algılama içinde
  d.isikMerkezi = { x: 5000, y: 0 };
  for (let n = 0; n < 300; n++) b.update(ZAMAN.ADIM, d);
  assert.equal(b.durum, "KOVALA");
  assert.equal(b.vx, 0);
  assert.ok(b.x + b.genislik <= 12 * 16 + 1e-6);
});

// ---------------------------------------------------------------- ortak

test("update dönüşü { temas, farkEtti }: temas = kutu oyuncu kutusuyla kesişiyor mu", () => {
  const { b, d } = balcikYap();
  assert.equal(b.update(ZAMAN.ADIM, d).temas, false);
  const m = merkez(b);
  oyuncuyuKoy(d, m.x, m.y);
  assert.equal(b.update(ZAMAN.ADIM, d).temas, true);
  const y = Y.yarasaOlustur(30, 10);
  const dy = ACIK_DUNYA();
  assert.equal(y.update(ZAMAN.ADIM, dy).temas, false);
  const ym = merkez(y);
  oyuncuyuKoy(dy, ym.x + (YARASA.KUTU_GENISLIK + OYUNCU.KUTU_GENISLIK) / 2 - 0.5, ym.y);
  assert.equal(y.update(ZAMAN.ADIM, dy).temas, true);
});

test("KO-46: düşmanlar öldürülemez: yarasa ve balçıkta hasarVerdi dışında silinme/yok olma mekanizması yoktur", () => {
  const y = Y.yarasaOlustur(30, 10);
  y.hasarVerdi();
  assert.ok(Number.isFinite(y.x));
  const b = B.balcikOlustur(3, 9);
  const durumOnce = b.durum;
  b.hasarVerdi();
  assert.equal(b.durum, durumOnce, "balçık hasar verince durum değişmez");
});

test("düşman çizimi: draw ve gozCiz sahte tuvalle çökmeden çalışır", () => {
  const geri = sahteOffscreenKur();
  try {
    const kam = new Ka.Kamera(60 * 16, 20 * 16);
    const { ctx } = sahteCtx();
    for (const d of [Y.yarasaOlustur(5, 5), B.balcikOlustur(5, 5)]) {
      d.draw(ctx, kam, 0.3);
      d.gozCiz(ctx, kam);
    }
  } finally {
    geri();
  }
});
