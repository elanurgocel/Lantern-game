// tests/yardimci/planlayici.js
// Bölüm oynanabilirlik denetimi için "makro-hareket planlayıcısı". Dosya adı "test" ile başlamaz/bitmez.
//
// YÖNTEM
//   Faz 2'deki ulasilabilirlik.test.js karo ızgarasında BFS yapar (oyuncu = nokta). Bu planlayıcı ise GERÇEK
//   `oyuncuGuncelle` ve gerçek ayrıştırılmış harita üzerinde, kare kare (1/60 sn) fizik simülasyonuyla arama yapar:
//     - Durum = tam OyuncuDurumu (konum, hız, coyote/tampon sayaçları ...).
//     - Kenar (makro hareket) = yürüme (6 adım), kayma/durma, çeşitli zıplama biçimleri (tuş tutma süresi x havada
//       yön), tek yönlü platformdan Aşağı+Zıpla ile inme, kenardan coyote süresi içinde zıplama.
//     - Arama = adım sayısına göre en kısa (Dijkstra, kova kuyruğu); aynı (x/4, y, hız işareti) durumu bir kez işler.
//     - Sivri kaya hasar kutusuna değen her yörünge atılır (hasarsız rota aranır).
//   Bulunan her yol gerçek bir girdi dizisidir (adım başına 5 bitlik kod); `betikCalistir` aynı diziyi gerçek
//   `dunyaOlustur`/`dunyaAdimla` üzerinde yeniden oynatır.
//
// SINIRLAR (rapora da yazıldı)
//   S1. Arama TAMAMLAYICI DEĞİL: eksik makro hareket biçimi ya da yineleme budaması yüzünden var olan bir yolu
//       bulamayabilir. Bulunan yol ise GERÇEKTİR (aynı girdilerle gerçek dünyada tekrarlanır). Yani "bulundu" kanıtlar,
//       "bulunamadı" kanıtlamaz.
//   S2. Planlama sırasında düşmanlar yoktur (düşmanlar oyuncuya tepki verdiği için dünya klonlanamaz). Düşmansız
//       yeniden oynatma tam doğrulanır; düşmanlı oynatma yalnızca bilgi (hasar sayısı) üretir.
//   S3. Tur kuralı: "en yakın kristal önce" (açgözlü). Kapıya varılamayan bir tur çıkarsa bu bir bölüm hatası değil,
//       tur yönteminin sınırı olabilir; test bu durumda kristal sırasını değiştirerek yeniden dener.

import { haritaAyristir } from "../../src/engine/harita.js";
import { oyuncuGuncelle, oyuncuOlustur, oyuncuYerlestir } from "../../src/player/oyuncu.js";
import { zeminTuru } from "../../src/physics/carpisma.js";
import { kapiKutusu, kontrolNoktasiKutusu, kristalKutusu, sivriKayaKutusu } from "../../src/game/nesneler.js";
import { EKRAN } from "../../src/ayarlar.js";

const KARO = EKRAN.KARO;

// ---- girdi kodlaması --------------------------------------------------------------------------------------
export const SOL = 1;
export const SAG = 2;
export const ASAGI = 4;
export const ZIPLA_BASILI = 8;
export const ZIPLA_YENI = 16;
export const GIRDILER = Array.from({ length: 32 }, (_, k) => ({
  sol: !!(k & SOL),
  sag: !!(k & SAG),
  asagi: !!(k & ASAGI),
  ziplaBasili: !!(k & ZIPLA_BASILI),
  ziplaYeniBasildi: !!(k & ZIPLA_YENI),
  ziplaBirakildi: false,
}));
const yonBiti = (d) => (d > 0 ? SAG : d < 0 ? SOL : 0);

const YURUME_ADIMI = 6; // bir yürüme kenarının uzunluğu
const UCUS_AZAMI = 160; // bir zıplama/düşüş yörüngesinin azami adımı
const ZIPLAMA_VARYANTLARI = [
  { tut: Infinity, hava: 1 }, // tam zıplama, havada yönü koru
  { tut: Infinity, hava: 0 }, // tam zıplama, havada girdi bırak
  { tut: 4, hava: 1 }, // kısa zıplama
  { tut: 9, hava: 1 }, // orta zıplama
];

const kopya = (o) => ({ ...o });

