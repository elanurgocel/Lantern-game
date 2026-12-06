// tools/izlenebilirlik.js — tests/IZLENEBILIRLIK.md dosyasını üretir: KO-01…KO-70 -> test dosyası ve test adı.
// Test adlarını tests/*.test.js içindeki `test("KO-xx: ...")` çağrılarından, ölçüt özetlerini docs/oyun-tasarim-belgesi.md'den okur.
// Kullanım: npm run izlenebilirlik
// `izlenebilirlikTara()` testlerce de kullanılır (tests/izlenebilirlik.test.js).

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KOK = fileURLToPath(new URL("..", import.meta.url));

export const ELLE = [
  ["EL-01", "Işık dairesi dışı siyah, kenar bandı tramlı, düşük ışıkta titreme gözle seçilebilir", "görsel; otomatik test yalnızca alfa tablosunu doğrular (motor.test.js: isikAlfasi/karanlikAlfaDizisi), gözle görünüm elle"],
  ["EL-02", "Sprite'lar önizlemede okunaklı; sönük kare ayırt edilebilir", "görsel; `npm run onizleme` PNG'sini Read ile açarak; biçim/palet/kare sayısı sprite.test.js'te otomatik"],
  ["EL-03", "Her ses efekti belirtilen karakterde, ayırt edilir, kulak tırmalamaz; müzik döngü noktasında tık yapmaz", "işitsel; otomatik testler yalnızca yapıyı (ses.test.js: tanım, süre, gain sınırı) doğrular"],
  ["EL-04", "Tarayıcıda tam sayı ölçek, bulanıklık yok", "tarayıcı gerekir; tamSayiOlcek/ctxHazirla mantığı motor.test.js'te otomatik"],
  ["EL-05", "Başlıktaki ilk tuşla müzik/ses başlar (otomatik oynatma kısıtı)", "tarayıcı gerekir; etkinleştirme akışı ses.test.js'te sahte AudioContext ile otomatik"],
  ["EL-06", "Windows %125/%150 ekran ölçeğinde (devicePixelRatio 1.25/1.5) piksellerin eşit boyutlu görünmesi; imageSmoothingEnabled'ın tarayıcıda gerçekten kapalı kalması", "tarayıcı gerekir; Node'da tuval sahtesi HTML belirtimini taklit eder (entegrasyon.test.js: imageSmoothingEnabled testi), ancak gerçek tarayıcı davranışı elle denenmelidir"],
  ["EL-07", "Bölüm 2 ve 3'ün DÜŞMANLARLA gerçek bir oyuncu tarafından bitirilebilirliği ve adaleti", "simulasyon.test.js yalnızca araziyi, kristalleri, kapıyı ve ışık bütçesini düşmansız kanıtlar; düşmanlara tepki veren bir bot yoktur (düşmanlı betik hasar alır; bilgi olarak raporlanır)"],
  ["EL-08", "Tarayıcıda kare hızı: karanlık katmanı + sprite çizimi 60 FPS'i korur (Node ölçümü: karanlikAlfaDizisi ~0.23 ms/kare)", "tarayıcı gerekir; putImageData/drawImage maliyeti Node'da ölçülemez"],
  ["EL-09", "Kaya karolarının görünümü: karoVaryanti desenli mi (dikey komşular hiç aynı varyantı almıyor, yatayda %18)", "görsel; tek başına yanlış sayılmaz, rapora yazıldı"],
];

