// tests/ulasilabilirlik.test.js — KO-57: P'den E'ye karo ızgarasında BFS ile erişilebilirlik.
//
// BASİTLEŞTİRME VARSAYIMLARI (bu dosyadaki çözücü için; kasıtlı olarak BASİT ve DOKÜMANTE):
//  V1. Oyuncu, karo merkezindeki bir NOKTA gibi modellenir; kutu 10x14 < 16x16 olduğundan tek karo yüksekliğindeki
//      geçitlerden geçer. "Duran hücre" = '#' olmayan, sivri kaya ('^') olmayan, altında '#' ya da '=' bulunan hücre.
//  V2. Yürüme: komşu hücreye geçiş (hücre boş olmalı). Komşu hücrenin altı boşsa oyuncu düz aşağı DÜŞER ve ilk
//      duran hücreye iner (düşerken yatay sürüklenme modellenmez: temkinli). '^' hücresi üstünde durulamaz/yürünemez.
//  V3. Aşağı inme: '=' üstündeyken Aşağı+Zıpla ile platformdan düşülür (altındaki ilk duran hücreye iner).
//  V4. Zıplama (koşu başlangıçlı, azami hız, ayarlar.js'ten türetilen ayrık yörünge):
//        - en yüksek yükselme H = ZIPLAMA yörüngesinin tepesi (50 px) -> en çok floor(H/16) = 3 karo yükselme.
//        - yatay mesafe: hedef yüksekliğe İNİŞTE ulaşıldığı adım n ise yol = MAKS_HIZ_X * n / 60. Boşluk g karo ise
//          gereken yol g*16 (kenardan kenara, kutu genişliğinden kredi alınmaz: temkinli) <= yol(hedef yükseklik).
//        - gap (yatay boşluk karo) <= azamiBosluk, yükselme <= azamiYukselis (parametre).
//  V5. Zıplama yolu "L" biçimlidir: yükselme > 0 ise önce başlangıç sütununda hedef satıra kadar dikey (hücreler
//      '#' olmamalı), sonra hedef satırda yatay; yükselme <= 0 ise önce başlangıç satırında yatay, sonra hedef sütununda
//      dikey iniş. Yoldaki hücreler '#' olmamalı. Yolda '^' havadan geçilebilir (hasar modellenmez); iniş hücresi '^' olamaz.
//      Zıplamak için başlangıcın üstündeki hücre boş olmalı; boşluk (g >= 1) geçişlerinde yatay yolun bir üst satırı da
//      boş olmalı (yay yükselir).
//  V6. Havada dokunulabilen hücreler (kristal/işaret feneri/kapı için): duran her hücrenin 0..3 karo yukarısı (sütun boş
//      kaldıkça) ve oradan yatay olarak yol(k*16) uzunluğu kadar (+1 hücre: kutu genişliği payı).
//  V7. Düşmanlar, ışık ve hasar dikkate alınmaz (KO-57 yalnızca yol var mı sorusudur).
//  V8. Çözücü kendi kendini sınar (aşağıdaki "çözücü" testleri): bilinen erişilebilir/erişilemez küçük haritalar.

import test from "node:test";
import assert from "node:assert/strict";
import { yukle, bolumYap } from "./yardimci/ortak.js";
import { ucusMesafesi, ayrikTepe } from "./yardimci/hesap.js";
import { EKRAN, BOLUMLER, BOLUM_GENEL } from "../src/ayarlar.js";

const Dizin = await yukle("src/levels/index.js");
const KARO = EKRAN.KARO;

// ---------------------------------------------------------------- yetenek türetme (yalnızca ayarlar.js'ten)
const TEPE_PX = ayrikTepe().tepe;
const AZAMI_YUKSELIS_FIZIK = Math.floor((TEPE_PX + 1e-9) / KARO); // 3
const yolPx = (hedefKaro) => ucusMesafesi(hedefKaro * KARO).yol; // hedefKaro: başlangıca göre yukarı pozitif
const AZAMI_BOSLUK_FIZIK = Math.floor((yolPx(0) + 1e-9) / KARO); // 3

