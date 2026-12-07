// tests/dunya.test.js — src/game/dunya.js, nesneler.js, hasar.js (KO-23, 27–37, 46–49, 58, 65, 67, 68)
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, bolumYap, girdi, BOS, olayKaydet, yakin, OLAY_TABLOSU } from "./yardimci/ortak.js";
import { ISIK, CAN, KRISTAL, KONTROL_NOKTASI, KAPI, SIVRI_KAYA, ZAMAN, HUD, BOLUMLER, OYUNCU, SES } from "../src/ayarlar.js";

const D = await yukle("src/game/dunya.js");
const N = await yukle("src/game/nesneler.js");
const H = await yukle("src/game/hasar.js");
const Ol = await yukle("src/engine/olaylar.js");
const Op = await yukle("src/player/oyuncu.js");
const Ha = await yukle("src/engine/harita.js");

const ADIM = ZAMAN.ADIM;
const ADIM_HZ = ZAMAN.ADIM_HZ;

// SAKIN: tehlikesiz düz koridor (ky=3 zemin satırının üstü; P kx=1, E kx=19)
const SAKIN = bolumYap(["", "", "P.................E"]);
// ZENGIN: P(1,3) *(3,3) C(6,3) ^(10,3) B(10,1) S(14,3) *(17,3) C(20,3) E(22,3)
const ZENGIN = bolumYap([".........B............", "", "P.*..C...^...S..*..C.E"]);

function yeni(bolum = ZENGIN, idx = 0, secenek) {
  const olaylar = new Ol.OlayYayici();
  const kayit = olayKaydet(olaylar);
  const dunya = D.dunyaOlustur(bolum, idx, olaylar, secenek);
  return { dunya, olaylar, kayit };
}
const adimla = (dunya, g = BOS) => D.dunyaAdimla(dunya, g);
/** Oyuncuyu kutu sol üstü (x, y) konumuna, hızları sıfırlayarak koyar. */
function koy(dunya, x, y, yerde = true) {
  Object.assign(dunya.oyuncu, { x, y, vx: 0, vy: 0, yerde });
}
/** Oyuncuyu bir karoya "ayakta" yerleştirir (kutu altı karo altı). */
const yerlestir = (dunya, kx, ky) => Op.oyuncuYerlestir(dunya.oyuncu, kx, ky);

// ------------------------------------------------------------------ KO-23, KO-58

test("KO-23: dunyaOlustur: ışık 100, can 3, kristal 0, ölüm 0, adım 0, kapı kapalı; olay yayımlamaz", () => {
  const { dunya, kayit } = yeni();
  assert.equal(dunya.isik, ISIK.BASLANGIC);
  assert.equal(dunya.isik, 100);
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(dunya.can, 3);
  assert.equal(dunya.kristalSayisi, 0);
  assert.equal(dunya.olumSayisi, 0);
  assert.equal(dunya.adim, 0);
  assert.equal(dunya.kapi.acik, false);
  assert.equal(dunya.sonKontrolNoktasi, -1);
  assert.equal(dunya.sonmeSebebi, null);
  assert.equal(kayit.length, 0, "dunyaOlustur olay yayımlamamalı");
});

test("KO-23: oyuncu P karosuna yerleşir; toplamKristal ve gerekliKristal bölüm indeksine göre", () => {
  const { dunya } = yeni(ZENGIN, 1);
  yakin(dunya.oyuncu.x, 1 * 16 + 8 - OYUNCU.KUTU_GENISLIK / 2, 1e-9);
  yakin(dunya.oyuncu.y, 4 * 16 - OYUNCU.KUTU_YUKSEKLIK, 1e-9);
  assert.equal(dunya.toplamKristal, 2);
  assert.equal(dunya.gerekliKristal, BOLUMLER[1].gerekliKristal);
  assert.equal(dunya.bolumIndeks, 1);
  assert.equal(yeni(ZENGIN, 0, { gerekliKristal: 2 }).dunya.gerekliKristal, 2);
});

test("KO-58: dunyaOlustur: her B ve S için düşman, her ^ için hasar kutusu, her C için pasif kontrol noktası", () => {
  const { dunya } = yeni();
  assert.equal(dunya.dusmanlar.length, 2);
  assert.deepEqual(dunya.dusmanlar.map((d) => d.tur), ["yarasa", "balcik"], "önce yarasalar sonra balçıklar");
  assert.equal(dunya.sivriKayalar.length, 1);
  assert.deepEqual(dunya.kontrolNoktalari.map((c) => [c.kx, c.ky, c.etkin]), [[6, 3, false], [20, 3, false]]);
  assert.deepEqual(dunya.kristaller.map((k) => [k.kx, k.ky, k.toplandi]), [[3, 3, false], [17, 3, false]]);
  assert.deepEqual([dunya.kapi.kx, dunya.kapi.ky], [22, 3]);
});

test("KO-58: zemini olmayan balçık karosu: haritaDogrula { gecerli: false } döner, haritaAyristir ve dunyaOlustur aynı Error'u fırlatır", () => {
  // Sözleşme 2.8: tek uygulayıcı haritaDogrula; haritaAyristir önce onu çağırıp Error fırlatır; dunyaOlustur ayrıca denetim
  // yapmaz, haritaAyristir'in hatasını olduğu gibi yayar.
  const zeminsiz = bolumYap(["", "..S......", "P.......E", ""]);
  const d = Ha.haritaDogrula(zeminsiz);
  assert.equal(d.gecerli, false);
  assert.ok(d.hatalar.some((h) => /S karosunun altında zemin yok/.test(h)), `hatalar: ${d.hatalar}`);
  assert.throws(() => Ha.haritaAyristir(zeminsiz), (e) => e instanceof Error && /S karosunun altında zemin yok/.test(e.message));
  assert.throws(() => yeni(zeminsiz), (e) => e instanceof Error && /S karosunun altında zemin yok/.test(e.message), "dunyaOlustur hatayı olduğu gibi yaymalı");
  // altında '#' ya da '=' olan S geçerlidir
  assert.equal(Ha.haritaDogrula(bolumYap(["", "P.S.....E", "###......"])).gecerli, true, "S altında '#' ise geçerli");
  assert.equal(Ha.haritaDogrula(bolumYap(["", "P.S.....E", "..=......"])).gecerli, true, "S altında '=' ise geçerli");
});

