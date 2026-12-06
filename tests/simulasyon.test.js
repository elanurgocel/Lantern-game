// tests/simulasyon.test.js — gerçek fizik ve gerçek dünyayla davranış simülasyonları (Faz 4).
// KO-56 (ışık bütçesi), KO-57 (gerçek fizikle erişilebilirlik), KO-50/52/53/69 (uçtan uca akış).
//
// YÖNTEM (ayrıntı ve sınırlar: tests/yardimci/planlayici.js dosyasının başı)
//   1. Planlayıcı gerçek `oyuncuGuncelle` + gerçek ayrıştırılmış harita üzerinde kare kare arama yapar ve her bölüm için
//      bir GİRDİ BETİĞİ (adım başına bir kod) üretir: önce gerekli kristaller, sonra kapı.
//   2. Betik gerçek `dunyaOlustur`/`dunyaAdimla` ile (düşmansız) yeniden oynatılır: bolumBitti true olmalı, sönme olmamalı.
//   3. Aynı betik gerçek `OyunOturumu` + gerçek `Girdi` ile (tuş olayları, başlık, bölüm sonu, oyun sonu, rekor) oynatılır.
//   4. "Tam tarama" turunda TÜM kristaller ve kontrol noktaları dolaşılır; ışığın hiç bitmemesi (KO-56 bütçesi) doğrulanır.
//   Düşmanlar planlamaya girmez (düşmanlı oynatma yalnızca bilgi: t.diagnostic). Bulunamayan yol KANITLAMAZ; bulunan yol
//   kanıtlar (S1).

import test from "node:test";
import assert from "node:assert/strict";
import { yukle, bolumYap, olayKaydet, sahteDepo } from "./yardimci/ortak.js";
import { planlayiciKur, GIRDILER, SOL, SAG, ASAGI, ZIPLA_BASILI, ZIPLA_YENI } from "./yardimci/planlayici.js";
import { BOLUMLER, GECIS, ISIK, KAYIT, KONTROL, KRISTAL, KONTROL_NOKTASI, ZAMAN } from "../src/ayarlar.js";

const Dizin = await yukle("src/levels/index.js");
const D = await yukle("src/game/dunya.js");
const Ol = await yukle("src/engine/olaylar.js");
const Og = await yukle("src/game/oyun.js");
const Gi = await yukle("src/engine/girdi.js");
const Oy = await yukle("src/player/oyuncu.js");

const A = ZAMAN.ADIM_HZ;
const ONAY_ADIM = Math.round(GECIS.ONAY_BEKLEMESI * A);

// ---------------------------------------------------------------- tur planı

/**
 * Nearest-first tur: `hepsi` ise TÜM kristal ve kontrol noktaları, değilse yalnızca gerekli sayıda kristal; sonra kapı.
 * @returns {{ kodlar: number[], ayaklar: Array<{ hedef: string, adim: number }>, hata?: string }}
 */
function turPlanla(bolum, gerekli, hepsi) {
  const P = planlayiciKur(bolum);
  const o = Oy.oyuncuOlustur(0, 0);
  Oy.oyuncuYerlestir(o, P.ayr.baslangic.kx, P.ayr.baslangic.ky);
  let durum = o;
  const kodlar = [];
  const ayaklar = [];
  const toplanan = new Set();
  const hedefMi = (n) => (n.tur === "kristal" || (hepsi && n.tur === "kontrol")) && !toplanan.has(n);
  const toplamHedef = P.nesneler.filter((n) => n.tur === "kristal" || (hepsi && n.tur === "kontrol")).length;
  const bittiMi = () => (hepsi ? toplanan.size >= toplamHedef : [...toplanan].filter((n) => n.tur === "kristal").length >= gerekli);
  while (!bittiMi()) {
    const r = P.ara(durum, hedefMi);
    if (!r) return { kodlar, ayaklar, P, hata: `sonraki hedefe yol bulunamadı (toplanan ${toplanan.size}/${toplamHedef})` };
    kodlar.push(...r.kodlar);
    ayaklar.push({ hedef: [...r.dokunulan].filter(hedefMi).map((n) => `${n.tur}(${n.kx},${n.ky})`).join("+"), adim: r.kodlar.length });
    for (const n of r.dokunulan) if (n.tur === "kristal" || n.tur === "kontrol") toplanan.add(n);
    durum = r.durum;
  }
  const son = P.ara(durum, (n) => n.tur === "kapi");
  if (!son) return { kodlar, ayaklar, P, hata: "kapıya yol bulunamadı" };
  kodlar.push(...son.kodlar);
  ayaklar.push({ hedef: "kapi", adim: son.kodlar.length });
  return { kodlar, ayaklar, P };
}

