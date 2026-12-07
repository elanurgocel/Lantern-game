// tests/motorImza.test.js — src/engine/ bağımsız inceleme testleri (Faz 4): sözleşme bölüm 2'deki dışa aktarım adları ve
// yöntem imzaları, anlık-kopya kuralı (birKezDinle dahil), modül düzeyi tarayıcı erişimi.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { yukle, KOK } from "./yardimci/ortak.js";

const MOTOR = {
  "olaylar.js": ["OLAY", "OlayYayici"],
  "dongu.js": ["adimHesapla", "kareSuresiHesapla", "OyunDongusu"],
  "girdi.js": ["Girdi", "DUGME_KODLARI", "BOS_DOKUNUS_KODU", "istemcidenIce", "dugmeBul"],
  "sahne.js": ["SahneYoneticisi"],
  "kamera.js": ["kameraSinirla", "kameraHedefi", "kameraAdimla", "kameraOdakla", "Kamera"],
  "ekran.js": ["tamSayiOlcek", "tuvaliPencereyeUydur", "ctxHazirla"],
  "sprite.js": ["SAYDAM", "spriteDogrula", "spritePikselleri", "kareIndeksi", "SpriteOnbellegi", "ortakSpriteOnbellegi", "spriteCiz", "varsayilanTuvalUretici"],
  "harita.js": ["KARO", "haritaDogrula", "karakterSayilari", "haritaAyristir", "karoMerkezi", "karoKosesi", "karoVaryanti"],
  "karanlik.js": ["hexRenkCoz", "isikAlfasi", "karanlikAlfaDizisi", "isikCizimYaricapi", "sonmeYaricapi", "KaranlikKatmani"],
};

for (const [dosya, adlar] of Object.entries(MOTOR)) {
  test(`motor imzası: ${dosya} sözleşme bölüm 2'deki adları (ve yalnızca onları) dışa aktarır`, async () => {
    const M = await yukle(`src/engine/${dosya}`);
    assert.deepEqual(Object.keys(M).sort(), [...adlar].sort());
  });
}

test("motor imzası: index.js dokuz modülün tüm dışa aktarımlarını çakışmasız yeniden dışa aktarır (demo.js hariç)", async () => {
  const I = await yukle("src/engine/index.js");
  const beklenen = Object.values(MOTOR).flat();
  assert.equal(new Set(beklenen).size, beklenen.length, "modüller arasında dışa aktarım adı çakışması");
  assert.deepEqual(Object.keys(I).sort(), [...beklenen].sort());
});

test("motor imzası: demo.js yalnızca demoBaslat ve demoBolumuOlustur dışa aktarır", async () => {
  const M = await yukle("src/engine/demo.js");
  assert.deepEqual(Object.keys(M).sort(), ["demoBaslat", "demoBolumuOlustur"]);
});

test("motor imzası: sınıf yöntemleri ve işlev parametre sayıları sözleşme 2.1-2.9 ile aynı", async () => {
  const Ol = await yukle("src/engine/olaylar.js");
  const Do = await yukle("src/engine/dongu.js");
  const Gi = await yukle("src/engine/girdi.js");
  const Sa = await yukle("src/engine/sahne.js");
  const Ka = await yukle("src/engine/kamera.js");
  const Sp = await yukle("src/engine/sprite.js");
  const Ek = await yukle("src/engine/ekran.js");
  const Ha = await yukle("src/engine/harita.js");
  const Kr = await yukle("src/engine/karanlik.js");
  const yontemler = (sinif) => Object.getOwnPropertyNames(sinif.prototype).filter((a) => a !== "constructor" && !a.startsWith("_")).sort();
  assert.deepEqual(yontemler(Ol.OlayYayici), ["birKezDinle", "birak", "dinle", "dinleyiciSayisi", "temizle", "yayimla"]);
  assert.deepEqual(yontemler(Gi.Girdi), [
    "adimSonu", "basiliDugmeler", "dokunmatikEtkin", "eylemBasildi", "eylemBasili", "eylemBirakildi", "hepsiniBirak", "olayBagla", "oyuncuGirdisi",
    "parmakHareket", "parmakIndi", "parmakKalktu", "tusBasildi", "tusBasili", "tusBirakildi", "tusIndi", "tusKalktu", "yatayYon",
  ]);
  assert.deepEqual(yontemler(Sa.SahneYoneticisi), ["aktif", "aktifAd", "draw", "gec", "gecisDevamEdiyor", "kararmaOrani", "kaydet", "update"]);
  assert.deepEqual(yontemler(Ka.Kamera), ["ekranX", "ekranY", "gorunurKaroAraligi", "haritaAyarla", "odakla", "takipEt"]);
  assert.deepEqual(yontemler(Sp.SpriteOnbellegi), ["kare", "temizle"]);
  assert.deepEqual(yontemler(Do.OyunDongusu), ["baslat", "calisiyor", "durdur", "kare"]);
  assert.deepEqual(yontemler(Kr.KaranlikKatmani), ["ciz"]);
  // parametre sayıları (varsayılanlı parametreler Function.length'e sayılmaz)
  assert.equal(Do.adimHesapla.length, 2);
  assert.equal(Do.kareSuresiHesapla.length, 2);
  assert.equal(Ka.kameraSinirla.length, 4, "kameraSinirla(x, y, haritaG, haritaY, ekranG?, ekranY?)");
  assert.equal(Ka.kameraHedefi.length, 2);
  assert.equal(Ka.kameraAdimla.length, 4);
  assert.equal(Ka.kameraOdakla.length, 3);
  assert.equal(Gi.istemcidenIce.length, 5, "istemcidenIce(clientX, clientY, rect, icGenislik, icYukseklik)");
  assert.equal(Gi.dugmeBul.length, 3, "dugmeBul(x, y, dugmeler)");
  assert.equal(Gi.Girdi.prototype.parmakIndi.length, 3, "parmakIndi(id, x, y, dugmeler = ...)");
  assert.equal(Gi.Girdi.prototype.parmakHareket.length, 3);
  assert.equal(Gi.Girdi.prototype.parmakKalktu.length, 1);
  assert.equal(Gi.Girdi.prototype.dokunmatikEtkin.length, 0);
  assert.equal(Gi.Girdi.prototype.basiliDugmeler.length, 0);
  assert.equal(Ek.tamSayiOlcek.length, 2);
  assert.equal(Ek.tuvaliPencereyeUydur.length, 2);
  assert.equal(Ek.ctxHazirla.length, 1);
  assert.equal(Ha.haritaDogrula.length, 1);
  assert.equal(Ha.haritaAyristir.length, 1);
  assert.equal(Ha.karoMerkezi.length, 2);
  assert.equal(Ha.karoKosesi.length, 2);
  assert.equal(Ha.karoVaryanti.length, 3);
  assert.equal(Kr.isikAlfasi.length, 5);
  assert.equal(Kr.karanlikAlfaDizisi.length, 3, "karanlikAlfaDizisi(g, y, isiklar, yumusakKenar?, hedef?)");
  assert.equal(Kr.isikCizimYaricapi.length, 3);
  assert.equal(Kr.sonmeYaricapi.length, 3);
  assert.equal(Sp.spriteCiz.length, 5, "spriteCiz(ctx, sprite, kareIndeksi, x, y, secenek?)");
  assert.equal(Sp.kareIndeksi.length, 3);
});