// ---------------------------------------------------------------- çözücü
function coz(satirlar, { azamiBosluk, azamiYukselis }) {
  const G = satirlar[0].length;
  const Y = satirlar.length;
  const ch = (x, y) => (x < 0 || y < 0 || x >= G || y >= Y ? "#" : satirlar[y][x]);
  const kaya = (x, y) => ch(x, y) === "#";
  const sivri = (x, y) => ch(x, y) === "^";
  const destek = (x, y) => ch(x, y + 1) === "#" || ch(x, y + 1) === "=";
  const duran = (x, y) => !kaya(x, y) && !sivri(x, y) && destek(x, y);
  const anahtar = (x, y) => y * G + x;

  /** (x, y) hücresinden aşağı düş: ilk duran hücre ya da null (sivri/dışarı). */
  function dus(x, y) {
    for (let yy = y; yy < Y; yy++) {
      if (kaya(x, yy) || sivri(x, yy)) return null;
      if (destek(x, yy)) return { x, y: yy };
    }
    return null;
  }

  const baslangic = konum(satirlar, "P")[0];
  const kuyruk = [baslangic];
  const gorulen = new Set([anahtar(baslangic.x, baslangic.y)]);
  const ekle = (h) => {
    if (!h) return;
    const k = anahtar(h.x, h.y);
    if (!gorulen.has(k)) {
      gorulen.add(k);
      kuyruk.push(h);
    }
  };

  while (kuyruk.length) {
    const { x, y } = kuyruk.shift();
    // yürüme / kenardan düşme
    for (const d of [-1, 1]) {
      const nx = x + d;
      if (kaya(nx, y) || sivri(nx, y)) continue;
      ekle(destek(nx, y) ? { x: nx, y } : dus(nx, y));
    }
    // '=' üstündeyse aşağı inme
    if (ch(x, y + 1) === "=") ekle(dus(x, y + 1));
    // zıplama
    if (!kaya(x, y - 1)) {
      for (let tx = x - (azamiBosluk + 1); tx <= x + azamiBosluk + 1; tx++) {
        for (let ty = y - azamiYukselis; ty <= Math.min(Y - 1, y + 24); ty++) {
          if ((tx === x && ty === y) || !duran(tx, ty)) continue;
          const yukselis = y - ty;
          const gap = Math.max(0, Math.abs(tx - x) - 1);
          if (gap > azamiBosluk || yukselis > azamiYukselis) continue;
          if (gap * KARO > yolPx(yukselis) + 1e-9) continue;
          if (zipYoluAcik(x, y, tx, ty, kaya, gap)) ekle({ x: tx, y: ty });
        }
      }
    }
  }

  // havada dokunulabilen hücreler
  const dokunulan = new Set(gorulen);
  for (const k of gorulen) {
    const x = k % G;
    const y = Math.floor(k / G);
    for (let h = 0; h <= AZAMI_YUKSELIS_FIZIK; h++) {
      if (kaya(x, y - h)) break;
      dokunulan.add(anahtar(x, y - h));
      const erisim = Math.floor(yolPx(h) / KARO) + 1;
      for (const d of [-1, 1])
        for (let dx = 1; dx <= erisim; dx++) {
          if (kaya(x + d * dx, y - h)) break;
          dokunulan.add(anahtar(x + d * dx, y - h));
        }
    }
  }
  return {
    duranMi: (x, y) => gorulen.has(anahtar(x, y)),
    ulasilir: (x, y) => dokunulan.has(anahtar(x, y)),
    duranSayisi: gorulen.size,
  };
}

function zipYoluAcik(x, y, tx, ty, kaya, gap) {
  const yon = Math.sign(tx - x);
  if (y - ty > 0) {
    for (let yy = y - 1; yy >= ty; yy--) if (kaya(x, yy)) return false;
    for (let xx = x + yon; yon !== 0 && xx !== tx + yon; xx += yon) if (kaya(xx, ty)) return false;
  } else {
    for (let xx = x + yon; yon !== 0 && xx !== tx + yon; xx += yon) if (kaya(xx, y)) return false;
    for (let yy = y; yy <= ty; yy++) if (kaya(tx, yy)) return false;
  }
  if (gap >= 1) for (let xx = x; xx !== tx + yon; xx += yon) if (kaya(xx, Math.min(y, ty) - 1)) return false;
  return true;
}