const onbellek = new Map();
function plan(i, hepsi) {
  const a = `${i}|${hepsi}`;
  if (!onbellek.has(a)) onbellek.set(a, turPlanla(Dizin.bolumler[i], BOLUMLER[i].gerekliKristal, hepsi));
  return onbellek.get(a);
}

/** Betiği gerçek dünyada oynatır; ilk bolumBitti ya da sönmede durur. */
function oynatDunya(i, kodlar, { dusman }) {
  const olaylar = new Ol.OlayYayici();
  const kayit = olayKaydet(olaylar);
  const dunya = D.dunyaOlustur(Dizin.bolumler[i], i, olaylar);
  if (!dusman) dunya.dusmanlar = [];
  const sonuc = { dunya, kayit, minIsik: dunya.isik, sonme: null, bitisAdimi: null, kapiAcilmaAdimi: null };
  for (let a = 0; a < kodlar.length; a++) {
    const r = D.dunyaAdimla(dunya, GIRDILER[kodlar[a]]);
    sonuc.minIsik = Math.min(sonuc.minIsik, dunya.isik);
    if (dunya.kapi.acik && sonuc.kapiAcilmaAdimi === null) sonuc.kapiAcilmaAdimi = a + 1;
    if (r.sonme) {
      sonuc.sonme = r.sonme;
      break;
    }
    if (r.bolumBitti) {
      sonuc.bitisAdimi = a + 1;
      break;
    }
  }
  return sonuc;
}

// ---------------------------------------------------------------- planlayıcının kendi sınaması

/** Boşluk haritası: sol zemin 6 karo, boşluk g karo (derin çukur), sağ zemin 6 karo; P solda, E sağda. */
function bosluk(g) {
  const W = 6 + g + 6;
  const satirlar = [];
  for (let ky = 1; ky <= 13; ky++) {
    // üstte 4 boş satır: tavan zıplamayı kırpmasın
    const c = Array(W).fill(".");
    if (ky === 5) {
      c[1] = "P";
      c[W - 2] = "E";
    }
    if (ky === 6) for (let x = 0; x < W; x++) if (x < 6 || x >= 6 + g) c[x] = "#";
    satirlar.push(c.join(""));
  }
  return bolumYap(satirlar, `bosluk${g}`);
}
/** Basamak haritası: zemin alt çerçeve; 3 karo genişliğinde h karo yüksekliğinde blok, üstünde E. */
function basamak(h) {
  const satirlar = [];
  for (let ky = 1; ky <= 9; ky++) {
    const c = Array(14).fill(".");
    if (ky === 9) c[1] = "P";
    if (ky >= 10 - h) for (let x = 8; x <= 10; x++) c[x] = "#";
    if (ky === 9 - h) c[9] = "E";
    satirlar.push(c.join(""));
  }
  return bolumYap(satirlar, `basamak${h}`);
}
function varMi(bolum) {
  const P = planlayiciKur(bolum);
  const o = Oy.oyuncuOlustur(0, 0);
  Oy.oyuncuYerlestir(o, P.ayr.baslangic.kx, P.ayr.baslangic.ky);
  return P.ara(o, (n) => n.tur === "kapi") !== null;
}

