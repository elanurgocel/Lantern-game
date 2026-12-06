// tests/arayuz.test.js — src/ui/: KO-51 (bicim), KO-52 (kayit), KO-62 (hud), yazı ve ekranlar (çökmeme + metin içeriği)
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, sahteDepo, hataliDepo, sahteCtx, sahteTuvalUretici, yakin } from "./yardimci/ortak.js";
import { KAYIT, HUD, ISIK } from "../src/ayarlar.js";

const B = await yukle("src/ui/bicim.js");
const Ky = await yukle("src/ui/kayit.js");
const Hu = await yukle("src/ui/hud.js");
const Ya = await yukle("src/ui/yazi.js");
const Ek = await yukle("src/ui/ekranlar.js");
const Ye = await yukle("src/ui/yerlesim.js");
const Sp = await yukle("src/engine/sprite.js");

const secenek = () => ({ onbellek: new Sp.SpriteOnbellegi(sahteTuvalUretici()) });

// ---------------------------------------------------------------- KO-51

test("KO-51: sureBicimle: 83.57 -> 1:23.5; 5 -> 0:05.0; 0 -> 0:00.0; 600.04 -> 10:00.0", () => {
  assert.equal(B.sureBicimle(83.57), "1:23.5");
  assert.equal(B.sureBicimle(5), "0:05.0");
  assert.equal(B.sureBicimle(0), "0:00.0");
  assert.equal(B.sureBicimle(600.04), "10:00.0");
});

test("KO-51: sureBicimle kesilir (yuvarlanmaz) ve dakika/saniye sınırları doğru", () => {
  assert.equal(B.sureBicimle(59.99), "0:59.9");
  assert.equal(B.sureBicimle(60), "1:00.0");
  assert.equal(B.sureBicimle(3599.99), "59:59.9");
  assert.equal(B.sureBicimle(0.09), "0:00.0");
  assert.equal(B.sureBicimle(0.1), "0:00.1");
  assert.equal(KAYIT.SURE_ONDALIK, 1);
});

// ---------------------------------------------------------------- KO-52 kayıt

test("KO-52: enIyiSureOku: geçerli kayıt sayı döner; yok/bozuk/negatif/sayı olmayan -> null", () => {
  const oku = (v) => Ky.enIyiSureOku(v === undefined ? sahteDepo() : sahteDepo({ [KAYIT.ANAHTAR]: v }));
  assert.equal(oku("83.5"), 83.5);
  assert.equal(oku(undefined), null);
  for (const bozuk of ["abc", "-3", "", "NaN", "Infinity", " "]) assert.equal(oku(bozuk), null, JSON.stringify(bozuk));
});

test("KO-52: enIyiSureOku: depo hata verirse null (çökmez)", () => {
  assert.equal(Ky.enIyiSureOku(hataliDepo()), null);
});

test("KO-52: enIyiSureYaz KAYIT.ANAHTAR altına saniyeyi metin olarak yazar; hata/erişim yok -> false, çökmez", () => {
  const d = sahteDepo();
  assert.equal(Ky.enIyiSureYaz(83.5, d), true);
  assert.deepEqual(d.yazilanlar, [[KAYIT.ANAHTAR, "83.5"]]);
  assert.equal(Number(d.veri.get(KAYIT.ANAHTAR)), 83.5);
  assert.equal(Ky.enIyiSureYaz(10, hataliDepo()), false);
});

test("KO-52: depo verilmezse ve localStorage yoksa (Node) okuma null, yazma false", { skip: typeof globalThis.localStorage !== "undefined" }, () => {
  assert.equal(Ky.enIyiSureOku(), null);
  assert.equal(Ky.enIyiSureYaz(10), false);
});

test("KO-52: yeniRekorMu: kayıt yok -> true; küçükse true; eşit/büyükse false", () => {
  assert.equal(Ky.yeniRekorMu(50, null), true);
  assert.equal(Ky.yeniRekorMu(50, 60), true);
  assert.equal(Ky.yeniRekorMu(60, 60), false);
  assert.equal(Ky.yeniRekorMu(70, 60), false);
});

// ---------------------------------------------------------------- KO-62 HUD

test("KO-62: isikCubuguGenisligi = round(ışık / 100 x 64): 50 -> 32; 100 -> 64; 0 -> 0", () => {
  assert.equal(Hu.isikCubuguGenisligi(50), 32);
  assert.equal(Hu.isikCubuguGenisligi(100), HUD.ISIK_CUBUGU_GENISLIK);
  assert.equal(Hu.isikCubuguGenisligi(0), 0);
  for (const isik of [1, 12.5, 33, 66.6, 97.5, 99.2]) assert.equal(Hu.isikCubuguGenisligi(isik), Math.round((isik / ISIK.MAKS) * HUD.ISIK_CUBUGU_GENISLIK), `ışık ${isik}`);
});