test("dunyaOlustur: geçersiz bölüm Error fırlatır", () => {
  assert.throws(() => yeni({ ad: "x", harita: ["###", "#.#", "###"] }), Error);
});

// ------------------------------------------------------------------ KO-27, KO-28 kristal

test("KO-27/KO-28: kristalKutusu karo ortasında KRISTAL.KUTU x KRISTAL.KUTU", () => {
  const k = N.kristalKutusu({ kx: 3, ky: 3 });
  assert.equal(k.genislik, KRISTAL.KUTU);
  assert.equal(k.yukseklik, KRISTAL.KUTU);
  yakin(k.x, 3 * 16 + (16 - KRISTAL.KUTU) / 2, 1e-9);
  yakin(k.y, 3 * 16 + (16 - KRISTAL.KUTU) / 2, 1e-9);
});

test("KO-27: kristal toplanınca ışık 40 -> 65; kristal kalkar, sayaç +1, olay; aynı kristal iki kez toplanmaz", () => {
  const { dunya, kayit } = yeni();
  const kk = N.kristalKutusu({ kx: 3, ky: 3 });
  koy(dunya, kk.x - 2, 50);
  dunya.isik = 40;
  assert.equal(N.kristalleriTopla(dunya), 1);
  assert.equal(dunya.isik, 65);
  assert.equal(dunya.kristalSayisi, 1);
  assert.equal(dunya.kristaller[0].toplandi, true);
  const olay = kayit.bul(OLAY_TABLOSU.KRISTAL_TOPLANDI);
  assert.equal(olay.length, 1);
  assert.deepEqual(olay[0].yuk, { kx: 3, ky: 3, isik: 65, kristalSayisi: 1, gerekli: dunya.gerekliKristal });
  assert.equal(N.kristalleriTopla(dunya), 0, "ikinci kez toplanmaz");
  assert.equal(dunya.isik, 65);
  assert.equal(dunya.kristalSayisi, 1);
  assert.equal(kayit.say(OLAY_TABLOSU.KRISTAL_TOPLANDI), 1);
});

test("KO-27: ışık 90 iken toplanınca 100 ile sınırlanır; ışık doluyken de toplanır (sayaç artar)", () => {
  const { dunya } = yeni();
  const kk = N.kristalKutusu({ kx: 3, ky: 3 });
  koy(dunya, kk.x, 50);
  dunya.isik = 90;
  N.kristalleriTopla(dunya);
  assert.equal(dunya.isik, ISIK.MAKS);
  const b = yeni();
  koy(b.dunya, N.kristalKutusu({ kx: 17, ky: 3 }).x, 50);
  b.dunya.isik = 100;
  N.kristalleriTopla(b.dunya);
  assert.equal(b.dunya.kristalSayisi, 1);
  assert.equal(b.dunya.isik, 100);
});

test("KO-28: oyuncu kutusu kristalle yalnızca 1 piksel kesişirse toplanır; değmeyen/kenarı değen toplamaz", () => {
  const kk = N.kristalKutusu({ kx: 3, ky: 3 });
  const dene = (ox, oy) => {
    const { dunya } = yeni();
    koy(dunya, ox, oy);
    return N.kristalleriTopla(dunya);
  };
  assert.equal(dene(kk.x - OYUNCU.KUTU_GENISLIK + 1, kk.y), 1, "1 px kesişim (soldan)");
  assert.equal(dene(kk.x + kk.genislik - 1, kk.y), 1, "1 px kesişim (sağdan)");
  assert.equal(dene(kk.x - OYUNCU.KUTU_GENISLIK, kk.y), 0, "yalnızca kenar değiyor");
  assert.equal(dene(kk.x - OYUNCU.KUTU_GENISLIK - 1, kk.y), 0, "1 px boşluk");
  assert.equal(dene(kk.x, kk.y - OYUNCU.KUTU_YUKSEKLIK), 0, "üstten yalnızca kenar değiyor");
  assert.equal(dene(kk.x, kk.y - OYUNCU.KUTU_YUKSEKLIK + 1), 1, "üstten 1 px");
  // karo komşuluğu yetmez: oyuncu bitişik karoda, kutuya değmiyor (karo kenarı ile kutu arasında 3 px boşluk var)
  assert.equal(dene(2 * 16 + 1, kk.y), 0, "bitişik karoda (kutuya 0 px değil, uzak)");
});

// ------------------------------------------------------------------ KO-29, KO-34, KO-35 sönme

test("KO-29: ışık 0'a ulaştığı adımda sönme tetiklenir (sebep 'isik'); kırpılmış adımda da", () => {
  for (const baslangic of [ISIK.AZALMA_HIZI * ADIM, 0.01]) {
    const { dunya, kayit } = yeni(SAKIN);
    dunya.isik = baslangic;
    const s = adimla(dunya);
    assert.equal(dunya.isik, 0, `başlangıç ${baslangic}`);
    assert.deepEqual(s, { sonme: "isik", bolumBitti: false });
    assert.equal(dunya.sonmeSebebi, "isik");
    assert.equal(dunya.olumSayisi, 1);
    assert.equal(dunya.oyuncu.sonuk, true);
    assert.deepEqual(kayit.bul(OLAY_TABLOSU.OYUNCU_SONDU).map((o) => o.yuk), [{ sebep: "isik" }]);
  }
});

test("KO-29: ışık henüz bitmemişken sönme yok (isik > 0)", () => {
  const { dunya } = yeni(SAKIN);
  dunya.isik = 1;
  assert.equal(adimla(dunya).sonme, null);
  assert.ok(dunya.isik > 0);
});

test("KO-24: dunyaAdimla 60 adımda ışık 100 -> 97.5; 2400 adımda 0'a ulaşır (en geç 2401. adımda sönme)", () => {
  const { dunya } = yeni(SAKIN);
  for (let i = 0; i < 60; i++) adimla(dunya);
  yakin(dunya.isik, 97.5, 1e-9);
  let sonmeAdimi = null;
  let n = 60;
  while (sonmeAdimi === null && n < 2600) {
    n++;
    const s = adimla(dunya);
    assert.ok(dunya.isik >= 0, "ışık negatife indi");
    if (s.sonme) sonmeAdimi = n;
  }
  assert.ok(sonmeAdimi === 2400 || sonmeAdimi === 2401, `sönme adımı ${sonmeAdimi}`);
  yakin(dunya.isik, 0, 1e-9);
  assert.equal(dunya.sonmeSebebi, "isik");
});