/** Bölüm için planlayıcı kurar. */
export function planlayiciKur(bolum) {
  const ayr = haritaAyristir(bolum);
  const harita = ayr.harita;

  // Nesneler: karo -> [{ tur, indeks, kutu }]
  const nesneler = [];
  ayr.sivriKayalar.forEach((s, i) => nesneler.push({ tur: "sivri", indeks: i, kx: s.kx, ky: s.ky, kutu: sivriKayaKutusu(s) }));
  ayr.kristaller.forEach((k, i) => nesneler.push({ tur: "kristal", indeks: i, kx: k.kx, ky: k.ky, kutu: kristalKutusu(k) }));
  ayr.kontrolNoktalari.forEach((c, i) => nesneler.push({ tur: "kontrol", indeks: i, kx: c.kx, ky: c.ky, kutu: kontrolNoktasiKutusu(c) }));
  nesneler.push({ tur: "kapi", indeks: 0, kx: ayr.kapi.kx, ky: ayr.kapi.ky, kutu: kapiKutusu(ayr.kapi) });
  const karoNesneleri = new Map();
  for (const n of nesneler) {
    const a = `${n.kx},${n.ky}`;
    if (!karoNesneleri.has(a)) karoNesneleri.set(a, []);
    karoNesneleri.get(a).push(n);
  }

  /** Oyuncunun o anda kesiştiği nesneler; sivri kayaya değiyorsa null döner. */
  function temaslar(o, dok) {
    const kx0 = Math.floor(o.x / KARO);
    const kx1 = Math.floor((o.x + o.genislik - 1e-9) / KARO);
    const ky0 = Math.floor(o.y / KARO);
    const ky1 = Math.floor((o.y + o.yukseklik - 1e-9) / KARO);
    for (let ky = ky0; ky <= ky1; ky++) {
      for (let kx = kx0; kx <= kx1; kx++) {
        const liste = karoNesneleri.get(`${kx},${ky}`);
        if (!liste) continue;
        for (const n of liste) {
          const b = n.kutu;
          if (o.x < b.x + b.genislik && b.x < o.x + o.genislik && o.y < b.y + b.yukseklik && b.y < o.y + o.yukseklik) {
            if (n.tur === "sivri") return false;
            dok.add(n);
          }
        }
      }
    }
    return true;
  }

  /** Bir adım ilerlet; hasar kutusuna değdiyse false. */
  function adimla(o, kod, kodlar, dok) {
    const r = oyuncuGuncelle(o, GIRDILER[kod], harita);
    kodlar.push(kod);
    return { ok: temaslar(o, dok), ziplad: r.ziplad };
  }

  /** Zıplama: ilk adım zıplama+yön; yere inene dek. Başarılıysa true (o yere inmiş durumdadır). */
  function ucus(o, kodlar, dok, d, varyant) {
    let a = adimla(o, ZIPLA_BASILI | ZIPLA_YENI | yonBiti(d), kodlar, dok);
    if (!a.ok || !a.ziplad) return false;
    for (let n = 1; n <= UCUS_AZAMI; n++) {
      const kod = (n < varyant.tut ? ZIPLA_BASILI : 0) | yonBiti(varyant.hava ? d : 0);
      a = adimla(o, kod, kodlar, dok);
      if (!a.ok) return false;
      if (o.yerde) return true;
    }
    return false;
  }

  /** Girdi sabit tutularak yere inene dek (düşüş). */
  function dusus(o, kodlar, dok, kod) {
    for (let n = 0; n < UCUS_AZAMI && !o.yerde; n++) {
      if (!adimla(o, kod, kodlar, dok).ok) return false;
    }
    return o.yerde;
  }

  /** Düğümden çıkan kenarlar: { o, kodlar, dok } (o yerde = true). */
  function kenarlar(o0) {
    const cikti = [];
    const ekle = (o, kodlar, dok) => cikti.push({ o, kodlar, dok });

    // Durma: girdi bırak, hız sıfırlanana dek.
    {
      const o = kopya(o0);
      const kodlar = [];
      const dok = new Set();
      let ok = true;
      for (let n = 0; n < 14 && (o.vx !== 0 || !o.yerde); n++) {
        if (!adimla(o, 0, kodlar, dok).ok) { ok = false; break; }
      }
      if (ok && o.yerde && o.vx === 0 && kodlar.length > 0) ekle(o, kodlar, dok);
    }

    // Tek yönlü platformdan inme.
    if (o0.yerde && zeminTuru(harita, o0) === "=") {
      for (const d of [0, -1, 1]) {
        const o = kopya(o0);
        const kodlar = [];
        const dok = new Set();
        if (!adimla(o, ASAGI | ZIPLA_BASILI | ZIPLA_YENI | yonBiti(d), kodlar, dok).ok) continue;
        let ok = true;
        for (let n = 0; n < 14 && ok; n++) ok = adimla(o, ASAGI | yonBiti(d), kodlar, dok).ok;
        if (ok && dusus(o, kodlar, dok, yonBiti(d))) ekle(o, kodlar, dok);
      }
    }

    for (const d of [-1, 1]) {
      const yurume = yonBiti(d);
      const o = kopya(o0);
      const kodlar = [];
      const dok = new Set();
      let canli = true;
      let dusuldu = false;
      for (let j = 0; j <= YURUME_ADIMI + 6; j++) {
        if (j > 0 && !adimla(o, yurume, kodlar, dok).ok) { canli = false; break; }
        // Zıplama dalları: zeminde ya da coyote süresi içinde.
        if (o.yerde || o.coyoteAdim >= 2) {
          for (const v of ZIPLAMA_VARYANTLARI) {
            const o2 = kopya(o);
            const k2 = kodlar.slice();
            const d2 = new Set(dok);
            if (ucus(o2, k2, d2, d, v)) ekle(o2, k2, d2);
          }
        }
        if (!o.yerde && !dusuldu) {
          // Kenardan düştü: girdi bırakarak düz düşüş dalı.
          dusuldu = true;
          const o2 = kopya(o);
          const k2 = kodlar.slice();
          const d2 = new Set(dok);
          if (dusus(o2, k2, d2, 0)) ekle(o2, k2, d2);
        }
        if (!o.yerde && o.coyoteAdim < 2) break;
        if (o.yerde && j >= YURUME_ADIMI) break;
      }
      if (canli) {
        if (!o.yerde) dusus(o, kodlar, dok, yurume);
        if (o.yerde) ekle(o, kodlar, dok);
      }
    }
    return cikti;
  }

  const anahtar = (o) => `${Math.floor(o.x / 4)},${Math.round(o.y)},${Math.round(o.vx / 50)}`;

  /**
   * En kısa (adım sayısı) yolu arar.
   * @param {object} baslangic yerde olan OyuncuDurumu (kopyalanır)
   * @param {null | ((nesne) => boolean)} hedefMi bu nesneye değen ilk yol aranır; null ise her şey keşfedilir (sonuç `tum`)
   * @returns {null | { maliyet, kodlar, durum, dokunulan: Set }}  kodlar baslangictan itibaren
   */
  function ara(baslangic, hedefMi, { azamiMaliyet = 2400, azamiDugum = 20000 } = {}) {
    const kova = [];
    const goruldu = new Map();
    const kok = { o: kopya(baslangic), maliyet: 0, ebeveyn: null, kodlar: [], dok: new Set() };
    kova[0] = [kok];
    goruldu.set(anahtar(kok.o), 0);
    let en = null; // en iyi aday
    let islenen = 0;
    const tum = new Set(); // keşfedilen tüm kenarlarda değilen nesneler (erişilebilir nesneler)
    const yolKodlari = (d) => {
      const parcalar = [];
      for (let x = d; x; x = x.ebeveyn) parcalar.push(x.kodlar);
      return parcalar.reverse().flat();
    };
    const yolDokunulan = (d) => {
      const k = new Set();
      for (let x = d; x; x = x.ebeveyn) for (const n of x.dok) k.add(n);
      return k;
    };
    for (let m = 0; m <= azamiMaliyet; m++) {
      if (en && m >= en.maliyet) break;
      const liste = kova[m];
      if (!liste) continue;
      for (let i = 0; i < liste.length; i++) {
        const dugum = liste[i];
        if (++islenen > azamiDugum) return bitir();
        for (const k of kenarlar(dugum.o)) {
          const maliyet = dugum.maliyet + k.kodlar.length;
          if (maliyet > azamiMaliyet) continue;
          const cocuk = { o: k.o, maliyet, ebeveyn: dugum, kodlar: k.kodlar, dok: k.dok };
          for (const n of k.dok) tum.add(n);
          if (hedefMi && [...k.dok].some(hedefMi) && (!en || maliyet < en.maliyet)) en = cocuk;
          const an = anahtar(k.o);
          const eski = goruldu.get(an);
          if (eski !== undefined && eski <= maliyet) continue;
          goruldu.set(an, maliyet);
          (kova[maliyet] ??= []).push(cocuk);
        }
      }
    }
    return bitir();
    function bitir() {
      if (!en) return hedefMi ? null : { tum, islenen };
      return { maliyet: en.maliyet, kodlar: yolKodlari(en), durum: en.o, dokunulan: yolDokunulan(en), tum, islenen };
    }
  }

  /** (kx, ky) karosundan aşağı inip ilk destekli karoda duran bir başlangıç durumu üretir (sivri üstü hariç). */
  function ayaktaDurum(kx, ky) {
    for (const dx of [0, -1, 1, -2, 2]) {
      for (let y = ky; y < harita.yukseklik - 1; y++) {
        const x = kx + dx;
        const t = (a, b) => (harita.satirlar[b]?.[a] ?? "#");
        if (t(x, y) === "#") break;
        if (ayr.sivriKayalar.some((s) => s.kx === x && s.ky === y)) break;
        if (t(x, y + 1) === "#" || t(x, y + 1) === "=") {
          const o = oyuncuOlustur(0, 0);
          oyuncuYerlestir(o, x, y);
          return o;
        }
      }
    }
    return null;
  }

  return { ayr, harita, nesneler, ara, ayaktaDurum, kenarlar };
}

/**
 * Bir girdi betiğini planlayıcısız, doğrudan `oyuncuGuncelle` ile oynatıp son durumu döndürür (tutarlılık sınaması).
 */
export function betikOyuncuOynat(harita, baslangic, kodlar) {
  const o = kopya(baslangic);
  for (const k of kodlar) oyuncuGuncelle(o, GIRDILER[k], harita);
  return o;
}
