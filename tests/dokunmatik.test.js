// tests/dokunmatik.test.js — dokunmatik kontroller (bölüm 2.1): KO-72…KO-75, KO-77, KO-78, KO-80…KO-83 ve KO-73 (oyun kısmı).
// KO-76 ve KO-79'un çizim kısmı: tests/dokunmatikCizim.test.js (src/ui/ dokunmatik çizim modülü yazılınca).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { yukle, KOK, bolumYap, haritaKur, blok, yakin } from "./yardimci/ortak.js";
import { DOKUNMATIK, EKRAN, CAN, KONTROL, GECIS, ZAMAN, BOLUMLER, OYUNCU } from "../src/ayarlar.js";

const Gi = await yukle("src/engine/girdi.js");
const Ol = await yukle("src/engine/olaylar.js");
const Og = await yukle("src/game/oyun.js");
const O = await yukle("src/player/oyuncu.js");
const D = DOKUNMATIK.DUGMELER;

const merkez = (ad) => ({ x: D[ad].x + D[ad].genislik / 2, y: D[ad].y + D[ad].yukseklik / 2 });
const KOD = { sol: "ArrowLeft", sag: "ArrowRight", asagi: "ArrowDown", zipla: "Space", duraklat: "Escape", ses: "KeyM", baslik: "KeyQ" };
const BOS_NOKTA = { x: 160, y: 100 }; // hiçbir düğmede değil
const tum = ["sol", "sag", "asagi", "zipla", "duraklat", "ses", "baslik"];

/** Sahte pointer olayı. */
function pe(tur, { pointerType = "touch", pointerId = 1, clientX = 0, clientY = 0 } = {}) {
  const o = { type: tur, pointerType, pointerId, clientX, clientY, cancelable: true, onlenen: 0 };
  o.preventDefault = () => {
    o.onlenen++;
  };
  return o;
}
/** Sahte hedef (window yerine) + sahte tuval; ölçek ve ofset verilebilir. */
function kurHedef({ olcek = 3, sol = 100, ust = 50 } = {}, secenek = {}) {
  const dinleyiciler = new Map();
  const hedef = {
    addEventListener: (t, f, s) => {
      if (!dinleyiciler.has(t)) dinleyiciler.set(t, []);
      dinleyiciler.get(t).push({ f, s });
    },
    removeEventListener: (t, f) => {
      dinleyiciler.set(t, (dinleyiciler.get(t) ?? []).filter((x) => x.f !== f));
    },
    gonder: (t, e) => {
      for (const x of [...(dinleyiciler.get(t) ?? [])]) x.f(e);
      return e;
    },
    say: (t) => (dinleyiciler.get(t) ?? []).length,
    dinleyiciler,
  };
  const tuval = { width: 320, height: 180, getBoundingClientRect: () => ({ left: sol, top: ust, width: 320 * olcek, height: 180 * olcek }) };
  const girdi = new Gi.Girdi();
  const kaldir = girdi.olayBagla(hedef, { tuval, ...secenek });
  const ekran = (x, y) => ({ clientX: sol + x * olcek, clientY: ust + y * olcek });
  const dokun = (tur, x, y, ek = {}) => hedef.gonder(tur, pe(tur, { ...ek, ...ekran(x, y) }));
  return { hedef, girdi, kaldir, ekran, dokun, tuval };
}

// ---------------------------------------------------------------- KO-72

test("KO-72: her düğmenin ilk ve son iç pikselinde parmak indirilince ilgili kod basılı olur, 1 piksel dışında düğme kodu basılmaz", () => {
  for (const ad of tum) {
    const d = D[ad];
    const iceri = [
      [d.x, d.y],
      [d.x + d.genislik - 1, d.y + d.yukseklik - 1],
      [d.x + d.genislik - 0.01, d.y + d.yukseklik - 0.01],
    ];
    for (const [x, y] of iceri) {
      const g = new Gi.Girdi();
      g.parmakIndi(1, x, y);
      assert.equal(g.tusBasili(KOD[ad]), true, `${ad} (${x},${y}) içeride`);
      assert.equal(g.tusBasili("Enter"), false, `${ad}: Enter üretmemeli`);
      assert.deepEqual([...g.basiliDugmeler()], [ad]);
    }
    for (const [x, y] of [
      [d.x - 1, d.y],
      [d.x + d.genislik, d.y],
      [d.x, d.y - 1],
      [d.x, d.y + d.yukseklik],
    ]) {
      const g = new Gi.Girdi();
      g.parmakIndi(1, x, y);
      assert.equal(g.tusBasili(KOD[ad]), false, `${ad} (${x},${y}) dışarıda iken ${KOD[ad]} basılmamalı`);
    }
  }
});