test("KO-34: ışık 10 iken hasar -> ışık 0 (negatife inmez) ve sönme (sebep 'isik')", () => {
  const { dunya } = yeni();
  yerlestir(dunya, 10, 3); // sivri kaya karosu
  dunya.isik = 10;
  const s = adimla(dunya);
  assert.equal(dunya.isik, 0);
  assert.equal(dunya.can, CAN.MAKS - CAN.HASAR);
  assert.equal(s.sonme, "isik");
});

test("KO-34: can 1 iken hasar can 0 ve sönme (sebep 'can'), ışık ne olursa olsun; ikisi birlikteyse 'can'", () => {
  const a = yeni();
  yerlestir(a.dunya, 10, 3);
  a.dunya.can = 1;
  a.dunya.isik = 100;
  const s = adimla(a.dunya);
  assert.equal(a.dunya.can, 0);
  assert.equal(s.sonme, "can");
  assert.deepEqual(a.kayit.bul(OLAY_TABLOSU.OYUNCU_SONDU).map((o) => o.yuk), [{ sebep: "can" }]);
  const b = yeni();
  yerlestir(b.dunya, 10, 3);
  b.dunya.can = 1;
  b.dunya.isik = 5;
  assert.equal(adimla(b.dunya).sonme, "can");
});

test("KO-35: sönme durumunda dunyaSonmeAdimla yalnızca adim++; oyuncu/düşman/ışık/can değişmez", () => {
  const { dunya } = yeni();
  for (let i = 0; i < 10; i++) adimla(dunya);
  dunya.isik = 0.001;
  assert.equal(adimla(dunya).sonme, "isik");
  const anlik = () =>
    JSON.stringify({
      o: [dunya.oyuncu.x, dunya.oyuncu.y, dunya.oyuncu.vx, dunya.oyuncu.vy, dunya.oyuncu.dokunulmazlikAdim],
      d: dunya.dusmanlar.map((d) => [d.x, d.y, d.durum, d.vx, d.vy]),
      isik: dunya.isik,
      can: dunya.can,
    });
  const once = anlik();
  const adim0 = dunya.adim;
  for (let i = 0; i < Math.round(1.2 * ADIM_HZ); i++) {
    D.dunyaSonmeAdimla(dunya);
    assert.equal(anlik(), once, `sönme adımı ${i}`);
  }
  assert.equal(dunya.adim, adim0 + 72);
});

// ------------------------------------------------------------------ KO-30, KO-67 düşük ışık sesi

function dusukIsikKosusu(baslangic, adimSayisi) {
  const { dunya, kayit } = yeni(SAKIN);
  dunya.isik = baslangic;
  const zamanlar = [];
  let onceki = 0;
  for (let n = 1; n <= adimSayisi; n++) {
    adimla(dunya);
    const say = kayit.say(OLAY_TABLOSU.ISIK_AZ_UYARISI);
    if (say > onceki) zamanlar.push(n);
    onceki = say;
  }
  return { zamanlar, kayit, dunya };
}

test("KO-30: ışık 26 -> 24 geçişinde bir kez; sonra ≤ 25 kalırken 4 sn'de (240 adım ± 1) bir; yük {isik}", () => {
  const { zamanlar, kayit } = dusukIsikKosusu(26, 24 + 250 + 5);
  assert.equal(zamanlar.length, 2, `uyarı adımları: ${zamanlar}`);
  assert.ok(Math.abs(zamanlar[0] - 24) <= 1, `ilk uyarı ${zamanlar[0]}. adımda (≈24)`);
  const aralik = zamanlar[1] - zamanlar[0];
  assert.ok(Math.abs(aralik - Math.round(ISIK.DUSUK_ISIK_SES_TEKRARI * ADIM_HZ)) <= 1, `aralık ${aralik}`);
  assert.equal(typeof kayit.bul(OLAY_TABLOSU.ISIK_AZ_UYARISI)[0].yuk.isik, "number");
});

test("KO-30: ışık > 25 iken hiç uyarı yok", () => {
  const { kayit } = dusukIsikKosusu(100, 300);
  assert.equal(kayit.say(OLAY_TABLOSU.ISIK_AZ_UYARISI), 0);
});

test("KO-67: uyarı eşiği '<=': 25.05 iken ilk adımda yok (25.008), ikinci adımda var (24.97)", () => {
  const { zamanlar } = dusukIsikKosusu(25.05, 4);
  assert.deepEqual(zamanlar, [2]);
});

test("KO-30: ışık eşiğin üstüne çıkınca sayaç sıfırlanır; yeniden inince hemen çalar", () => {
  const { dunya, kayit } = yeni(SAKIN);
  dunya.isik = 24;
  adimla(dunya);
  assert.equal(kayit.say(OLAY_TABLOSU.ISIK_AZ_UYARISI), 1);
  dunya.isik = 60;
  adimla(dunya);
  dunya.isik = 25.05;
  adimla(dunya);
  adimla(dunya);
  assert.equal(kayit.say(OLAY_TABLOSU.ISIK_AZ_UYARISI), 2, "240 adım beklemeden çalmalı");
});

test("KO-30: ışık 0 iken (sönmüş) düşük ışık uyarısı üretilmez (isik > 0 koşulu)", () => {
  const { dunya, kayit } = yeni(SAKIN);
  dunya.isik = 0.01;
  adimla(dunya);
  assert.equal(kayit.say(OLAY_TABLOSU.ISIK_AZ_UYARISI), 0);
});

// ------------------------------------------------------------------ KO-31, KO-32, KO-33 hasar

test("KO-31: sivriKayaKutusu karo + (KUTU_X, KUTU_Y), 12x8", () => {
  const b = N.sivriKayaKutusu({ kx: 10, ky: 3 });
  assert.deepEqual(b, { x: 10 * 16 + SIVRI_KAYA.KUTU_X, y: 3 * 16 + SIVRI_KAYA.KUTU_Y, genislik: SIVRI_KAYA.KUTU_GENISLIK, yukseklik: SIVRI_KAYA.KUTU_YUKSEKLIK });
});

