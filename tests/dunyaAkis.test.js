// tests/dunyaAkis.test.js — dunyaAdimla düzeyinde ek akış testleri (Faz 4 boşluk kapatma): sözleşme 7.1 adım sırası,
// düşman teması -> hasarUygula -> hasarVerdi bağlantısı, ışık-kristal aynı adım, ileti süresi, sönme -> yeniden doğma akışı.
// İlgili ölçütler: KO-31, KO-32, KO-33, KO-36, KO-42, KO-47, KO-48, KO-68 (+ sözleşme 7.1 adım 3, 5, 6, 8).
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, bolumYap, girdi, BOS, olayKaydet, yakin } from "./yardimci/ortak.js";
import { CAN, HUD, ISIK, KRISTAL, YARASA, ZAMAN } from "../src/ayarlar.js";

const D = await yukle("src/game/dunya.js");
const Ol = await yukle("src/engine/olaylar.js");
const Op = await yukle("src/player/oyuncu.js");

const A = ZAMAN.ADIM_HZ;

function kur(bolum, idx = 0) {
  const olaylar = new Ol.OlayYayici();
  const kayit = olayKaydet(olaylar);
  const dunya = D.dunyaOlustur(bolum, idx, olaylar);
  return { dunya, olaylar, kayit };
}
const adimla = (d, g = BOS) => D.dunyaAdimla(d, g);
const yerlestir = (d, kx, ky) => Op.oyuncuYerlestir(d.oyuncu, kx, ky);

// B(8,1) uzakta; P(1,3); S(10,3) zemin üstünde
const DUSMANLI = bolumYap(["........B.....", "", "P.........S.E"], "dusmanli");

test("sözleşme 7.1 adım 3/6 (KO-42/KO-31): yarasa teması hasarı oyun uygular, ardından yarasa.hasarVerdi() çağrılır (GERI_CEKIL, 48 adım)", () => {
  const { dunya, kayit } = kur(DUSMANLI);
  const y = dunya.dusmanlar.find((d) => d.tur === "yarasa");
  // yarasayı oyuncunun tam üstüne koy
  const m = Op.oyuncuMerkezi(dunya.oyuncu);
  y.x = m.x - y.genislik / 2;
  y.y = m.y - y.yukseklik / 2;
  assert.equal(y.durum, "DEVRIYE");
  adimla(dunya);
  assert.equal(dunya.can, CAN.MAKS - CAN.HASAR);
  assert.equal(dunya.isik < ISIK.BASLANGIC - ISIK.HASAR_KAYBI + 1e-9, true);
  const h = kayit.bul("oyuncu-hasar-aldi");
  assert.equal(h.length, 1);
  assert.equal(h[0].yuk.kaynak, "yarasa");
  assert.equal(y.durum, "GERI_CEKIL", "hasar GERÇEKTEN uygulanınca oyun hasarVerdi() çağırmalı");
  assert.equal(y.geriCekilAdim, Math.round(YARASA.GERI_CEKILME_SURESI * A));
  assert.equal(dunya.oyuncu.dokunulmazlikAdim, Math.round(CAN.DOKUNULMAZLIK * A), "hasar adımında sayaç 90");
  // geri tepme: oyuncu yarasadan uzağa (yatay hız büyüklüğü 140), kilit 12 adım
  assert.equal(Math.abs(dunya.oyuncu.vx) > 0, true);
  assert.ok(dunya.oyuncu.geriTepmeAdim > 0);
});

test("sözleşme 7.1 adım 6 (KO-32): dokunulmazken düşman teması hasar vermez ve hasarVerdi() ÇAĞRILMAZ (yarasa durumu değişmez)", () => {
  const { dunya, kayit } = kur(DUSMANLI);
  const y = dunya.dusmanlar.find((d) => d.tur === "yarasa");
  Op.dokunulmazlikBaslat(dunya.oyuncu, CAN.DOKUNULMAZLIK);
  const m = Op.oyuncuMerkezi(dunya.oyuncu);
  y.x = m.x - y.genislik / 2;
  y.y = m.y - y.yukseklik / 2;
  adimla(dunya);
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(kayit.say("oyuncu-hasar-aldi"), 0);
  assert.notEqual(y.durum, "GERI_CEKIL", "hasar uygulanmadığı için hasarVerdi çağrılmamalı");
});

test("sözleşme 7.1/6 (KO-31/45): balçık teması hasar verir (kaynak 'balcik'); balçığın durumu hasarVerdi ile değişmez", () => {
  const { dunya, kayit } = kur(DUSMANLI);
  const b = dunya.dusmanlar.find((d) => d.tur === "balcik");
  yerlestir(dunya, b.baslangicX === undefined ? 11 : Math.floor((b.baslangicX + b.genislik / 2) / 16), 3); // balçığın karosuna
  adimla(dunya);
  assert.equal(kayit.bul("oyuncu-hasar-aldi")[0]?.yuk.kaynak, "balcik");
  assert.equal(dunya.can, CAN.MAKS - CAN.HASAR);
  assert.ok(["DEVRIYE", "DUR", "KOVALA"].includes(b.durum), `balçık durumu ${b.durum}`);
  assert.equal(b.tur, "balcik");
});