test("KO-72: pointerup ve pointercancel kodu bırakır (olayBagla üzerinden)", () => {
  for (const bitis of ["pointerup", "pointercancel"]) {
    for (const ad of tum) {
      const t = kurHedef();
      const m = merkez(ad);
      t.dokun("pointerdown", m.x, m.y, { pointerId: 7 });
      assert.equal(t.girdi.tusBasili(KOD[ad]), true, `${ad} basılı`);
      t.dokun(bitis, m.x, m.y, { pointerId: 7 });
      assert.equal(t.girdi.tusBasili(KOD[ad]), false, `${bitis}: ${ad} bırakılmalı`);
      assert.equal(t.girdi.tusBirakildi(KOD[ad]), true);
      assert.equal(t.girdi.basiliDugmeler().size, 0);
    }
  }
});

test("KO-72: tusBasildi yalnızca basış adımında, tusBirakildi yalnızca bırakış adımında true (klavyeyle aynı kenar algısı)", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("zipla").x, merkez("zipla").y);
  assert.equal(g.eylemBasildi("ZIPLA"), true);
  assert.equal(g.oyuncuGirdisi().ziplaYeniBasildi, true);
  g.adimSonu();
  assert.equal(g.eylemBasildi("ZIPLA"), false);
  assert.equal(g.eylemBasili("ZIPLA"), true);
  g.parmakKalktu(1);
  assert.equal(g.eylemBirakildi("ZIPLA"), true);
  assert.equal(g.oyuncuGirdisi().ziplaBirakildi, true);
  g.adimSonu();
  assert.equal(g.eylemBirakildi("ZIPLA"), false);
});

test("KO-72: aynı pointerId tekrar pointerdown alırsa önce bırakılır (takılı kalan tuş olmaz); izlenmeyen pointerup/hareket çökertmez", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("sol").x, merkez("sol").y);
  g.parmakIndi(1, merkez("sag").x, merkez("sag").y);
  assert.equal(g.tusBasili("ArrowLeft"), false);
  assert.equal(g.tusBasili("ArrowRight"), true);
  g.parmakKalktu(1);
  assert.equal(g.tusBasili("ArrowRight"), false);
  g.parmakKalktu(42);
  g.parmakHareket(42, 1, 1);
});

// ---------------------------------------------------------------- KO-73 (girdi kısmı)

test("KO-73: düğme dışında inen touch Enter'ı basar, kalkınca bırakır; düğmedeki dokunuş Enter üretmez", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(3, BOS_NOKTA.x, BOS_NOKTA.y);
  assert.equal(g.tusBasili("Enter"), true);
  assert.equal(g.eylemBasildi("ONAY"), true);
  assert.equal(g.basiliDugmeler().size, 0, "Enter parmağı basiliDugmeler'e girmez");
  g.parmakKalktu(3);
  assert.equal(g.tusBasili("Enter"), false);
  for (const ad of tum) {
    const h = new Gi.Girdi();
    h.parmakIndi(1, merkez(ad).x, merkez(ad).y);
    assert.equal(h.tusBasili("Enter"), false, `${ad} Enter üretmemeli`);
  }
});

test("KO-73: Enter parmağı kaydırılınca hiçbir şey değişmez (yalnızca Enter basılı kalır, düğme basılmaz)", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, BOS_NOKTA.x, BOS_NOKTA.y);
  g.adimSonu();
  g.parmakHareket(1, merkez("sol").x, merkez("sol").y);
  assert.equal(g.tusBasili("ArrowLeft"), false);
  assert.equal(g.tusBasili("Enter"), true);
  assert.equal(g.tusBasildi("Enter"), false);
  g.parmakHareket(1, 200, 20);
  assert.equal(g.tusBasili("Enter"), true);
  assert.equal(g.tusBirakildi("Enter"), false);
  g.parmakKalktu(1);
  assert.equal(g.tusBasili("Enter"), false);
});

// ---------------------------------------------------------------- KO-73 (oyun kısmı)

const A = ZAMAN.ADIM_HZ;
function oturumKur() {
  const olaylar = new Ol.OlayYayici();
  const MINI = [0, 1, 2].map((i) => bolumYap(["", "", "P......*...E"], BOLUMLER[i].ad));
  const oturum = new Og.OyunOturumu({ olaylar, bolumler: MINI });
  return { oturum, olaylar, girdi: new Gi.Girdi() };
}
const adimla = (k, n = 1) => {
  for (let i = 0; i < n; i++) {
    k.oturum.guncelle(k.girdi);
    k.girdi.adimSonu();
  }
};
/** Düğme dışına dokunup bir adım güncelle, sonra kaldır. */
function bosDokun(k) {
  k.girdi.parmakIndi(99, BOS_NOKTA.x, BOS_NOKTA.y);
  adimla(k);
  k.girdi.parmakKalktu(99);
  k.girdi.adimSonu();
}
/** Bir düğmeye dokunup bir adım güncelle, kaldırıp bir adım daha güncelle. */
function dugmeDokun(k, ad, id = 50) {
  k.girdi.parmakIndi(id, merkez(ad).x, merkez(ad).y);
  adimla(k);
  k.girdi.parmakKalktu(id);
  adimla(k);
}

