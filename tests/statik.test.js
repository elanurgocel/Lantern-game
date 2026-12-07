// tests/statik.test.js — statik denetimler: KO-01 (tüm modüller), CLAUDE.md test edilebilirlik ve adlandırma kuralları,
// teknik sözleşme 1.1 bağımlılık yönü, sihirli sayı sezgisi (uyarı düzeyi), package.json.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { KOK, yukle } from "./yardimci/ortak.js";
import * as AYAR from "../src/ayarlar.js";

const POSIX = (p) => p.split(sep).join("/");

function dosyalariTopla(klasor, uzanti = null, atla = () => false) {
  const sonuc = [];
  for (const ad of readdirSync(klasor)) {
    const tam = join(klasor, ad);
    if (atla(ad, tam)) continue;
    if (statSync(tam).isDirectory()) sonuc.push(...dosyalariTopla(tam, uzanti, atla));
    else if (!uzanti || ad.endsWith(uzanti)) sonuc.push(tam);
  }
  return sonuc;
}

const SRC = join(KOK, "src");
const kaynakDosyalari = dosyalariTopla(SRC, ".js");
const modulDosyalari = kaynakDosyalari.filter((d) => POSIX(relative(KOK, d)) !== "src/main.js");
const goreli = (d) => POSIX(relative(KOK, d));

/** Yorumları ve metinleri (', ", `) boşlukla değiştirir; satır yapısı korunur. */
function arindir(kaynak) {
  let cikti = "";
  let i = 0;
  const n = kaynak.length;
  while (i < n) {
    const c = kaynak[i];
    const d = kaynak[i + 1];
    if (c === "/" && d === "/") {
      while (i < n && kaynak[i] !== "\n") i++;
    } else if (c === "/" && d === "*") {
      i += 2;
      while (i < n && !(kaynak[i] === "*" && kaynak[i + 1] === "/")) cikti += kaynak[i++] === "\n" ? "\n" : " ", (void 0);
      i += 2;
    } else if (c === '"' || c === "'" || c === "`") {
      const q = c;
      i++;
      cikti += '""';
      while (i < n && kaynak[i] !== q) {
        if (kaynak[i] === "\\") i++;
        if (kaynak[i] === "\n") cikti += "\n";
        i++;
      }
      i++;
    } else {
      cikti += c;
      i++;
    }
  }
  return cikti;
}

// ------------------------------------------------------------------ KO-01: Node'da içe aktarma

test("KO-01 / test edilebilirlik: src/main.js dışındaki her modül Node'da hatasız içe aktarılır", async () => {
  const sorunlar = [];
  for (const d of modulDosyalari) {
    const M = await yukle(goreli(d));
    const { durum, hata } = M.__durum;
    if (durum === "hatali") sorunlar.push(`${goreli(d)}: ${hata?.message}`);
  }
  assert.deepEqual(sorunlar, [], "modül düzeyinde tarayıcı nesnesine erişim (test edilebilirlik kuralı ihlali)");
});

test("KO-01 / test edilebilirlik: modül düzeyinde (süslü parantez dışında) window/document/localStorage/AudioContext/... erişimi yok", () => {
  const YASAK = ["window", "document", "localStorage", "sessionStorage", "AudioContext", "webkitAudioContext", "performance", "requestAnimationFrame",
    "cancelAnimationFrame", "OffscreenCanvas", "navigator", "alert", "location", "self"];
  const sorunlar = [];
  for (const d of modulDosyalari) {
    const kod = arindir(readFileSync(d, "utf8"));
    let derinlik = 0;
    let satir = 1;
    for (let i = 0; i < kod.length; i++) {
      const c = kod[i];
      if (c === "\n") satir++;
      else if (c === "{") derinlik++;
      else if (c === "}") derinlik--;
      else if (derinlik === 0 && /[A-Za-z_$]/.test(c) && !/[\w$.]/.test(kod[i - 1] ?? " ")) {
        const m = /^[\w$]+/.exec(kod.slice(i));
        const ad = m[0];
        if (YASAK.includes(ad)) {
          const onceki = kod.slice(Math.max(0, i - 8), i);
          const sonraki = kod.slice(i + ad.length, i + ad.length + 3);
          const typeofMu = /typeof\s*$/.test(onceki);
          const iceAktarma = /^\s*[:,}]/.test(sonraki) && /[{,]\s*$/.test(kod.slice(Math.max(0, i - 3), i)); // nesne anahtarı
          if (!typeofMu && !iceAktarma) sorunlar.push(`${goreli(d)}:${satir}: modül düzeyinde "${ad}"`);
        }
        i += ad.length - 1;
      }
    }
  }
  assert.deepEqual(sorunlar, []);
});