test("KO-62: kalpSayisi can değerine eşit (negatif 0); kristalMetni 'N/gerekli'", () => {
  for (const can of [0, 1, 2, 3]) assert.equal(Hu.kalpSayisi(can), can);
  assert.equal(Hu.kalpSayisi(-1), 0);
  assert.equal(Hu.kristalMetni(2, 3), "2/3");
  assert.equal(Hu.kristalMetni(0, 5), "0/5");
});

test("KO-62: cubukGorunurMu: ışık > eşik iken hep görünür; <= eşikte HUD.CUBUK_YANIP_SONME_ARALIGI ile yanıp söner", () => {
  for (const t of [0, 0.1, 0.3, 0.6, 5.5]) assert.equal(Hu.cubukGorunurMu(ISIK.DUSUK_ISIK_ESIGI + 0.01, t), true);
  const a = HUD.CUBUK_YANIP_SONME_ARALIGI;
  assert.equal(Hu.cubukGorunurMu(25, a * 0.5), true, "çift aralık");
  assert.equal(Hu.cubukGorunurMu(25, a * 1.5), false, "tek aralık");
  assert.equal(Hu.cubukGorunurMu(25, a * 2.5), true);
  assert.equal(Hu.cubukGorunurMu(10, a * 3.5), false);
});

test("KO-62: hudVerisiOlustur(dunya) alanları; mesaj null/metin", () => {
  const dunya = { isik: 50, can: 2, kristalSayisi: 1, gerekliKristal: 3, kapi: { acik: false }, adim: 600, mesaj: { metin: "Merhaba", kalanAdim: 10 } };
  const v = Hu.hudVerisiOlustur(dunya);
  assert.equal(v.isik, 50);
  assert.equal(v.can, 2);
  assert.equal(v.kristal, 1);
  assert.equal(v.gerekli, 3);
  assert.equal(v.kapiAcik, false);
  yakin(v.sureSaniye, 10, 1e-9);
  assert.equal(v.mesaj, "Merhaba");
  assert.equal(Hu.hudVerisiOlustur({ ...dunya, mesaj: null }).mesaj, null);
  assert.equal(Hu.hudVerisiOlustur({ ...dunya, kapi: { acik: true } }).kapiAcik, true);
});

test("hudCiz: sahte bağlamda çökmeden çizer; öğe yerleşimi taşma/çakışma sorunu içermez", () => {
  for (const hud of [
    { isik: 100, can: 3, kristal: 0, gerekli: 3, kapiAcik: false, sureSaniye: 0, mesaj: null },
    { isik: 20, can: 1, kristal: 3, gerekli: 3, kapiAcik: true, sureSaniye: 754.3, mesaj: "Kapı kapalı: 2 kristal daha" },
    { isik: 0, can: 0, kristal: 12, gerekli: 12, kapiAcik: true, sureSaniye: 3599.9, mesaj: "Kontrol noktası!" },
  ]) {
    const { ctx, cagrilar } = sahteCtx();
    assert.doesNotThrow(() => Hu.hudCiz(ctx, hud, secenek()));
    assert.ok(cagrilar.length > 0, "hiçbir şey çizilmedi");
    assert.deepEqual(Ye.yerlesimSorunlari(Hu.hudOgeleri(hud)), []);
  }
});

// ---------------------------------------------------------------- yazı

test("yazi: yaziGenisligi pozitif; ölçekle orantılı; boş metin 0; uzun metin daha geniş", () => {
  const w = Ya.yaziGenisligi("Fener");
  assert.ok(w > 0);
  assert.equal(Ya.yaziGenisligi("Fener", 2), w * 2);
  assert.equal(Ya.yaziGenisligi(""), 0);
  assert.ok(Ya.yaziGenisligi("Fener Karanlık") > w);
  assert.ok(Ya.YAZI_YUKSEKLIGI > 0);
});

test("yazi: Türkçe karakterler (ç ğ ı i ö ş ü Ç Ğ I İ Ö Ş Ü) çizilir; bilinmeyen karakter hata fırlatmaz", () => {
  const { ctx, cagrilar } = sahteCtx();
  const turkce = "çğıiöşü ÇĞIİÖŞÜ";
  assert.doesNotThrow(() => Ya.yaziCiz(ctx, turkce, 10, 10));
  assert.ok(cagrilar.length > 0);
  for (const c of [..."çğıöşüÇĞİÖŞÜ"]) assert.ok(Ya.yaziGenisligi(c) > 0, `"${c}" genişliği 0`);
  assert.doesNotThrow(() => Ya.yaziCiz(sahteCtx().ctx, "☃ \u{1F600} \u0000", 0, 0));
  assert.ok(Ya.yaziGenisligi("☃") > 0, "bilinmeyen karakter '?' kutusu çizer (genişlik > 0)");
});

test("yazi: hiza (sol/orta/sag) ve olcek seçenekleri çökmeden çalışır", () => {
  for (const hiza of ["sol", "orta", "sag"]) assert.doesNotThrow(() => Ya.yaziCiz(sahteCtx().ctx, "Merhaba", 160, 90, { hiza, olcek: 2, renk: "#f2f2f2" }));
});