test("KO-73: BASLIK'ta düğme dışı dokunuş oyunu başlatır; OYNANIYOR ve DURAKLATMA'da Enter durumu değiştirmez", () => {
  const k = oturumKur();
  assert.equal(k.oturum.durum, "BASLIK");
  bosDokun(k);
  assert.equal(k.oturum.durum, "OYNANIYOR");
  const d = k.oturum.dunya;
  for (let i = 0; i < 5; i++) {
    bosDokun(k);
    assert.equal(k.oturum.durum, "OYNANIYOR", "OYNANIYOR'da Enter etkisiz");
  }
  assert.equal(k.oturum.dunya, d, "dünya yeniden yüklenmemeli");
  dugmeDokun(k, "duraklat");
  assert.equal(k.oturum.durum, "DURAKLATMA");
  for (let i = 0; i < 5; i++) {
    bosDokun(k);
    assert.equal(k.oturum.durum, "DURAKLATMA", "DURAKLATMA'da Enter etkisiz");
  }
});

test("KO-73: OLUM (ONAY_BEKLEMESI sonrası) ve BOLUM_SONU'nda düğme dışı dokunuş kabul edilir, beklemeden önce edilmez", () => {
  const k = oturumKur();
  bosDokun(k);
  const d = k.oturum.dunya;
  d.can = 1;
  d.isik = 0.01;
  adimla(k, Math.round(GECIS.SONME_ANIMASYONU * A) + 3);
  assert.equal(k.oturum.durum, "OLUM");
  adimla(k, 5);
  bosDokun(k);
  assert.equal(k.oturum.durum, "OLUM", "bekleme bitmeden kabul edilmemeli");
  adimla(k, Math.round(GECIS.ONAY_BEKLEMESI * A));
  bosDokun(k);
  assert.equal(k.oturum.durum, "OYNANIYOR");
  const w = k.oturum.dunya;
  w.kristalSayisi = w.gerekliKristal;
  w.kapi.acik = true;
  w.oyuncu.x = w.kapi.kx * 16 + 8 - OYUNCU.KUTU_GENISLIK / 2;
  w.oyuncu.y = (w.kapi.ky + 1) * 16 - OYUNCU.KUTU_YUKSEKLIK;
  w.oyuncu.vx = w.oyuncu.vy = 0;
  w.oyuncu.yerde = true;
  adimla(k);
  assert.equal(k.oturum.durum, "BOLUM_SONU");
  adimla(k, Math.round(GECIS.ONAY_BEKLEMESI * A) + 1);
  bosDokun(k);
  assert.equal(k.oturum.durum, "OYNANIYOR");
  assert.equal(k.oturum.bolumIndeks, 1);
});

test("KO-79: DURAKLATMA'da baslik düğmesi BASLIK'a döndürür; OYNANIYOR'da baslik dikdörtgenine dokunuş etkisizdir (Enter de üretmez)", () => {
  const k = oturumKur();
  bosDokun(k);
  k.girdi.parmakIndi(1, merkez("baslik").x, merkez("baslik").y);
  adimla(k, 3);
  k.girdi.parmakKalktu(1);
  adimla(k);
  assert.equal(k.oturum.durum, "OYNANIYOR");
  dugmeDokun(k, "duraklat");
  assert.equal(k.oturum.durum, "DURAKLATMA");
  dugmeDokun(k, "baslik");
  assert.equal(k.oturum.durum, "BASLIK");
});

test("KO-79: baslik dikdörtgenine dokunuş BASLIK ve BOLUM_SONU'nda Enter yerine geçmez (düğme kodu KeyQ: onay sayılmaz)", () => {
  const k = oturumKur();
  dugmeDokun(k, "baslik");
  assert.equal(k.oturum.durum, "BASLIK", "başlıkta KeyQ onay değildir");
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("baslik").x, merkez("baslik").y);
  assert.equal(g.eylemBasildi("ONAY"), false);
  assert.equal(g.eylemBasildi("BASLIGA_DON"), true);
});

test("KO-79: duraklat düğmesi OYNANIYOR <-> DURAKLATMA geçişini yapar (Escape gibi)", () => {
  const k = oturumKur();
  bosDokun(k);
  for (const beklenen of ["DURAKLATMA", "OYNANIYOR", "DURAKLATMA"]) {
    dugmeDokun(k, "duraklat", 2);
    assert.equal(k.oturum.durum, beklenen);
  }
});

test("KO-79: ses düğmesi (KeyM) SES_AC_KAPAT olayını yayar", () => {
  const k = oturumKur();
  let say = 0;
  k.olaylar.dinle(Ol.OLAY.SES_AC_KAPAT, () => say++);
  k.girdi.parmakIndi(1, merkez("ses").x, merkez("ses").y);
  k.oturum.guncelle(k.girdi);
  assert.equal(say, 1);
});

// ---------------------------------------------------------------- KO-74

test("KO-74: iki parmak (sol + zipla) birlikte basılı; biri kalkınca yalnızca onun tuşu bırakılır", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("sol").x, merkez("sol").y);
  g.parmakIndi(2, merkez("zipla").x, merkez("zipla").y);
  assert.equal(g.tusBasili("ArrowLeft"), true);
  assert.equal(g.tusBasili("Space"), true);
  assert.deepEqual([...g.basiliDugmeler()].sort(), ["sol", "zipla"]);
  g.parmakKalktu(1);
  assert.equal(g.tusBasili("ArrowLeft"), false);
  assert.equal(g.tusBasili("Space"), true);
  g.parmakKalktu(2);
  assert.equal(g.tusBasili("Space"), false);
});