test("sözleşme 7.1 adım 4-5-8: ışık bu adımda 0'a inecek ama aynı adımda kristal toplanırsa sönme OLMAZ (kristal sönmeden önce işlenir)", () => {
  const { dunya, kayit } = kur(bolumYap(["", "", "P*...E"]));
  dunya.dusmanlar = [];
  dunya.isik = 0.01; // bu adımda isikAzalt ile 0'a inerdi
  yerlestir(dunya, 2, 3); // kristalin (2,3) karosu
  const r = adimla(dunya);
  assert.equal(r.sonme, null, "kristal ışığı yeniledi, sönme olmamalı");
  yakin(dunya.isik, KRISTAL.KAZANC, 0.05, "ışık 0 + 25");
  assert.equal(dunya.kristalSayisi, 1);
  assert.equal(kayit.say("oyuncu-sondu"), 0);
});

test("sözleşme 7.1 adım 1: kontrol noktası iletisi HUD.MESAJ_SURESI (120 adım) sonra silinir; kapı iletisi KAPI.KAPALI_MESAJ_SURESI", () => {
  const { dunya } = kur(bolumYap(["", "", "PC....E"]));
  dunya.dusmanlar = [];
  yerlestir(dunya, 2, 3);
  adimla(dunya); // etkinleşir
  assert.equal(dunya.mesaj.metin, "Kontrol noktası!");
  assert.equal(dunya.mesaj.kalanAdim, Math.round(HUD.MESAJ_SURESI * A));
  Op.oyuncuYerlestir(dunya.oyuncu, 5, 3);
  let adimSayisi = 0;
  while (dunya.mesaj && adimSayisi < 500) {
    adimla(dunya);
    adimSayisi++;
  }
  assert.ok(adimSayisi >= 118 && adimSayisi <= 121, `ileti ${adimSayisi} adım sürdü, beklenen ~${HUD.MESAJ_SURESI * A}`);
});

test("sönme -> OLUM -> yeniden doğma akışı gerçek dünyada: ışıkla sönen oyuncu son kontrol noktasında, can 3, ışık 80, 60 adım dokunulmaz; kristaller korunur", () => {
  const { dunya, kayit } = kur(bolumYap(["", "", "P*.C......E"]));
  dunya.dusmanlar = [];
  yerlestir(dunya, 2, 3);
  adimla(dunya); // kristal
  yerlestir(dunya, 4, 3);
  adimla(dunya); // kontrol noktası etkin
  assert.equal(dunya.sonKontrolNoktasi, 0);
  assert.equal(dunya.kristalSayisi, 1);
  Op.oyuncuYerlestir(dunya.oyuncu, 8, 3);
  dunya.isik = 0.01;
  const r = adimla(dunya);
  assert.equal(r.sonme, "isik");
  assert.equal(dunya.olumSayisi, 1);
  for (let i = 0; i < 72; i++) D.dunyaSonmeAdimla(dunya);
  D.dunyaYenidenDogur(dunya);
  const o = dunya.oyuncu;
  assert.equal(dunya.can, CAN.MAKS);
  assert.equal(dunya.isik, ISIK.YENIDEN_DOGMA);
  assert.equal(o.dokunulmazlikAdim, Math.round(CAN.YENIDEN_DOGMA_DOKUNULMAZLIK * A));
  assert.equal(dunya.kristalSayisi, 1, "kristaller korunur");
  assert.equal(dunya.kristaller[0].toplandi, true);
  const c = dunya.kontrolNoktalari[0];
  assert.equal(o.x, c.kx * 16 + 8 - o.genislik / 2);
  assert.equal(o.y, (c.ky + 1) * 16 - o.yukseklik);
  assert.equal(kayit.bul("oyuncu-yeniden-dogdu")[0].yuk.kontrolNoktasindan, true);
  assert.equal(dunya.sonmeSebebi, null);
  // yeniden doğduktan sonra oyun normal sürer ve aynı kontrol noktası ışık vermez (tekrar etkinleşmez)
  const isik = dunya.isik;
  adimla(dunya);
  yakin(dunya.isik, isik - ISIK.AZALMA_HIZI * ZAMAN.ADIM, 1e-9, "kontrol noktasında tekrar ışık ödülü verilmemeli");
});

test("KO-47/KO-36: kontrol noktasına yeniden doğan oyuncu, kontrol noktası kutusuyla kesişse bile ödül almaz (etkin kalır)", () => {
  const { dunya } = kur(bolumYap(["", "", "PC....E"]));
  dunya.dusmanlar = [];
  yerlestir(dunya, 2, 3);
  adimla(dunya);
  const isikOnce = dunya.isik;
  dunya.can = 0;
  adimla(dunya);
  assert.equal(dunya.sonmeSebebi, "can");
  D.dunyaYenidenDogur(dunya);
  assert.equal(dunya.isik, ISIK.YENIDEN_DOGMA);
  adimla(dunya);
  assert.ok(dunya.isik < ISIK.YENIDEN_DOGMA, "ödül yok");
  assert.ok(isikOnce >= 0);
  assert.equal(dunya.kontrolNoktalari[0].etkin, true);
});

test("sözleşme 7.1 adım 2: oyuncu-adim olayı yürürken SES.ADIM_ARALIGI aralığıyla (dunya.adim üzerinden), havada yayımlanmaz", () => {
  const { dunya, kayit } = kur(bolumYap(["", "", "P...........E"]));
  dunya.dusmanlar = [];
  const sag = girdi({ sag: true });
  for (let i = 0; i < 90; i++) adimla(dunya, sag);
  const n = kayit.say("oyuncu-adim");
  assert.ok(n >= 4 && n <= 7, `90 adımda (1.5 sn) ${n} adım sesi; beklenen ~5 (0.28 sn aralık)`);
});