test("KO-31: sivri kaya hasarı aynı adımda can 3->2, ışık -15, vy=-260, dokunulmazlık 90 adım, olay", () => {
  const { dunya, kayit } = yeni();
  const b = N.sivriKayaKutusu({ kx: 10, ky: 3 });
  koy(dunya, b.x + 1, b.y - 6);
  assert.equal(N.sivriKayalariDenetle(dunya), true);
  assert.equal(dunya.can, 2);
  assert.equal(dunya.isik, ISIK.BASLANGIC - ISIK.HASAR_KAYBI);
  assert.equal(dunya.oyuncu.vy, SIVRI_KAYA.ZIPLATMA_HIZI);
  assert.equal(dunya.oyuncu.dokunulmazlikAdim, Math.round(CAN.DOKUNULMAZLIK * ADIM_HZ));
  assert.equal(dunya.oyuncu.dokunulmazlikAdim, 90);
  assert.deepEqual(kayit.bul(OLAY_TABLOSU.OYUNCU_HASAR_ALDI).map((o) => o.yuk), [{ kaynak: "sivri", can: 2, isik: 85 }]);
});

test("KO-31: karonun üst yarısına değip alt yarıya girmeyen oyuncu hasar almaz (hasar kutusu y 8–16)", () => {
  const b = N.sivriKayaKutusu({ kx: 10, ky: 3 });
  const dene = (altKenar) => {
    const { dunya } = yeni();
    koy(dunya, b.x + 1, altKenar - OYUNCU.KUTU_YUKSEKLIK);
    return N.sivriKayalariDenetle(dunya);
  };
  assert.equal(dene(b.y), false, "alt kenar tam hasar kutusunun üstünde");
  assert.equal(dene(b.y - 3), false);
  assert.equal(dene(b.y + 0.5), true, "0.5 px girince hasar");
  assert.equal(dene(b.y + 8), true);
});

test("KO-31: hasar kutusunun yatayda dışındaki (karo kenarındaki 2 px) temas hasar vermez", () => {
  const b = N.sivriKayaKutusu({ kx: 10, ky: 3 });
  const { dunya } = yeni();
  koy(dunya, 10 * 16 - OYUNCU.KUTU_GENISLIK + 1, b.y); // karo içinde ama kutunun (x+2) solunda: 1 px karoya girer, kutuya girmez
  assert.equal(N.sivriKayalariDenetle(dunya), false);
});

test("KO-32: dokunulmazken sivri kaya/yarasa/balçık hasar vermez ve hiçbir şey değişmez", () => {
  for (const kaynak of ["sivri", "yarasa", "balcik"]) {
    const { dunya } = yeni();
    assert.equal(H.hasarUygula(dunya, kaynak, 0), true, `${kaynak}: ilk hasar`);
    const can = dunya.can;
    const isik = dunya.isik;
    for (const k2 of ["sivri", "yarasa", "balcik"]) {
      assert.equal(H.hasarUygula(dunya, k2, 0), false, `${kaynak} sonrası ${k2}`);
      assert.equal(dunya.can, can);
      assert.equal(dunya.isik, isik);
    }
  }
});

test("KO-32: hasarUygula sönme sırasında (sonmeSebebi != null) false döner", () => {
  const { dunya } = yeni();
  dunya.sonmeSebebi = "isik";
  assert.equal(H.hasarUygula(dunya, "sivri", 0), false);
  assert.equal(dunya.can, CAN.MAKS);
});

test("KO-32: dokunulmazlık ~90 adım sonra biter ve temas sürüyorsa yeni hasar alınır (± 1 adım)", () => {
  const { dunya, kayit } = yeni();
  const b = N.sivriKayaKutusu({ kx: 10, ky: 3 });
  const hasarAdimlari = [];
  let onceki = 0;
  for (let n = 1; n <= 200 && hasarAdimlari.length < 2; n++) {
    koy(dunya, b.x + 1, 4 * 16 - OYUNCU.KUTU_YUKSEKLIK); // zemin üstünde sivri kayanın içinde
    adimla(dunya);
    const say = kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI);
    if (say > onceki) hasarAdimlari.push(n);
    onceki = say;
  }
  assert.equal(hasarAdimlari.length, 2, `hasar adımları: ${hasarAdimlari}`);
  assert.equal(hasarAdimlari[0], 1);
  const fark = hasarAdimlari[1] - hasarAdimlari[0];
  assert.ok(fark >= 88 && fark <= 91, `ikinci hasar ${fark} adım sonra (≈ 89-90)`);
});

test("KO-33: düşman hasarında vx = ±140 (düşmandan uzağa), vy = -180, geri tepme kilidi 12 adım", () => {
  const sag = yeni();
  const m = Op.oyuncuMerkezi(sag.dunya.oyuncu).x;
  assert.equal(H.hasarUygula(sag.dunya, "balcik", m - 10), true);
  assert.equal(sag.dunya.oyuncu.vx, CAN.DUSMAN_GERI_TEPME_X);
  assert.equal(sag.dunya.oyuncu.vy, CAN.DUSMAN_GERI_TEPME_Y);
  assert.equal(sag.dunya.oyuncu.geriTepmeAdim, Math.round(CAN.GERI_TEPME_KILIDI * ADIM_HZ));
  const sol = yeni();
  H.hasarUygula(sol.dunya, "yarasa", Op.oyuncuMerkezi(sol.dunya.oyuncu).x + 10);
  assert.equal(sol.dunya.oyuncu.vx, -CAN.DUSMAN_GERI_TEPME_X);
});

test("KO-31/KO-33: sivri kaya hasarı yatay hıza dokunmaz ve geri tepme kilidi koymaz", () => {
  const { dunya } = yeni();
  dunya.oyuncu.vx = 77;
  H.hasarUygula(dunya, "sivri", 0);
  assert.equal(dunya.oyuncu.vx, 77);
  assert.equal(dunya.oyuncu.geriTepmeAdim, 0);
  assert.equal(dunya.oyuncu.vy, SIVRI_KAYA.ZIPLATMA_HIZI);
});

// ------------------------------------------------------------------ KO-36, KO-37, KO-48 yeniden doğma