test("KO-74: olayBagla ile iki pointerId bağımsız izlenir; aynı düğmede iki parmak: biri kalkınca kod basılı kalır", () => {
  const t = kurHedef();
  t.dokun("pointerdown", merkez("sol").x, merkez("sol").y, { pointerId: 1 });
  t.dokun("pointerdown", merkez("zipla").x, merkez("zipla").y, { pointerId: 2 });
  assert.equal(t.girdi.tusBasili("ArrowLeft") && t.girdi.tusBasili("Space"), true);
  t.dokun("pointerup", merkez("sol").x, merkez("sol").y, { pointerId: 1 });
  assert.equal(t.girdi.tusBasili("ArrowLeft"), false);
  assert.equal(t.girdi.tusBasili("Space"), true);
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("sag").x, merkez("sag").y);
  g.adimSonu();
  g.parmakIndi(2, merkez("sag").x + 1, merkez("sag").y);
  assert.equal(g.tusBasildi("ArrowRight"), false, "zaten basılıyken ikinci parmak yeni basış sayılmaz");
  g.parmakKalktu(1);
  assert.equal(g.tusBasili("ArrowRight"), true);
  assert.equal(g.tusBirakildi("ArrowRight"), false);
  g.parmakKalktu(2);
  assert.equal(g.tusBirakildi("ArrowRight"), true);
});

// ---------------------------------------------------------------- KO-75

test("KO-75: sol üzerinde başlayan parmak sag üzerine kayınca ArrowLeft bırakılır, ArrowRight basılır", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("sol").x, merkez("sol").y);
  g.adimSonu();
  g.parmakHareket(1, merkez("sag").x, merkez("sag").y);
  assert.equal(g.tusBasili("ArrowLeft"), false);
  assert.equal(g.tusBirakildi("ArrowLeft"), true);
  assert.equal(g.tusBasili("ArrowRight"), true);
  assert.equal(g.tusBasildi("ArrowRight"), true);
  assert.deepEqual([...g.basiliDugmeler()], ["sag"]);
});

test("KO-75: düğme dışına kayınca ikisi de bırakılır ve Enter basılmaz; geri düğmeye kayınca yeniden basılır", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("sol").x, merkez("sol").y);
  g.parmakHareket(1, BOS_NOKTA.x, BOS_NOKTA.y);
  for (const kod of ["ArrowLeft", "ArrowRight", "Enter"]) assert.equal(g.tusBasili(kod), false, kod);
  assert.equal(g.tusBasildi("Enter"), false);
  assert.equal(g.basiliDugmeler().size, 0);
  g.parmakHareket(1, merkez("sag").x, merkez("sag").y);
  assert.equal(g.tusBasili("ArrowRight"), true);
  g.parmakKalktu(1);
  assert.equal(g.tusBasili("ArrowRight"), false);
});

test("KO-75: pointermove olayları olayBagla üzerinden de aynı sonucu verir; izlenmeyen pointerId ve fare hareketi yok sayılır", () => {
  const t = kurHedef({ olcek: 2, sol: 10, ust: 20 });
  t.dokun("pointerdown", merkez("sol").x, merkez("sol").y, { pointerId: 4 });
  t.dokun("pointermove", merkez("sag").x, merkez("sag").y, { pointerId: 4 });
  assert.equal(t.girdi.tusBasili("ArrowLeft"), false);
  assert.equal(t.girdi.tusBasili("ArrowRight"), true);
  t.dokun("pointermove", merkez("zipla").x, merkez("zipla").y, { pointerId: 55 });
  assert.equal(t.girdi.tusBasili("Space"), false, "izlenmeyen id yok sayılır");
  t.dokun("pointermove", merkez("zipla").x, merkez("zipla").y, { pointerId: 4, pointerType: "mouse" });
  assert.equal(t.girdi.tusBasili("Space"), false, "fare hareketi yok sayılır");
  assert.equal(t.girdi.tusBasili("ArrowRight"), true);
});

// ---------------------------------------------------------------- KO-76 (girdi kısmı: fare/kalem etkinleştirmez)

test("KO-76: ilk touch olayına kadar dokunmatikEtkin false; mouse ve pen tuş basmaz, Enter üretmez, etkinleştirmez; touch sonrası true", () => {
  for (const tur of ["mouse", "pen"]) {
    const t = kurHedef();
    const m = merkez("zipla");
    t.dokun("pointerdown", m.x, m.y, { pointerType: tur });
    t.dokun("pointermove", merkez("sol").x, merkez("sol").y, { pointerType: tur });
    t.dokun("pointerdown", BOS_NOKTA.x, BOS_NOKTA.y, { pointerType: tur, pointerId: 2 });
    for (const kod of [...Object.values(KOD), "Enter"]) assert.equal(t.girdi.tusBasili(kod), false, `${tur}: ${kod}`);
    assert.equal(t.girdi.dokunmatikEtkin(), false, tur);
    assert.equal(t.girdi.basiliDugmeler().size, 0);
    t.dokun("pointerup", m.x, m.y, { pointerType: tur });
    assert.equal(t.girdi.dokunmatikEtkin(), false);
  }
  const t = kurHedef();
  assert.equal(t.girdi.dokunmatikEtkin(), false);
  t.dokun("pointerdown", merkez("sol").x, merkez("sol").y);
  assert.equal(t.girdi.dokunmatikEtkin(), true);
  t.dokun("pointerup", merkez("sol").x, merkez("sol").y);
  assert.equal(t.girdi.dokunmatikEtkin(), true, "etkinlik parmak kalkınca da sürer");
});

