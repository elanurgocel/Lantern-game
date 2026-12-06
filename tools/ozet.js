// tools/ozet.js — testleri çalıştırır ve sonucu "beklenen başarısızlık (modül yok)" ile "gerçek hata" diye ayırarak özetler.
// Kullanım: npm run ozet
// Sınıflandırma, başarısız testin hata mesajının önekine göre yapılır (bkz. tests/yardimci/ortak.js `yukle`):
//   MODUL_YOK        -> modül henüz yok (Faz 2'de beklenen)
//   IMPORT_HATASI    -> modül var ama içe aktarılamıyor (test edilebilirlik kuralı ihlali olabilir)
//   DISA_AKTARIM_YOK -> modül var ama sözleşmedeki dışa aktarım eksik
//   diğer            -> modül var, test başarısız (gerçek hata)

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "node:test";

const KOK = fileURLToPath(new URL("..", import.meta.url));
const TEST_KLASORU = join(KOK, "tests");
const dosyalar = readdirSync(TEST_KLASORU)
  .filter((d) => d.endsWith(".test.js"))
  .sort()
  .map((d) => join(TEST_KLASORU, d));

const sonuc = { gecen: 0, kalan: [], dosyaBasina: new Map() };

function hataMetni(e) {
  const hata = e?.details?.error;
  const ham = hata?.cause?.message ?? hata?.message ?? String(hata ?? "");
  return String(ham);
}

function siniflandir(mesaj) {
  if (mesaj.startsWith("MODUL_YOK")) return "modul-yok";
  if (mesaj.startsWith("IMPORT_HATASI")) return "import-hatasi";
  if (mesaj.startsWith("DISA_AKTARIM_YOK")) return "disa-aktarim-yok";
  return "gercek";
}

const akis = run({ files: dosyalar, concurrency: true, timeout: 600000 });
for await (const olay of akis) {
  if (olay.type !== "test:pass" && olay.type !== "test:fail") continue;
  const d = olay.data;
  if (d.details?.type === "suite") continue;
  const dosya = d.file ? d.file.replace(KOK, "").replaceAll("\\", "/") : "?";
  const kayit = sonuc.dosyaBasina.get(dosya) ?? { gecen: 0, kalan: 0 };
  if (olay.type === "test:pass") {
    sonuc.gecen++;
    kayit.gecen++;
  } else {
    const mesaj = hataMetni(d);
    sonuc.kalan.push({ dosya, ad: d.name, mesaj, sinif: siniflandir(mesaj) });
    kayit.kalan++;
  }
  sonuc.dosyaBasina.set(dosya, kayit);
}

const toplam = sonuc.gecen + sonuc.kalan.length;
const gruplar = { "modul-yok": [], "import-hatasi": [], "disa-aktarim-yok": [], gercek: [] };
for (const k of sonuc.kalan) gruplar[k.sinif].push(k);

console.log("\n=== TEST ÖZETİ ===");
console.log(`Toplam: ${toplam}  Geçen: ${sonuc.gecen}  Kalan: ${sonuc.kalan.length}`);
console.log(`  modül henüz yok (beklenen): ${gruplar["modul-yok"].length}`);
console.log(`  modül var ama içe aktarılamıyor: ${gruplar["import-hatasi"].length}`);
console.log(`  modül var ama sözleşme dışa aktarımı eksik: ${gruplar["disa-aktarim-yok"].length}`);
console.log(`  modül var ama test başarısız (gerçek hata): ${gruplar.gercek.length}`);

console.log("\nDosya başına:");
for (const [dosya, k] of [...sonuc.dosyaBasina.entries()].sort()) console.log(`  ${dosya.padEnd(34)} geçen ${String(k.gecen).padStart(3)}  kalan ${String(k.kalan).padStart(3)}`);

const eksikModuller = new Set(gruplar["modul-yok"].map((k) => k.mesaj.match(/MODUL_YOK: (\S+)/)?.[1]).filter(Boolean));
if (eksikModuller.size) console.log(`\nHenüz yazılmamış modüller: ${[...eksikModuller].sort().join(", ")}`);

for (const [baslik, liste] of [["İÇE AKTARMA HATASI", gruplar["import-hatasi"]], ["DIŞA AKTARIM EKSİK", gruplar["disa-aktarim-yok"]], ["GERÇEK HATA", gruplar.gercek]]) {
  if (!liste.length) continue;
  console.log(`\n--- ${baslik} (${liste.length}) ---`);
  for (const k of liste) console.log(`* [${k.dosya}] ${k.ad}\n    ${k.mesaj.split("\n")[0]}`);
}

process.exitCode = gruplar.gercek.length + gruplar["import-hatasi"].length + gruplar["disa-aktarim-yok"].length > 0 ? 1 : 0;