test("KO-36/KO-48: yeniden doğma: kontrol noktası yoksa P'de; can 3, ışık 80, hız 0, dokunulmazlık 60 adım; olay", () => {
  const { dunya, kayit } = yeni();
  Object.assign(dunya, { can: 1, isik: 5, olumSayisi: 1 });
  dunya.kristaller[0].toplandi = true;
  dunya.kristalSayisi = 1;
  dunya.adim = 500;
  koy(dunya, 200, 20, false);
  dunya.oyuncu.vx = 50;
  dunya.sonmeSebebi = "can";
  D.dunyaYenidenDogur(dunya);
  yakin(dunya.oyuncu.x + OYUNCU.KUTU_GENISLIK / 2, 1 * 16 + 8, 1, "yatay ortada");
  yakin(dunya.oyuncu.y + OYUNCU.KUTU_YUKSEKLIK, 4 * 16, 1, "kutu altı karo altında");
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(dunya.isik, ISIK.YENIDEN_DOGMA);
  assert.equal(dunya.oyuncu.vx, 0);
  assert.equal(dunya.oyuncu.vy, 0);
  assert.equal(dunya.oyuncu.dokunulmazlikAdim, 60);
  assert.equal(dunya.sonmeSebebi, null);
  // korunanlar
  assert.equal(dunya.kristaller[0].toplandi, true);
  assert.equal(dunya.kristalSayisi, 1);
  assert.equal(dunya.adim, 500, "bölüm süresi sıfırlanmaz");
  assert.equal(dunya.olumSayisi, 1);
  const o = kayit.bul(OLAY_TABLOSU.OYUNCU_YENIDEN_DOGDU);
  assert.deepEqual(o.map((x) => x.yuk), [{ kx: 1, ky: 3, kontrolNoktasindan: false }]);
});

test("KO-36: son etkin kontrol noktasında doğar; etkin işaretleri ve sayaçlar korunur", () => {
  const { dunya, kayit } = yeni();
  dunya.kontrolNoktalari[0].etkin = true;
  dunya.sonKontrolNoktasi = 0;
  dunya.can = 1;
  D.dunyaYenidenDogur(dunya);
  yakin(dunya.oyuncu.x + OYUNCU.KUTU_GENISLIK / 2, 6 * 16 + 8, 1);
  yakin(dunya.oyuncu.y + OYUNCU.KUTU_YUKSEKLIK, 4 * 16, 1);
  assert.equal(dunya.kontrolNoktalari[0].etkin, true);
  assert.equal(dunya.sonKontrolNoktasi, 0);
  assert.equal(kayit.bul(OLAY_TABLOSU.OYUNCU_YENIDEN_DOGDU)[0].yuk.kontrolNoktasindan, true);
});

test("KO-37: yeniden doğmada tüm düşmanlar başlangıç konumuna (± 0) ve DEVRIYE durumuna döner", () => {
  const { dunya } = yeni();
  const baslangic = dunya.dusmanlar.map((d) => [d.x, d.y]);
  for (const d of dunya.dusmanlar) {
    d.x += 33;
    d.y += 5;
    d.durum = "KOVALA";
    d.vx = 12;
  }
  D.dunyaYenidenDogur(dunya);
  dunya.dusmanlar.forEach((d, i) => {
    assert.deepEqual([d.x, d.y], baslangic[i]);
    assert.equal(d.durum, "DEVRIYE");
    assert.equal(d.yon, 1);
  });
});

// ------------------------------------------------------------------ KO-47 kontrol noktası

test("KO-47: kontrolNoktasiKutusu karo alt-ortasında KONTROL_NOKTASI.KUTU x KUTU", () => {
  const b = N.kontrolNoktasiKutusu({ kx: 6, ky: 3 });
  assert.equal(b.genislik, KONTROL_NOKTASI.KUTU);
  assert.equal(b.yukseklik, KONTROL_NOKTASI.KUTU);
  yakin(b.x + b.genislik / 2, 6 * 16 + 8, 1e-9);
  yakin(b.y + b.yukseklik, 4 * 16, 1e-9);
});

test("KO-47: kontrol noktası etkinleşir: ışık +40 (üst sınır 100), can 3, ileti, olay; ikinci temas ışığı değiştirmez", () => {
  const { dunya, kayit } = yeni();
  const b = N.kontrolNoktasiKutusu({ kx: 6, ky: 3 });
  koy(dunya, b.x, 50);
  dunya.isik = 30;
  dunya.can = 1;
  N.kontrolNoktalariniDenetle(dunya);
  assert.equal(dunya.kontrolNoktalari[0].etkin, true);
  assert.equal(dunya.sonKontrolNoktasi, 0);
  assert.equal(dunya.isik, 30 + KONTROL_NOKTASI.ISIK_ODULU);
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(dunya.mesaj.metin, "Kontrol noktası!");
  assert.equal(dunya.mesaj.kalanAdim, Math.round(HUD.MESAJ_SURESI * ADIM_HZ));
  assert.equal(kayit.say(OLAY_TABLOSU.KONTROL_NOKTASI_ETKIN), 1);
  assert.deepEqual(kayit.bul(OLAY_TABLOSU.KONTROL_NOKTASI_ETKIN)[0].yuk, { kx: 6, ky: 3, isik: 70, can: 3 });
  dunya.isik = 50;
  N.kontrolNoktalariniDenetle(dunya);
  assert.equal(dunya.isik, 50, "ikinci temas ışığı değiştirmez");
  assert.equal(kayit.say(OLAY_TABLOSU.KONTROL_NOKTASI_ETKIN), 1);
});

test("KO-47: ışık ödülü ISIK.MAKS ile kırpılır (80 + 40 -> 100)", () => {
  const { dunya } = yeni();
  koy(dunya, N.kontrolNoktasiKutusu({ kx: 6, ky: 3 }).x, 50);
  dunya.isik = 80;
  N.kontrolNoktalariniDenetle(dunya);
  assert.equal(dunya.isik, 100);
});