// ---------------------------------------------------------------- ekranlar

const EKRAN_VERILERI = {
  baslik: { enIyiSure: null, zaman: 0 },
  duraklatma: {},
  olum: { sebep: "isik", onayHazir: false, zaman: 0 },
  bolumSonu: { bolumAdi: "İlk Kıvılcım", sure: 83.57, kristal: 5, toplamKristal: 8, olum: 2, onayHazir: true },
  oyunSonu: { toplamSure: 754.3, toplamOlum: 4, enIyiSure: 700, yeniRekor: false, onayHazir: true },
};
const metinler = (ogeler) => JSON.stringify(ogeler);

test("ekranlar: baslikCiz, duraklatmaCiz, olumCiz, bolumSonuCiz, oyunSonuCiz, kararmaCiz sahte bağlamda çökmeden çizer", () => {
  const cizimler = {
    baslikCiz: (c) => Ek.baslikCiz(c, EKRAN_VERILERI.baslik, secenek()),
    duraklatmaCiz: (c) => Ek.duraklatmaCiz(c, undefined, secenek()),
    olumCiz: (c) => Ek.olumCiz(c, EKRAN_VERILERI.olum, secenek()),
    bolumSonuCiz: (c) => Ek.bolumSonuCiz(c, EKRAN_VERILERI.bolumSonu, secenek()),
    oyunSonuCiz: (c) => Ek.oyunSonuCiz(c, EKRAN_VERILERI.oyunSonu, secenek()),
    kararmaCiz: (c) => Ek.kararmaCiz(c, 0.5),
  };
  for (const [ad, f] of Object.entries(cizimler)) {
    const { ctx, cagrilar } = sahteCtx();
    assert.doesNotThrow(() => f(ctx), ad);
    assert.ok(cagrilar.length > 0, `${ad}: hiçbir şey çizmedi`);
  }
});

test("ekranlar: her ekranın öğe yerleşimi ekran dışına taşmaz ve yazılar çakışmaz (yerlesimSorunlari boş)", () => {
  for (const [ad, v] of Object.entries(EKRAN_VERILERI)) {
    const ogeler = Ek.EKRAN_OGELERI[ad](v);
    assert.ok(Array.isArray(ogeler) && ogeler.length > 0, ad);
    assert.deepEqual(Ye.yerlesimSorunlari(ogeler), [], `${ad}: yerleşim sorunu`);
  }
});

test("ekranlar: başlık metinleri: oyun adı, 'Başlamak için Enter', en iyi süre (yoksa '—')", () => {
  const yok = metinler(Ek.baslikOgeleri({ enIyiSure: null, zaman: 0 }));
  assert.ok(yok.includes("Fener: Karanlık Mağara"));
  assert.ok(yok.includes("Başlamak için Enter"));
  assert.ok(yok.includes("—"));
  const var_ = metinler(Ek.baslikOgeleri({ enIyiSure: 83.57, zaman: 0 }));
  assert.ok(var_.includes("1:23.5"), "en iyi süre biçimlenmiş yazılmalı");
});

test("ekranlar: ölüm ekranı: 'Fener söndü' ve sebep ('ışık bitti' / 'can bitti')", () => {
  const isik = metinler(Ek.olumOgeleri({ sebep: "isik", onayHazir: true, zaman: 0 }));
  const can = metinler(Ek.olumOgeleri({ sebep: "can", onayHazir: true, zaman: 0 }));
  assert.ok(isik.includes("Fener söndü") && isik.includes("ışık bitti"));
  assert.ok(can.includes("Fener söndü") && can.includes("can bitti"));
  assert.ok(!can.includes("ışık bitti"));
});

test("ekranlar: duraklatma ekranı metni; bölüm sonu: ad, süre, kristal/toplam, ölüm", () => {
  assert.ok(metinler(Ek.duraklatmaOgeleri({})).includes("Duraklatıldı"));
  const m = metinler(Ek.bolumSonuOgeleri(EKRAN_VERILERI.bolumSonu));
  assert.ok(m.includes("İlk Kıvılcım"));
  assert.ok(m.includes("1:23.5"));
  assert.ok(m.includes("5/8"));
  assert.ok(m.includes("2"));
});

test("ekranlar: oyun sonu: 'Yeni rekor!' yalnızca yeniRekor iken; toplam süre ve en iyi süre görünür", () => {
  const rekorlu = metinler(Ek.oyunSonuOgeleri({ ...EKRAN_VERILERI.oyunSonu, yeniRekor: true }));
  const rekorsuz = metinler(Ek.oyunSonuOgeleri({ ...EKRAN_VERILERI.oyunSonu, yeniRekor: false }));
  assert.ok(rekorlu.includes("Yeni rekor!"));
  assert.ok(!rekorsuz.includes("Yeni rekor!"));
  assert.ok(rekorsuz.includes("12:34.3"), "toplam süre 754.3 -> 12:34.3");
});
