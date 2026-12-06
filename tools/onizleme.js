// tools/onizleme.js
// Sprite verilerini (src/art/, src/ui/) ve bölüm haritalarını (src/levels/) PNG dosyalarına çevirir.
// Amaç: ajanların ürettikleri görselleri Read aracıyla açıp GÖREREK kontrol edebilmesi.
// Harici bağımlılık yoktur; yalnızca Node.js'in yerleşik modülleri kullanılır.
//
// Kullanım (proje kökünde):  npm run onizleme
// Çıktı: onizleme/ klasörü (her çalıştırmada silinip yeniden üretilir; elle düzenlenmez)
// Çıkış kodu: herhangi bir sorun (içe aktarma hatası, biçim hatası) varsa 1, yoksa 0.

import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

const KOK = fileURLToPath(new URL("..", import.meta.url));
const CIKTI = join(KOK, "onizleme");
const SPRITE_KLASORLERI = ["src/art", "src/ui"];
const BOLUM_KLASORU = "src/levels";
const KARO_PX = 8; // bölüm önizlemesinde bir karonun piksel boyutu
const IZGARA_ARALIGI = 10; // her 10 karoda bir koordinat çizgisi

const sorunlar = [];
const uretilenler = [];

function sorun(mesaj) {
  sorunlar.push(mesaj);
  console.log(`  ! ${mesaj}`);
}

// ---------------------------------------------------------------------------
// PNG kodlayıcı (RGBA, 8 bit, filtre 0)
// ---------------------------------------------------------------------------
const CRC_TABLOSU = (() => {
  const tablo = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tablo[n] = c >>> 0;
  }
  return tablo;
})();