test("KO-47: kutu dışındaki temas etkinleştirmez; yeni C etkinleşince yeniden doğma noktası yeni C olur, eskisi etkin kalır", () => {
  const { dunya } = yeni();
  const b = N.kontrolNoktasiKutusu({ kx: 6, ky: 3 });
  koy(dunya, b.x - OYUNCU.KUTU_GENISLIK, 50);
  N.kontrolNoktalariniDenetle(dunya);
  assert.equal(dunya.kontrolNoktalari[0].etkin, false, "yalnızca kenar değiyor");
  koy(dunya, b.x, 50);
  N.kontrolNoktalariniDenetle(dunya);
  koy(dunya, N.kontrolNoktasiKutusu({ kx: 20, ky: 3 }).x, 50);
  N.kontrolNoktalariniDenetle(dunya);
  assert.equal(dunya.sonKontrolNoktasi, 1);
  assert.equal(dunya.kontrolNoktalari[0].etkin, true);
  assert.equal(dunya.kontrolNoktalari[1].etkin, true);
});

// ------------------------------------------------------------------ KO-49, KO-68 kapı

test("KO-49: kapı gerekliKristal'e ulaşılınca açılır, bir kez 'kapi-acildi' üretir; bir eksikken kapalıdır", () => {
  const { dunya, kayit } = yeni(ZENGIN, 0, { gerekliKristal: 2 });
  dunya.kristalSayisi = 1;
  N.kapiyiDenetle(dunya);
  assert.equal(dunya.kapi.acik, false);
  assert.equal(kayit.say(OLAY_TABLOSU.KAPI_ACILDI), 0);
  dunya.kristalSayisi = 2;
  N.kapiyiDenetle(dunya);
  assert.equal(dunya.kapi.acik, true);
  assert.equal(dunya.mesaj.metin, "Kapı açıldı!");
  assert.equal(dunya.mesaj.kalanAdim, Math.round(KAPI.KAPALI_MESAJ_SURESI * ADIM_HZ));
  N.kapiyiDenetle(dunya);
  N.kapiyiDenetle(dunya);
  assert.deepEqual(kayit.bul(OLAY_TABLOSU.KAPI_ACILDI).map((o) => o.yuk), [{ kristalSayisi: 2 }]);
});

test("KO-49: kapi kutusu karo ortasında KAPI.KUTU; açıkken kesişim true, kapalıyken false", () => {
  const { dunya } = yeni();
  const b = N.kapiKutusu(dunya.kapi);
  assert.equal(b.genislik, KAPI.KUTU);
  yakin(b.x + b.genislik / 2, 22 * 16 + 8, 1e-9);
  yakin(b.y + b.yukseklik / 2, 3 * 16 + 8, 1e-9);
  yerlestir(dunya, 22, 3);
  assert.equal(N.kapiyiDenetle(dunya), false, "kapalıyken kesişim bölümü bitirmez");
  dunya.kapi.acik = true;
  assert.equal(N.kapiyiDenetle(dunya), true);
});

test("KO-49: kapalı kapıya temas: ileti 'Kapı kapalı: N kristal daha'; 'kapi-kapali-temas' en sık 60 adımda bir", () => {
  const { dunya, kayit } = yeni(SAKIN, 0);
  assert.equal(dunya.gerekliKristal, 3);
  dunya.kristalSayisi = 1;
  const zamanlar = [];
  let onceki = 0;
  for (let n = 1; n <= 130; n++) {
    yerlestir(dunya, 19, 3);
    const s = adimla(dunya);
    assert.equal(s.bolumBitti, false);
    const say = kayit.say(OLAY_TABLOSU.KAPI_KAPALI_TEMAS);
    if (say > onceki) zamanlar.push(n);
    onceki = say;
  }
  assert.ok(zamanlar.length >= 2 && zamanlar.length <= 3, `olay adımları: ${zamanlar}`);
  for (let i = 1; i < zamanlar.length; i++) assert.ok(zamanlar[i] - zamanlar[i - 1] >= 59, `aralık ${zamanlar[i] - zamanlar[i - 1]}`);
  assert.deepEqual(kayit.bul(OLAY_TABLOSU.KAPI_KAPALI_TEMAS)[0].yuk, { eksik: 2 });
  assert.match(dunya.mesaj?.metin ?? "", /Kapı kapalı: 2 kristal daha/);
});

test("KO-49: kapı açıkken kapıya değmek dunyaAdimla'da bolumBitti: true döndürür", () => {
  const { dunya } = yeni(SAKIN, 0);
  dunya.kristalSayisi = dunya.gerekliKristal;
  dunya.kapi.acik = true;
  yerlestir(dunya, 19, 3);
  assert.deepEqual(adimla(dunya), { sonme: null, bolumBitti: true });
});

test("KO-49: gerekli kristal sayısına ulaşılan adımda kapı dunyaAdimla içinde açılır", () => {
  const { dunya, kayit } = yeni(ZENGIN, 0, { gerekliKristal: 1 });
  koy(dunya, N.kristalKutusu({ kx: 3, ky: 3 }).x, 50);
  adimla(dunya);
  assert.equal(dunya.kapi.acik, true);
  assert.equal(kayit.say(OLAY_TABLOSU.KAPI_ACILDI), 1);
});

test("KO-68: kapı açık, oyuncu kapıda, ışık aynı adımda 0'a iniyor -> { sonme: 'isik', bolumBitti: false }", () => {
  const { dunya } = yeni(SAKIN, 0);
  dunya.kristalSayisi = dunya.gerekliKristal;
  dunya.kapi.acik = true;
  yerlestir(dunya, 19, 3);
  dunya.isik = 0.01;
  assert.deepEqual(adimla(dunya), { sonme: "isik", bolumBitti: false });
  assert.equal(dunya.sonmeSebebi, "isik");
});

// ------------------------------------------------------------------ KO-46, KO-65

test("KO-46: oyuncu balçığın üstüne basarsa düşman silinmez, hasar kuralı geçerlidir", () => {
  const { dunya } = yeni();
  const balcik = dunya.dusmanlar.find((d) => d.tur === "balcik");
  const uzunluk = dunya.dusmanlar.length;
  koy(dunya, balcik.x + 1, balcik.y - OYUNCU.KUTU_YUKSEKLIK + 2, false);
  dunya.oyuncu.vy = 100;
  for (let i = 0; i < 5; i++) adimla(dunya);
  assert.equal(dunya.dusmanlar.length, uzunluk);
  assert.ok(dunya.can < CAN.MAKS, "temas hasar vermeli");
  for (let i = 0; i < 300; i++) adimla(dunya);
  assert.equal(dunya.dusmanlar.length, uzunluk);
});

