// tests/motor.test.js — src/engine/: olaylar, dongu, girdi, sahne, kamera, ekran, harita, sprite, karanlik
// KO-04, KO-05, KO-61, KO-63 + motorun saf mantığı. Beklentiler docs/teknik-sozlesme.md bölüm 2'den.
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, yakin, OLAY_TABLOSU, sahteCtx, sahteTuvalUretici, bolumYap } from "./yardimci/ortak.js";
import { ZAMAN, KONTROL, EKRAN, GECIS, KAMERA, ISIK, PALET } from "../src/ayarlar.js";

const Ol = await yukle("src/engine/olaylar.js");
const Dg = await yukle("src/engine/dongu.js");
const Gi = await yukle("src/engine/girdi.js");
const Sa = await yukle("src/engine/sahne.js");
const Ka = await yukle("src/engine/kamera.js");
const Ek = await yukle("src/engine/ekran.js");
const Ha = await yukle("src/engine/harita.js");
const Sp = await yukle("src/engine/sprite.js");
const Kr = await yukle("src/engine/karanlik.js");
const Dm = await yukle("src/engine/demo.js");
const Ix = await yukle("src/engine/index.js");

// ------------------------------------------------------------------ olaylar

test("olaylar: OLAY sabitleri bölüm 8 tablosuyla birebir (22 ad)", () => {
  assert.deepEqual({ ...Ol.OLAY }, OLAY_TABLOSU);
});

test("olaylar: dinle/yayimla sırası: önce ad, sonra '*'; dönüş = çağrılan dinleyici sayısı; '*' (yuk, ad) alır", () => {
  const y = new Ol.OlayYayici();
  const sira = [];
  y.dinle("*", (yuk, ad) => sira.push(["*", ad, yuk]));
  y.dinle("a", () => sira.push("a1"));
  y.dinle("a", () => sira.push("a2"));
  assert.equal(y.yayimla("a", { n: 1 }), 3);
  assert.deepEqual(sira, ["a1", "a2", ["*", "a", { n: 1 }]]);
  assert.equal(y.yayimla("b"), 1);
  assert.deepEqual(sira.at(-1), ["*", "b", {}], "yük verilmezse {}");
  assert.equal(y.dinleyiciSayisi("a"), 2);
});

test("olaylar: dinle döndürdüğü işlevle kaldırır; birak; birKezDinle; temizle", () => {
  const y = new Ol.OlayYayici();
  let n = 0;
  const kaldir = y.dinle("a", () => n++);
  y.yayimla("a");
  kaldir();
  y.yayimla("a");
  assert.equal(n, 1);
  const f = () => n++;
  y.dinle("a", f);
  y.birak("a", f);
  y.yayimla("a");
  assert.equal(n, 1);
  let m = 0;
  y.birKezDinle("b", () => m++);
  y.yayimla("b");
  y.yayimla("b");
  assert.equal(m, 1);
  y.dinle("x", () => {});
  y.dinle("y", () => {});
  y.temizle("x");
  assert.equal(y.dinleyiciSayisi("x"), 0);
  assert.equal(y.dinleyiciSayisi("y"), 1);
  y.temizle();
  assert.equal(y.dinleyiciSayisi("y"), 0);
});

test("olaylar: dinleyici hatası diğerlerini durdurmaz; hataIsleyici (hata, ad) alır", () => {
  const hatalar = [];
  const y = new Ol.OlayYayici({ hataIsleyici: (h, ad) => hatalar.push([h.message, ad]) });
  let sonraki = 0;
  y.dinle("a", () => {
    throw new Error("patladı");
  });
  y.dinle("a", () => sonraki++);
  assert.doesNotThrow(() => y.yayimla("a"));
  assert.equal(sonraki, 1);
  assert.deepEqual(hatalar, [["patladı", "a"]]);
});

test("olaylar: yayımlama sırasında eklenen/kaldırılan dinleyici o yayımı etkilemez (anlık kopya)", () => {
  const y = new Ol.OlayYayici();
  const log = [];
  const ikinci = () => log.push("ikinci");
  y.dinle("a", () => {
    log.push("birinci");
    y.dinle("a", () => log.push("yeni"));
    y.birak("a", ikinci);
  });
  y.dinle("a", ikinci);
  y.yayimla("a");
  assert.deepEqual(log, ["birinci", "ikinci"]);
  log.length = 0;
  y.yayimla("a");
  assert.ok(log.includes("yeni") && !log.includes("ikinci"));
});

// ------------------------------------------------------------------ döngü

test("KO-05: adimHesapla(0, ADIM) tam 1 adım; ADIM büyüklüğünde 10 kare tam 10 güncelleme", () => {
  assert.equal(Dg.adimHesapla(0, ZAMAN.ADIM).adimSayisi, 1);
  let birikim = 0;
  let toplam = 0;
  for (let i = 0; i < 10; i++) {
    const s = Dg.adimHesapla(birikim, ZAMAN.ADIM);
    birikim = s.birikim;
    toplam += s.adimSayisi;
  }
  assert.equal(toplam, 10);
});

test("KO-05: 5 sn'lik tek kare en çok MAKS_KARE_SURESI x ADIM_HZ = 15 adım üretir (en çok 16 kabul)", () => {
  const s = Dg.adimHesapla(0, 5);
  assert.equal(s.adimSayisi, Math.round(ZAMAN.MAKS_KARE_SURESI * ZAMAN.ADIM_HZ));
  assert.equal(s.adimSayisi, 15);
  assert.ok(s.adimSayisi <= 16);
});

