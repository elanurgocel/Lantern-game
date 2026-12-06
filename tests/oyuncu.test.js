// tests/oyuncu.test.js — src/player/oyuncu.js: kare kare simülasyon (KO-07…KO-22, KO-33 oyuncu kısmı, KO-12)
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, haritaKur, blok, acikOda, ODA, girdi, BOS, SAG, SOL, zipla, yakin, rastgele, kutuKayaIcinde } from "./yardimci/ortak.js";
import { ayrikTepe, ayrikKisaTepe } from "./yardimci/hesap.js";
import { HAREKET, ZIPLAMA, ZAMAN, CAN, OYUNCU, SIVRI_KAYA } from "../src/ayarlar.js";

const O = await yukle("src/player/oyuncu.js");
const Fener = await yukle("src/art/fener.js");
const ADIM = ZAMAN.ADIM;
const COYOTE = Math.round(ZIPLAMA.COYOTE_SURESI * ZAMAN.ADIM_HZ);
const KUTU_Y = OYUNCU.KUTU_YUKSEKLIK;
const KUTU_G = OYUNCU.KUTU_GENISLIK;

const adim = (o, h, g = BOS) => O.oyuncuGuncelle(o, g, h);
const oda = acikOda();
const zemin = ODA.zeminUstu;
const yerdeOyuncu = (x = 100) => O.oyuncuOlustur(x, zemin - KUTU_Y, { yerde: true });

// ---------------------------------------------------------------- oluşturma ve yardımcılar

test("oyuncuOlustur: alanlar ve varsayılanlar (sözleşme 5.2)", () => {
  const o = O.oyuncuOlustur(10, 20);
  assert.equal(o.x, 10);
  assert.equal(o.y, 20);
  assert.equal(o.genislik, OYUNCU.KUTU_GENISLIK);
  assert.equal(o.yukseklik, OYUNCU.KUTU_YUKSEKLIK);
  for (const a of ["vx", "vy", "coyoteAdim", "tamponAdim", "dokunulmazlikAdim", "geriTepmeAdim", "asagiInisAdim"]) assert.equal(o[a], 0, a);
  assert.equal(o.yerde, false);
  assert.equal(o.bakis, 1);
  assert.equal(o.sonuk, false);
  const p = O.oyuncuOlustur(0, 0, { yerde: true, bakis: -1 });
  assert.equal(p.yerde, true);
  assert.equal(p.bakis, -1);
});

test("KO-36 (oyuncu kısmı): oyuncuYerlestir karo ortası + kutu altı karo altı, her şey sıfırlanır", () => {
  const o = O.oyuncuOlustur(0, 0);
  Object.assign(o, { vx: 50, vy: -20, coyoteAdim: 3, tamponAdim: 2, dokunulmazlikAdim: 9, geriTepmeAdim: 4, asagiInisAdim: 1, sonuk: true });
  O.oyuncuYerlestir(o, 3, 5);
  yakin(o.x, 3 * 16 + 8 - KUTU_G / 2, 1e-9);
  yakin(o.y, 6 * 16 - KUTU_Y, 1e-9);
  assert.equal(o.vx, 0);
  assert.equal(o.vy, 0);
  for (const a of ["coyoteAdim", "tamponAdim", "dokunulmazlikAdim", "geriTepmeAdim", "asagiInisAdim"]) assert.equal(o[a], 0, a);
  assert.equal(o.yerde, true);
  assert.equal(o.sonuk, false);
});

test("oyuncuKutusu / oyuncuMerkezi / oyuncuIsikNoktasi / oyuncuSpriteKonumu", () => {
  const o = O.oyuncuOlustur(10.3, 20.6);
  assert.deepEqual(O.oyuncuKutusu(o), { x: 10.3, y: 20.6, genislik: KUTU_G, yukseklik: KUTU_Y });
  yakin(O.oyuncuMerkezi(o).x, 10.3 + KUTU_G / 2, 1e-9);
  yakin(O.oyuncuMerkezi(o).y, 20.6 + KUTU_Y / 2, 1e-9);
  const cx = 10.3 + KUTU_G / 2;
  const cy = 20.6 + KUTU_Y / 2;
  // karar F: x = merkez.x - bakis * OFSET_X ; y = merkez.y + OFSET_Y
  o.bakis = 1;
  yakin(O.oyuncuIsikNoktasi(o).x, cx - OYUNCU.ISIK_NOKTASI_OFSET_X, 1e-9, "sağa bakış: nokta solda");
  yakin(O.oyuncuIsikNoktasi(o).y, cy + OYUNCU.ISIK_NOKTASI_OFSET_Y, 1e-9);
  o.bakis = -1;
  yakin(O.oyuncuIsikNoktasi(o).x, cx + OYUNCU.ISIK_NOKTASI_OFSET_X, 1e-9, "sola bakış: nokta sağda");
  yakin(O.oyuncuIsikNoktasi(o).y, cy + OYUNCU.ISIK_NOKTASI_OFSET_Y, 1e-9);
  yakin(O.oyuncuSpriteKonumu(o).x, 10.3 - OYUNCU.SPRITE_OFSET_X, 1e-9);
  yakin(O.oyuncuSpriteKonumu(o).y, 20.6 - OYUNCU.SPRITE_OFSET_Y, 1e-9);
});