test("KO-65: dunyaAdimla olayları: zıplama, iniş, adım (SES.ADIM_ARALIGI) ve düşman farkına varma", () => {
  const { dunya, kayit } = yeni(SAKIN);
  adimla(dunya);
  adimla(dunya, girdi({ ziplaBasili: true, ziplaYeniBasildi: true }));
  assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_ZIPLADI), 1);
  for (let i = 0; i < 60; i++) adimla(dunya, girdi({ ziplaBasili: true }));
  assert.ok(kayit.say(OLAY_TABLOSU.OYUNCU_INDI) >= 1, "iniş olayı");
  const w = yeni(SAKIN);
  const ad = [];
  for (let i = 1; i <= 120; i++) {
    const once = w.kayit.say(OLAY_TABLOSU.OYUNCU_ADIM);
    adimla(w.dunya, girdi({ sag: true }));
    if (w.kayit.say(OLAY_TABLOSU.OYUNCU_ADIM) > once) ad.push(i);
  }
  assert.ok(ad.length >= 5 && ad.length <= 8, `adım olayları: ${ad}`);
  const beklenen = Math.round(SES.ADIM_ARALIGI * ADIM_HZ);
  for (let i = 1; i < ad.length; i++) assert.ok(Math.abs(ad[i] - ad[i - 1] - beklenen) <= 1, `adım aralığı ${ad[i] - ad[i - 1]}`);
});

test("dunyaSureSaniye = adim / ADIM_HZ", () => {
  const { dunya } = yeni(SAKIN);
  dunya.adim = 600;
  assert.equal(D.dunyaSureSaniye(dunya), 10);
});

test("hasarUygula: kaynak 'sivri' dışında geri tepme uygulanır; sönme tetiklemez (dunyaAdimla yapar)", () => {
  const { dunya } = yeni();
  dunya.can = 1;
  assert.equal(H.hasarUygula(dunya, "yarasa", 0), true);
  assert.equal(dunya.can, 0);
  assert.equal(dunya.sonmeSebebi, null, "hasarUygula sönmeyi tetiklemez");
  assert.equal(dunya.oyuncu.geriTepmeAdim, 12);
});

// ------------------------------------------------------------------ EL-07: dokunulmaz oyuncu + sivri kaya

/** Dokunulmaz (hasar almadan) bir oyuncu üretir: sözleşme oyuncu.js dokunulmazlikBaslat. */
function dokunulmazYap(dunya, sure = CAN.DOKUNULMAZLIK) {
  Op.dokunulmazlikBaslat(dunya.oyuncu, sure);
  assert.ok(Op.oyuncuDokunulmazMi(dunya.oyuncu), "önkoşul: oyuncu dokunulmaz");
}

test("KO-71/EL-07: dokunulmaz + sivri + vy = 0 -> vy = ZIPLATMA_HIZI, yerde false; can/ışık/sayaç/vx aynı; olay yok; false", () => {
  const { dunya, kayit } = yeni();
  dokunulmazYap(dunya);
  Object.assign(dunya.oyuncu, { vx: 33, vy: 0, yerde: true });
  const sayac = dunya.oyuncu.dokunulmazlikAdim;
  const can = dunya.can, isik = dunya.isik;
  assert.equal(H.hasarUygula(dunya, "sivri", 0), false);
  assert.equal(dunya.oyuncu.vy, SIVRI_KAYA.ZIPLATMA_HIZI);
  assert.equal(dunya.oyuncu.yerde, false);
  assert.equal(dunya.oyuncu.vx, 33);
  assert.equal(dunya.oyuncu.dokunulmazlikAdim, sayac);
  assert.equal(dunya.can, can);
  assert.equal(dunya.isik, isik);
  assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI), 0);
});

test("KO-71/EL-07: dokunulmaz + sivri + vy > 0 (düşüyor) -> vy = ZIPLATMA_HIZI, yerde false; diğer her şey aynı; olay yok", () => {
  const { dunya, kayit } = yeni();
  dokunulmazYap(dunya);
  Object.assign(dunya.oyuncu, { vx: -20, vy: 150, yerde: true });
  const sayac = dunya.oyuncu.dokunulmazlikAdim;
  assert.equal(H.hasarUygula(dunya, "sivri", 0), false);
  assert.equal(dunya.oyuncu.vy, SIVRI_KAYA.ZIPLATMA_HIZI);
  assert.equal(dunya.oyuncu.yerde, false);
  assert.equal(dunya.oyuncu.vx, -20);
  assert.equal(dunya.oyuncu.dokunulmazlikAdim, sayac);
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(dunya.isik, ISIK.BASLANGIC);
  assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI), 0);
});

test("KO-71/EL-07: dokunulmaz + sivri + vy < 0 (zaten yükseliyor) -> hiçbir şey değişmez, false", () => {
  const { dunya, kayit } = yeni();
  dokunulmazYap(dunya);
  Object.assign(dunya.oyuncu, { vx: 5, vy: -90, yerde: false });
  const once = JSON.stringify(dunya.oyuncu);
  assert.equal(H.hasarUygula(dunya, "sivri", 0), false);
  assert.equal(JSON.stringify(dunya.oyuncu), once);
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(dunya.isik, ISIK.BASLANGIC);
  assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI), 0);
});

test("KO-71: sönme sürerken sivri kaya temasında hiçbir şey değişmez (vy dahil), false", () => {
  for (const dokunulmaz of [false, true]) {
    const { dunya, kayit } = yeni();
    if (dokunulmaz) dokunulmazYap(dunya);
    dunya.sonmeSebebi = "isik";
    Object.assign(dunya.oyuncu, { vx: 7, vy: 40, yerde: true });
    const once = JSON.stringify(dunya.oyuncu);
    assert.equal(H.hasarUygula(dunya, "sivri", 0), false, `dokunulmaz=${dokunulmaz}`);
    assert.equal(JSON.stringify(dunya.oyuncu), once, `dokunulmaz=${dokunulmaz}: oyuncu değişmemeli`);
    assert.equal(dunya.can, CAN.MAKS);
    assert.equal(dunya.isik, ISIK.BASLANGIC);
    assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI), 0);
  }
});