function konum(satirlar, c) {
  const l = [];
  satirlar.forEach((s, y) => [...s].forEach((k, x) => k === c && l.push({ x, y })));
  return l;
}

// ---------------------------------------------------------------- çözücü kendi kendini sınar (V8)

const sinir = { azamiBosluk: AZAMI_BOSLUK_FIZIK, azamiYukselis: AZAMI_YUKSELIS_FIZIK };
const harita = (...ic) => bolumYap(ic).harita;
const PE = (h, lim = sinir) => {
  const c = coz(h, lim);
  const e = konum(h, "E")[0];
  return c.ulasilir(e.x, e.y);
};

test("KO-57 (çözücü): yetenek türetme ayarlar.js'ten: 3 karo yükselme, 3 karo boşluk (BOLUM_GENEL ile tutarlı)", () => {
  assert.equal(AZAMI_YUKSELIS_FIZIK, BOLUM_GENEL.MAKS_YUKSELIS_KARO);
  assert.equal(AZAMI_BOSLUK_FIZIK, BOLUM_GENEL.MAKS_BOSLUK_KARO);
  assert.ok(Math.abs(yolPx(0) - 51.67) < 0.01, `yol(0) = ${yolPx(0)}`);
});

test("KO-57 (çözücü): düz koridor erişilebilir", () => {
  assert.equal(PE(harita("", "P.....E")), true);
});

/** P kulesi ile E kulesi arasında g karo genişliğinde, 4 karo derin (çıkılamaz) çukur. */
function cukurHaritasi(g, derinlik = 4) {
  const yol = "P" + ".".repeat(g + 2) + "E";
  const zemin = "#".repeat(2) + ".".repeat(g) + "#".repeat(2);
  return bolumYap(["", "", yol, ...Array.from({ length: derinlik }, () => zemin)]).harita;
}

test("KO-57 (çözücü): 2 karo boşluk aşılır; 3 karo ancak azamiBosluk >= 3 ile; 4 karo hiçbir zaman", () => {
  assert.equal(PE(cukurHaritasi(2), { azamiBosluk: 2, azamiYukselis: 2 }), true, "2 karo boşluk");
  assert.equal(PE(cukurHaritasi(3)), true, "3 karo boşluk (fiziksel sınır)");
  assert.equal(PE(cukurHaritasi(3), { azamiBosluk: 2, azamiYukselis: 3 }), false, "azamiBosluk 2 iken 3 karo aşılamaz");
  assert.equal(PE(cukurHaritasi(4)), false, "4 karo boşluk aşılamaz");
});

test("KO-57 (çözücü): derin çukurdan çıkılamaz, sığ çukurdan (1 karo) çıkılır", () => {
  assert.equal(PE(bolumYap(["", "", "P......E", "##......##"]).harita), true, "sığ çukur");
  assert.equal(PE(cukurHaritasi(6, 5)), false, "geniş ve derin çukur");
});

test("KO-57 (çözücü): basamak 3 karo çıkılır, 4 karo çıkılamaz (azamiYukselis sınırı)", () => {
  const basamakHaritasi = (n) => {
    const g = 10;
    const ic = Array.from({ length: 6 }, () => ".".repeat(g).split(""));
    for (let r = 6 - n; r < 6; r++) for (let c = 5; c < g; c++) ic[r][c] = "#";
    ic[5 - n][8] = "E";
    ic[5][1] = "P";
    return bolumYap(ic.map((s) => s.join(""))).harita;
  };
  assert.equal(PE(basamakHaritasi(1)), true);
  assert.equal(PE(basamakHaritasi(2)), true);
  assert.equal(PE(basamakHaritasi(3)), true);
  assert.equal(PE(basamakHaritasi(4)), false);
  assert.equal(PE(basamakHaritasi(3), { azamiBosluk: 2, azamiYukselis: 2 }), false, "azamiYukselis 2 ise 3 karo basamak yok");
});

