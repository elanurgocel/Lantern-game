// tests/sprite.test.js — src/art/*, src/ui/simgeler.js: KO-06 + sözleşme 9.2 adları/kare sayıları + biçim kuralları
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { KOK, yukle } from "./yardimci/ortak.js";
import { PALET } from "../src/ayarlar.js";

const Sp = await yukle("src/engine/sprite.js");
const Fener = await yukle("src/art/fener.js");
const Dus = await yukle("src/art/dusmanlar.js");
const Karo = await yukle("src/art/karolar.js");
const Nes = await yukle("src/art/nesneler.js");
const Sim = await yukle("src/ui/simgeler.js");

const PALET_DEGERLERI = new Set(Object.values(PALET).map((r) => r.toLowerCase()));

// [grup, alt ad, kare sayısı, boyut]
const BEKLENEN = [
  ["fener", Fener.fener, "durma", 2, 16], ["fener", Fener.fener, "yurume", 4, 16], ["fener", Fener.fener, "ziplama", 1, 16],
  ["fener", Fener.fener, "dusme", 1, 16], ["fener", Fener.fener, "sonuk", 1, 16],
  ["dusmanlar", Dus.dusmanlar, "yarasa", 2, 16], ["dusmanlar", Dus.dusmanlar, "balcik", 2, 16],
  ["karolar", Karo.karolar, "kaya", 4, 16], ["karolar", Karo.karolar, "kayaUst", 4, 16], ["karolar", Karo.karolar, "platform", 1, 16],
  ["karolar", Karo.karolar, "sivriKaya", 1, 16],
  ["nesneler", Nes.nesneler, "kristal", 4, 16], ["nesneler", Nes.nesneler, "kontrolNoktasiPasif", 1, 16],
  ["nesneler", Nes.nesneler, "kontrolNoktasiAktif", 2, 16], ["nesneler", Nes.nesneler, "kapiKapali", 1, 16], ["nesneler", Nes.nesneler, "kapiAcik", 2, 16],
  ["simgeler", Sim.simgeler, "kalp", 1, 8], ["simgeler", Sim.simgeler, "kristal", 1, 8],
];

for (const [grup, nesne, ad, kareSayisi, boyut] of BEKLENEN) {
  const etiket = `${grup}.${ad}`;

  test(`KO-06: ${etiket}: sözleşme 9.2 adı, ${kareSayisi} kare, ${boyut}x${boyut}, spriteDogrula geçerli`, () => {
    const s = nesne[ad];
    assert.ok(s, `${etiket} yok`);
    const r = Sp.spriteDogrula(s);
    assert.deepEqual(r.hatalar, []);
    assert.equal(r.gecerli, true);
    assert.equal(r.kareSayisi, kareSayisi);
    assert.equal(r.genislik, boyut);
    assert.equal(r.yukseklik, boyut);
  });

  test(`KO-06: ${etiket}: paletteki her renk PALET değerlerinden biri; satırlarda yalnızca palet anahtarları ve '.'`, () => {
    const s = nesne[ad];
    for (const [anahtar, renk] of Object.entries(s.palet)) {
      assert.equal(anahtar.length, 1);
      assert.notEqual(anahtar, ".");
      assert.ok(PALET_DEGERLERI.has(String(renk).toLowerCase()), `${anahtar}: ${renk} PALET'te yok`);
    }
    s.kareler.forEach((kare, k) =>
      kare.forEach((satir, y) => {
        assert.equal(satir.length, boyut, `kare ${k} satır ${y} uzunluğu`);
        for (const c of satir) assert.ok(c === "." || c in s.palet, `kare ${k} satır ${y}: palette olmayan "${c}"`);
      }),
    );
    assert.equal(s.kareler[0].length, boyut);
  });

  test(`KO-06: ${etiket}: her kare en az bir opak piksel içerir`, () => {
    nesne[ad].kareler.forEach((kare, k) => assert.ok(kare.some((s) => /[^.]/.test(s)), `kare ${k} tamamen saydam`));
  });
}

test("sprite: çok kareli animasyonlarda kareler birbirinden farklıdır (animasyon gerçek)", () => {
  for (const [grup, nesne, ad, kareSayisi] of BEKLENEN) {
    if (kareSayisi < 2 || ad === "kaya" || ad === "kayaUst") continue;
    const imzalar = nesne[ad].kareler.map((k) => k.join("|"));
    assert.ok(new Set(imzalar).size > 1, `${grup}.${ad}: tüm kareler aynı`);
  }
});