test("lamba noktası: oyuncuIsikNoktasi - sprite konumu = fenerLambaNoktasi (sağa: x, sola: aynaX), 16x16 içinde", () => {
  for (const bakis of [1, -1]) {
    const o = O.oyuncuOlustur(50, 60, { bakis });
    const n = O.oyuncuIsikNoktasi(o);
    const s = O.oyuncuSpriteKonumu(o);
    const gx = n.x - s.x;
    const gy = n.y - s.y;
    assert.ok(gx >= 0 && gx < 16 && gy >= 0 && gy < 16, `bakış ${bakis}: lamba noktası sprite içinde değil: (${gx}, ${gy})`);
    const lamba = Fener.fenerLambaNoktasi;
    yakin(gy, lamba.y, 1e-9, `bakış ${bakis}: y`);
    yakin(gx, bakis === 1 ? lamba.x : lamba.aynaX, 1e-9, `bakış ${bakis}: x`);
    // ayarlardan türetilmiş beklenti
    const beklenenX = KUTU_G / 2 + OYUNCU.SPRITE_OFSET_X * 0 + OYUNCU.SPRITE_OFSET_X - bakis * OYUNCU.ISIK_NOKTASI_OFSET_X;
    yakin(gx, beklenenX, 1e-9, `bakış ${bakis}: ayarlardan türetilen x`);
    yakin(gy, KUTU_Y / 2 + OYUNCU.SPRITE_OFSET_Y + OYUNCU.ISIK_NOKTASI_OFSET_Y, 1e-9, "ayarlardan türetilen y");
  }
});

test("dokunulmazlik: dokunulmazlikBaslat saniye -> adım; oyuncuDokunulmazMi; oyuncuGorunurMu yanıp söner", () => {
  const o = O.oyuncuOlustur(0, 0);
  assert.equal(O.oyuncuDokunulmazMi(o), false);
  assert.equal(O.oyuncuGorunurMu(o), true);
  O.dokunulmazlikBaslat(o, CAN.DOKUNULMAZLIK);
  assert.equal(o.dokunulmazlikAdim, 90);
  assert.equal(O.oyuncuDokunulmazMi(o), true);
  O.dokunulmazlikBaslat(o, CAN.YENIDEN_DOGMA_DOKUNULMAZLIK);
  assert.equal(o.dokunulmazlikAdim, 60);
  let gorunur = 0;
  let gizli = 0;
  for (let a = 1; a <= 90; a++) {
    o.dokunulmazlikAdim = a;
    const beklenen = Math.floor((a * ADIM) / CAN.YANIP_SONME_ARALIGI) % 2 === 0;
    assert.equal(O.oyuncuGorunurMu(o), beklenen, `adım ${a}`);
    beklenen ? gorunur++ : gizli++;
  }
  assert.ok(gorunur > 10 && gizli > 10, "hem görünür hem gizli aşamalar olmalı");
});

test("animasyonSec: öncelik sırası sonuk > ziplama > dusme > yurume > durma", () => {
  const o = O.oyuncuOlustur(0, 0, { yerde: true });
  assert.equal(O.animasyonSec(o), "durma");
  o.vx = 10;
  assert.equal(O.animasyonSec(o), "yurume");
  o.yerde = false;
  o.vy = -5;
  assert.equal(O.animasyonSec(o), "ziplama");
  o.vy = 0;
  assert.equal(O.animasyonSec(o), "dusme");
  o.vy = 5;
  assert.equal(O.animasyonSec(o), "dusme");
  o.sonuk = true;
  assert.equal(O.animasyonSec(o), "sonuk");
  o.yerde = true;
  assert.equal(O.animasyonSec(o), "sonuk", "sönük her şeyden önce");
});

test("durum geçişleri: durma -> yurume -> ziplama -> dusme -> durma (simülasyon)", () => {
  const o = yerdeOyuncu();
  adim(o, oda);
  assert.equal(O.animasyonSec(o), "durma");
  adim(o, oda, SAG);
  assert.equal(O.animasyonSec(o), "yurume");
  const r = adim(o, oda, zipla(true, { sag: true }));
  assert.equal(r.ziplad, true);
  assert.equal(O.animasyonSec(o), "ziplama");
  let dusme = false;
  let indi = false;
  let sonDurum = "";
  for (let n = 0; n < 80; n++) {
    const s = adim(o, oda, zipla(false));
    if (O.animasyonSec(o) === "dusme") dusme = true;
    if (s.indi) {
      indi = true;
      assert.equal(o.yerde, true);
    }
    sonDurum = O.animasyonSec(o);
  }
  assert.ok(dusme, "tepeden sonra 'dusme' görülmeli");
  assert.ok(indi, "inişte sonuc.indi true olmalı");
  assert.ok(["durma", "yurume"].includes(sonDurum), `iniş sonrası durum: ${sonDurum}`);
});

test("OyuncuAdimSonucu: yurudu yalnızca yerde ve vx !== 0; indi yalnızca havadan yere inerken", () => {
  const o = yerdeOyuncu();
  assert.equal(adim(o, oda).yurudu, false);
  assert.equal(adim(o, oda, SAG).yurudu, true);
  assert.equal(adim(o, oda, SAG).indi, false, "zaten yerdeyken 'indi' false");
});