test("motor: modül düzeyinde tarayıcı nesnesi yok: src/engine/*.js yüklenirken window/document/performance/requestAnimationFrame/OffscreenCanvas erişimi bulunmaz", () => {
  const dosyalar = ["olaylar", "dongu", "girdi", "sahne", "kamera", "ekran", "sprite", "harita", "karanlik", "index", "demo"];
  const yasak = /\b(window|document|localStorage|AudioContext|performance|requestAnimationFrame|cancelAnimationFrame|OffscreenCanvas|navigator)\b/;
  for (const d of dosyalar) {
    const kaynak = readFileSync(join(KOK, "src/engine", `${d}.js`), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((s) => s.replace(/\/\/.*$/, ""))
      .join("\n");
    // süslü parantez derinliği 0 satırları: modül düzeyi
    let derinlik = 0;
    const duzeyBir = [];
    for (const satir of kaynak.split("\n")) {
      if (derinlik === 0 && !/^\s*(export\s+)?(function|class|async function)\b/.test(satir)) duzeyBir.push(satir);
      for (const c of satir) derinlik += c === "{" ? 1 : c === "}" ? -1 : 0;
    }
    const ihlal = duzeyBir.filter((s) => yasak.test(s));
    assert.deepEqual(ihlal, [], `${d}.js modül düzeyinde tarayıcı nesnesi: ${ihlal}`);
  }
});

test("olaylar: birKezDinle dinleyicisi, yayım sırasında kaldırılsa bile o yayımda çağrılır (sözleşme 2.1: anlık kopya, dinle ile aynı kural)", async () => {
  const { OlayYayici } = await yukle("src/engine/olaylar.js");
  const cagrilar = [];
  const o = new OlayYayici();
  let kaldirB;
  o.dinle("x", () => {
    cagrilar.push("A");
    kaldirB();
  });
  kaldirB = o.birKezDinle("x", () => cagrilar.push("B"));
  o.yayimla("x");
  assert.deepEqual(cagrilar, ["A", "B"], "dinle() için anlık kopya kuralı geçerli; birKezDinle() için de geçerli olmalı");
  // karşılaştırma: sıradan dinleyici aynı durumda çağrılır
  const c2 = [];
  const o2 = new OlayYayici();
  let kaldir2;
  o2.dinle("x", () => {
    c2.push("A");
    kaldir2();
  });
  kaldir2 = o2.dinle("x", () => c2.push("B"));
  o2.yayimla("x");
  assert.deepEqual(c2, ["A", "B"]);
});

test("olaylar: birKezDinle dinleyicisi yayım sırasında yeniden yayımlansa bile yalnızca bir kez çalışır", async () => {
  const { OlayYayici } = await yukle("src/engine/olaylar.js");
  const o = new OlayYayici();
  let n = 0;
  o.birKezDinle("x", () => {
    n++;
    o.yayimla("x");
  });
  o.yayimla("x");
  assert.equal(n, 1);
});

test("dongu: OyunDongusu.kare, guncelle bir istisna fırlatırsa istisnayı yayar ve durumu tutarlı bırakır (birikim, toplamAdim)", async () => {
  const { OyunDongusu } = await yukle("src/engine/dongu.js");
  let say = 0;
  const d = new OyunDongusu({
    guncelle() {
      if (++say === 2) throw new Error("güncelleme hatası");
    },
    ciz() {},
  });
  d.kare(0);
  assert.throws(() => d.kare(1000 / 60 * 3), /güncelleme hatası/);
  assert.ok(Number.isFinite(d.birikim) && d.birikim >= 0, "birikim bozulmamalı");
  // sonraki kare yine çalışır (kare() kendi başına geri kazanılabilir)
  const n = d.kare(1000 / 60 * 3 + 1000 / 60 * 3);
  assert.ok(n >= 1);
});
