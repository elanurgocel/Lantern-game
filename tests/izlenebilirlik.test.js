// tests/izlenebilirlik.test.js — her kabul ölçütü (KO-01…KO-83) en az bir testte anılıyor ve IZLENEBILIRLIK.md güncel.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { KOK } from "./yardimci/ortak.js";
import { izlenebilirlikTara } from "../tools/izlenebilirlik.js";

test("izlenebilirlik: tasarım belgesinde KO-01…KO-83 tam 83 ölçüt var", () => {
  const harita = izlenebilirlikTara();
  assert.equal(harita.size, 83);
  for (let n = 1; n <= 83; n++) assert.ok(harita.has(n), `KO-${n} belgede yok`);
});

test("izlenebilirlik: KO-01…KO-83'in her biri adında KO numarası taşıyan en az bir testle eşlenmiş", () => {
  const eksik = [];
  for (const [n, v] of izlenebilirlikTara()) if (v.testler.length === 0) eksik.push(`KO-${String(n).padStart(2, "0")}`);
  assert.deepEqual(eksik, []);
});

test("izlenebilirlik: tests/IZLENEBILIRLIK.md var ve her KO'yu içerir (güncel değilse `npm run izlenebilirlik` çalıştırılmalı)", () => {
  const yol = join(KOK, "tests", "IZLENEBILIRLIK.md");
  assert.ok(existsSync(yol), "IZLENEBILIRLIK.md yok");
  const metin = readFileSync(yol, "utf8");
  for (let n = 1; n <= 83; n++) assert.ok(metin.includes(`KO-${String(n).padStart(2, "0")}`), `KO-${n} tabloda yok`);
  for (const el of ["EL-01", "EL-02", "EL-03", "EL-04", "EL-05"]) assert.ok(metin.includes(el), `${el} listede yok`);
});