// ---------------------------------------------------------------- yatay hareket (KO-07…KO-10)

test("KO-07: yerde sağ girdi 1 adımda vx = YER_IVME*ADIM; 8. adımdan sonra 100; 100'ü aşmaz", () => {
  const o = yerdeOyuncu();
  adim(o, oda, SAG);
  yakin(o.vx, HAREKET.YER_IVME * ADIM, 0.01, "1. adım");
  for (let n = 2; n <= 40; n++) {
    adim(o, oda, SAG);
    assert.ok(o.vx <= HAREKET.MAKS_HIZ_X + 1e-9, `adım ${n}: vx=${o.vx} 100'ü aştı`);
    if (n >= 8) yakin(o.vx, HAREKET.MAKS_HIZ_X, 1e-9, `adım ${n}`);
  }
});

test("KO-07: sol girdi aynı değeri negatif işaretle verir", () => {
  const o = yerdeOyuncu(300);
  adim(o, oda, SOL);
  yakin(o.vx, -HAREKET.YER_IVME * ADIM, 0.01);
  for (let n = 2; n <= 20; n++) adim(o, oda, SOL);
  yakin(o.vx, -HAREKET.MAKS_HIZ_X, 1e-9);
  assert.equal(o.bakis, -1);
});

test("KO-08: yerde vx=100 iken girdi bırakılınca 3 adım sonra 50; en geç 7 adımda 0; negatife geçmez", () => {
  const o = yerdeOyuncu();
  o.vx = HAREKET.MAKS_HIZ_X;
  const dizi = [];
  for (let n = 1; n <= 12; n++) {
    adim(o, oda);
    dizi.push(o.vx);
    assert.ok(o.vx >= 0, `adım ${n}: vx negatife geçti (${o.vx})`);
  }
  yakin(dizi[2], 50, 0.01, "3. adım");
  assert.equal(dizi[6], 0, "7. adımda tam 0");
});

test("KO-08: sola giderken (vx=-100) girdi bırakılınca pozitife geçmez", () => {
  const o = yerdeOyuncu(300);
  o.vx = -HAREKET.MAKS_HIZ_X;
  for (let n = 1; n <= 12; n++) {
    adim(o, oda);
    assert.ok(o.vx <= 0);
  }
  assert.equal(o.vx, 0);
});

test("KO-09: havada sağ girdiyle 1 adımda vx artışı HAVA_IVME*ADIM = 10; girdisiz azalma 3.3333", () => {
  const a = O.oyuncuOlustur(100, 100);
  adim(a, oda, SAG);
  yakin(a.vx, HAREKET.HAVA_IVME * ADIM, 0.01, "hava ivme");
  const b = O.oyuncuOlustur(100, 100);
  b.vx = 50;
  adim(b, oda);
  yakin(b.vx, 50 - HAREKET.HAVA_SURTUNME * ADIM, 0.01, "hava sürtünme");
  assert.equal(b.yerde, false);
});

test("KO-10: sol ve sağ aynı anda -> vx değişimi girdisiz durumla aynı (yerde ve havada)", () => {
  const ikisi = girdi({ sol: true, sag: true });
  for (const yerde of [true, false]) {
    for (const vx0 of [60, -60, 0]) {
      const a = yerde ? yerdeOyuncu() : O.oyuncuOlustur(100, 100);
      const b = yerde ? yerdeOyuncu() : O.oyuncuOlustur(100, 100);
      a.vx = b.vx = vx0;
      adim(a, oda, ikisi);
      adim(b, oda, BOS);
      yakin(a.vx, b.vx, 1e-9, `yerde=${yerde} vx0=${vx0}`);
    }
  }
});

// ---------------------------------------------------------------- düşme, duvar, tavan (KO-11, KO-12)

test("KO-11: serbest düşüşte vy 1, 2, 4 adımda 25, 50, 100; 20. adımda 480; sonra aşmaz", () => {
  const o = O.oyuncuOlustur(100, 10);
  assert.equal(o.vy, 0);
  const vy = [];
  for (let n = 1; n <= 40; n++) {
    adim(o, oda);
    vy.push(o.vy);
    assert.ok(o.vy <= HAREKET.MAKS_DUSME_HIZI + 1e-9, `adım ${n}: vy=${o.vy}`);
  }
  yakin(vy[0], HAREKET.YERCEKIMI * ADIM, 1e-6);
  yakin(vy[0], 25, 1e-6);
  yakin(vy[1], 50, 1e-6);
  yakin(vy[3], 100, 1e-6);
  yakin(vy[19], 480, 1e-6, "20. adım");
  assert.equal(o.yerde, false, "düşüş sırasında yerde olmamalı");
});

test("KO-12: duvara yürürken x duvar yüzeyini geçmez, vx=0 olur, sonuc.duvar işaretlenir", () => {
  const h = haritaKur(20, 6, (t) => blok(t, 10, 1, 10, 4, "#"));
  const o = O.oyuncuOlustur(100, 5 * 16 - KUTU_Y, { yerde: true });
  let duvarGoruldu = false;
  for (let n = 0; n < 120; n++) {
    const s = adim(o, h, SAG);
    assert.ok(o.x + KUTU_G <= 10 * 16 + 1e-9, `adım ${n}: duvarın içine girdi (x=${o.x})`);
    if (s.duvar === 1) duvarGoruldu = true;
  }
  assert.ok(duvarGoruldu, "sonuc.duvar === 1 hiç görülmedi");
  assert.equal(o.vx, 0);
  yakin(o.x + KUTU_G, 10 * 16, 1e-6, "duvara yapışık");
});