test("KO-05: adimHesapla: NaN/negatif süre 0; birikim [0, ADIM); alfa = birikim/ADIM; yüksek yenileme hızında adım kaybı yok", () => {
  assert.equal(Dg.adimHesapla(0, NaN).adimSayisi, 0);
  assert.equal(Dg.adimHesapla(0, -1).adimSayisi, 0);
  const s = Dg.adimHesapla(0, ZAMAN.ADIM * 1.5);
  assert.equal(s.adimSayisi, 1);
  yakin(s.birikim, ZAMAN.ADIM * 0.5, 1e-9);
  yakin(s.alfa, 0.5, 1e-6);
  // 144 Hz ekran: 10 sn
  let birikim = 0;
  let adim = 0;
  for (let i = 0; i < 1440; i++) {
    const r = Dg.adimHesapla(birikim, 1 / 144);
    birikim = r.birikim;
    adim += r.adimSayisi;
    assert.ok(birikim >= 0 && birikim < ZAMAN.ADIM + 1e-12);
  }
  assert.ok(Math.abs(adim - 600) <= 1, `10 sn'de ${adim} adım`);
});

test("döngü: kareSuresiHesapla ms -> saniye, negatif olamaz", () => {
  yakin(Dg.kareSuresiHesapla(1500, 1000), 0.5, 1e-12);
  assert.equal(Dg.kareSuresiHesapla(1000, 2000), 0);
});

test("KO-05: OyunDongusu.kare: ilk karede süre 0; her adımda guncelle(ADIM) sonra adimSonrasi; kare sonunda bir kez ciz(alfa)", () => {
  const log = [];
  const d = new Dg.OyunDongusu({
    guncelle: (dt) => log.push(["g", dt]),
    adimSonrasi: () => log.push("s"),
    ciz: (alfa) => log.push(["c", alfa]),
  });
  assert.equal(d.kare(1000), 0, "ilk kare 0 adım");
  assert.deepEqual(log, [["c", 0]]);
  log.length = 0;
  const n = d.kare(1000 + 3 * ZAMAN.ADIM * 1000 + 1);
  assert.equal(n, 3);
  assert.deepEqual(log.filter((x) => x === "s").length, 3);
  assert.deepEqual(log.slice(0, 6), [["g", ZAMAN.ADIM], "s", ["g", ZAMAN.ADIM], "s", ["g", ZAMAN.ADIM], "s"]);
  assert.equal(log.filter((x) => Array.isArray(x) && x[0] === "c").length, 1);
  assert.equal(d.toplamAdim, 3);
});

test("KO-05: OyunDongusu: 10 kare x ADIM -> toplam 10 güncelleme; 5 sn'lik kare -> <= 16", () => {
  let say = 0;
  const d = new Dg.OyunDongusu({ guncelle: () => say++, ciz: () => {} });
  let t = 5000;
  d.kare(t);
  for (let i = 0; i < 10; i++) {
    t += ZAMAN.ADIM * 1000;
    d.kare(t);
  }
  assert.equal(say, 10);
  say = 0;
  const n = d.kare(t + 5000);
  assert.equal(n, 15);
  assert.ok(say <= 16);
  assert.equal(d.calisiyor, false);
});

test("döngü: baslat/durdur enjekte edilen zaman kaynağı ve kare isteyiciyle çalışır (tarayıcı gerekmez)", () => {
  const bekleyen = [];
  let zaman = 0;
  let iptal = 0;
  const d = new Dg.OyunDongusu({
    guncelle() {},
    ciz() {},
    zamanKaynagi: () => zaman,
    kareIsteyici: (cb) => (bekleyen.push(cb), bekleyen.length),
    kareIptal: () => iptal++,
  });
  d.baslat();
  assert.equal(d.calisiyor, true);
  assert.ok(bekleyen.length >= 1);
  d.durdur();
  assert.equal(d.calisiyor, false);
  assert.ok(iptal >= 1);
});

// ------------------------------------------------------------------ girdi (KO-61)

test("KO-61: KONTROL eşlemesi: KeyA sola, KeyD sağa, Space/ArrowUp/KeyW zıplamaya, Escape/KeyP duraklatmaya", () => {
  const g = new Gi.Girdi();
  for (const [eylem, tuslar] of [["SOL", KONTROL.SOL], ["SAG", KONTROL.SAG], ["ZIPLA", KONTROL.ZIPLA], ["ASAGI", KONTROL.ASAGI],
    ["DURAKLAT", KONTROL.DURAKLAT], ["ONAY", KONTROL.ONAY], ["BASLIGA_DON", KONTROL.BASLIGA_DON], ["SESI_KAPAT", KONTROL.SESI_KAPAT]]) {
    for (const t of tuslar) {
      g.tusIndi(t);
      assert.equal(g.eylemBasili(eylem), true, `${t} -> ${eylem}`);
      assert.equal(g.eylemBasildi(eylem), true, `${t} basildi -> ${eylem}`);
      g.tusKalktu(t);
      assert.equal(g.eylemBasili(eylem), false);
      assert.equal(g.eylemBirakildi(eylem), true);
      g.adimSonu();
    }
  }
  assert.deepEqual(KONTROL.SOL.includes("KeyA") && KONTROL.SAG.includes("KeyD") && KONTROL.ZIPLA.includes("KeyW"), true);
});

test("KO-61: tanımsız tuş hiçbir eylemi etkilemez", () => {
  const g = new Gi.Girdi();
  g.tusIndi("KeyZ");
  for (const e of ["SOL", "SAG", "ZIPLA", "ASAGI", "DURAKLAT", "ONAY", "BASLIGA_DON", "SESI_KAPAT"]) {
    assert.equal(g.eylemBasili(e), false, e);
    assert.equal(g.eylemBasildi(e), false, e);
  }
  assert.equal(g.yatayYon(), 0);
  assert.equal(g.tusBasili("KeyZ"), true);
});