function crc32(tampon) {
  let c = 0xffffffff;
  for (const bayt of tampon) c = CRC_TABLOSU[(c ^ bayt) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function parca(tur, veri) {
  const uzunluk = Buffer.alloc(4);
  uzunluk.writeUInt32BE(veri.length);
  const turVeVeri = Buffer.concat([Buffer.from(tur, "ascii"), veri]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(turVeVeri));
  return Buffer.concat([uzunluk, turVeVeri, crc]);
}

function pngKodla(genislik, yukseklik, pikseller) {
  const satirBayti = genislik * 4;
  const ham = Buffer.alloc((satirBayti + 1) * yukseklik);
  for (let y = 0; y < yukseklik; y++) {
    const hedef = y * (satirBayti + 1);
    ham[hedef] = 0; // filtre türü: yok
    Buffer.from(pikseller.buffer, pikseller.byteOffset + y * satirBayti, satirBayti).copy(ham, hedef + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(genislik, 0);
  ihdr.writeUInt32BE(yukseklik, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 6; // renk türü: RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    parca("IHDR", ihdr),
    parca("IDAT", deflateSync(ham)),
    parca("IEND", Buffer.alloc(0)),
  ]);
}

class Tuval {
  constructor(genislik, yukseklik, arkaPlan = [0, 0, 0, 255]) {
    this.genislik = genislik;
    this.yukseklik = yukseklik;
    this.pikseller = new Uint8Array(genislik * yukseklik * 4);
    this.dikdortgen(0, 0, genislik, yukseklik, arkaPlan);
  }

  boya(x, y, [r, g, b, a]) {
    if (x < 0 || y < 0 || x >= this.genislik || y >= this.yukseklik) return;
    const i = (y * this.genislik + x) * 4;
    const alfa = a / 255;
    this.pikseller[i] = Math.round(r * alfa + this.pikseller[i] * (1 - alfa));
    this.pikseller[i + 1] = Math.round(g * alfa + this.pikseller[i + 1] * (1 - alfa));
    this.pikseller[i + 2] = Math.round(b * alfa + this.pikseller[i + 2] * (1 - alfa));
    this.pikseller[i + 3] = 255;
  }

  dikdortgen(x, y, g, y2, renk) {
    for (let yy = y; yy < y + y2; yy++) for (let xx = x; xx < x + g; xx++) this.boya(xx, yy, renk);
  }

  kaydet(dosyaAdi) {
    const yol = join(CIKTI, dosyaAdi);
    writeFileSync(yol, pngKodla(this.genislik, this.yukseklik, this.pikseller));
    uretilenler.push(`onizleme/${dosyaAdi}`);
  }
}

// ---------------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------------
const MACENTA = [255, 0, 255, 255];

function renkCoz(deger) {
  if (typeof deger !== "string") return null;
  const eslesme = deger.trim().match(/^#([0-9a-f]+)$/i);
  if (!eslesme) return null;
  let h = eslesme[1];
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  if (h.length !== 6 && h.length !== 8) return null;
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
    h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255,
  ];
}

function guvenliAd(metin) {
  return String(metin).replace(/[^a-zA-Z0-9_-]/g, "_");
}

function jsDosyalari(goreliKlasor) {
  const klasor = join(KOK, goreliKlasor);
  if (!existsSync(klasor)) return [];
  return readdirSync(klasor, { recursive: true })
    .map(String)
    .filter((ad) => ad.endsWith(".js"))
    .sort()
    .map((ad) => ({ goreli: `${goreliKlasor}/${ad.replaceAll("\\", "/")}`, tam: join(klasor, ad) }));
}

async function iceAktar(dosya) {
  try {
    return await import(pathToFileURL(dosya.tam).href);
  } catch (hata) {
    sorun(`${dosya.goreli} içe aktarılamadı: ${hata.message} (modül düzeyinde tarayıcı API'si kullanılıyor olabilir)`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Sprite önizlemesi
// ---------------------------------------------------------------------------
function spriteMi(deger) {
  return (
    deger !== null &&
    typeof deger === "object" &&
    deger.palet !== null &&
    typeof deger.palet === "object" &&
    Array.isArray(deger.kareler) &&
    deger.kareler.length > 0 &&
    deger.kareler.every((kare) => Array.isArray(kare))
  );
}

function spriteCiz(ad, sprite, kaynak) {
  const palet = {};
  for (const [anahtar, deger] of Object.entries(sprite.palet)) {
    if (anahtar.length !== 1 || anahtar === ".") {
      sorun(`${kaynak} → ${ad}: palet anahtarı "${anahtar}" tek karakter olmalı ve "." olmamalı`);
      continue;
    }
    const renk = renkCoz(deger);
    if (!renk) sorun(`${kaynak} → ${ad}: "${anahtar}" için renk çözülemedi (${deger})`);
    palet[anahtar] = renk ?? MACENTA;
  }

  const kareBoyutlari = sprite.kareler.map((kare) => ({
    g: Math.max(0, ...kare.map((satir) => String(satir).length)),
    y: kare.length,
  }));
  const enGenis = Math.max(...kareBoyutlari.map((b) => b.g));
  const enYuksek = Math.max(...kareBoyutlari.map((b) => b.y));
  if (enGenis === 0 || enYuksek === 0) {
    sorun(`${kaynak} → ${ad}: boş kare`);
    return;
  }

  sprite.kareler.forEach((kare, k) => {
    const genislikler = new Set(kare.map((satir) => String(satir).length));
    if (genislikler.size > 1) sorun(`${kaynak} → ${ad}: ${k}. karede satır uzunlukları eşit değil`);
    if (kareBoyutlari[k].g !== enGenis || kareBoyutlari[k].y !== enYuksek)
      sorun(`${kaynak} → ${ad}: ${k}. karenin boyutu (${kareBoyutlari[k].g}×${kareBoyutlari[k].y}) diğerlerinden farklı`);
  });

  const olcek = Math.max(4, Math.ceil(64 / enYuksek));
  const bosluk = 4;
  const genislik = sprite.kareler.length * (enGenis * olcek + bosluk) + bosluk;
  const yukseklik = enYuksek * olcek + bosluk * 2;
  const tuval = new Tuval(genislik, yukseklik, [40, 40, 48, 255]);
  const bilinmeyenler = new Set();

  sprite.kareler.forEach((kare, k) => {
    const ox = bosluk + k * (enGenis * olcek + bosluk);
    const oy = bosluk;
    // Saydamlığı görünür kılmak için dama deseni
    for (let y = 0; y < enYuksek; y++) {
      for (let x = 0; x < enGenis; x++) {
        const dama = (x + y) % 2 === 0 ? [70, 70, 80, 255] : [90, 90, 100, 255];
        tuval.dikdortgen(ox + x * olcek, oy + y * olcek, olcek, olcek, dama);
      }
    }
    kare.forEach((satir, y) => {
      [...String(satir)].forEach((karakter, x) => {
        if (karakter === ".") return;
        let renk = palet[karakter];
        if (!renk) {
          bilinmeyenler.add(karakter);
          renk = MACENTA;
        }
        tuval.dikdortgen(ox + x * olcek, oy + y * olcek, olcek, olcek, renk);
      });
    });
  });

  if (bilinmeyenler.size > 0)
    sorun(`${kaynak} → ${ad}: palette olmayan karakter(ler) macenta çizildi: ${[...bilinmeyenler].join(" ")}`);

  const dosyaAdi = `sprite-${guvenliAd(kaynak.replace(/^src\//, "").replace(/\.js$/, ""))}-${guvenliAd(ad)}.png`;
  tuval.kaydet(dosyaAdi);
  console.log(`  ✓ ${ad}: ${sprite.kareler.length} kare, ${enGenis}×${enYuksek} piksel → ${dosyaAdi}`);
}

// ---------------------------------------------------------------------------
// Bölüm önizlemesi
// ---------------------------------------------------------------------------
const KARO_RENKLERI = {
  "#": [110, 110, 130, 255], // kaya
  ".": [18, 18, 28, 255], // boşluk
  "=": [170, 115, 60, 255], // tek yönlü platform
  P: [60, 220, 90, 255], // oyuncu başlangıcı
  E: [70, 140, 255, 255], // çıkış kapısı
  "*": [255, 220, 60, 255], // ışık kristali
  C: [80, 230, 230, 255], // kontrol noktası
  "^": [230, 60, 60, 255], // sivri kaya
  B: [170, 90, 230, 255], // yarasa
  S: [150, 230, 60, 255], // balçık
};

function bolumCiz(bolum, kaynak) {
  const harita = bolum?.harita;
  if (!Array.isArray(harita) || harita.length === 0) {
    sorun(`${kaynak}: varsayılan dışa aktarımda "harita" dizisi yok`);
    return;
  }
  const genislikler = new Set(harita.map((satir) => String(satir).length));
  if (genislikler.size > 1) sorun(`${kaynak}: harita satırlarının uzunlukları eşit değil (${[...genislikler].join(", ")})`);

  const karoG = Math.max(...genislikler);
  const karoY = harita.length;
  const tuval = new Tuval(karoG * KARO_PX, karoY * KARO_PX, [0, 0, 0, 255]);
  const sayac = {};
  const bilinmeyenler = new Set();

  harita.forEach((satir, y) => {
    [...String(satir)].forEach((karakter, x) => {
      sayac[karakter] = (sayac[karakter] ?? 0) + 1;
      let renk = KARO_RENKLERI[karakter];
      if (!renk) {
        bilinmeyenler.add(karakter);
        renk = MACENTA;
      }
      tuval.dikdortgen(x * KARO_PX, y * KARO_PX, KARO_PX, KARO_PX, renk);
    });
  });

  // Konum okumayı kolaylaştıran ızgara (her 10 karoda bir, yarı saydam)
  for (let x = 0; x < karoG; x += IZGARA_ARALIGI)
    tuval.dikdortgen(x * KARO_PX, 0, 1, karoY * KARO_PX, [255, 255, 255, 60]);
  for (let y = 0; y < karoY; y += IZGARA_ARALIGI)
    tuval.dikdortgen(0, y * KARO_PX, karoG * KARO_PX, 1, [255, 255, 255, 60]);

  if (bilinmeyenler.size > 0) sorun(`${kaynak}: tanımsız karakter(ler) macenta çizildi: ${[...bilinmeyenler].join(" ")}`);

  const dosyaAdi = `bolum-${guvenliAd(kaynak.replace(/^src\/levels\//, "").replace(/\.js$/, ""))}.png`;
  tuval.kaydet(dosyaAdi);
  const ozet = Object.entries(sayac)
    .filter(([k]) => k !== "." && k !== "#")
    .map(([k, n]) => `${k}:${n}`)
    .join(" ");
  console.log(`  ✓ ${bolum.ad ?? kaynak}: ${karoG}×${karoY} karo (${ozet}) → ${dosyaAdi}`);
}

// ---------------------------------------------------------------------------
// Ana akış
// ---------------------------------------------------------------------------
async function calistir() {
  rmSync(CIKTI, { recursive: true, force: true });
  mkdirSync(CIKTI, { recursive: true });

  console.log("Sprite'lar:");
  let spriteSayisi = 0;
  for (const klasor of SPRITE_KLASORLERI) {
    for (const dosya of jsDosyalari(klasor)) {
      const modul = await iceAktar(dosya);
      if (!modul) continue;
      for (const [ad, deger] of Object.entries(modul)) {
        if (spriteMi(deger)) {
          spriteCiz(ad === "default" ? "varsayilan" : ad, deger, dosya.goreli);
          spriteSayisi++;
        } else if (deger && typeof deger === "object" && !Array.isArray(deger)) {
          // { fener: {...}, yarasa: {...} } gibi gruplanmış sprite'lar
          for (const [altAd, altDeger] of Object.entries(deger)) {
            if (spriteMi(altDeger)) {
              spriteCiz(`${ad}.${altAd}`, altDeger, dosya.goreli);
              spriteSayisi++;
            }
          }
        }
      }
    }
  }
  if (spriteSayisi === 0) console.log("  (henüz sprite yok)");

  console.log("Bölümler:");
  const bolumDosyalari = jsDosyalari(BOLUM_KLASORU).filter((d) => !/(^|\/)index\.js$/.test(d.goreli));
  for (const dosya of bolumDosyalari) {
    const modul = await iceAktar(dosya);
    if (modul) bolumCiz(modul.default, dosya.goreli);
  }
  if (bolumDosyalari.length === 0) console.log("  (henüz bölüm yok)");

  console.log(`\n${uretilenler.length} PNG üretildi. Görmek için: Read ile onizleme/ içindeki dosyayı aç.`);
  if (sorunlar.length > 0) {
    console.log(`${sorunlar.length} sorun bulundu (yukarıda "!" ile işaretli).`);
    process.exitCode = 1;
  }
}

await calistir();