test("KO-32/KO-71: dokunulmaz + balçık/yarasa -> hiçbir şey değişmez (vy, vx dahil), false", () => {
  for (const kaynak of ["balcik", "yarasa"]) {
    const { dunya, kayit } = yeni();
    dokunulmazYap(dunya);
    Object.assign(dunya.oyuncu, { vx: 11, vy: 60, yerde: false });
    const once = JSON.stringify(dunya.oyuncu);
    assert.equal(H.hasarUygula(dunya, kaynak, Op.oyuncuMerkezi(dunya.oyuncu).x - 10), false, kaynak);
    assert.equal(JSON.stringify(dunya.oyuncu), once, `${kaynak}: oyuncu değişmemeli`);
    assert.equal(dunya.can, CAN.MAKS);
    assert.equal(dunya.isik, ISIK.BASLANGIC);
    assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI), 0);
  }
});

// Küçük harita: düz zemin (ky=4), tek sivri kaya (kx=11, ky=3: satırdaki indeks 10 + çerçeve). P kx=1, E kx=25.
const SIVRI_HARITA = bolumYap(["", "", "P.........^.............E"]);

test("KO-71 senaryo: dokunulmaz oyuncu sivri kayanın üstüne düşer; girdi yok; süre boyunca ve sonrasında takılmaz, ikinci hasar almaz", () => {
  const { dunya, kayit } = yeni(SIVRI_HARITA);
  const kutu = N.sivriKayaKutusu({ kx: 11, ky: 3 });
  const oyuncuKutusu = () => ({ x: dunya.oyuncu.x, y: dunya.oyuncu.y, genislik: OYUNCU.KUTU_GENISLIK, yukseklik: OYUNCU.KUTU_YUKSEKLIK });
  const kesisir = (a, b) => a.x < b.x + b.genislik && a.x + a.genislik > b.x && a.y < b.y + b.yukseklik && a.y + a.yukseklik > b.y;
  // Kutunun hemen solunda, 20 px yukarıda, sağa doğru hızla (vx 140) düşen oyuncu; kayanın üstünden geçip yere iner.
  koy(dunya, kutu.x - OYUNCU.KUTU_GENISLIK, kutu.y - OYUNCU.KUTU_YUKSEKLIK - 20, false);
  dunya.oyuncu.vx = CAN.DUSMAN_GERI_TEPME_X;
  dokunulmazYap(dunya);
  const dokunulmazAdim = Math.round(CAN.DOKUNULMAZLIK * ADIM_HZ);
  let sicramaGoruldu = false;
  let ilkTemasAdimi = 0;
  let ardisikTemas = 0, enUzunTemas = 0;
  for (let n = 1; n <= 400; n++) {
    const vyOnce = dunya.oyuncu.vy;
    adimla(dunya);
    if (dunya.oyuncu.vy <= SIVRI_KAYA.ZIPLATMA_HIZI + 20 && vyOnce >= 0) sicramaGoruldu = true;
    if (kesisir(oyuncuKutusu(), kutu) && !ilkTemasAdimi) ilkTemasAdimi = n;
    if (kesisir(oyuncuKutusu(), kutu)) { ardisikTemas++; enUzunTemas = Math.max(enUzunTemas, ardisikTemas); } else ardisikTemas = 0;
    assert.equal(dunya.can, CAN.MAKS, `adım ${n}: can düşmemeli`);
    assert.equal(kayit.say(OLAY_TABLOSU.OYUNCU_HASAR_ALDI), 0, `adım ${n}: hasar olayı yok`);
  }
  assert.ok(ilkTemasAdimi > 0, "senaryo oyuncuyu sivri kaya hasar kutusuna sokmalı");
  assert.ok(sicramaGoruldu, "dokunulmazken sivri kayaya değince yukarı sıçrama (vy ≈ ZIPLATMA_HIZI) görülmeli");
  assert.ok(enUzunTemas <= 12, `oyuncu hasar kutusunda takılı kalmamalı (en uzun kesintisiz temas ${enUzunTemas} adım)`);
  assert.equal(dunya.isik < ISIK.BASLANGIC, true, "ışık yalnızca zamanla azalır (hasar kaybı yok)");
  assert.ok(dunya.isik >= ISIK.BASLANGIC - 400 * ZAMAN.ADIM * ISIK.AZALMA_HIZI - 1e-6, "ışık hasar kaybı kadar düşmemeli");
  assert.ok(400 > dokunulmazAdim, "simülasyon dokunulmazlık süresini aşıyor");
});

test("KO-71 senaryo: düşman geri tepmesiyle sivri kayaya itilen oyuncu tek hasar alır (düşman); sivri kayadan ikinci hasar yok", () => {
  const { dunya, kayit } = yeni(SIVRI_HARITA);
  const kutu = N.sivriKayaKutusu({ kx: 11, ky: 3 });
  // Sivri kayanın hemen solunda yerde duran oyuncu; düşman solunda -> sağa (sivri kayaya doğru) geri tepme.
  koy(dunya, kutu.x - OYUNCU.KUTU_GENISLIK - 4, 4 * 16 - OYUNCU.KUTU_YUKSEKLIK);
  assert.equal(H.hasarUygula(dunya, "balcik", Op.oyuncuMerkezi(dunya.oyuncu).x - 10), true);
  assert.equal(dunya.can, CAN.MAKS - CAN.HASAR);
  let kayayaDegdi = false;
  for (let n = 1; n <= 400; n++) {
    adimla(dunya);
    const o = dunya.oyuncu;
    if (o.x < kutu.x + kutu.genislik && o.x + o.genislik > kutu.x && o.y < kutu.y + kutu.yukseklik && o.y + o.yukseklik > kutu.y) kayayaDegdi = true;
    assert.equal(dunya.can, CAN.MAKS - CAN.HASAR, `adım ${n}: sivri kayadan ikinci hasar alınmamalı`);
  }
  assert.ok(kayayaDegdi, "geri tepme oyuncuyu sivri kaya hasar kutusuna sokmalı (senaryo geçerli)");
  const olaylar = kayit.bul(OLAY_TABLOSU.OYUNCU_HASAR_ALDI);
  assert.equal(olaylar.length, 1, "yalnızca düşman hasarı olayı");
  assert.equal(olaylar[0].yuk.kaynak, "balcik");
});