test("KO-12: sol duvarda sonuc.duvar === -1", () => {
  const o = yerdeOyuncu(24);
  let gor = false;
  for (let n = 0; n < 40; n++) if (adim(o, oda, SOL).duvar === -1) gor = true;
  assert.ok(gor);
  assert.equal(o.vx, 0);
  assert.ok(o.x >= 16 - 1e-9);
});

test("KO-12: tavana çarpınca vy=0, sonuc.tavan, kutu katıyla kesişmez", () => {
  // tavan: 8. satır (y 128..144); zemin 11. satırın üstü (176)
  const h = haritaKur(20, 12, (t) => blok(t, 4, 8, 15, 8, "#"));
  const zeminY = 11 * 16;
  const o = O.oyuncuOlustur(9 * 16 + 3, zeminY - KUTU_Y, { yerde: true });
  let tavan = 0;
  for (let n = 1; n <= 60; n++) {
    const s = adim(o, h, zipla(n === 1));
    assert.equal(kutuKayaIcinde(h, o), false, `adım ${n}`);
    if (s.tavan) {
      tavan++;
      assert.equal(o.vy, 0, "tavana çarpınca vy = 0");
      yakin(o.y, 9 * 16, 1e-6, "tavanın alt yüzüne yapışık");
    }
  }
  assert.ok(tavan >= 1, "tavan çarpması görülmedi");
});

test("KO-12: rastgele girdiyle 10 000 adım boyunca kutu hiçbir '#' ile kesişmez (oyuncuGuncelle)", () => {
  const h = haritaKur(40, 14, (t) => {
    blok(t, 5, 9, 8, 11, "#");
    blok(t, 14, 4, 14, 11, "#");
    blok(t, 18, 8, 24, 8, "=");
    blok(t, 20, 3, 26, 4, "#");
    blok(t, 30, 11, 33, 12, "#");
    blok(t, 2, 6, 6, 6, "=");
    blok(t, 28, 6, 36, 6, "#");
  });
  const r = rastgele(2024);
  const o = O.oyuncuOlustur(24, 12 * 16 - KUTU_Y, { yerde: true });
  let sol = false, sag = false, asagi = false, basili = false;
  for (let n = 0; n < 10000; n++) {
    if (r() < 0.05) { sol = r() < 0.4; sag = r() < 0.5; }
    if (r() < 0.03) asagi = !asagi;
    const onceki = basili;
    if (r() < 0.08) basili = !basili;
    O.oyuncuGuncelle(o, girdi({ sol, sag, asagi, ziplaBasili: basili, ziplaYeniBasildi: basili && !onceki, ziplaBirakildi: !basili && onceki }), h);
    assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y), `adım ${n}: NaN`);
    assert.equal(kutuKayaIcinde(h, o), false, `adım ${n}: kutu '#' içinde (x=${o.x}, y=${o.y})`);
    assert.ok(Math.abs(o.vx) <= HAREKET.MAKS_HIZ_X + 1e-9, `adım ${n}: |vx| > azami`);
    assert.ok(o.vy <= HAREKET.MAKS_DUSME_HIZI + 1e-9, `adım ${n}: vy > azami`);
  }
});

// ---------------------------------------------------------------- zıplama yüksekliği (KO-13, KO-14)

function ziplamaTepe(birakAdimi = Infinity) {
  const o = yerdeOyuncu();
  const alt0 = o.y + o.yukseklik;
  let enYuksek = 0;
  let tepeAdimi = null;
  const izler = [];
  for (let n = 1; n <= 80; n++) {
    const basili = n < birakAdimi;
    O.oyuncuGuncelle(o, girdi({ ziplaBasili: basili, ziplaYeniBasildi: n === 1, ziplaBirakildi: n === birakAdimi }), oda);
    const yuk = alt0 - (o.y + o.yukseklik);
    izler.push(o.y);
    if (yuk > enYuksek + 1e-9) {
      enYuksek = yuk;
      tepeAdimi = n;
    }
  }
  return { enYuksek, tepeAdimi, izler };
}

test("KO-13: tuş basılı tutulunca tepe 50 ± 1 px; tepeye 16 ± 1. adımda ulaşılır; ayrık hesapla uyuşur", () => {
  const { enYuksek, tepeAdimi } = ziplamaTepe();
  yakin(enYuksek, ZIPLAMA.BEKLENEN_TEPE_YUKSEKLIGI, 1, "tepe yüksekliği");
  yakin(enYuksek, ayrikTepe().tepe, 1e-6, "ayrık hesap");
  yakin(tepeAdimi, ZIPLAMA.BEKLENEN_TEPE_ADIMI, 1, "tepe adımı");
});

test("KO-13: zıplama adımında vy = -(ZIPLAMA_HIZI) + YERCEKIMI*ADIM ve sonuc.ziplad", () => {
  const o = yerdeOyuncu();
  const s = O.oyuncuGuncelle(o, zipla(true), oda);
  assert.equal(s.ziplad, true);
  yakin(o.vy, -ZIPLAMA.ZIPLAMA_HIZI + HAREKET.YERCEKIMI * ADIM, 1e-6);
  assert.equal(o.yerde, false);
});