test("planlayıcı sınaması: 3 karoluk boşluk geçilir (azami zorunlu boşluk), 5 karoluk geçilemez (gerçek fizik)", () => {
  assert.equal(varMi(bosluk(3)), true, "3 karo boşluk gerçek fizikle geçilebilmeli (BOLUM_GENEL.MAKS_BOSLUK_KARO)");
  assert.equal(varMi(bosluk(5)), false, "5 karo boşluk geçilememeli (planlayıcı fazla serbest olmamalı)");
});

test("planlayıcı sınaması: 3 karo basamak çıkılır (48 px < 50 px tepe), 4 karo çıkılamaz", () => {
  assert.equal(varMi(basamak(3)), true, "3 karo basamak çıkılabilmeli (BOLUM_GENEL.MAKS_YUKSELIS_KARO)");
  assert.equal(varMi(basamak(4)), false, "4 karo basamak çıkılamamalı");
});

// ---------------------------------------------------------------- KO-57: gerçek fizikle erişilebilirlik

[0, 1, 2].forEach((i) => {
  const ayar = BOLUMLER[i];

  test(`KO-57: bölüm ${i + 1}: gerçek oyuncuGuncelle ile gerekli ${ayar.gerekliKristal} kristal toplanıp kapıya hasarsız yol bulunur`, (t) => {
    const p = plan(i, false);
    assert.equal(p.hata, undefined, p.hata);
    const toplam = p.ayaklar.reduce((a, b) => a + b.adim, 0);
    t.diagnostic(`rota ${toplam} adım (${(toplam / A).toFixed(1)} sn); ayaklar: ${p.ayaklar.map((a) => `${a.hedef}:${a.adim}`).join(" ")}`);
    assert.equal(p.kodlar.length, toplam);
  });

  test(`KO-57: bölüm ${i + 1}: bulunan betik gerçek dunyaAdimla ile oynatılınca kapı açılır ve bolumBitti olur (düşmansız, hasarsız, sönmesiz)`, (t) => {
    const p = plan(i, false);
    assert.equal(p.hata, undefined, p.hata);
    const r = oynatDunya(i, p.kodlar, { dusman: false });
    assert.equal(r.sonme, null, `betik sırasında sönme: ${r.sonme}`);
    assert.notEqual(r.bitisAdimi, null, "betik bitince bölüm bitmedi");
    assert.equal(r.dunya.kapi.acik, true);
    assert.ok(r.dunya.kristalSayisi >= ayar.gerekliKristal, `kristal ${r.dunya.kristalSayisi} < gerekli ${ayar.gerekliKristal}`);
    assert.equal(r.dunya.can, 3, "hasar alınmamalı (planlayıcı sivri kayadan kaçınır)");
    assert.equal(r.kayit.say("oyuncu-hasar-aldi"), 0);
    assert.ok(r.kapiAcilmaAdimi < r.bitisAdimi, "kapı bölüm bitmeden önce açılmış olmalı");
    t.diagnostic(`bölüm süresi ${(r.bitisAdimi / A).toFixed(2)} sn, en düşük ışık ${r.minIsik.toFixed(1)}, toplanan kristal ${r.dunya.kristalSayisi}`);
  });

  test(`KO-57: bölüm ${i + 1}: aynı betik düşmanlarla da oynatılır (bilgi: hasar ve sonuç raporlanır, çökmemeli)`, (t) => {
    const p = plan(i, false);
    assert.equal(p.hata, undefined, p.hata);
    const r = oynatDunya(i, p.kodlar, { dusman: true });
    for (const d of r.dunya.dusmanlar) assert.ok(Number.isFinite(d.x) && Number.isFinite(d.y));
    t.diagnostic(
      `düşmanlı: bitti=${r.bitisAdimi !== null} sonme=${r.sonme} hasar=${r.kayit.say("oyuncu-hasar-aldi")} [${r.kayit.bul("oyuncu-hasar-aldi").map((o) => o.yuk.kaynak).join(",")}] düşman sayısı=${r.dunya.dusmanlar.length} (planlama düşmansızdır)`,
    );
    if (ayar.minYarasa + ayar.minBalcik === 0) {
      assert.equal(r.dunya.dusmanlar.length, 0);
      assert.notEqual(r.bitisAdimi, null, "düşmansız bölümde gerçek dünya betiği bitirmeli");
    }
  });

  test(`KO-57: bölüm ${i + 1}: gerçek fizik keşfinde her '*' ve her 'C' ve kapı P'den erişilebilir`, () => {
    const P = planlayiciKur(Dizin.bolumler[i]);
    const o = Oy.oyuncuOlustur(0, 0);
    Oy.oyuncuYerlestir(o, P.ayr.baslangic.kx, P.ayr.baslangic.ky);
    const r = P.ara(o, null, { azamiMaliyet: 6000, azamiDugum: 60000 });
    const eksik = P.nesneler
      .filter((n) => n.tur === "kristal" || n.tur === "kontrol" || n.tur === "kapi")
      .filter((n) => !r.tum.has(n))
      .map((n) => `${n.tur}(${n.kx},${n.ky})`);
    assert.deepEqual(eksik, [], `gerçek fizikle ulaşılamayan nesneler (planlayıcı tamamlayıcı değildir: S1): ${eksik}`);
  });
});

