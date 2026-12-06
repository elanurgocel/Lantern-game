// tests/bolumler.test.js — src/levels/: KO-54, KO-55, KO-56, KO-58 (bölüm verisi kısmı)
// CLAUDE.md harita biçim kuralları + BOLUMLER aralıkları + ışık kaynağı ilkesi.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { KOK, yukle } from "./yardimci/ortak.js";
import { BOLUMLER, BOLUM_GENEL } from "../src/ayarlar.js";

const Dizin = await yukle("src/levels/index.js");
const Ha = await yukle("src/engine/harita.js");
const DOSYALAR = ["bolum1.js", "bolum2.js", "bolum3.js"];
const Moduller = await Promise.all(DOSYALAR.map((d) => yukle(`src/levels/${d}`)));

const IZINLI = new Set("#.=PE*C^BS");

const say = (harita, ch) => harita.join("").split(ch).length - 1;
function konumlar(harita, ch) {
  const liste = [];
  harita.forEach((s, ky) => [...s].forEach((c, kx) => c === ch && liste.push({ kx, ky })));
  return liste;
}
const mesafe = (a, b) => Math.hypot(a.kx - b.kx, a.ky - b.ky);

test("KO-54: src/levels/ içinde yalnızca bolum1-3.js ve index.js bulunur", () => {
  const dosyalar = readdirSync(join(KOK, "src/levels")).filter((d) => d.endsWith(".js")).sort();
  assert.deepEqual(dosyalar, ["bolum1.js", "bolum2.js", "bolum3.js", "index.js"]);
});

test("KO-54: index.js bolumler dizisi ve bolumGetir (geçersiz indekste RangeError)", () => {
  assert.equal(Dizin.bolumler.length, BOLUM_GENEL.SAYI);
  Dizin.bolumler.forEach((b, i) => assert.equal(b, Moduller[i].default, `bolumler[${i}] bolum${i + 1}.js varsayılan dışa aktarımı olmalı`));
  assert.equal(Dizin.bolumGetir(0), Dizin.bolumler[0]);
  assert.equal(Dizin.bolumGetir(2), Dizin.bolumler[2]);
  assert.throws(() => Dizin.bolumGetir(-1), RangeError);
  assert.throws(() => Dizin.bolumGetir(3), RangeError);
});