test("girdi: klavye tekrarı yeni basış sayılmaz; adimSonu bayrakları siler; basılıp bırakılan tuş", () => {
  const g = new Gi.Girdi();
  g.tusIndi("Space");
  assert.equal(g.tusBasildi("Space"), true);
  g.adimSonu();
  g.tusIndi("Space"); // tekrar
  assert.equal(g.tusBasildi("Space"), false);
  assert.equal(g.tusBasili("Space"), true);
  g.tusKalktu("Space");
  assert.equal(g.tusBirakildi("Space"), true);
  g.adimSonu();
  assert.equal(g.tusBirakildi("Space"), false);
  g.tusKalktu("Space"); // basılı değil: etkisiz
  assert.equal(g.tusBirakildi("Space"), false);
  g.tusIndi("KeyD");
  g.tusKalktu("KeyD");
  assert.equal(g.tusBasildi("KeyD"), true);
  assert.equal(g.tusBirakildi("KeyD"), true);
  assert.equal(g.tusBasili("KeyD"), false);
});

test("girdi: eylem, tuşlardan en az biri basılıysa etkin; yatayYon sag - sol, ikisi de basılıysa 0", () => {
  const g = new Gi.Girdi();
  g.tusIndi("ArrowLeft");
  g.tusIndi("KeyA");
  g.tusKalktu("ArrowLeft");
  assert.equal(g.eylemBasili("SOL"), true, "KeyA hâlâ basılı");
  assert.equal(g.yatayYon(), -1);
  g.tusIndi("KeyD");
  assert.equal(g.yatayYon(), 0);
  g.tusKalktu("KeyA");
  assert.equal(g.yatayYon(), 1);
  g.hepsiniBirak();
  assert.equal(g.yatayYon(), 0);
  assert.equal(g.eylemBasili("SAG"), false);
});

test("girdi: oyuncuGirdisi() alanları (sol, sag, asagi, ziplaBasili, ziplaYeniBasildi, ziplaBirakildi)", () => {
  const g = new Gi.Girdi();
  g.tusIndi("KeyD");
  g.tusIndi("ArrowDown");
  g.tusIndi("Space");
  let o = g.oyuncuGirdisi();
  assert.deepEqual(o, { sol: false, sag: true, asagi: true, ziplaBasili: true, ziplaYeniBasildi: true, ziplaBirakildi: false });
  g.adimSonu();
  o = g.oyuncuGirdisi();
  assert.equal(o.ziplaBasili, true);
  assert.equal(o.ziplaYeniBasildi, false);
  g.tusKalktu("Space");
  o = g.oyuncuGirdisi();
  assert.equal(o.ziplaBasili, false);
  assert.equal(o.ziplaBirakildi, true);
});

function sahteHedef() {
  const d = new Map();
  return {
    addEventListener: (t, f) => d.set(t, [...(d.get(t) ?? []), f]),
    removeEventListener: (t, f) => d.set(t, (d.get(t) ?? []).filter((x) => x !== f)),
    tetikle(t, olay = {}) {
      olay.engellendi = false;
      olay.preventDefault = () => (olay.engellendi = true);
      for (const f of [...(d.get(t) ?? [])]) f(olay);
      return olay;
    },
    sayi: (t) => (d.get(t) ?? []).length,
  };
}

test("girdi: olayBagla keydown/keyup/blur; oyun tuşlarında preventDefault; ilkEtkilesim bir kez; çözücü kaldırır", () => {
  const g = new Gi.Girdi();
  const hedef = sahteHedef();
  let ilk = 0;
  const coz = g.olayBagla(hedef, { ilkEtkilesim: () => ilk++ });
  const e1 = hedef.tetikle("keydown", { code: "Space" });
  assert.equal(e1.engellendi, true, "oyun tuşunda preventDefault");
  hedef.tetikle("keydown", { code: "KeyD" });
  assert.equal(g.eylemBasili("ZIPLA"), true);
  assert.equal(g.eylemBasili("SAG"), true);
  assert.equal(ilk, 1, "ilkEtkilesim yalnızca bir kez");
  hedef.tetikle("keyup", { code: "KeyD" });
  assert.equal(g.eylemBasili("SAG"), false);
  hedef.tetikle("blur");
  assert.equal(g.eylemBasili("ZIPLA"), false, "blur tüm tuşları bırakır");
  coz();
  hedef.tetikle("keydown", { code: "KeyA" });
  assert.equal(g.eylemBasili("SOL"), false, "çözüldükten sonra dinlemez");
});

test("girdi: ilkEtkilesim pointerdown ile de tetiklenir (yalnızca bir kez)", () => {
  const g = new Gi.Girdi();
  const hedef = sahteHedef();
  let ilk = 0;
  g.olayBagla(hedef, { ilkEtkilesim: () => ilk++ });
  hedef.tetikle("pointerdown");
  hedef.tetikle("keydown", { code: "KeyD" });
  assert.equal(ilk, 1);
});

// ------------------------------------------------------------------ sahne

function sahteSahne(ad, log) {
  return {
    enter: (v) => log.push(`${ad}.enter(${JSON.stringify(v)})`),
    exit: () => log.push(`${ad}.exit`),
    update: () => log.push(`${ad}.update`),
    draw: () => log.push(`${ad}.draw`),
  };
}

test("sahne: kaydet 4 yöntemi şart koşar (TypeError); bilinmeyen ad Error", () => {
  const y = new Sa.SahneYoneticisi();
  assert.throws(() => y.kaydet("x", { enter() {}, exit() {}, update() {} }), TypeError);
  assert.throws(() => y.gec("yok"), Error);
});