// ---------------------------------------------------------------- KO-56: ışık bütçesi

[0, 1, 2].forEach((i) => {
  test(`KO-56: bölüm ${i + 1}: TÜM kristal ve kontrol noktaları dolaşan tam taramada ışık hiç bitmez; her ayak tek başına dolu ışığı bitirmez`, (t) => {
    const p = plan(i, true);
    assert.equal(p.hata, undefined, p.hata);
    const r = oynatDunya(i, p.kodlar, { dusman: false });
    assert.equal(r.sonme, null, `tam taramada sönme: ${r.sonme} (adım ${r.dunya.adim})`);
    assert.notEqual(r.bitisAdimi, null, "tam tarama kapıda bitmeli");
    assert.equal(r.dunya.kristalSayisi, r.dunya.toplamKristal, "tüm kristaller toplanmalı");
    assert.ok(r.dunya.kontrolNoktalari.every((c) => c.etkin), "tüm kontrol noktaları etkinleşmeli");
    assert.ok(r.minIsik > 0, `en düşük ışık ${r.minIsik}`);
    const enUzun = Math.max(...p.ayaklar.map((a) => a.adim));
    const kayip = (enUzun / A) * ISIK.AZALMA_HIZI;
    assert.ok(kayip < ISIK.MAKS, `en uzun ayak ${enUzun} adım = ${kayip.toFixed(1)} ışık puanı`);
    t.diagnostic(
      `tam tarama: ${(r.bitisAdimi / A).toFixed(1)} sn, en düşük ışık ${r.minIsik.toFixed(1)}, en uzun ayak ${(enUzun / A).toFixed(1)} sn (${kayip.toFixed(1)} puan), ayak sayısı ${p.ayaklar.length}`,
    );
  });

  test(`KO-56: bölüm ${i + 1}: her ışık kaynağından en yakın başka kaynağa gerçek fizikle varış süresi, kaynağın garanti ettiği ışıkla yetişir`, (t) => {
    // Garanti: P'den çıkarken ISIK.BASLANGIC; kristalden çıkarken en az KRISTAL.KAZANC; kontrol noktasından en az ISIK_ODULU.
    const P = planlayiciKur(Dizin.bolumler[i]);
    const kaynaklar = [
      { tur: "P", ...P.ayr.baslangic, garanti: ISIK.BASLANGIC },
      ...P.ayr.kristaller.map((k) => ({ tur: "kristal", ...k, garanti: KRISTAL.KAZANC })),
      ...P.ayr.kontrolNoktalari.map((k) => ({ tur: "kontrol", ...k, garanti: KONTROL_NOKTASI.ISIK_ODULU })),
    ];
    const sorunlar = [];
    const ozet = [];
    for (const k of kaynaklar) {
      const o = P.ayaktaDurum(k.kx, k.ky);
      if (!o) {
        sorunlar.push(`${k.tur}(${k.kx},${k.ky}): altında durulacak zemin bulunamadı`);
        continue;
      }
      const r = P.ara(o, (n) => (n.tur === "kristal" || n.tur === "kontrol") && !(n.kx === k.kx && n.ky === k.ky));
      if (!r) {
        sorunlar.push(`${k.tur}(${k.kx},${k.ky}): başka kaynağa yol yok`);
        continue;
      }
      const sure = r.maliyet / A;
      const kayip = sure * ISIK.AZALMA_HIZI;
      ozet.push(sure);
      if (kayip >= k.garanti) sorunlar.push(`${k.tur}(${k.kx},${k.ky}): ${sure.toFixed(1)} sn = ${kayip.toFixed(1)} puan >= garanti ${k.garanti}`);
    }
    t.diagnostic(`kaynak sayısı ${kaynaklar.length}; en uzun en-yakın-kaynak yürüyüşü ${Math.max(...ozet).toFixed(1)} sn`);
    assert.deepEqual(sorunlar, []);
  });
});