DOSYALAR.forEach((dosya, i) => {
  const ayar = BOLUMLER[i];
  const al = () => Moduller[i].default;

  test(`KO-54: ${dosya}: ad, tüm satırlar aynı uzunlukta, dış çerçeve '#', tam bir P ve bir E, yalnızca tanımlı karakterler`, () => {
    const b = al();
    assert.equal(b.ad, ayar.ad);
    assert.ok(Array.isArray(b.harita) && b.harita.length > 0);
    const g = b.harita[0].length;
    b.harita.forEach((s, ky) => assert.equal(s.length, g, `satır ${ky} uzunluğu ${s.length} != ${g}`));
    assert.match(b.harita[0], /^#+$/, "üst çerçeve");
    assert.match(b.harita.at(-1), /^#+$/, "alt çerçeve");
    b.harita.forEach((s, ky) => {
      assert.equal(s[0], "#", `satır ${ky} sol çerçeve`);
      assert.equal(s.at(-1), "#", `satır ${ky} sağ çerçeve`);
    });
    assert.equal(say(b.harita, "P"), 1, "P sayısı");
    assert.equal(say(b.harita, "E"), 1, "E sayısı");
    for (const s of b.harita) for (const c of s) assert.ok(IZINLI.has(c), `tanımsız karakter "${c}"`);
    assert.equal(Ha.haritaDogrula(b).gecerli, true, Ha.haritaDogrula(b).hatalar.join("; "));
  });

  test(`KO-54: ${dosya}: boyut (karo) BOLUMLER[${i}] aralığında`, () => {
    const b = al();
    const g = b.harita[0].length;
    const y = b.harita.length;
    assert.ok(g >= ayar.minGenislik && g <= ayar.maxGenislik, `genişlik ${g} aralık dışı [${ayar.minGenislik}, ${ayar.maxGenislik}]`);
    assert.ok(y >= ayar.minYukseklik && y <= ayar.maxYukseklik, `yükseklik ${y} aralık dışı [${ayar.minYukseklik}, ${ayar.maxYukseklik}]`);
  });

  test(`KO-55: ${dosya}: * >= minKristal ve >= gerekliKristal; C, ^, B, S sayıları aralıklarda`, () => {
    const h = al().harita;
    const kristal = say(h, "*");
    assert.ok(kristal >= ayar.minKristal, `kristal ${kristal} < minKristal ${ayar.minKristal}`);
    assert.ok(kristal >= ayar.gerekliKristal, `kristal ${kristal} < gerekliKristal ${ayar.gerekliKristal}`);
    assert.ok(kristal >= 1, "en az bir '*'");
    const aralik = (ch, mn, mx, ad) => {
      const n = say(h, ch);
      assert.ok(n >= mn && n <= mx, `${ad} sayısı ${n} aralık dışı [${mn}, ${mx}]`);
    };
    aralik("C", ayar.minKontrolNoktasi, ayar.maxKontrolNoktasi, "C");
    assert.ok(say(h, "C") >= 1, "en az bir 'C'");
    aralik("^", ayar.minSivriKaya, ayar.maxSivriKaya, "^");
    aralik("B", ayar.minYarasa, ayar.maxYarasa, "B");
    aralik("S", ayar.minBalcik, ayar.maxBalcik, "S");
    if (i === 0) {
      assert.equal(say(h, "B"), 0, "Bölüm 1'de yarasa yok");
      assert.equal(say(h, "S"), 0, "Bölüm 1'de balçık yok");
    }
  });

  test(`KO-56: ${dosya}: ışık kaynağı ilkesi: her kaynağın (P, *, C) en yakın başka kaynağı ve E'ye en yakın kaynak <= ${ayar.isikKaynagiAzamiMesafe} karo`, () => {
    const h = al().harita;
    const kaynaklar = [...konumlar(h, "P"), ...konumlar(h, "*"), ...konumlar(h, "C")];
    kaynaklar.forEach((k, idx) => {
      let en = Infinity;
      kaynaklar.forEach((d, j) => {
        if (j !== idx) en = Math.min(en, mesafe(k, d));
      });
      assert.ok(en <= ayar.isikKaynagiAzamiMesafe + 1e-9, `(${k.kx},${k.ky}) kaynağının en yakın komşusu ${en.toFixed(2)} karo > ${ayar.isikKaynagiAzamiMesafe}`);
    });
    const e = konumlar(h, "E")[0];
    const enE = Math.min(...kaynaklar.map((k) => mesafe(k, e)));
    assert.ok(enE <= ayar.isikKaynagiAzamiMesafe + 1e-9, `E'ye en yakın kaynak ${enE.toFixed(2)} karo > ${ayar.isikKaynagiAzamiMesafe}`);
  });

  test(`KO-58: ${dosya}: her S karosunun altında zemin ('#' ya da '=') vardır; B/S/^/C karoları ayrıştırmayla eşleşir`, () => {
    const b = al();
    for (const { kx, ky } of konumlar(b.harita, "S")) {
      const alti = b.harita[ky + 1]?.[kx];
      assert.ok(alti === "#" || alti === "=", `S (${kx},${ky}) altında zemin yok ("${alti}")`);
    }
    const a = Ha.haritaAyristir(b);
    assert.equal(a.yarasalar.length, say(b.harita, "B"));
    assert.equal(a.balciklar.length, say(b.harita, "S"));
    assert.equal(a.sivriKayalar.length, say(b.harita, "^"));
    assert.equal(a.kontrolNoktalari.length, say(b.harita, "C"));
    assert.equal(a.kristaller.length, say(b.harita, "*"));
  });

  test(`rota ilkesi: ${dosya}: hiçbir düşman P'ye 8 karodan yakın değil (tasarım belgesi bölüm 9)`, () => {
    const h = al().harita;
    const p = konumlar(h, "P")[0];
    const yakinlar = [...konumlar(h, "B"), ...konumlar(h, "S")].filter((d) => mesafe(d, p) < 8);
    assert.equal(yakinlar.length, 0, `P'ye 8 karo yakınında düşman: ${JSON.stringify(yakinlar)}`);
  });
});

// Rota ilkeleri (tasarım belgesi bölüm 9): "Bölüm 1'de hiç düşman yoktur. Bölüm 2'nin ilk yarısında yalnızca balçık,
// ikinci yarısında yarasa da vardır." Önceki sürüm yalnızca uyarı yazıp assert.ok(true) ile geçiyordu; artık kesin.
test("rota ilkesi: Bölüm 2'de ilk yarıda (kx < genişlik/2) yarasa yoktur; yarasalar ikinci yarıdadır", () => {
  const h = Moduller[1].default.harita;
  const g = h[0].length;
  const erken = konumlar(h, "B").filter((b) => b.kx < g / 2);
  assert.equal(erken.length, 0, `ilk yarıda yarasa: ${JSON.stringify(erken)}`);
  assert.ok(konumlar(h, "B").length >= BOLUMLER[1].minYarasa);
});

// "Her kontrol noktasından sonraki ilk 6 karoda sivri kaya ve düşman yoktur." Belge "sonraki" yönünü ve satır payını
// açıkça yazmıyor (AÇIK SORU, rapora yazıldı); burada KATI-OLMAYAN okuma uygulanır: kontrol noktasının iki yanında,
// 6 karodan YAKIN (|dx| < 6) ve yakın satırlarda (sivri/balçık |dy| <= 1, yarasa |dy| <= 4) tehlike yoktur.
DOSYALAR.forEach((dosya, i) => {
  test(`rota ilkesi: ${dosya}: kontrol noktalarının 6 karo yakınında (|dx| < 6) sivri kaya, balçık ve yarasa yoktur`, () => {
    const h = Moduller[i].default.harita;
    const ihlaller = [];
    for (const c of konumlar(h, "C")) {
      for (const [ch, dy] of [["^", 1], ["S", 1], ["B", 4]]) {
        for (const t of konumlar(h, ch)) {
          if (Math.abs(t.kx - c.kx) < 6 && Math.abs(t.ky - c.ky) <= dy) ihlaller.push(`C(${c.kx},${c.ky}) - ${ch}(${t.kx},${t.ky})`);
        }
      }
    }
    assert.deepEqual(ihlaller, []);
  });
});

test("bölümler birbirinden farklıdır", () => {
  const imza = Moduller.map((m) => m.default.harita.join("\n"));
  assert.equal(new Set(imza).size, 3);
});