test("KO-14: basış adımında basılı, sonraki adımda bırakılırsa tepe 12.5 ± 1 ve tam zıplamadan küçük", () => {
  const kisa = ziplamaTepe(2).enYuksek;
  const tam = ziplamaTepe().enYuksek;
  yakin(kisa, ZIPLAMA.BEKLENEN_KISA_TEPE_YUKSEKLIGI, 1, "kısa tepe");
  yakin(kisa, ayrikKisaTepe(), 1e-6);
  assert.ok(kisa < tam - 1, `kısa (${kisa}) tam zıplamadan (${tam}) küçük olmalı`);
});

test("KO-14: yükselirken herhangi bir anda bırakmak hızı en çok -KISA_ZIPLAMA_HIZ_SINIRI'na kırpar (bir kez)", () => {
  const o = yerdeOyuncu();
  for (let n = 1; n <= 5; n++) O.oyuncuGuncelle(o, zipla(n === 1), oda);
  assert.ok(o.vy < -ZIPLAMA.KISA_ZIPLAMA_HIZ_SINIRI);
  O.oyuncuGuncelle(o, girdi({ ziplaBirakildi: true }), oda);
  yakin(o.vy, -ZIPLAMA.KISA_ZIPLAMA_HIZ_SINIRI + HAREKET.YERCEKIMI * ADIM, 1e-6, "kırpma + yerçekimi");
  const sonraki = o.vy;
  O.oyuncuGuncelle(o, BOS, oda);
  yakin(o.vy, sonraki + HAREKET.YERCEKIMI * ADIM, 1e-6, "ikinci kez kırpılmaz");
});

test("KO-14: hız sınırdan zaten daha az negatifse (geç bırakma) kırpma etkisizdir", () => {
  const tam = ziplamaTepe();
  const gec = ziplamaTepe(13); // 12. adımda vy = -100 > -150
  for (let i = 0; i < tam.izler.length; i++) yakin(gec.izler[i], tam.izler[i], 1e-9, `adım ${i + 1}`);
});

test("KO-14: zıplama tuşu iniş sırasında bırakılırsa hiçbir etkisi yoktur", () => {
  const tam = ziplamaTepe();
  const inis = ziplamaTepe(25); // 25. adımda vy > 0 (iniyor)
  for (let i = 0; i < tam.izler.length; i++) yakin(inis.izler[i], tam.izler[i], 1e-9, `adım ${i + 1}`);
});

// ---------------------------------------------------------------- basamak ve boşluk (KO-15, KO-16)

function basamakDene(yukseklikKaro) {
  const h = haritaKur(30, 12, (t) => blok(t, 10, 11 - yukseklikKaro, 28, 10, "#"));
  const zeminUstu = 11 * 16;
  const o = O.oyuncuOlustur(10 * 16 - KUTU_G, zeminUstu - KUTU_Y, { yerde: true });
  let enYuksek = 0;
  for (let n = 1; n <= 90; n++) {
    O.oyuncuGuncelle(o, girdi({ sag: true, ziplaBasili: true, ziplaYeniBasildi: n === 1 }), h);
    enYuksek = Math.max(enYuksek, zeminUstu - (o.y + o.yukseklik));
  }
  return { o, zeminUstu, enYuksek };
}

test("KO-15: 3 karo (48 px) basamağa zıplama tuşu basılı tutularak çıkılır", () => {
  const { o, zeminUstu } = basamakDene(3);
  assert.equal(o.yerde, true);
  yakin(o.y + o.yukseklik, zeminUstu - 48, 1e-6, "basamak üstünde duruyor");
});

test("KO-15: 4 karo (64 px) basamağa çıkılamaz", () => {
  const { o, zeminUstu, enYuksek } = basamakDene(4);
  assert.ok(enYuksek <= 51, `zıplama tepesi ${enYuksek} px`);
  yakin(o.y + o.yukseklik, zeminUstu, 1e-6, "yerde kaldı");
  assert.ok(o.x + KUTU_G <= 10 * 16 + 1e-6, "basamağın üstüne geçmemeli");
});

test("KO-16: azami hızda koşarak kenardan zıplayınca 2 karo (32 px) boşluk aşılır ve karşıya inilir", () => {
  const h = haritaKur(40, 16, (t) => {
    blok(t, 1, 10, 38, 14, "#");
    blok(t, 14, 10, 15, 14, ".");
  });
  const zeminUstu = 10 * 16;
  const o = O.oyuncuOlustur(35, zeminUstu - KUTU_Y, { yerde: true });
  const kenarX = 14 * 16;
  let ziplamaAdimi = null;
  let enAsagi = o.y;
  for (let n = 1; n <= 200; n++) {
    let g = SAG;
    if (ziplamaAdimi === null && o.x + KUTU_G / 2 >= kenarX) {
      ziplamaAdimi = n;
      g = zipla(true, { sag: true });
    } else if (ziplamaAdimi !== null) g = zipla(false, { sag: true });
    O.oyuncuGuncelle(o, g, h);
    enAsagi = Math.max(enAsagi, o.y);
  }
  assert.ok(ziplamaAdimi >= Math.round(0.2 * ZAMAN.ADIM_HZ), `koşu çok kısa: ${ziplamaAdimi} adım`);
  assert.ok(enAsagi <= zeminUstu - KUTU_Y + 1e-6, "boşluğa düşmemeli");
  assert.equal(o.yerde, true);
  yakin(o.y + o.yukseklik, zeminUstu, 1e-6, "karşı zeminde");
  assert.ok(o.x + KUTU_G > 16 * 16, "karşı tarafa geçmiş olmalı");
});