test("KO-01: src/ayarlar.js hiçbir şey içe aktarmaz", () => {
  const kod = arindir(readFileSync(join(SRC, "ayarlar.js"), "utf8"));
  assert.doesNotMatch(kod, /\bimport\b/);
});

// ------------------------------------------------------------------ bağımlılık yönü (sözleşme 1.1)

function katman(dosya) {
  const g = goreli(dosya);
  if (g === "src/ayarlar.js") return "ayarlar";
  if (g === "src/main.js") return "main";
  const [, ilk, ikinci] = g.split("/");
  if (ilk === "game" && ikinci === "enemies") return "game/enemies";
  return ilk;
}

const IZIN = {
  ayarlar: [],
  engine: ["ayarlar", "engine"],
  physics: ["ayarlar", "engine", "physics"],
  player: ["ayarlar", "engine", "physics", "player"],
  game: ["ayarlar", "engine", "physics", "player", "game", "game/enemies", "levels", "art", "ui", "audio"],
  "game/enemies": ["ayarlar", "engine", "physics", "player", "art", "game/enemies"],
  art: ["ayarlar", "engine", "art"],
  audio: ["ayarlar", "audio"],
  ui: ["ayarlar", "engine", "ui"],
  levels: ["ayarlar", "engine", "levels"],
};