test("KO-76: olayBagla'ya tuval verilmezse touch düğme işlemez, dokunmatik etkinleşmez, ama ses kilidi jesti (ilkEtkilesim) çağrılır", () => {
  const g = new Gi.Girdi();
  let ilk = 0;
  const dinleyici = new Map();
  const h = { addEventListener: (t, f) => dinleyici.set(t, f), removeEventListener() {} };
  g.olayBagla(h, { ilkEtkilesim: () => ilk++ });
  dinleyici.get("pointerdown")(pe("pointerdown", { clientX: 1, clientY: 1 }));
  assert.equal(g.dokunmatikEtkin(), false);
  assert.equal(g.tusBasili("Enter"), false);
  assert.equal(ilk, 1);
});

// ---------------------------------------------------------------- KO-77

test("KO-77: KeyD basılıyken sol düğmesi de basılırsa yatay yön 0; Space klavyede basılıyken düğmeden bırakılsa da etkin kalır", () => {
  const g = new Gi.Girdi();
  g.tusIndi("KeyD");
  g.parmakIndi(1, merkez("sol").x, merkez("sol").y);
  assert.equal(g.eylemBasili("SOL"), true);
  assert.equal(g.eylemBasili("SAG"), true);
  assert.equal(g.yatayYon(), 0);
  assert.equal(g.oyuncuGirdisi().sol && g.oyuncuGirdisi().sag, true);
  g.parmakKalktu(1);
  assert.equal(g.yatayYon(), 1);
  g.tusIndi("Space");
  g.adimSonu();
  g.parmakIndi(2, merkez("zipla").x, merkez("zipla").y);
  assert.equal(g.tusBasildi("Space"), false, "zaten basılı: yeni basış yok");
  g.parmakKalktu(2);
  assert.equal(g.eylemBasili("ZIPLA"), true, "klavye hâlâ basılı");
  assert.equal(g.tusBirakildi("Space"), false);
  g.tusKalktu("Space");
  assert.equal(g.tusBirakildi("Space"), true);
});

test("KO-77: klavye ve parmak aynı kodu tutarken klavye kalkınca kod basılı kalır; parmak da kalkınca bırakılır", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("zipla").x, merkez("zipla").y);
  g.tusIndi("Space");
  g.adimSonu();
  g.tusKalktu("Space");
  assert.equal(g.tusBasili("Space"), true, "parmak hâlâ tutuyor");
  assert.equal(g.tusBirakildi("Space"), false);
  g.parmakKalktu(1);
  assert.equal(g.tusBasili("Space"), false);
  assert.equal(g.tusBirakildi("Space"), true);
});

test("KO-77: blur klavye ve parmak basışlarının hepsini bırakır (olayBagla); sonradan gelen pointerup fazladan bırakma üretmez", () => {
  const t = kurHedef();
  t.hedef.gonder("keydown", { code: "KeyD", repeat: false, preventDefault() {} });
  t.dokun("pointerdown", merkez("zipla").x, merkez("zipla").y, { pointerId: 1 });
  t.dokun("pointerdown", BOS_NOKTA.x, BOS_NOKTA.y, { pointerId: 2 });
  assert.equal(t.girdi.tusBasili("KeyD") && t.girdi.tusBasili("Space") && t.girdi.tusBasili("Enter"), true);
  t.hedef.gonder("blur", {});
  for (const kod of ["KeyD", "Space", "Enter"]) assert.equal(t.girdi.tusBasili(kod), false, kod);
  assert.equal(t.girdi.basiliDugmeler().size, 0);
  t.girdi.adimSonu();
  t.dokun("pointerup", merkez("zipla").x, merkez("zipla").y, { pointerId: 1 });
  assert.equal(t.girdi.tusBirakildi("Space"), false);
});

test("KO-77: klavye tuşları Ctrl/Meta/Alt olmadan preventDefault alır; dokunmatik etkinken klavye çalışmaya devam eder", () => {
  const t = kurHedef();
  t.dokun("pointerdown", BOS_NOKTA.x, BOS_NOKTA.y);
  assert.equal(t.girdi.dokunmatikEtkin(), true);
  const e = { code: "ArrowLeft", repeat: false, onlenen: 0, preventDefault() { this.onlenen++; } };
  t.hedef.gonder("keydown", e);
  assert.equal(t.girdi.eylemBasili("SOL"), true);
  assert.equal(e.onlenen, 1);
});