// ---------------------------------------------------------------- tek yönlü platform (KO-17, KO-18)

test("KO-17: alttan yukarı hareket eden oyuncu platformdan geçer, üstüne iner ve durur", () => {
  const h = haritaKur(20, 12, (t) => blok(t, 5, 9, 14, 9, "="));
  const platUstu = 9 * 16;
  const o = O.oyuncuOlustur(9 * 16 + 3, 11 * 16 - KUTU_Y, { yerde: true });
  let enAlt = o.y + o.yukseklik;
  for (let n = 1; n <= 80; n++) {
    const s = O.oyuncuGuncelle(o, zipla(n === 1), h);
    assert.equal(s.tavan, false, "platform tavan gibi davranmamalı");
    enAlt = Math.min(enAlt, o.y + o.yukseklik);
  }
  assert.ok(enAlt < platUstu - 1, `platformun üstüne çıkılmalı (en üst alt kenar ${enAlt})`);
  assert.equal(o.yerde, true);
  assert.equal(o.vy, 0);
  yakin(o.y + o.yukseklik, platUstu, 1e-6, "platform üstünde");
});

test("KO-17: yandan girilirse tek yönlü platform engel olmaz", () => {
  const h = haritaKur(20, 12, (t) => (t[10][8] = "="));
  const o = O.oyuncuOlustur(6 * 16, 11 * 16 - KUTU_Y, { yerde: true });
  for (let n = 0; n < 100; n++) O.oyuncuGuncelle(o, SAG, h);
  assert.ok(o.x > 9 * 16, `platform karosunda takıldı (x=${o.x})`);
});

test("KO-18: tek yönlü platformda Aşağı + zıplama -> zıplamaz, 12 adımda >= 32 px iner, altından geçer", () => {
  const h = haritaKur(20, 14, (t) => blok(t, 4, 8, 15, 8, "="));
  const platUstu = 8 * 16;
  const o = O.oyuncuOlustur(9 * 16 + 3, platUstu - KUTU_Y, { yerde: true });
  const y0 = o.y;
  let y12 = null;
  for (let n = 1; n <= 100; n++) {
    const s = O.oyuncuGuncelle(o, girdi({ asagi: true, ziplaBasili: true, ziplaYeniBasildi: n === 1 }), h);
    assert.equal(s.ziplad, false, `adım ${n}: zıplamamalı`);
    assert.ok(o.vy >= 0, `adım ${n}: yukarı hız olmamalı`);
    if (n === 12) y12 = o.y;
  }
  assert.ok(y12 - y0 >= 32 - 1e-6, `12 adımda ${y12 - y0} px indi (>= 32 beklenir)`);
  assert.ok(y12 >= 9 * 16 - 1e-6, "kutu platformun altına geçmiş olmalı");
  assert.equal(o.yerde, true);
  yakin(o.y + o.yukseklik, 13 * 16, 1e-6, "alttaki zemine indi");
});

test("KO-18/KO-20: aşağı inişten sonra havada coyote ile zıplanamaz (coyoteAdim = 0)", () => {
  const h = haritaKur(20, 14, (t) => blok(t, 4, 8, 15, 8, "="));
  const o = O.oyuncuOlustur(9 * 16 + 3, 8 * 16 - KUTU_Y, { yerde: true });
  O.oyuncuGuncelle(o, girdi({ asagi: true, ziplaBasili: true, ziplaYeniBasildi: true }), h);
  for (let n = 2; n <= 6; n++) {
    const s = O.oyuncuGuncelle(o, girdi({ asagi: true, ziplaBasili: true, ziplaYeniBasildi: n === 4 }), h);
    assert.equal(o.coyoteAdim, 0, `adım ${n}: coyoteAdim`);
    assert.equal(s.ziplad, false, `adım ${n}: havada zıplama olmamalı`);
  }
});

test("KO-18: tek yönlü olmayan zeminde Aşağı + zıplama normal zıplamadır", () => {
  const o = yerdeOyuncu();
  const s = O.oyuncuGuncelle(o, girdi({ asagi: true, ziplaBasili: true, ziplaYeniBasildi: true }), oda);
  assert.equal(s.ziplad, true);
  assert.ok(o.vy < 0);
});

// ---------------------------------------------------------------- coyote ve tampon (KO-19…KO-22)

function coyoteDene(k) {
  const h = haritaKur(30, 14, (t) => blok(t, 1, 8, 14, 12, "#"));
  const o = O.oyuncuOlustur(40, 8 * 16 - KUTU_Y, { yerde: true });
  let sinir = 0;
  while (o.yerde) {
    O.oyuncuGuncelle(o, SAG, h);
    if (++sinir > 500) throw new Error("kenardan ayrılınamadı");
  }
  let sonuc;
  for (let j = 1; j <= k; j++) sonuc = O.oyuncuGuncelle(o, j === k ? zipla(true, { sag: true }) : SAG, h);
  return { sonuc, o };
}