// ---------------------------------------------------------------- uçtan uca: gerçek oturum + gerçek Girdi

const TUS = { [SOL]: "ArrowLeft", [SAG]: "ArrowRight", [ASAGI]: "ArrowDown", [ZIPLA_BASILI]: "ArrowUp" };

/** Kod -> tuş olayları. Zıplama "yeni basış" kodu, tuş zaten basılıysa bırak+bas olarak üretilir (aynı adımda). */
function tuslariUygula(girdi, kod, basili) {
  for (const bit of [SOL, SAG, ASAGI]) {
    const iste = (kod & bit) !== 0;
    if (iste && !basili.has(bit)) (girdi.tusIndi(TUS[bit]), basili.add(bit));
    else if (!iste && basili.has(bit)) (girdi.tusKalktu(TUS[bit]), basili.delete(bit));
  }
  const zBasili = (kod & ZIPLA_BASILI) !== 0;
  const zYeni = (kod & ZIPLA_YENI) !== 0;
  const kod2 = TUS[ZIPLA_BASILI];
  if (zYeni) {
    if (basili.has(ZIPLA_BASILI)) girdi.tusKalktu(kod2);
    girdi.tusIndi(kod2);
    basili.add(ZIPLA_BASILI);
  } else if (zBasili) {
    assert.ok(basili.has(ZIPLA_BASILI), "betik: yeni basış olmadan zıplama tuşu basılı");
  } else if (basili.has(ZIPLA_BASILI)) {
    girdi.tusKalktu(kod2);
    basili.delete(ZIPLA_BASILI);
  }
}

/** Düşmansız bölüm kopyaları (B ve S -> '.'): arazi aynıdır, betik geçerlidir. */
const DUSMANSIZ = [0, 1, 2].map((i) => ({
  ad: BOLUMLER[i].ad,
  harita: Dizin.bolumler[i].harita.map((s) => s.replace(/[BS]/g, ".")),
}));

function oyunuOyna(depo) {
  const olaylar = new Ol.OlayYayici();
  const kayit = olayKaydet(olaylar);
  const oturum = new Og.OyunOturumu({ olaylar, bolumler: DUSMANSIZ, depo });
  const girdi = new Gi.Girdi();
  const adim = () => {
    oturum.guncelle(girdi);
    girdi.adimSonu();
  };
  const bas = (kod) => {
    girdi.tusIndi(kod);
    adim();
    girdi.tusKalktu(kod);
    girdi.adimSonu();
  };
  bas(KONTROL.ONAY[0]);
  assert.equal(oturum.durum, "OYNANIYOR");
  const adimlar = [];
  for (let i = 0; i < 3; i++) {
    const p = plan(i, false);
    assert.equal(p.hata, undefined, p.hata);
    const basili = new Set();
    let n = 0;
    for (const kod of p.kodlar) {
      tuslariUygula(girdi, kod, basili);
      adim();
      n++;
      if (oturum.durum !== "OYNANIYOR") break;
    }
    for (const bit of basili) girdi.tusKalktu(TUS[bit]);
    girdi.adimSonu();
    adimlar.push(n);
    assert.notEqual(oturum.durum, "OYNANIYOR", `bölüm ${i + 1} betik bitince sürüyor (adım ${n})`);
    if (i < 2) {
      assert.equal(oturum.durum, "BOLUM_SONU");
      for (let b = 0; b < ONAY_ADIM + 2; b++) adim();
      bas(KONTROL.ONAY[0]);
      assert.equal(oturum.durum, "OYNANIYOR");
      assert.equal(oturum.bolumIndeks, i + 1);
    }
  }
  return { oturum, kayit, adimlar, olaylar };
}