test("KO-57 (çözücü): tek yönlü platform alttan çıkılır ve üstünden aşağı inilir", () => {
  const h = bolumYap(["", "..==..", "", "P.....E"]).harita;
  assert.equal(PE(h), true);
  const yukari = bolumYap(["....E.", "....==", "", "", "P....."]).harita; // E, platformun üstünde 4+ karo yukarıda: çıkmak için '=' zinciri gerekir
  assert.equal(PE(yukari), false, "platformlar arası 3 karoyu aşan yükselme");
  const zincir = bolumYap(["....E.", "..===.", "", ".==...", "", "P....."]).harita;
  assert.equal(PE(zincir), true, "'=' platform zinciri ile yükseliş");
});

test("KO-57 (çözücü): sivri kaya üstünde durulamaz; tüm yol sivri kayayla doluysa erişilemez", () => {
  assert.equal(PE(bolumYap(["", "", "P.^.E"]).harita), true, "tek sivri kayanın üstünden zıplanır");
  assert.equal(PE(bolumYap(["", "", "P^^^^^E"]).harita), false, "6 karo sivri kaya: üstünden geçilemez");
});

test("KO-57 (çözücü): tam yükseklikli duvar yolu keser", () => {
  assert.equal(PE(bolumYap(["...#...", "...#...", "...#...", "...#...", "P..#..E"]).harita), false);
});

test("KO-57 (çözücü): havada dokunulan hücreler: zeminden 3 karo yukarıdaki kristal erişilir, 5 karo yukarıdaki erişilmez", () => {
  const h = bolumYap(["", "", "...*", "", "", "P......E"]).harita;
  // '*' P'nin 3 satır üstünde, 3 sütun sağında
  const c = coz(h, sinir);
  const k = konum(h, "*")[0];
  assert.equal(c.ulasilir(k.x, k.y), true);
  const yuksek = bolumYap(["...*", "", "", "", "", "", "P......E"]).harita;
  const c2 = coz(yuksek, sinir);
  const k2 = konum(yuksek, "*")[0];
  assert.equal(c2.ulasilir(k2.x, k2.y), false);
});

// ---------------------------------------------------------------- KO-57: gerçek bölümler

[0, 1, 2].forEach((i) => {
  const ayar = BOLUMLER[i];
  const sinirlar = { azamiBosluk: ayar.azamiBosluk, azamiYukselis: ayar.azamiYukselis };
  const harita = () => Dizin.bolumler[i].harita;

  test(`KO-57: bölüm ${i + 1}: P'den E'ye zorunlu rota sınırlarıyla (boşluk <= ${ayar.azamiBosluk}, basamak <= ${ayar.azamiYukselis}) yol vardır`, () => {
    const h = harita();
    const c = coz(h, sinirlar);
    const e = konum(h, "E")[0];
    assert.equal(c.ulasilir(e.x, e.y), true, `E (${e.x},${e.y}) P'den ulaşılamıyor (duran hücre sayısı ${c.duranSayisi})`);
  });

  test(`KO-57: bölüm ${i + 1}: en az gerekliKristal (${ayar.gerekliKristal}) kristale zorunlu sınırlarla ulaşılır`, () => {
    const h = harita();
    const c = coz(h, sinirlar);
    const ulasilan = konum(h, "*").filter((k) => c.ulasilir(k.x, k.y)).length;
    assert.ok(ulasilan >= ayar.gerekliKristal, `ulaşılan kristal ${ulasilan} < ${ayar.gerekliKristal}`);
  });

  test(`KO-57: bölüm ${i + 1}: her '*' ve her 'C' fiziksel azami hareketle (3 karo boşluk / 3 karo basamak) erişilebilir`, () => {
    const h = harita();
    const c = coz(h, sinir);
    const erisilmeyen = [...konum(h, "*").map((k) => ({ ...k, t: "*" })), ...konum(h, "C").map((k) => ({ ...k, t: "C" }))].filter((k) => !c.ulasilir(k.x, k.y));
    assert.deepEqual(erisilmeyen, [], `erişilemeyen: ${JSON.stringify(erisilmeyen)}`);
  });
});