test("KO-19: kenardan düşmeye başladıktan 3 adım sonra basılırsa zıplar (vy = -375)", () => {
  const { sonuc, o } = coyoteDene(3);
  assert.equal(sonuc.ziplad, true);
  yakin(o.vy, -ZIPLAMA.ZIPLAMA_HIZI + HAREKET.YERCEKIMI * ADIM, 1e-6);
});

test("KO-19: 9 adım sonra basılırsa zıplamaz", () => {
  const { sonuc, o } = coyoteDene(9);
  assert.equal(sonuc.ziplad, false);
  assert.ok(o.vy > 0);
});

test("KO-19: coyote sınırı COYOTE_SURESI (6 adım) ± 1: 1..5. adımda zıplar, 6. ve sonrasında zıplamaz", () => {
  for (const k of [1, COYOTE - 1]) assert.equal(coyoteDene(k).sonuc.ziplad, true, `k=${k}`);
  for (const k of [COYOTE, COYOTE + 1, COYOTE + 4]) assert.equal(coyoteDene(k).sonuc.ziplad, false, `k=${k}`);
});

test("KO-20: zıplayarak ayrılan oyuncu havada coyote ile ikinci kez zıplayamaz; coyote sayacı 0", () => {
  const kontrol = yerdeOyuncu();
  const dene = yerdeOyuncu();
  for (let n = 1; n <= 30; n++) {
    O.oyuncuGuncelle(kontrol, zipla(n === 1), oda);
    const s = O.oyuncuGuncelle(dene, zipla(n === 1 || n === 3), oda);
    assert.equal(dene.coyoteAdim, 0, `adım ${n}: coyote 0 olmalı`);
    if (n >= 2) assert.equal(s.ziplad, false, `adım ${n}: ikinci zıplama olmamalı`);
    yakin(dene.vy, kontrol.vy, 1e-9, `adım ${n}: yörünge aynı olmalı`);
  }
});

function inisDene(basisAdimi) {
  const o = O.oyuncuOlustur(100, 100);
  let L = null;
  let sonraki = null;
  for (let n = 1; n <= 200; n++) {
    const basili = basisAdimi !== null && n >= basisAdimi;
    const s = O.oyuncuGuncelle(o, girdi({ ziplaBasili: basili, ziplaYeniBasildi: n === basisAdimi }), oda);
    if (L !== null && n === L + 1) sonraki = { s, vy: o.vy };
    if (L === null && s.indi) L = n;
  }
  return { L, sonraki };
}

test("KO-21: inişten 3 adım önce basılırsa inişte ilk adımda zıplar; 9 adım önce basılırsa zıplamaz", () => {
  const kuru = inisDene(null);
  const L = kuru.L;
  assert.ok(L > 15, `iniş adımı beklenenden erken: ${L}`);
  // kuru sürüşte L+1 için sonraki hesaplanmadı; basışlı sürüşlerde L aynıdır (basış yörüngeyi etkilemez)
  const icinde = inisDene(L - 3).sonraki;
  assert.equal(icinde.s.ziplad, true, "3 adım önce basış: zıplamalı");
  assert.ok(icinde.vy < 0);
  const disinda = inisDene(L - 9).sonraki;
  assert.equal(disinda.s.ziplad, false, "9 adım önce basış: zıplamamalı");
  assert.ok(disinda.vy >= 0);
  assert.equal(inisDene(L - 1).sonraki.s.ziplad, true, "1 adım önce basış zıplamalı");
});

test("KO-21: tampon sınırı TAMPON_SURESI ± 1 adım (çok erken basışlar etkisiz)", () => {
  const L = inisDene(null).L;
  for (const onceki of [7, 9, 15]) assert.equal(inisDene(L - onceki).sonraki.s.ziplad, false, `${onceki} adım önce`);
});

test("KO-22: zıplama tuşu basılı tutulurken (yeni basış yokken) oyuncu iner inmez yeniden zıplamaz", () => {
  const o = yerdeOyuncu();
  let zipSayisi = 0;
  let indi = null;
  for (let n = 1; n <= 200; n++) {
    const s = O.oyuncuGuncelle(o, zipla(n === 1), oda);
    if (s.ziplad) zipSayisi++;
    if (s.indi && indi === null) indi = n;
  }
  assert.equal(zipSayisi, 1, "yalnızca ilk basış zıplatmalı");
  assert.ok(indi !== null);
  assert.equal(o.yerde, true);
  assert.equal(o.vy, 0);
});

// ---------------------------------------------------------------- geri tepme ve sivri kaya (KO-31, KO-33 oyuncu tarafı)

test("KO-33: geriTepmeUygula: kaynak solda -> vx=+140; sağda -> -140; vy=-180; kilit 12 adım; yerde=false", () => {
  const o = O.oyuncuOlustur(100, 100, { yerde: true });
  const merkezX = O.oyuncuMerkezi(o).x;
  O.geriTepmeUygula(o, merkezX - 20);
  assert.equal(o.vx, CAN.DUSMAN_GERI_TEPME_X);
  assert.equal(o.vy, CAN.DUSMAN_GERI_TEPME_Y);
  assert.equal(o.geriTepmeAdim, Math.round(CAN.GERI_TEPME_KILIDI * ZAMAN.ADIM_HZ));
  assert.equal(o.geriTepmeAdim, 12);
  assert.equal(o.yerde, false);
  O.geriTepmeUygula(o, merkezX + 20);
  assert.equal(o.vx, -CAN.DUSMAN_GERI_TEPME_X);
});