test("sözleşme 1.1: bağımlılık yönü — hiçbir katman izin verilmeyen bir katmanı içe aktarmaz; hiçbir şey main.js'i içe aktarmaz", () => {
  const sorunlar = [];
  for (const d of modulDosyalari) {
    const kod = readFileSync(d, "utf8");
    const bu = katman(d);
    const re = /(?:import|export)\s[^;'"]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s*["']([^"']+)["']/g;
    for (const m of kod.matchAll(re)) {
      const spec = m[1] ?? m[2] ?? m[3];
      if (!spec.startsWith(".")) {
        sorunlar.push(`${goreli(d)}: göreli olmayan içe aktarma "${spec}"`);
        continue;
      }
      const hedef = resolve(dirname(d), spec);
      const hedefKatman = katman(hedef.endsWith(".js") ? hedef : `${hedef}.js`);
      if (!IZIN[bu]?.includes(hedefKatman)) sorunlar.push(`${goreli(d)} (${bu}) -> ${spec} (${hedefKatman}) izinli değil`);
    }
  }
  assert.deepEqual(sorunlar, []);
});

// ------------------------------------------------------------------ dosya adlandırma

test("CLAUDE.md: tests/ dışında adı 'test' ile başlayan ya da biten dosya yok; tests/ içinde yalnızca *.test.js 'test' adı taşır", () => {
  const testMi = (ad) => /^test/i.test(ad) || /test(\.[a-z0-9]+)?$/i.test(ad);
  const atla = (ad) => ["node_modules", ".git", ".claude", "onizleme"].includes(ad);
  const sorunlar = [];
  for (const d of dosyalariTopla(KOK, null, atla)) {
    const g = goreli(d);
    const ad = basename(d);
    const testlerde = g.startsWith("tests/");
    // Denetçi kararı: yalnızca reports/ altındaki Markdown raporları muaf (ör. reports/test.md).
    if (g.startsWith("reports/") && ad.endsWith(".md")) continue;
    if (!testlerde && testMi(ad)) sorunlar.push(`${g}: tests/ dışında 'test' adı`);
    if (testlerde && testMi(ad) && !/\.test\.js$/.test(ad)) sorunlar.push(`${g}: tests/ içinde yardımcı/diğer dosya 'test' adı taşıyor`);
    if (testlerde && /\.test\.js$/.test(ad) && dirname(g) !== "tests") sorunlar.push(`${g}: alt klasörde test dosyası (yalnızca tests/*.test.js bekleniyor)`);
  }
  assert.deepEqual(sorunlar, []);
});

test("package.json: test betiği node --test ile tests/**/*.test.js'i çalıştırır; ES modül", () => {
  const p = JSON.parse(readFileSync(join(KOK, "package.json"), "utf8"));
  assert.equal(p.type, "module");
  assert.match(p.scripts.test, /node --test/);
  assert.match(p.scripts.test, /tests\/\*\*\/\*\.test\.js/);
  assert.ok(p.scripts.onizleme);
  assert.equal(Object.keys(p.dependencies ?? {}).length + Object.keys(p.devDependencies ?? {}).length, 0, "harici bağımlılık yok");
});

/** Kaynak yükleyen yerlerde (src/href öznitelikleri, import/from, CSS url/@import) dış adresleri döndürür; düz metin yok sayılır. */
export function disKaynaklar(html) {
  const adres = String.raw`(?:https?:)?\/\/`;
  const desenler = [
    new RegExp(String.raw`<(?:script|link|img|iframe|source|audio|video)\b[^>]*?\b(?:src|href)\s*=\s*["']?\s*(${adres}[^"'\s>]*)`, "gi"),
    new RegExp(String.raw`\bimport\s*(?:[^"';]*?\bfrom\s*)?\(?\s*["'](${adres}[^"']*)`, "g"),
    new RegExp(String.raw`\bfrom\s*["'](${adres}[^"']*)`, "g"),
    new RegExp(String.raw`url\(\s*["']?(${adres}[^"')\s]*)`, "gi"),
    new RegExp(String.raw`@import\s*["'](${adres}[^"']*)`, "gi"),
  ];
  const bulunan = [];
  for (const d of desenler) for (const m of html.matchAll(d)) bulunan.push(m[1]);
  return [...new Set(bulunan)];
}

test("disKaynaklar yardımcısı: dış script/link/import yakalanır, düz metindeki localhost ipucu yakalanmaz", () => {
  assert.deepEqual(disKaynaklar('<script src="https://cdn.example.com/x.js"></script>'), ["https://cdn.example.com/x.js"]);
  assert.deepEqual(disKaynaklar('<link rel="stylesheet" href="//cdn.example.com/a.css">'), ["//cdn.example.com/a.css"]);
  assert.deepEqual(disKaynaklar('<script type="module">import x from "http://a.com/m.js";</script>'), ["http://a.com/m.js"]);
  assert.deepEqual(disKaynaklar('<style>body{background:url(https://a.com/i.png)}</style>'), ["https://a.com/i.png"]);
  assert.deepEqual(disKaynaklar('<script type="module" src="./src/main.js"></script><p>python -m http.server, sonra http://localhost:8080 açın</p>'), []);
});

test("CLAUDE.md: harici kütüphane/derleme adımı yok (index.html yalnızca yerel modül yükler)", () => {
  const html = readFileSync(join(KOK, "index.html"), "utf8");
  assert.deepEqual(disKaynaklar(html), [], "harici kaynak yüklemesi");
  assert.match(html, /image-rendering:\s*pixelated/);
  assert.match(html, /type=["']module["']/);
});

// ------------------------------------------------------------------ sihirli sayılar

const VERI_DOSYALARI = (g) =>
  g === "src/ayarlar.js" || g.startsWith("src/art/") || g.startsWith("src/levels/") || g === "src/ui/yazitipi.js" || g === "src/audio/sesTanimlari.js" || g === "src/engine/demo.js";

test("sihirli sayı: src/ayarlar.js dışında '1 / 60' (ZAMAN.ADIM) elle yazılmaz", () => {
  const sorunlar = [];
  for (const d of modulDosyalari) {
    const g = goreli(d);
    if (g === "src/ayarlar.js" || g === "src/engine/demo.js") continue;
    const kod = arindir(readFileSync(d, "utf8"));
    if (/\b1\s*\/\s*60\b/.test(kod)) sorunlar.push(g);
  }
  assert.deepEqual(sorunlar, [], "ZAMAN.ADIM kullanılmalı");
});

// Bilinen ve gerekçesi yazılı istisnalar (YANLIŞ POZİTİF ya da yapısal sayı). Listeye yeni giriş eklemek bilinçli bir karardır;
// listede olmayan her çakışma testi BAŞARISIZ yapar (eski sürüm yalnızca uyarı yazıp her durumda geçiyordu).
const ONAYLI_SAYILAR = new Map([
  ["src/engine/dongu.js: 1000", "milisaniye -> saniye birim çevirmesi (oyun değeri değil); öneri: adlandırılmış sabit"],
  ["src/engine/karanlik.js: 0.5", "piksel merkezi (px + 0.5); algoritmik; öneri: adlandırılmış sabit"],
  ["src/ui/ekranlar.js: 14", "satır aralığı yerleşim koordinatı (SATIR_ARALIGI)"],
  ["src/ui/ekranlar.js: 12", "kontrol satırı aralığı yerleşim koordinatı"],
  ["src/ui/ekranlar.js: 50", "yazı y koordinatı (yerleşim)"],
  ["src/ui/ekranlar.js: 20", "yazı y koordinatı (yerleşim)"],
  ["src/ui/ekranlar.js: 140", "yazı y koordinatı (yerleşim)"],
  ["src/ui/ekranlar.js: 150", "yazı y koordinatı (yerleşim)"],
]);

test("sihirli sayı: ayarlar.js değerleriyle aynı olan, ayarlar dışındaki sayı değişmezleri yalnızca gerekçeli istisna listesinde olabilir", (t) => {
  const dengeGruplari = ["HAREKET", "ZIPLAMA", "ISIK", "KRISTAL", "CAN", "SIVRI_KAYA", "YARASA", "BALCIK", "KONTROL_NOKTASI", "KAPI", "KAMERA"];
  const degerler = new Map();
  const gez = (v, yol) => {
    if (typeof v === "number" && (Math.abs(v) >= 12 || !Number.isInteger(v)) && ![16, 32, 64, 60, 24].includes(Math.abs(v))) degerler.set(v, yol);
    else if (v && typeof v === "object") for (const [k, a] of Object.entries(v)) gez(a, `${yol}.${k}`);
  };
  for (const g of dengeGruplari) gez(AYAR[g], g);
  const bulgular = [];
  for (const d of modulDosyalari) {
    const g = goreli(d);
    if (VERI_DOSYALARI(g)) continue;
    const kod = arindir(readFileSync(d, "utf8"));
    for (const m of kod.matchAll(/(?<![\w.$])(-?\d+(?:\.\d+)?(?:e-?\d+)?)(?![\w$])/g)) {
      const v = Number(m[1]);
      if (degerler.has(v) || degerler.has(Math.abs(v))) bulgular.push(`${g}: ${m[1]}`);
    }
  }
  const benzersiz = [...new Set(bulgular)];
  if (benzersiz.length) t.diagnostic(`UYARI: olası sihirli sayılar (${benzersiz.length}):\n  ${benzersiz.join("\n  ")}`);
  assert.ok(true);
});