// ---------------------------------------------------------------- KO-78

function asagiZiplaSim(girdiUret) {
  const h = haritaKur(20, 14, (t) => blok(t, 4, 8, 15, 8, "="));
  const o = O.oyuncuOlustur(9 * 16 + 3, 8 * 16 - OYUNCU.KUTU_YUKSEKLIK, { yerde: true });
  const y0 = o.y;
  let ziplad = false;
  let y12 = null;
  for (let n = 1; n <= 60; n++) {
    const s = O.oyuncuGuncelle(o, girdiUret(n), h);
    ziplad ||= s.ziplad;
    if (n === 12) y12 = o.y;
  }
  return { ziplad, indi12: y12 - y0, sonY: o.y };
}

test("KO-78: asagi + zipla düğmeleri birlikte basılıyken tek yönlü platformdaki oyuncu ArrowDown + Space ile aynı sonucu verir (zıplamaz, 12 adımda >= 32 px)", () => {
  const klavye = new Gi.Girdi();
  const dokunma = new Gi.Girdi();
  const sonuclar = [];
  for (const g of [klavye, dokunma]) {
    sonuclar.push(
      asagiZiplaSim((n) => {
        if (n === 1) {
          if (g === klavye) {
            g.tusIndi("ArrowDown");
            g.tusIndi("Space");
          } else {
            g.parmakIndi(1, merkez("asagi").x, merkez("asagi").y);
            g.parmakIndi(2, merkez("zipla").x, merkez("zipla").y);
          }
        }
        const girdi = g.oyuncuGirdisi();
        g.adimSonu();
        return girdi;
      }),
    );
  }
  assert.deepEqual(sonuclar[1], sonuclar[0]);
  assert.equal(sonuclar[1].ziplad, false);
  assert.ok(sonuclar[1].indi12 >= 32 - 1e-6, `12 adımda ${sonuclar[1].indi12} px`);
});

test("KO-78: iki düğmeye aynı anda basma oyuncuGirdisi'nde asagi, ziplaBasili ve ziplaYeniBasildi'yi birlikte verir", () => {
  const g = new Gi.Girdi();
  g.parmakIndi(1, merkez("asagi").x, merkez("asagi").y);
  g.parmakIndi(2, merkez("zipla").x, merkez("zipla").y);
  assert.deepEqual(g.oyuncuGirdisi(), { sol: false, sag: false, asagi: true, ziplaBasili: true, ziplaYeniBasildi: true, ziplaBirakildi: false });
});

// ---------------------------------------------------------------- KO-80 (ayarlar geometrisi)

const kesisir = (a, b) => a.x < b.x + b.genislik && b.x < a.x + a.genislik && a.y < b.y + b.yukseklik && b.y < a.y + a.yukseklik;

test("KO-80: DOKUNMATIK.DUGMELER tam olarak 7 adı içerir; her değer sonlu, genislik/yukseklik > 0", () => {
  assert.deepEqual(Object.keys(D).sort(), [...tum].sort());
  for (const [ad, d] of Object.entries(D)) {
    for (const a of ["x", "y", "genislik", "yukseklik"]) assert.ok(Number.isFinite(d[a]), `${ad}.${a} sonlu değil`);
    assert.ok(d.genislik > 0 && d.yukseklik > 0, `${ad}: boyut > 0`);
  }
});

test("KO-80: her dikdörtgen [0,320] x [0,180] içinde; hiçbir iki dikdörtgenin kesişim alanı 0'dan büyük değil", () => {
  for (const [ad, d] of Object.entries(D)) {
    assert.ok(d.x >= 0 && d.y >= 0 && d.x + d.genislik <= EKRAN.GENISLIK && d.y + d.yukseklik <= EKRAN.YUKSEKLIK, `${ad} ekran dışına taşıyor`);
  }
  const adlar = Object.keys(D);
  for (let i = 0; i < adlar.length; i++) {
    for (let j = i + 1; j < adlar.length; j++) assert.equal(kesisir(D[adlar[i]], D[adlar[j]]), false, `${adlar[i]} ile ${adlar[j]} kesişiyor`);
  }
});

test("KO-80: duraklat ve ses, HUD can kalpleri (x >= 288, y <= 12) ve ışık çubuğu (x <= 68, y <= 10) ile kesişmez; hudOgeleri'nden türetilen kutularla da", async () => {
  const Hud = await yukle("src/ui/hud.js");
  const Sim = await yukle("src/ui/simgeler.js");
  const belge = {
    kalp: { x: 288, y: 0, genislik: EKRAN.GENISLIK - 288, yukseklik: 13 },
    cubuk: { x: 0, y: 0, genislik: 69, yukseklik: 11 },
  };
  for (const ad of ["duraklat", "ses"]) for (const [n, b] of Object.entries(belge)) assert.equal(kesisir(D[ad], b), false, `${ad} ile belge ${n} alanı`);
  const ogeler = Hud.hudOgeleri({ isik: 100, can: CAN.MAKS, kristal: 0, gerekli: 3, kapiAcik: false, sureSaniye: 0, mesaj: null });
  const kutular = [];
  for (const o of ogeler) {
    if (o.tur === "dikdortgen") kutular.push({ x: o.x, y: o.y, genislik: o.genislik, yukseklik: o.yukseklik, ad: "dikdortgen" });
    if (o.tur === "simge") {
      const s = Sim.simgeler[o.ad].kareler[0];
      kutular.push({ x: o.x, y: o.y, genislik: s[0].length, yukseklik: s.length, ad: `simge:${o.ad}` });
    }
  }
  assert.ok(kutular.some((k) => k.ad === "simge:kalp"), "kalp simgesi türetilemedi");
  for (const ad of ["duraklat", "ses"]) {
    for (const k of kutular) assert.equal(kesisir(D[ad], k), false, `${ad} ile HUD ${k.ad} (${k.x},${k.y},${k.genislik}x${k.yukseklik}) kesişiyor`);
  }
});