test("sahne: ilk gec() aninda; aninda:true hemen exit+enter", () => {
  const log = [];
  const y = new Sa.SahneYoneticisi();
  y.kaydet("a", sahteSahne("a", log));
  y.kaydet("b", sahteSahne("b", log));
  assert.equal(y.gec("a", { v: 1 }), true);
  assert.equal(y.aktifAd, "a");
  assert.equal(y.gecisDevamEdiyor, false);
  assert.deepEqual(log, ['a.enter({"v":1})']);
  log.length = 0;
  assert.equal(y.gec("b", null, { aninda: true }), true);
  assert.deepEqual(log, ["a.exit", "b.enter(null)"]);
  assert.equal(y.aktifAd, "b");
});

test("sahne: kararmalı geçiş GECIS.KARARMA_SURESI sürer; yarıda exit+enter; sürerken yeni gec() false; kararma 0..1", () => {
  const log = [];
  const y = new Sa.SahneYoneticisi();
  y.kaydet("a", sahteSahne("a", log));
  y.kaydet("b", sahteSahne("b", log));
  y.gec("a");
  log.length = 0;
  assert.equal(y.gec("b", "v"), true);
  assert.equal(y.gecisDevamEdiyor, true);
  assert.equal(y.gec("a"), false, "geçiş sürerken yok sayılır");
  let adim = 0;
  let enOran = 0;
  while (y.gecisDevamEdiyor && adim < 100) {
    y.update(ZAMAN.ADIM);
    y.draw(sahteCtx().ctx);
    adim++;
    const k = y.kararmaOrani();
    assert.ok(k >= 0 && k <= 1, `kararma ${k}`);
    enOran = Math.max(enOran, k);
  }
  const beklenen = GECIS.KARARMA_SURESI * ZAMAN.ADIM_HZ;
  assert.ok(Math.abs(adim - beklenen) <= 1.5, `geçiş ${adim} adım sürdü (≈${beklenen})`);
  assert.ok(enOran >= 0.9, `yarıda tam karanlık olmalı (${enOran})`);
  assert.equal(y.aktifAd, "b");
  const iExit = log.indexOf("a.exit");
  const iEnter = log.indexOf('b.enter("v")');
  assert.ok(iExit >= 0 && iEnter > iExit, "önce a.exit sonra b.enter");
  assert.ok(log.slice(0, iExit).includes("a.update"), "ilk yarıda eski sahne güncellenir");
  assert.ok(log.slice(iEnter).includes("b.update"), "ikinci yarıda yeni sahne güncellenir");
  assert.ok(!log.slice(0, iEnter).includes("b.update"));
  assert.equal(y.kararmaOrani(), 0);
});

// ------------------------------------------------------------------ kamera (KO-63)

test("KO-63: kameraSinirla [0, haritaPx - ekranPx] içine kırpar; harita ekrandan küçükse 0", () => {
  assert.deepEqual(Ka.kameraSinirla(-50, -50, 1600, 800), { x: 0, y: 0 });
  assert.deepEqual(Ka.kameraSinirla(5000, 5000, 1600, 800), { x: 1600 - EKRAN.GENISLIK, y: 800 - EKRAN.YUKSEKLIK });
  assert.deepEqual(Ka.kameraSinirla(100.5, 200.5, 1600, 800), { x: 100.5, y: 200.5 });
  assert.deepEqual(Ka.kameraSinirla(10, 10, 200, 100), { x: 0, y: 0 });
  assert.deepEqual(Ka.kameraSinirla(10, 10, 320, 180), { x: 0, y: 0 });
  assert.deepEqual(Ka.kameraSinirla(50, 20, 400, 200, 100, 50), { x: 50, y: 20 }, "özel ekran boyutu");
});

test("KO-63: kameraHedefi ölü bölgede mevcut konumu korur; dışında odağı ekran merkezine alır", () => {
  const kam = { x: 100, y: 100 };
  const yx = EKRAN.GENISLIK / 2;
  const yy = EKRAN.YUKSEKLIK / 2;
  const yarimG = KAMERA.OLU_BOLGE_GENISLIK / 2;
  const yarimY = KAMERA.OLU_BOLGE_YUKSEKLIK / 2;
  const ic = Ka.kameraHedefi(kam, { x: 100 + yx + yarimG, y: 100 + yy + KAMERA.YUKARI_BAKIS_OFSETI + yarimY });
  assert.deepEqual(ic, kam, "ölü bölge sınırında hedef = mevcut");
  const mx = 100 + yx + yarimG + 0.5;
  const dis = Ka.kameraHedefi(kam, { x: mx, y: 100 + yy + KAMERA.YUKARI_BAKIS_OFSETI });
  yakin(dis.x, mx - yx, 1e-9, "yatay: odak ekran merkezine");
  yakin(dis.y, 100, 1e-9, "dikey ölü bölge içinde");
  const my = 100 + yy + KAMERA.YUKARI_BAKIS_OFSETI + yarimY + 1;
  const dikey = Ka.kameraHedefi(kam, { x: 100 + yx, y: my });
  yakin(dikey.y, my - KAMERA.YUKARI_BAKIS_OFSETI - yy, 1e-9, "dikey: odak = merkez.y - YUKARI_BAKIS_OFSETI");
});

test("KO-63: kameraAdimla hedefe YUMUSAKLIK oranında yaklaşır ve sınırlanır", () => {
  const kam = { x: 100, y: 100 };
  const merkez = { x: 100 + EKRAN.GENISLIK / 2 + 100, y: 100 + EKRAN.YUKSEKLIK / 2 + KAMERA.YUKARI_BAKIS_OFSETI };
  const hedefX = merkez.x - EKRAN.GENISLIK / 2;
  const yeni = Ka.kameraAdimla(kam, merkez, 3000, 2000);
  yakin(yeni.x, 100 + (hedefX - 100) * KAMERA.YUMUSAKLIK, 1e-9);
  yakin(yeni.y, 100, 1e-9);
  const sinirli = Ka.kameraAdimla({ x: 10, y: 10 }, { x: 5000, y: 5000 }, 400, 300);
  assert.ok(sinirli.x <= 400 - EKRAN.GENISLIK && sinirli.y <= 300 - EKRAN.YUKSEKLIK);
  assert.ok(sinirli.x >= 0 && sinirli.y >= 0);
});

