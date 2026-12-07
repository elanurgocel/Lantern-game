// tests/dokunmatikCizim.test.js — src/ui/dokunmatik.js: KO-76 ve KO-79 çizim kısmı, KO-81 çizim kısmı (sahte ctx).
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, sahteTuvalUretici } from "./yardimci/ortak.js";
import { DOKUNMATIK } from "../src/ayarlar.js";

const Dk = await yukle("src/ui/dokunmatik.js");
const Sp = await yukle("src/engine/sprite.js");
const D = DOKUNMATIK.DUGMELER;
const secenek = () => ({ onbellek: new Sp.SpriteOnbellegi(sahteTuvalUretici()) });

/** Her çizim komutunda o anki globalAlpha'yı kaydeden sahte ctx. */
function kayitCtx(baslangicAlfa = 1) {
  const cagrilar = [];
  const ctx = { globalAlpha: baslangicAlfa, fillStyle: "#000" };
  for (const ad of ["fillRect", "drawImage", "strokeRect", "fillText", "clearRect"]) ctx[ad] = (...args) => cagrilar.push({ ad, args, alfa: ctx.globalAlpha });
  ctx.save = () => cagrilar.push({ ad: "save" });
  ctx.restore = () => cagrilar.push({ ad: "restore" });
  return { ctx, cagrilar };
}
const ciz = (v, baslangicAlfa = 1) => {
  const k = kayitCtx(baslangicAlfa);
  Dk.dokunmatikCiz(k.ctx, v, secenek());
  return k;
};
/** fillRect dikdörtgeninin hangi düğmenin alanında olduğu (düğme dikdörtgenleri kesişmediğinden tek). */
const hangiDugme = (c) => {
  const [x, y] = c.args;
  return Object.keys(D).find((ad) => x >= D[ad].x && x < D[ad].x + D[ad].genislik && y >= D[ad].y && y < D[ad].y + D[ad].yukseklik);
};

test("KO-76: dokunmatik etkin değilken (ilk touch öncesi) hiç çizim komutu yok ve ctx durumu değişmez", () => {
  for (const durum of ["BASLIK", "OYNANIYOR", "DURAKLATMA", "OLUM"]) {
    const k = ciz({ etkin: false, basili: new Set(["sol"]), durum }, 0.5);
    assert.equal(k.cagrilar.length, 0, `${durum}: çizim komutu olmamalı`);
    assert.equal(k.ctx.globalAlpha, 0.5);
  }
  assert.equal(ciz({}).cagrilar.length, 0, "boş parametre: etkin undefined -> çizim yok");
  assert.deepEqual(Dk.dokunmatikOgeleri({ etkin: false, durum: "DURAKLATMA" }), []);
});

test("KO-76: etkin olunca düğmeler çizilir (OYNANIYOR'da baslik hariç 6 düğme, her biri kendi dikdörtgeninde)", () => {
  const k = ciz({ etkin: true, basili: new Set(), durum: "OYNANIYOR" });
  assert.ok(k.cagrilar.length > 0);
  const gorulen = new Set(k.cagrilar.filter((c) => c.ad === "fillRect").map(hangiDugme));
  assert.deepEqual([...gorulen].sort(), ["asagi", "duraklat", "sag", "ses", "sol", "zipla"]);
  for (const c of k.cagrilar.filter((c) => c.ad === "fillRect")) {
    const d = D[hangiDugme(c)];
    const [x, y, g, yy] = c.args;
    assert.ok(x >= d.x && y >= d.y && x + g <= d.x + d.genislik && y + yy <= d.y + d.yukseklik, "çizim düğme dikdörtgeni dışına taştı");
  }
});