test("KO-80: baslik dikdörtgeni duraklatma menüsü yazı alanıyla (y 92–135) kesişmez; duraklatma ekranı yazılarından türetilen y aralığıyla da", async () => {
  const Ek = await yukle("src/ui/ekranlar.js");
  const Yz = await yukle("src/ui/yazi.js");
  const b = D.baslik;
  assert.ok(b.y >= 136 || b.y + b.yukseklik <= 92, "belgedeki 92–135 alanıyla kesişiyor");
  const ogeler = Ek.duraklatmaOgeleri({ sessiz: false }).filter((o) => o.tur === "yazi");
  assert.ok(ogeler.length >= 3);
  for (const o of ogeler) {
    const alt = o.y + Yz.YAZI_YUKSEKLIGI * (o.olcek ?? 1);
    assert.ok(alt <= b.y, `yazı "${o.metin}" alt kenarı ${alt}, baslik.y=${b.y} ile çakışıyor`);
  }
});

// ---------------------------------------------------------------- KO-81 (ayarlar kısmı)

test("KO-81: SAYDAMLIK = 0.35, BASILI_SAYDAMLIK = 0.65; sayı, (0,1] aralığında, basılı > basılı olmayan", () => {
  assert.equal(typeof DOKUNMATIK.SAYDAMLIK, "number");
  assert.equal(typeof DOKUNMATIK.BASILI_SAYDAMLIK, "number");
  assert.equal(DOKUNMATIK.SAYDAMLIK, 0.35);
  assert.equal(DOKUNMATIK.BASILI_SAYDAMLIK, 0.65);
  for (const v of [DOKUNMATIK.SAYDAMLIK, DOKUNMATIK.BASILI_SAYDAMLIK]) assert.ok(v > 0 && v <= 1);
  assert.ok(DOKUNMATIK.BASILI_SAYDAMLIK > DOKUNMATIK.SAYDAMLIK);
});

// ---------------------------------------------------------------- KO-82

test("KO-82: istemcidenIce: tuval sol üstü (100,50), ölçek 3: ekran noktası (100+3*6+1, 50+3*146+1) iç (6.33, 146.33) ve sol düğmesinin içinde", () => {
  const rect = { left: 100, top: 50, width: 960, height: 540 };
  const n = Gi.istemcidenIce(100 + 3 * 6 + 1, 50 + 3 * 146 + 1, rect, 320, 180);
  yakin(n.x, 6 + 1 / 3, 1e-9);
  yakin(n.y, 146 + 1 / 3, 1e-9);
  assert.equal(Gi.dugmeBul(n.x, n.y, D), "sol");
});

test("KO-82: ölçek 1 / ofset 0 dahil birçok ölçek+ofset birleşiminde aynı iç koordinat aynı düğmeyi verir (olayBagla uçtan uca)", () => {
  for (const [olcek, sol, ust] of [[1, 0, 0], [2, 37, 11], [3, 100, 50], [4, 0, 12.5], [2.5, 3, 4]]) {
    for (const ad of tum) {
      const d = D[ad];
      for (const [ix, iy] of [[d.x + 0.5, d.y + 0.5], [d.x + d.genislik - 0.5, d.y + d.yukseklik - 0.5]]) {
        const t = kurHedef({ olcek, sol, ust });
        t.dokun("pointerdown", ix, iy);
        assert.deepEqual([...t.girdi.basiliDugmeler()], [ad], `ölçek ${olcek} ofset (${sol},${ust}) ${ad}`);
      }
    }
  }
  const n = Gi.istemcidenIce(6.33, 146.33, { left: 0, top: 0, width: 320, height: 180 }, 320, 180);
  yakin(n.x, 6.33, 1e-9);
  yakin(n.y, 146.33, 1e-9);
});