test("KO-52/KO-53/KO-69: üç bölüm gerçek OyunOturumu + Girdi ile baştan sona oynanır; süreler, olaylar, rekor kaydı", (t) => {
  const depo = sahteDepo();
  const { oturum, kayit, adimlar } = oyunuOyna(depo);
  assert.equal(oturum.durum, "OYUN_SONU", "son bölümde BOLUM_SONU atlanıp doğrudan OYUN_SONU");
  assert.deepEqual(
    kayit.bul("bolum-bitti").map((o) => [o.yuk.bolumIndeks, o.yuk.sonBolum]),
    [[0, false], [1, false], [2, true]],
  );
  // KO-50: bölüm süresi = betikte harcanan adım / ADIM_HZ (başlık, bölüm sonu bekleme süreleri sayılmaz)
  oturum.bolumSureleri.forEach((s, i) => assert.ok(Math.abs(s - adimlar[i] / A) < 1e-9, `bölüm ${i + 1} süresi ${s} != ${adimlar[i] / A}`));
  const toplam = adimlar.reduce((a, b) => a + b, 0) / A;
  assert.ok(Math.abs(oturum.toplamSure() - toplam) < 1e-9, `toplam süre ${oturum.toplamSure()} != ${toplam}`);
  assert.equal(oturum.toplamOlumSayisi(), 0);
  // KO-52: rekor
  assert.equal(oturum.yeniRekor, true);
  assert.equal(kayit.say("yeni-rekor"), 1);
  assert.equal(kayit.say("oyun-bitti"), 1);
  assert.equal(depo.yazilanlar.length, 1);
  assert.equal(depo.yazilanlar[0][0], KAYIT.ANAHTAR);
  assert.ok(Math.abs(Number(depo.yazilanlar[0][1]) - toplam) < 1e-9, `kaydedilen ${depo.yazilanlar[0][1]} != ${toplam}`);
  // KO-53: her bölümde kapı açıldı, gerekli kristal toplandı, sönme yok
  assert.equal(kayit.say("kapi-acildi"), 3);
  assert.ok(kayit.say("kristal-toplandi") >= BOLUMLER.reduce((a, b) => a + b.gerekliKristal, 0));
  assert.equal(kayit.say("oyuncu-sondu"), 0);
  t.diagnostic(`gerçek oturumla toplam süre ${toplam.toFixed(2)} sn; bölüm adımları ${adimlar.join(", ")}`);
});

test("KO-52: uçtan uca ikinci oynayış: daha iyi kayıt varsa rekor değil ve yazılmaz; daha kötü kayıt varsa rekor ve yazılır", () => {
  const ilk = sahteDepo();
  const toplam = oyunuOyna(ilk).oturum.toplamSure();
  const iyi = sahteDepo({ [KAYIT.ANAHTAR]: String(toplam - 1) });
  const a = oyunuOyna(iyi);
  assert.equal(a.oturum.yeniRekor, false);
  assert.equal(a.kayit.say("yeni-rekor"), 0);
  assert.equal(iyi.yazilanlar.length, 0, "daha iyi kayıt varken yazılmamalı");
  assert.equal(a.oturum.enIyiSure, toplam - 1);
  const kotu = sahteDepo({ [KAYIT.ANAHTAR]: String(toplam + 5) });
  const b = oyunuOyna(kotu);
  assert.equal(b.oturum.yeniRekor, true);
  assert.equal(kotu.yazilanlar.length, 1);
  assert.ok(Math.abs(Number(kotu.veri.get(KAYIT.ANAHTAR)) - toplam) < 1e-9);
});
