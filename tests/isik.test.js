// tests/isik.test.js — src/game/isik.js: KO-24 (isikAzalt), KO-26, KO-27 (isikEkle), KO-67 (dusukIsikMi)
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, yakin } from "./yardimci/ortak.js";
import { ISIK, ZAMAN, KRISTAL } from "../src/ayarlar.js";

const I = await yukle("src/game/isik.js");

test("KO-26: isikYaricapi örnekleri: 100 -> 72; 50 -> 42; 25 -> 27; 0 -> 0", () => {
  yakin(I.isikYaricapi(100), ISIK.YARICAP_MAX, 1e-9);
  yakin(I.isikYaricapi(100), 72, 1e-9);
  yakin(I.isikYaricapi(50), 42, 1e-9);
  yakin(I.isikYaricapi(25), 27, 1e-9);
  assert.equal(I.isikYaricapi(0), 0);
  assert.equal(I.isikYaricapi(-5), 0);
});

test("KO-26: ışık 0.0001 -> yaklaşık 12 (±0.01); ışık 1 -> 12.6", () => {
  yakin(I.isikYaricapi(0.0001), ISIK.YARICAP_MIN, 0.01);
  yakin(I.isikYaricapi(1), 12.6, 1e-9);
});

test("KO-26: ışık arttıkça yarıçap azalmaz (0-100 aralığında 1000 örnek)", () => {
  let onceki = -Infinity;
  for (let i = 0; i <= 1000; i++) {
    const isik = (i / 1000) * ISIK.MAKS;
    const r = I.isikYaricapi(isik);
    assert.ok(r >= onceki, `ışık ${isik}: yarıçap azaldı (${r} < ${onceki})`);
    onceki = r;
  }
});

test("KO-24: isikAzalt 60 adım sonra 100 -> 97.5 (± 1e-9)", () => {
  yakin(I.isikAzalt(100, 60), 97.5, 1e-9);
  let isik = 100;
  for (let i = 0; i < 60; i++) isik = I.isikAzalt(isik);
  yakin(isik, 97.5, 1e-9, "tek tek 60 adım");
  yakin(I.isikAzalt(100), 100 - ISIK.AZALMA_HIZI * ZAMAN.ADIM, 1e-12);
});

test("KO-24: 2400 adım sonra 0'a ulaşır ve negatife inmez", () => {
  yakin(I.isikAzalt(100, 2400), 0, 1e-9);
  let isik = 100;
  for (let i = 0; i < 2600; i++) {
    isik = I.isikAzalt(isik);
    assert.ok(isik >= 0, `adım ${i}: negatif ışık ${isik}`);
  }
  assert.equal(isik, 0);
  assert.equal(I.isikAzalt(0.01), 0);
  assert.equal(I.isikAzalt(0), 0);
});

test("KO-27: isikEkle: 40 + 25 = 65; 90 + 25 -> 100 (üst sınır); 100 + 25 -> 100", () => {
  assert.equal(I.isikEkle(40, KRISTAL.KAZANC), 65);
  assert.equal(I.isikEkle(90, KRISTAL.KAZANC), ISIK.MAKS);
  assert.equal(I.isikEkle(100, KRISTAL.KAZANC), ISIK.MAKS);
  assert.equal(I.isikEkle(0, 40), 40);
});

test("KO-67: dusukIsikMi karşılaştırması '<=': 25 -> true; 25.01 -> false", () => {
  assert.equal(I.dusukIsikMi(25), true);
  assert.equal(I.dusukIsikMi(ISIK.DUSUK_ISIK_ESIGI), true);
  assert.equal(I.dusukIsikMi(25.01), false);
  assert.equal(I.dusukIsikMi(24.99), true);
  assert.equal(I.dusukIsikMi(100), false);
  assert.equal(I.dusukIsikMi(0), true);
});