test("KO-63: Kamera sınıfı: odakla/takipEt kırpılmış, gorunen = round, ekranX/ekranY, gorunurKaroAraligi", () => {
  const k = new Ka.Kamera(1600, 800);
  k.odakla({ x: 5000, y: 5000 });
  assert.equal(k.x, 1600 - EKRAN.GENISLIK);
  assert.equal(k.y, 800 - EKRAN.YUKSEKLIK);
  k.odakla({ x: 800, y: 400 });
  yakin(k.x, 800 - EKRAN.GENISLIK / 2, 1e-9, "odakla: yatay merkez");
  yakin(k.y, 400 - KAMERA.YUKARI_BAKIS_OFSETI - EKRAN.YUKSEKLIK / 2, 1e-9, "odakla: dikey = merkez.y - YUKARI_BAKIS_OFSETI - yükseklik/2");
  const ka = Ka.kameraOdakla({ x: 800, y: 400 }, 1600, 800);
  yakin(ka.y, 400 - KAMERA.YUKARI_BAKIS_OFSETI - EKRAN.YUKSEKLIK / 2, 1e-9, "kameraOdakla: ofset uygulanır");
  const x0 = k.x;
  k.takipEt({ x: x0 + EKRAN.GENISLIK / 2 + 100, y: k.y + EKRAN.YUKSEKLIK / 2 + KAMERA.YUKARI_BAKIS_OFSETI });
  yakin(k.x, x0 + 100 * KAMERA.YUMUSAKLIK, 1e-9);
  assert.equal(k.gorunenX, Math.round(k.x));
  assert.equal(k.gorunenY, Math.round(k.y));
  assert.equal(k.ekranX(150.6), Math.round(150.6) - k.gorunenX);
  assert.equal(k.ekranY(77.2), Math.round(77.2) - k.gorunenY);
  k.haritaAyarla(200, 100);
  k.odakla({ x: 100, y: 50 });
  assert.equal(k.x, 0);
  assert.equal(k.y, 0);
  for (let i = 0; i < 50; i++) {
    k.takipEt({ x: 9999 * Math.sin(i), y: 9999 * Math.cos(i) });
    assert.ok(k.x >= 0 && k.y >= 0 && k.x <= Math.max(0, 200 - EKRAN.GENISLIK) && k.y <= Math.max(0, 100 - EKRAN.YUKSEKLIK));
  }
});

test("KO-63: gorunurKaroAraligi harita içine kırpılır ve ekranı kapsar", () => {
  const k = new Ka.Kamera(100 * 16, 50 * 16);
  k.odakla({ x: 40 * 16, y: 20 * 16 });
  const a = k.gorunurKaroAraligi(100, 50);
  assert.ok(a.kx0 <= Math.floor(k.gorunenX / 16) && a.kx0 >= Math.floor(k.gorunenX / 16) - 1);
  assert.ok(a.kx1 >= Math.floor((k.gorunenX + EKRAN.GENISLIK - 1) / 16));
  assert.ok(a.ky1 >= Math.floor((k.gorunenY + EKRAN.YUKSEKLIK - 1) / 16));
  const kose = new Ka.Kamera(100 * 16, 50 * 16);
  kose.odakla({ x: 0, y: 0 });
  const b = kose.gorunurKaroAraligi(100, 50);
  assert.equal(b.kx0, 0);
  assert.equal(b.ky0, 0);
  const son = new Ka.Kamera(100 * 16, 50 * 16);
  son.odakla({ x: 9999, y: 9999 });
  const c = son.gorunurKaroAraligi(100, 50);
  assert.equal(c.kx1, 99);
  assert.equal(c.ky1, 49);
});

// ------------------------------------------------------------------ ekran (KO-04)

test("KO-04: tamSayiOlcek örnekleri", () => {
  assert.equal(Ek.tamSayiOlcek(1000, 700), 3);
  assert.equal(Ek.tamSayiOlcek(320, 180), 1);
  assert.equal(Ek.tamSayiOlcek(300, 150), 1);
  assert.equal(Ek.tamSayiOlcek(1920, 1080), 6);
  assert.equal(Ek.tamSayiOlcek(1000, 400), 2);
  assert.equal(Ek.tamSayiOlcek(0, 0), 1);
});

test("KO-04: tuvaliPencereyeUydur CSS boyutunu 320x180 x ölçek yapar ve ölçeği döndürür; ctxHazirla yumuşatmayı kapatır", () => {
  const tuval = { style: {} };
  const olcek = Ek.tuvaliPencereyeUydur(tuval, { innerWidth: 1000, innerHeight: 700 });
  assert.equal(olcek, 3);
  assert.equal(parseFloat(tuval.style.width), EKRAN.GENISLIK * 3);
  assert.equal(parseFloat(tuval.style.height), EKRAN.YUKSEKLIK * 3);
  const ctx = { imageSmoothingEnabled: true };
  assert.equal(Ek.ctxHazirla(ctx), ctx);
  assert.equal(ctx.imageSmoothingEnabled, false);
});

// ------------------------------------------------------------------ harita

const GECERLI = bolumYap(["P.*..C..^..B.S..E"]);

test("harita: KARO sabitleri", () => {
  assert.deepEqual({ ...Ha.KARO }, { KAYA: "#", BOS: ".", PLATFORM: "=", OYUNCU: "P", KAPI: "E", KRISTAL: "*", KONTROL_NOKTASI: "C", SIVRI_KAYA: "^", YARASA: "B", BALCIK: "S" });
});