test("KO-79: baslik düğmesi yalnızca DURAKLATMA durumunda çizilir", () => {
  const baslikCizildi = (durum) => Dk.dokunmatikOgeleri({ etkin: true, durum }).some((d) => d.ad === "baslik");
  for (const durum of ["BASLIK", "OYNANIYOR", "SONME", "OLUM", "BOLUM_SONU", "OYUN_SONU", undefined]) assert.equal(baslikCizildi(durum), false, String(durum));
  assert.equal(baslikCizildi("DURAKLATMA"), true);
  const k = ciz({ etkin: true, durum: "DURAKLATMA" });
  const gorulen = new Set(k.cagrilar.filter((c) => c.ad === "fillRect").map(hangiDugme));
  assert.ok(gorulen.has("baslik"));
  const k2 = ciz({ etkin: true, durum: "OYNANIYOR" });
  assert.ok(!new Set(k2.cagrilar.filter((c) => c.ad === "fillRect").map(hangiDugme)).has("baslik"));
});

test("KO-81: basılı olmayan düğmeler SAYDAMLIK (0.35), basılı düğmeler BASILI_SAYDAMLIK (0.65) alfasıyla çizilir", () => {
  const k = ciz({ etkin: true, basili: new Set(["sol", "zipla"]), durum: "DURAKLATMA" });
  const alfalar = new Map();
  for (const c of k.cagrilar.filter((c) => c.ad === "fillRect" || c.ad === "drawImage")) {
    const ad = c.ad === "fillRect" ? hangiDugme(c) : null;
    if (!ad) continue;
    if (!alfalar.has(ad)) alfalar.set(ad, new Set());
    alfalar.get(ad).add(c.alfa);
  }
  assert.equal(alfalar.size, 7);
  for (const [ad, set] of alfalar) {
    const beklenen = ad === "sol" || ad === "zipla" ? 0.65 : 0.35;
    assert.deepEqual([...set], [beklenen], `${ad}: alfa`);
  }
  // simge çizimleri de aynı alfayla
  for (const c of k.cagrilar.filter((c) => c.ad === "drawImage")) assert.ok(c.alfa === 0.35 || c.alfa === 0.65, `drawImage alfa ${c.alfa}`);
});

test("KO-81: dokunmatikOgeleri alfa ve basili alanları: basiliDugmeler Set'i ve dizi ile aynı sonuç", () => {
  for (const basili of [new Set(["asagi"]), ["asagi"]]) {
    const l = Dk.dokunmatikOgeleri({ etkin: true, basili, durum: "OYNANIYOR" });
    for (const d of l) {
      assert.equal(d.basili, d.ad === "asagi", d.ad);
      assert.equal(d.alfa, d.ad === "asagi" ? DOKUNMATIK.BASILI_SAYDAMLIK : DOKUNMATIK.SAYDAMLIK, d.ad);
    }
  }
});

test("KO-76/KO-81: globalAlpha çizimden sonra eski değerine döner (etkin ve başlangıç alfası 1 dışında dahil); çizim hata verse bile geri yüklenir", () => {
  for (const baslangic of [1, 0.4, 0]) {
    const k = ciz({ etkin: true, basili: new Set(["sag"]), durum: "DURAKLATMA" }, baslangic);
    assert.equal(k.ctx.globalAlpha, baslangic);
  }
  const k = kayitCtx(0.9);
  let n = 0;
  k.ctx.fillRect = () => {
    if (++n === 3) throw new Error("çizim hatası");
  };
  assert.throws(() => Dk.dokunmatikCiz(k.ctx, { etkin: true, durum: "OYNANIYOR" }, secenek()), /çizim hatası/);
  assert.equal(k.ctx.globalAlpha, 0.9);
});

test("KO-76: ses düğmesi sessiz=true iken kapalı simgesiyle, değilken açık simgesiyle öğelenir", () => {
  const simge = (sessiz) => Dk.dokunmatikOgeleri({ etkin: true, durum: "OYNANIYOR", sessiz }).find((d) => d.ad === "ses").ogeler.find((o) => o.tur === "simge").ad;
  assert.equal(simge(true), "sesKapali");
  assert.notEqual(simge(false), "sesKapali");
  assert.notEqual(simge(undefined), "sesKapali");
});