test("KO-33: kaynak merkezi oyuncu merkeziyle eşitse yön, bakışın tersidir", () => {
  const o = O.oyuncuOlustur(100, 100, { bakis: 1 });
  O.geriTepmeUygula(o, O.oyuncuMerkezi(o).x);
  assert.equal(o.vx, -CAN.DUSMAN_GERI_TEPME_X);
  const p = O.oyuncuOlustur(100, 100, { bakis: -1 });
  O.geriTepmeUygula(p, O.oyuncuMerkezi(p).x);
  assert.equal(p.vx, CAN.DUSMAN_GERI_TEPME_X);
});

test("KO-33: geri tepme kilidi boyunca yatay girdi vx'i artırmaz (yalnızca sürtünme)", () => {
  // ters yönde basarak: girdi uygulansaydı vx adımda 10 azalırdı; kilitliyken yalnızca 3.33 azalır
  const o = O.oyuncuOlustur(300, 100);
  O.geriTepmeUygula(o, O.oyuncuMerkezi(o).x - 20); // vx = +140
  let beklenen = CAN.DUSMAN_GERI_TEPME_X;
  const kilitAdimi = Math.round(CAN.GERI_TEPME_KILIDI * ZAMAN.ADIM_HZ);
  // sözleşme kararı 11: kilit tam 12 çağrı sürer; 1-12. çağrıda girdi yok sayılır
  assert.equal(kilitAdimi, 12);
  for (let n = 1; n <= kilitAdimi; n++) {
    O.oyuncuGuncelle(o, SOL, oda);
    beklenen -= HAREKET.HAVA_SURTUNME * ADIM;
    yakin(o.vx, beklenen, 0.01, `kilit adımı ${n}`);
  }
  const sag = O.oyuncuOlustur(300, 100);
  O.geriTepmeUygula(sag, O.oyuncuMerkezi(sag).x - 20);
  for (let n = 1; n <= kilitAdimi; n++) assert.ok((O.oyuncuGuncelle(sag, SAG, oda), sag.vx) <= CAN.DUSMAN_GERI_TEPME_X, "ivme uygulanmamalı");
  assert.ok(sag.vx > HAREKET.MAKS_HIZ_X, "kilit sırasında azami hız kırpması da uygulanmamalı (girdi yok sayılır)");
});

test("KO-33: kilit tam 12 çağrı sürer; 13. çağrıda yatay girdi etkilidir", () => {
  const o = O.oyuncuOlustur(300, 100);
  O.geriTepmeUygula(o, O.oyuncuMerkezi(o).x - 20);
  for (let n = 1; n <= 12; n++) {
    const once = o.vx;
    O.oyuncuGuncelle(o, SOL, oda);
    yakin(o.vx, once - HAREKET.HAVA_SURTUNME * ADIM, 0.01, `${n}. çağrı: girdi yok sayılır`);
  }
  const once = o.vx;
  O.oyuncuGuncelle(o, SOL, oda);
  yakin(o.vx, once - HAREKET.HAVA_IVME * ADIM, 0.01, "13. çağrı: girdi etkili");
});

test("KO-33: kilit bitince girdi yeniden etkili olur", () => {
  const o = O.oyuncuOlustur(300, 100);
  O.geriTepmeUygula(o, O.oyuncuMerkezi(o).x - 20);
  for (let n = 1; n <= 14; n++) O.oyuncuGuncelle(o, BOS, oda);
  assert.equal(o.geriTepmeAdim, 0);
  const once = o.vx;
  O.oyuncuGuncelle(o, SOL, oda);
  yakin(o.vx, once - HAREKET.HAVA_IVME * ADIM, 0.01);
});

test("KO-31 (oyuncu kısmı): sivriKayaZiplat vy=-260, yerde=false; vx ve geri tepme kilidine dokunmaz", () => {
  const o = O.oyuncuOlustur(100, 100, { yerde: true });
  o.vx = 33;
  o.geriTepmeAdim = 5;
  O.sivriKayaZiplat(o);
  assert.equal(o.vy, SIVRI_KAYA.ZIPLATMA_HIZI);
  assert.equal(o.yerde, false);
  assert.equal(o.vx, 33);
  assert.equal(o.geriTepmeAdim, 5);
});

test("sayaçlar adım cinsinden tamsayıdır ve negatife inmez", () => {
  const o = yerdeOyuncu();
  O.dokunulmazlikBaslat(o, 0.05);
  o.asagiInisAdim = 1;
  o.geriTepmeAdim = 1;
  for (let n = 0; n < 10; n++) {
    O.oyuncuGuncelle(o, girdi({ ziplaYeniBasildi: n === 0, ziplaBasili: n === 0 }), oda);
    for (const a of ["coyoteAdim", "tamponAdim", "dokunulmazlikAdim", "geriTepmeAdim", "asagiInisAdim"]) {
      assert.ok(Number.isInteger(o[a]) && o[a] >= 0, `${a}=${o[a]}`);
    }
  }
});