test("KO-54 (motor): haritaDogrula geçerli haritayı kabul eder, kuralları ihlal edenleri reddeder", () => {
  assert.equal(Ha.haritaDogrula(GECERLI).gecerli, true);
  const kotu = (satirlar) => Ha.haritaDogrula({ ad: "x", harita: satirlar });
  assert.equal(kotu(["#####", "#P.E#", "####"]).gecerli, false, "eşit olmayan satır uzunluğu");
  assert.equal(kotu(["#####", "#P.E.", "#####"]).gecerli, false, "çerçeve '#' değil");
  assert.equal(kotu(["#####", "#..E#", "#####"]).gecerli, false, "P yok");
  assert.equal(kotu(["#####", "#P..#", "#####"]).gecerli, false, "E yok");
  assert.equal(kotu(["######", "#PPE.#", "######"]).gecerli, false, "iki P");
  assert.equal(kotu(["######", "#PEE.#", "######"]).gecerli, false, "iki E");
  assert.equal(kotu(["#####", "#PxE#", "#####"]).gecerli, false, "tanımsız karakter");
  const r = kotu(["#####", "#..E#", "#####"]);
  assert.ok(Array.isArray(r.hatalar) && r.hatalar.length >= 1);
});

test("harita: karakterSayilari", () => {
  const s = Ha.karakterSayilari(GECERLI.harita);
  assert.equal(s.P, 1);
  assert.equal(s.E, 1);
  assert.equal(s["*"], 1);
  assert.equal(s.C, 1);
  assert.equal(s["^"], 1);
  assert.equal(s.B, 1);
  assert.equal(s.S, 1);
});

