// tests/ayarlar.test.js — KO-01, KO-02, KO-03, KO-06 (palet kısmı), KO-66 + belge/ayar tutarlılığı
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KOK, yukle, yakin } from "./yardimci/ortak.js";
import { ayrikTepe, ayrikKisaTepe } from "./yardimci/hesap.js";

const A = await yukle("src/ayarlar.js");
const ayarlarKaynak = readFileSync(join(KOK, "src/ayarlar.js"), "utf8");

const BEKLENEN_ADLAR = ["EKRAN", "ZAMAN", "KONTROL", "OYUNCU", "HAREKET", "ZIPLAMA", "ISIK", "KRISTAL", "CAN", "SIVRI_KAYA",
  "YARASA", "BALCIK", "KONTROL_NOKTASI", "KAPI", "KAMERA", "BOLUM_GENEL", "BOLUMLER", "GECIS", "HUD", "KAYIT", "SES", "PALET"];

function yorumlariSil(kaynak) {
  return kaynak.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

test("KO-01: ayarlar.js beklenen 22 grubu dışa aktarır", () => {
  for (const ad of BEKLENEN_ADLAR) assert.ok(ad in A, `${ad} dışa aktarılmıyor`);
});

test("KO-01: ayarlar.js hiçbir şey içe aktarmaz", () => {
  const kod = yorumlariSil(ayarlarKaynak);
  assert.doesNotMatch(kod, /^\s*import\s/m);
  assert.doesNotMatch(kod, /\bimport\s*\(/);
  assert.doesNotMatch(kod, /\brequire\s*\(/);
});

test("KO-01: ayarlar.js tarayıcı nesnelerine (window/document/localStorage/AudioContext) dokunmaz", () => {
  const kod = yorumlariSil(ayarlarKaynak);
  for (const ad of ["window", "document", "localStorage", "AudioContext", "navigator", "performance"])
    assert.doesNotMatch(kod, new RegExp(`\\b${ad}\\b`), `${ad} kullanılıyor`);
});

test("KO-02: EKRAN, ZAMAN ve BOLUMLER sayıları", () => {
  assert.equal(A.EKRAN.GENISLIK, 320);
  assert.equal(A.EKRAN.YUKSEKLIK, 180);
  assert.equal(A.EKRAN.KARO, 16);
  yakin(A.ZAMAN.ADIM, 1 / 60, 1e-12);
  assert.equal(A.ZAMAN.ADIM_HZ, 60);
  assert.equal(A.BOLUMLER.length, A.BOLUM_GENEL.SAYI);
  assert.equal(A.BOLUM_GENEL.SAYI, 3);
});

test("KO-03: tüm sayısal alanlar sonlu; işaretsiz olması gerekenler >= 0", () => {
  const isaretliIzinli = new Set(["OYUNCU.ISIK_NOKTASI_OFSET_Y", "CAN.DUSMAN_GERI_TEPME_Y", "SIVRI_KAYA.ZIPLATMA_HIZI"]);
  const sorunlar = [];
  const gez = (deger, yol) => {
    if (typeof deger === "number") {
      if (!Number.isFinite(deger)) sorunlar.push(`${yol} sonlu değil`);
      else if (deger < 0 && !isaretliIzinli.has(yol)) sorunlar.push(`${yol} negatif (${deger})`);
    } else if (Array.isArray(deger)) deger.forEach((d, i) => gez(d, `${yol}[${i}]`));
    else if (deger && typeof deger === "object") for (const [k, v] of Object.entries(deger)) gez(v, yol ? `${yol}.${k}` : k);
  };
  for (const ad of Object.keys(A)) gez(A[ad], ad);
  assert.deepEqual(sorunlar, []);
});

test("KO-03: ışık/can/ses düzeyleri aralıkta", () => {
  assert.ok(A.ISIK.BASLANGIC <= A.ISIK.MAKS && A.ISIK.BASLANGIC >= 0);
  assert.ok(A.ISIK.YENIDEN_DOGMA <= A.ISIK.MAKS);
  assert.ok(A.CAN.MAKS >= 1);
  for (const [ad, d] of Object.entries(A.SES.OLAYLAR)) assert.ok(d >= 0 && d <= 1, `SES.OLAYLAR.${ad}=${d}`);
  for (const ad of ["ANA_DUZEY", "EFEKT_DUZEYI", "MUZIK_DUZEYI", "MUZIK_KISMA_CARPANI"]) assert.ok(A.SES[ad] >= 0 && A.SES[ad] <= 1, ad);
});

test("KO-06: PALET en çok 16 farklı geçerli onaltılık renk içerir", () => {
  const renkler = Object.values(A.PALET);
  for (const r of renkler) assert.match(r, /^#[0-9a-fA-F]{6}$/);
  assert.ok(new Set(renkler.map((r) => r.toLowerCase())).size <= 16);
});

test("KO-66: HUD.MESAJ_SURESI, SES.MUZIK_KISMA_CARPANI ve yedi ANIMASYON süresi", () => {
  assert.equal(A.HUD.MESAJ_SURESI, 2);
  assert.equal(A.SES.MUZIK_KISMA_CARPANI, 0.5);
  const beklenen = {
    DURMA_KARE_SURESI: 0.5, YURUME_KARE_SURESI: 0.12, YARASA_KARE_SURESI: 0.1, BALCIK_KARE_SURESI: 0.25,
    KRISTAL_KARE_SURESI: 0.2, ISARET_FENERI_KARE_SURESI: 0.15, KAPI_KARE_SURESI: 0.2,
  };
  for (const [ad, d] of Object.entries(beklenen)) {
    assert.equal(typeof A.ANIMASYON[ad], "number", ad);
    assert.ok(A.ANIMASYON[ad] > 0);
    assert.equal(A.ANIMASYON[ad], d, ad);
  }
});

// --- Belge ile ayar dosyası tutarlılığı (hata varsa belge/ayar çelişkisidir) ---

test("KO-13/KO-14 tutarlılığı: ZIPLAMA.BEKLENEN_* sabitleri ayrık hesapla uyuşur", () => {
  const { tepe, tepeAdimi } = ayrikTepe();
  yakin(A.ZIPLAMA.BEKLENEN_TEPE_YUKSEKLIGI, tepe, 1e-6, "tepe");
  assert.equal(A.ZIPLAMA.BEKLENEN_TEPE_ADIMI, tepeAdimi);
  yakin(A.ZIPLAMA.BEKLENEN_KISA_TEPE_YUKSEKLIGI, ayrikKisaTepe(), 1e-6, "kısa tepe");
});

test("KO-24 tutarlılığı: dolu ışık 40 sn, kristal 10 sn dayanır", () => {
  yakin(A.ISIK.MAKS / A.ISIK.AZALMA_HIZI, 40, 1e-9);
  yakin(A.KRISTAL.KAZANC / A.ISIK.AZALMA_HIZI, 10, 1e-9);
});

test("KO-02 tutarlılığı: BOLUMLER tablosu tasarım belgesi bölüm 9 ile aynı", () => {
  const b = A.BOLUMLER;
  assert.deepEqual(b.map((x) => x.ad), ["İlk Kıvılcım", "Sızıntı Galerisi", "Kara Kalp"]);
  assert.deepEqual(b.map((x) => x.gerekliKristal), [3, 4, 5]);
  assert.deepEqual(b.map((x) => x.minKristal), [8, 10, 12]);
  assert.deepEqual(b.map((x) => [x.minGenislik, x.maxGenislik]), [[80, 100], [100, 130], [130, 170]]);
  assert.deepEqual(b.map((x) => [x.minYukseklik, x.maxYukseklik]), [[12, 16], [14, 20], [16, 24]]);
  assert.deepEqual(b.map((x) => [x.minKontrolNoktasi, x.maxKontrolNoktasi]), [[1, 2], [2, 3], [3, 4]]);
  assert.deepEqual(b.map((x) => [x.minSivriKaya, x.maxSivriKaya]), [[4, 12], [6, 16], [12, 24]]);
  assert.deepEqual(b.map((x) => [x.minYarasa, x.maxYarasa]), [[0, 0], [2, 4], [4, 7]]);
  assert.deepEqual(b.map((x) => [x.minBalcik, x.maxBalcik]), [[0, 0], [3, 6], [5, 8]]);
  assert.deepEqual(b.map((x) => x.azamiBosluk), [2, 2, 3]);
  assert.deepEqual(b.map((x) => x.azamiYukselis), [2, 3, 3]);
  assert.deepEqual(b.map((x) => x.isikKaynagiAzamiMesafe), [20, 22, 24]);
  for (const x of b) {
    assert.ok(x.azamiBosluk <= A.BOLUM_GENEL.MAKS_BOSLUK_KARO);
    assert.ok(x.azamiYukselis <= A.BOLUM_GENEL.MAKS_YUKSELIS_KARO);
    assert.ok(x.minKristal >= x.gerekliKristal);
  }
});

test("KO-65 tutarlılığı: SES.OLAYLAR tam 19 ad içerir", () => {
  assert.equal(Object.keys(A.SES.OLAYLAR).length, 19);
});