/** tests/*.test.js içindeki test adlarını döndürür: [{ dosya, ad }] */
export function testAdlari() {
  const klasor = join(KOK, "tests");
  const sonuc = [];
  for (const dosya of readdirSync(klasor).filter((d) => d.endsWith(".test.js")).sort()) {
    const kaynak = readFileSync(join(klasor, dosya), "utf8");
    const re = /(?<![\w.])test\(\s*(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
    for (const m of kaynak.matchAll(re)) sonuc.push({ dosya: `tests/${dosya}`, ad: m[2].replace(/\\(["'`\\])/g, "$1") });
  }
  return sonuc;
}

/** KO numarası -> { ozet, testler: [{dosya, ad}] } */
export function izlenebilirlikTara() {
  const belge = readFileSync(join(KOK, "docs", "oyun-tasarim-belgesi.md"), "utf8");
  const ozetler = new Map();
  for (const m of belge.matchAll(/^- KO-(\d\d): (.*)$/gm)) ozetler.set(Number(m[1]), m[2]);
  const harita = new Map();
  for (const [n, ozet] of ozetler) harita.set(n, { ozet, testler: [] });
  for (const t of testAdlari()) {
    for (const m of t.ad.matchAll(/KO-(\d\d)/g)) {
      const n = Number(m[1]);
      if (harita.has(n)) harita.get(n).testler.push(t);
    }
  }
  return harita;
}

function md(harita) {
  const satirlar = [];
  satirlar.push("# İzlenebilirlik: kabul ölçütü -> test");
  satirlar.push("");
  satirlar.push("Bu dosya `npm run izlenebilirlik` ile üretilir (tools/izlenebilirlik.js); elle düzenlenmez. Kaynak: docs/oyun-tasarim-belgesi.md bölüm 13 ve tests/*.test.js içindeki `KO-xx` ile başlayan test adları.");
  satirlar.push("");
  satirlar.push("## KO-01 … KO-70");
  satirlar.push("");
  satirlar.push("| KO | Ölçüt (özet) | Test dosyası | Test adı |");
  satirlar.push("|---|---|---|---|");
  const eksik = [];
  for (const [n, { ozet, testler }] of [...harita.entries()].sort((a, b) => a[0] - b[0])) {
    const kisa = ozet.length > 110 ? `${ozet.slice(0, 107)}...` : ozet;
    const etiket = `KO-${String(n).padStart(2, "0")}`;
    if (testler.length === 0) {
      eksik.push(etiket);
      satirlar.push(`| ${etiket} | ${kisa.replaceAll("|", "\\|")} | — | **testi yok** |`);
      continue;
    }
    const dosyalar = [...new Set(testler.map((t) => t.dosya.replace("tests/", "")))].join(", ");
    const adlar = testler.map((t) => t.ad.replaceAll("|", "\\|")).join("<br>");
    satirlar.push(`| ${etiket} | ${kisa.replaceAll("|", "\\|")} | ${dosyalar} | ${adlar} |`);
  }
  satirlar.push("");
  satirlar.push("## Testi olmayan ölçütler");
  satirlar.push("");
  satirlar.push(eksik.length ? eksik.join(", ") : "Yok: KO-01…KO-70'in her biri en az bir testle eşlenmiştir.");
  satirlar.push("");
  satirlar.push("## Oyun testine / elle doğrulamaya bırakılanlar (otomatik test edilemez)");
  satirlar.push("");
  satirlar.push("| Kod | Konu | Gerekçe ve otomatik kısım |");
  satirlar.push("|---|---|---|");
  for (const [k, konu, gerekce] of ELLE) satirlar.push(`| ${k} | ${konu} | ${gerekce} |`);
  satirlar.push("");
  satirlar.push("Oyun testi soruları (zıplama adaleti, ışık temposu, düşman adaleti, bölüm kademesi, toplam süre 10–15 dk, kapı hedefi anlaşılırlığı) tasarım belgesi bölüm 14'tedir; insan değerlendirir, otomatik test yoktur.");
  satirlar.push("");
  satirlar.push("Kısmen elle: KO-64/KO-65 yalnızca ses TANIMINI ve olay eşlemesini doğrular, sesin kulağa gelişi EL-03'tür. KO-04 yalnızca ölçek hesabını doğrular, bulanıklığın yokluğu EL-04'tür.");
  satirlar.push("");
  return satirlar.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const harita = izlenebilirlikTara();
  writeFileSync(join(KOK, "tests", "IZLENEBILIRLIK.md"), md(harita), "utf8");
  const eksik = [...harita.entries()].filter(([, v]) => v.testler.length === 0).map(([n]) => n);
  console.log(`tests/IZLENEBILIRLIK.md yazıldı. KO sayısı: ${harita.size}; testi olmayan: ${eksik.length ? eksik.join(", ") : "yok"}`);
}