test("sprite: kaya ve kayaUst dört varyantı birbirinden en az iki farklı görünümde içerir", () => {
  for (const ad of ["kaya", "kayaUst"]) {
    const imza = new Set(Karo.karolar[ad].kareler.map((k) => k.join("|")));
    assert.ok(imza.size >= 2, `${ad} varyantları aynı`);
  }
});

test("sprite: Fener 'sonuk' karesinde ampul KAYA_ORTA'dır; durma karesinden daha az LAMBA-ailesi pikseli var", () => {
  const say = (sprite, kare, renkler) => {
    let n = 0;
    for (const p of Sp.spritePikselleri(sprite, kare)) if (renkler.includes(p.renk.toLowerCase())) n++;
    return n;
  };
  const lamba = [PALET.LAMBA, PALET.LAMBA_TURUNCU, PALET.LAMBA_CEKIRDEK].map((r) => r.toLowerCase());
  const durmaLamba = say(Fener.fener.durma, 0, lamba);
  const sonukLamba = say(Fener.fener.sonuk, 0, lamba);
  assert.ok(durmaLamba > 0, "durma karesinde lamba rengi olmalı");
  assert.ok(sonukLamba < durmaLamba, `sönük karede lamba pikseli (${sonukLamba}) durma karesinden (${durmaLamba}) az olmalı`);
  assert.ok(say(Fener.fener.sonuk, 0, [PALET.KAYA_ORTA.toLowerCase()]) > 0, "sönük ampul KAYA_ORTA olmalı");
});

test("sprite: lamba (ışık) noktası 16x16 sprite sınırları içinde: fenerLambaNoktasi x, y, aynaX", () => {
  const l = Fener.fenerLambaNoktasi;
  assert.ok(l, "fenerLambaNoktasi yok");
  for (const [ad, v] of [["x", l.x], ["y", l.y], ["aynaX", l.aynaX]]) assert.ok(Number.isFinite(v) && v >= 0 && v <= 16, `${ad}=${v} sprite dışında`);
  // lamba pikseli gerçekten orada olmalı: (x, y) çevresinde (1 px) LAMBA ailesinden bir piksel
  const lamba = [PALET.LAMBA, PALET.LAMBA_TURUNCU, PALET.LAMBA_CEKIRDEK].map((r) => r.toLowerCase());
  const yakinda = Sp.spritePikselleri(Fener.fener.durma, 0).filter(
    (p) => lamba.includes(p.renk.toLowerCase()) && Math.abs(p.x + 0.5 - l.x) <= 2 && Math.abs(p.y + 0.5 - l.y) <= 2,
  );
  assert.ok(yakinda.length > 0, `lamba noktası (${l.x}, ${l.y}) çevresinde lamba rengi piksel yok`);
});

test("sprite: fenerLambaNoktasi tutarlılığı: aynaX = 16 - x (sözleşme D1 SÖZLEŞME SORUNU düzeltildi mi?)", () => {
  const l = Fener.fenerLambaNoktasi;
  assert.equal(l.aynaX, 16 - l.x, `aynaX ${l.aynaX} != 16 - x (${16 - l.x})`);
});

test("KO-06: src/art ve src/ui içindeki TÜM sprite'lar (palet+kareler taşıyan her dışa aktarım) geçerli ve PALET renkli", () => {
  const sorunlar = [];
  const dosyalar = [];
  for (const k of ["src/art", "src/ui"]) for (const d of readdirSync(join(KOK, k)).filter((x) => x.endsWith(".js"))) dosyalar.push(`${k}/${d}`);
  return Promise.all(
    dosyalar.map(async (d) => {
      const m = await yukle(d);
      for (const ad of Object.keys(m)) {
        const v = m[ad];
        const adaylar = v && typeof v === "object" ? (v.palet && v.kareler ? [[ad, v]] : Object.entries(v).filter(([, a]) => a && a.palet && a.kareler)) : [];
        for (const [altAd, s] of adaylar) {
          const r = Sp.spriteDogrula(s);
          if (!r.gecerli) sorunlar.push(`${d}:${altAd}: ${r.hatalar.join("; ")}`);
          for (const renk of Object.values(s.palet)) if (!PALET_DEGERLERI.has(String(renk).toLowerCase())) sorunlar.push(`${d}:${altAd}: ${renk} PALET'te yok`);
        }
      }
    }),
  ).then(() => assert.deepEqual(sorunlar, []));
});

test("KO-06: src/art/ içinde index.js yoktur (önizleme çift üretmesin)", () => {
  assert.equal(readdirSync(join(KOK, "src/art")).includes("index.js"), false);
});