test("KO-82: istemcidenIce rect boyutu 0 ise {x:-1,y:-1}; dugmeBul sınırları ve çakışma sırası", () => {
  assert.deepEqual(Gi.istemcidenIce(5, 5, { left: 0, top: 0, width: 0, height: 180 }, 320, 180), { x: -1, y: -1 });
  assert.deepEqual(Gi.istemcidenIce(5, 5, { left: 0, top: 0, width: 320, height: 0 }, 320, 180), { x: -1, y: -1 });
  assert.equal(Gi.dugmeBul(-1, -1, D), null);
  const d = { a: { x: 0, y: 0, genislik: 10, yukseklik: 10 }, b: { x: 5, y: 5, genislik: 10, yukseklik: 10 } };
  assert.equal(Gi.dugmeBul(10, 10, d), "b", "x0+genislik dışarıda: a değil");
  assert.equal(Gi.dugmeBul(9.99, 9.99, d), "a", "çakışmada ilk sıradaki");
  assert.equal(Gi.dugmeBul(15, 5, d), null);
  assert.equal(Gi.dugmeBul(0, 0, d), "a");
  assert.equal(Gi.dugmeBul(0, 0, {}), null);
});

test("KO-82: DUGME_KODLARI ve BOS_DOKUNUS_KODU sözleşmedeki değerlerde; her kod KONTROL'de bir eyleme bağlı", () => {
  assert.deepEqual({ ...Gi.DUGME_KODLARI }, KOD);
  assert.equal(Gi.BOS_DOKUNUS_KODU, "Enter");
  const eslenen = Object.values(KONTROL).flat();
  for (const kod of [...Object.values(Gi.DUGME_KODLARI), Gi.BOS_DOKUNUS_KODU]) assert.ok(eslenen.includes(kod), `${kod} KONTROL'de tanımsız`);
});

// ---------------------------------------------------------------- KO-83

test("KO-83: girdi.js modül düzeyinde tarayıcı nesnesine erişmez; Node'da (window/document yok) içe aktarılır ve saf fonksiyonlarla çalışır", () => {
  assert.equal(typeof globalThis.window, "undefined");
  assert.equal(typeof globalThis.document, "undefined");
  const kaynak = readFileSync(join(KOK, "src/engine/girdi.js"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((s) => s.replace(/\/\/.*$/, ""));
  let derinlik = 0;
  const duzeyBir = [];
  for (const s of kaynak) {
    if (derinlik === 0 && !/^\s*(export\s+)?(function|class)\b/.test(s)) duzeyBir.push(s);
    for (const c of s) derinlik += c === "{" ? 1 : c === "}" ? -1 : 0;
  }
  assert.deepEqual(duzeyBir.filter((s) => /\b(window|document|localStorage|navigator|AudioContext|PointerEvent)\b/.test(s)), []);
  const g = new Gi.Girdi();
  g.parmakIndi("a", merkez("sol").x, merkez("sol").y);
  g.parmakIndi("b", merkez("zipla").x, merkez("zipla").y);
  assert.deepEqual([...g.basiliDugmeler()].sort(), ["sol", "zipla"]);
});

test("KO-83: olayBagla bütün dinleyicileri bağlar (touchstart/touchmove passive:false), touch olaylarında preventDefault çağırır ve dönen işlev hepsini kaldırır", () => {
  const t = kurHedef();
  for (const tur of ["keydown", "keyup", "blur", "pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove"]) assert.equal(t.hedef.say(tur), 1, tur);
  for (const tur of ["touchstart", "touchmove"]) assert.deepEqual(t.hedef.dinleyiciler.get(tur)[0].s, { passive: false }, tur);
  const yap = () => ({ cancelable: true, n: 0, preventDefault() { this.n++; } });
  assert.equal(t.hedef.gonder("touchstart", yap()).n, 1);
  assert.equal(t.hedef.gonder("touchmove", yap()).n, 1);
  assert.equal(t.dokun("pointerdown", 160, 100).onlenen, 1, "touch pointerdown preventDefault");
  assert.equal(t.dokun("pointermove", 160, 100).onlenen, 1);
  assert.equal(t.dokun("pointerup", 160, 100).onlenen, 1);
  t.kaldir();
  for (const tur of t.hedef.dinleyiciler.keys()) assert.equal(t.hedef.say(tur), 0, `${tur} kaldırılmadı`);
});

test("KO-83: tuval verilmezse touchstart/touchmove preventDefault çağırmaz; fare olayında preventDefault çağrılmaz", () => {
  const dinleyici = new Map();
  const h = { addEventListener: (t, f) => dinleyici.set(t, f), removeEventListener() {} };
  new Gi.Girdi().olayBagla(h, {});
  const e = { cancelable: true, n: 0, preventDefault() { this.n++; } };
  dinleyici.get("touchstart")(e);
  assert.equal(e.n, 0);
  const t = kurHedef();
  assert.equal(t.dokun("pointerdown", 160, 100, { pointerType: "mouse" }).onlenen, 0);
});

test("KO-83: ilkEtkilesim ilk pointerdown'da (touch dahil) bir kez, etkilesim her pointerdown/pointerup'ta (fare dahil) çağrılır", () => {
  let ilk = 0;
  let her = 0;
  const t = kurHedef({}, { ilkEtkilesim: () => ilk++, etkilesim: () => her++ });
  t.dokun("pointerdown", 160, 100);
  t.dokun("pointerup", 160, 100);
  t.dokun("pointerdown", 160, 100, { pointerType: "mouse" });
  assert.equal(ilk, 1);
  assert.equal(her, 3);
});