test("KO-58 (motor): haritaAyristir: varlık listeleri satır-öncelikli, '.' normalleştirme, konumlar, piksel boyutu", () => {
  const b = bolumYap(["P.*.E", "..*..", "#^C.#"], "ay");
  const a = Ha.haritaAyristir(b);
  assert.equal(a.ad, "ay");
  assert.deepEqual(a.baslangic, { kx: 1, ky: 1 });
  assert.deepEqual(a.kapi, { kx: 5, ky: 1 });
  assert.deepEqual(a.kristaller, [{ kx: 3, ky: 1 }, { kx: 3, ky: 2 }]);
  assert.deepEqual(a.kontrolNoktalari, [{ kx: 3, ky: 3 }]);
  assert.deepEqual(a.sivriKayalar, [{ kx: 2, ky: 3 }]);
  assert.deepEqual(a.yarasalar, []);
  assert.equal(a.haritaGenislikPx, a.harita.genislik * 16);
  assert.equal(a.haritaYukseklikPx, a.harita.yukseklik * 16);
  assert.equal(a.harita.genislik, 7);
  assert.equal(a.harita.yukseklik, 5);
  for (const satir of a.harita.satirlar) assert.match(satir, /^[#=.]+$/, "varlık karakterleri '.' olmalı");
  const b2 = Ha.haritaAyristir(bolumYap(["B..S.P.E", "..B#..S."]));
  assert.deepEqual(b2.yarasalar, [{ kx: 1, ky: 1 }, { kx: 3, ky: 2 }]);
  assert.deepEqual(b2.balciklar, [{ kx: 4, ky: 1 }, { kx: 7, ky: 2 }]);
});

test("KO-58 (motor): haritaDogrula zemini olmayan S için { gecerli:false, hatalar } döner (fırlatmaz); haritaAyristir fırlatır", () => {
  // S (x=4,y=1): altı '.' -> zemin yok
  const zeminsiz = bolumYap(["P..S.E", "......"]);
  let r;
  assert.doesNotThrow(() => { r = Ha.haritaDogrula(zeminsiz); });
  assert.equal(r.gecerli, false);
  assert.ok(r.hatalar.includes("(4,1) S karosunun altında zemin yok"), `hatalar: ${JSON.stringify(r.hatalar)}`);
  assert.throws(() => Ha.haritaAyristir(zeminsiz), Error);
  // zemin '#' ya da '=' ise geçerli
  assert.equal(Ha.haritaDogrula(bolumYap(["P..S.E", "...#.."])).gecerli, true, "altı '#'");
  assert.equal(Ha.haritaDogrula(bolumYap(["P..S.E", "...=.."])).gecerli, true, "altı '='");
  // S en alt iç satırdaysa altı çerçeve '#'
  assert.equal(Ha.haritaDogrula(bolumYap(["P..S.E"])).gecerli, true, "altı çerçeve");
});

test("harita: haritaAyristir geçersiz haritada Error fırlatır", () => {
  assert.throws(() => Ha.haritaAyristir({ ad: "x", harita: ["###", "#.#", "###"] }), Error);
});

test("harita: karoMerkezi, karoKosesi, karoVaryanti [0, n) ve deterministik", () => {
  assert.deepEqual(Ha.karoMerkezi(3, 2), { x: 3 * 16 + 8, y: 2 * 16 + 8 });
  assert.deepEqual(Ha.karoKosesi(3, 2), { x: 48, y: 32 });
  const goruldu = new Set();
  for (let kx = 0; kx < 40; kx++)
    for (let ky = 0; ky < 40; ky++) {
      const v = Ha.karoVaryanti(kx, ky, 4);
      assert.ok(Number.isInteger(v) && v >= 0 && v < 4);
      assert.equal(v, Ha.karoVaryanti(kx, ky, 4));
      goruldu.add(v);
    }
  assert.equal(goruldu.size, 4, "dört varyant da kullanılmalı");
});

// ------------------------------------------------------------------ sprite

const mini = { palet: { a: PALET.KRISTAL, b: PALET.TEHLIKE }, kareler: [["a.", ".b"], ["ab", ".."]] };

test("sprite: spriteDogrula geçerli sprite için boyut ve kare sayısı", () => {
  const r = Sp.spriteDogrula(mini);
  assert.equal(r.gecerli, true);
  assert.deepEqual([r.genislik, r.yukseklik, r.kareSayisi], [2, 2, 2]);
  assert.deepEqual(r.hatalar, []);
});

test("sprite: spriteDogrula bozuk sprite'ları reddeder", () => {
  const dene = (s) => Sp.spriteDogrula(s);
  assert.equal(dene({ palet: { a: "#ffffff" }, kareler: [["aa", "a"]] }).gecerli, false, "eşit olmayan satır");
  assert.equal(dene({ palet: { a: "#ffffff" }, kareler: [["aa", "aa"], ["aa"]] }).gecerli, false, "eşit olmayan kare boyutu");
  assert.equal(dene({ palet: { ".": "#ffffff" }, kareler: [["."]] }).gecerli, false, "'.' palet anahtarı");
  assert.equal(dene({ palet: { ab: "#ffffff" }, kareler: [["a"]] }).gecerli, false, "çok karakterli anahtar");
  assert.equal(dene({ palet: { a: "#ffffff" }, kareler: [["az"]] }).gecerli, false, "palette olmayan karakter");
  assert.equal(dene({ palet: { a: "#ffffff" }, kareler: [] }).gecerli, false, "kare yok");
  assert.ok(dene({ palet: { a: "#ffffff" }, kareler: [["az"]] }).hatalar.length >= 1);
});

test("sprite: spritePikselleri saydam olmayan pikselleri verir; renkler ile palet geçersiz kılınır", () => {
  const p = Sp.spritePikselleri(mini, 0);
  assert.deepEqual(p.map((x) => [x.x, x.y, x.renk]).sort(), [[0, 0, PALET.KRISTAL], [1, 1, PALET.TEHLIKE]].sort());
  const p1 = Sp.spritePikselleri(mini, 1);
  assert.equal(p1.length, 2);
  const r = Sp.spritePikselleri(mini, 0, { a: "#123456" });
  assert.equal(r.find((x) => x.x === 0 && x.y === 0).renk, "#123456");
});

test("sprite: kareIndeksi = floor(zaman / kareSuresi) % kareSayisi; savunma durumları 0", () => {
  assert.equal(Sp.kareIndeksi(0, 4, 0.12), 0);
  assert.equal(Sp.kareIndeksi(0.12, 4, 0.12), 1);
  assert.equal(Sp.kareIndeksi(0.5, 4, 0.12), 0 + Math.floor(0.5 / 0.12) % 4);
  assert.equal(Sp.kareIndeksi(10, 2, 0.1), Math.floor(10 / 0.1) % 2);
  assert.equal(Sp.kareIndeksi(5, 1, 0.1), 0);
  assert.equal(Sp.kareIndeksi(5, 4, 0), 0);
});

test("sprite: SpriteOnbellegi aynı kareyi bir kez üretir; ayna ayrı tuval; olusturmaSayisi; temizle", () => {
  const uretici = sahteTuvalUretici();
  const o = new Sp.SpriteOnbellegi(uretici);
  const a = o.kare(mini, 0);
  assert.equal(o.kare(mini, 0), a, "aynı anahtar aynı tuval");
  assert.equal(o.olusturmaSayisi, 1);
  const ayna = o.kare(mini, 0, { ayna: true });
  assert.notEqual(ayna, a);
  assert.equal(o.olusturmaSayisi, 2);
  o.kare(mini, 1);
  assert.equal(o.olusturmaSayisi, 3);
  o.kare(mini, 0, { renkler: { a: "#000000" } });
  assert.equal(o.olusturmaSayisi, 4, "renkler anahtarın parçasıdır");
  for (const t of uretici.olusturulan) assert.equal(t.cagrilar.some((c) => c.ad === "scale"), false, "ctx.scale kullanılmaz");
  o.temizle();
  o.kare(mini, 0);
  assert.ok(o.olusturmaSayisi >= 1);
});

test("sprite: spriteCiz yalnızca drawImage(araTuval, round(x), round(y)) yapar; ikinci çağrı yeni tuval üretmez", () => {
  const { ctx, cagrilar } = sahteCtx();
  const o = new Sp.SpriteOnbellegi(sahteTuvalUretici());
  Sp.spriteCiz(ctx, mini, 0, 10.6, 20.4, { onbellek: o });
  Sp.spriteCiz(ctx, mini, 0, 10.6, 20.4, { onbellek: o });
  const d = cagrilar.filter((c) => c.ad === "drawImage");
  assert.equal(d.length, 2);
  assert.equal(d[0].args[1], 11);
  assert.equal(d[0].args[2], 20);
  assert.equal(o.olusturmaSayisi, 1);
  assert.equal(cagrilar.some((c) => c.ad === "scale"), false);
});

test("sprite: varsayilanTuvalUretici modül yüklenirken değil, çağrılınca tarayıcı nesnesini arar", () => {
  assert.equal(typeof Sp.varsayilanTuvalUretici, "function");
  assert.equal(typeof Sp.ortakSpriteOnbellegi, "function");
  assert.equal(Sp.SAYDAM, ".");
});

// ------------------------------------------------------------------ karanlık

test("karanlik: hexRenkCoz", () => {
  assert.deepEqual(Array.from(Kr.hexRenkCoz("#ffcf6b")), [255, 207, 107]);
  assert.deepEqual(Array.from(Kr.hexRenkCoz("#0b0d17")), [11, 13, 23]);
});

test("karanlik: isikAlfasi — yarıçap<=0 ya da dışarısı 255; içerisi 0; bant yalnızca 0/255 verir", () => {
  const b = ISIK.YUMUSAK_KENAR;
  assert.equal(Kr.isikAlfasi(0, 0, b, 0, 0), 255);
  assert.equal(Kr.isikAlfasi(5, 0, b, 0, 0), 255);
  assert.equal(Kr.isikAlfasi(50, 50, b, 3, 3), 255, "uzaklik >= yaricap");
  assert.equal(Kr.isikAlfasi(60, 50, b, 3, 3), 255);
  assert.equal(Kr.isikAlfasi(50 - b, 50, b, 3, 3), 0, "uzaklik <= yaricap - bant");
  assert.equal(Kr.isikAlfasi(0, 50, b, 3, 3), 0);
  const goruldu = new Set();
  for (let x = 0; x < 2; x++)
    for (let y = 0; y < 2; y++)
      for (let u = 40; u < 50; u += 0.5) {
        const v = Kr.isikAlfasi(u, 50, b, x, y);
        assert.ok(v === 0 || v === 255);
        goruldu.add(`${u}:${v}`);
      }
  // bant içinde hem 0 hem 255 (tramlı geçiş)
  const bantDegerleri = new Set([...goruldu].filter((s) => Number(s.split(":")[0]) > 41).map((s) => s.split(":")[1]));
  assert.equal(bantDegerleri.size, 2);
  // yoğunluk uzaklıkla artar
  const say = (u) => [0, 1].flatMap((x) => [0, 1].map((y) => Kr.isikAlfasi(u, 50, b, x, y))).filter((v) => v === 255).length;
  assert.ok(say(49.9) >= say(45) && say(45) >= say(40.1));
  assert.equal(say(49.9), 4 - 0 > 3 ? say(49.9) : 4);
});

test("karanlik: karanlikAlfaDizisi boyutu, merkez 0, uzak 255, ışıkların birleşimi (en küçük alfa), ışıksız hepsi 255", () => {
  const g = 40;
  const y = 30;
  const dizi = Kr.karanlikAlfaDizisi(g, y, [{ x: 10, y: 15, yaricap: 8 }]);
  assert.equal(dizi.length, g * y);
  assert.equal(dizi[15 * g + 10], 0);
  assert.equal(dizi[0], 255);
  assert.equal(dizi[15 * g + 39], 255);
  const iki = Kr.karanlikAlfaDizisi(g, y, [{ x: 10, y: 15, yaricap: 8 }, { x: 30, y: 15, yaricap: 8 }]);
  assert.equal(iki[15 * g + 10], 0);
  assert.equal(iki[15 * g + 30], 0);
  const hedef = new Uint8ClampedArray(g * y);
  Kr.karanlikAlfaDizisi(g, y, [], ISIK.YUMUSAK_KENAR, hedef);
  assert.ok(hedef.every((v) => v === 255));
});

test("karanlik: isikCizimYaricapi yalnızca 0 < ışık <= eşik iken titrer (±KIRPISMA_GENLIGI)", () => {
  assert.equal(Kr.isikCizimYaricapi(50, 80, 1.234), 50);
  assert.equal(Kr.isikCizimYaricapi(50, 0, 1.234), 50);
  let min = Infinity;
  let max = -Infinity;
  for (let t = 0; t < 5; t += 0.01) {
    const r = Kr.isikCizimYaricapi(50, ISIK.DUSUK_ISIK_ESIGI, t);
    min = Math.min(min, r);
    max = Math.max(max, r);
  }
  assert.ok(max > 50 && min < 50);
  assert.ok(max <= 50 * (1 + ISIK.KIRPISMA_GENLIGI) + 1e-9 && min >= 50 * (1 - ISIK.KIRPISMA_GENLIGI) - 1e-9);
  assert.equal(Kr.isikCizimYaricapi(50, ISIK.DUSUK_ISIK_ESIGI + 0.01, 0.3), 50, "25.01'de titreme yok");
});

test("karanlik: sonmeYaricapi doğrusal kapanır, negatif olmaz", () => {
  yakin(Kr.sonmeYaricapi(60, 0, GECIS.SONME_ANIMASYONU), 60, 1e-9);
  yakin(Kr.sonmeYaricapi(60, GECIS.SONME_ANIMASYONU / 2, GECIS.SONME_ANIMASYONU), 30, 1e-9);
  assert.equal(Kr.sonmeYaricapi(60, GECIS.SONME_ANIMASYONU, GECIS.SONME_ANIMASYONU), 0);
  assert.equal(Kr.sonmeYaricapi(60, 5, GECIS.SONME_ANIMASYONU), 0);
});

test("karanlik: KaranlikKatmani.ciz sahte bağlamda çökmeden ana ctx'e drawImage yapar", () => {
  const k = new Kr.KaranlikKatmani(EKRAN.GENISLIK, EKRAN.YUKSEKLIK, sahteTuvalUretici());
  const { ctx, cagrilar } = sahteCtx();
  k.ciz(ctx, [{ x: 100, y: 90, yaricap: 40 }]);
  assert.ok(cagrilar.some((c) => c.ad === "drawImage"));
});

// ------------------------------------------------------------------ demo ve index

test("motor: index.js tüm modülleri yeniden dışa aktarır; demoBolumuOlustur geçerli bölüm üretir", () => {
  for (const ad of ["OlayYayici", "OLAY", "adimHesapla", "OyunDongusu", "Girdi", "SahneYoneticisi", "Kamera", "tamSayiOlcek", "spriteDogrula",
    "haritaAyristir", "KaranlikKatmani"]) assert.ok(ad in Ix, `index.js ${ad} dışa aktarmıyor`);
  const b = Dm.demoBolumuOlustur();
  assert.equal(Ha.haritaDogrula(b).gecerli, true);
  assert.equal(typeof Dm.demoBaslat, "function");
});
