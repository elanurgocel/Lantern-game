// tests/kararlilik.test.js — uzun koşuda kararlılık: tohumlu rastgele girdiyle binlerce adım (Faz 4).
// Her adımda değişmezler (invariant) denetlenir: NaN/Infinity yok, oyuncu kayanın İÇİNDE değil ve harita içinde,
// düşmanlar harita içinde ve kayanın içinde değil, balçık platformdan düşmez, sayaçlar aralıkta, dinleyici hatası yok.
// İlgili ölçütler: KO-12 (kayaya gömülme yok), KO-44 (balçık düşmez), KO-46 (düşman sayısı sabit), KO-39..KO-45.
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, olayKaydet, rastgele, girdi, kutuKayaIcinde } from "./yardimci/ortak.js";
import { BOLUMLER, CAN, GECIS, HAREKET, ISIK, ZAMAN, ZIPLAMA } from "../src/ayarlar.js";

const Dizin = await yukle("src/levels/index.js");
const D = await yukle("src/game/dunya.js");
const Ol = await yukle("src/engine/olaylar.js");
const Og = await yukle("src/game/oyun.js");
const Gi = await yukle("src/engine/girdi.js");

const SONME_ADIM = Math.round(GECIS.SONME_ANIMASYONU * ZAMAN.ADIM_HZ);
const EPS = 1e-6;
const SONLU = Number.isFinite;

/** Tohumlu rastgele "oyuncu": birkaç ile 40 adım süren yön/zıplama/aşağı kararları. */
function rastgeleOyuncu(rnd) {
  let yon = 0;
  let yonKalan = 0;
  let ziplaKalan = 0;
  let asagiKalan = 0;
  let oncekiZipla = false;
  return () => {
    if (yonKalan-- <= 0) {
      const r = rnd();
      yon = r < 0.4 ? 1 : r < 0.75 ? -1 : 0;
      yonKalan = 4 + Math.floor(rnd() * 36);
    }
    if (ziplaKalan <= 0 && rnd() < 0.05) ziplaKalan = 1 + Math.floor(rnd() * 22);
    if (asagiKalan-- <= 0 && rnd() < 0.03) asagiKalan = 10 + Math.floor(rnd() * 20);
    const basili = ziplaKalan > 0;
    if (basili) ziplaKalan--;
    const g = girdi({
      sol: yon < 0,
      sag: yon > 0,
      asagi: asagiKalan > 0,
      ziplaBasili: basili,
      ziplaYeniBasildi: basili && !oncekiZipla,
      ziplaBirakildi: !basili && oncekiZipla,
    });
    oncekiZipla = basili;
    return g;
  };
}

/** Dünya değişmezleri; ihlalde açıklayıcı hata fırlatır. */
function degismezleriDenetle(dunya, adimNo, baglam) {
  const o = dunya.oyuncu;
  const yer = `${baglam} adım ${adimNo}`;
  for (const a of ["x", "y", "vx", "vy"]) assert.ok(SONLU(o[a]), `${yer}: oyuncu.${a} sonlu değil (${o[a]})`);
  assert.ok(!kutuKayaIcinde(dunya.harita, o, 1e-6), `${yer}: oyuncu kayanın içinde (${o.x}, ${o.y})`);
  assert.ok(o.x >= -EPS && o.x + o.genislik <= dunya.haritaGenislikPx + EPS, `${yer}: oyuncu x harita dışı (${o.x})`);
  assert.ok(o.y >= -EPS && o.y + o.yukseklik <= dunya.haritaYukseklikPx + EPS, `${yer}: oyuncu y harita dışı (${o.y})`);
  assert.ok(Math.abs(o.vx) <= CAN.DUSMAN_GERI_TEPME_X + EPS, `${yer}: |vx| ${o.vx} beklenen üst sınırı aştı`);
  assert.ok(o.vy <= HAREKET.MAKS_DUSME_HIZI + EPS && o.vy >= -ZIPLAMA.ZIPLAMA_HIZI - EPS, `${yer}: vy ${o.vy} aralık dışı`);
  for (const s of ["coyoteAdim", "tamponAdim", "dokunulmazlikAdim", "geriTepmeAdim", "asagiInisAdim"]) {
    assert.ok(Number.isInteger(o[s]) && o[s] >= 0, `${yer}: ${s} = ${o[s]}`);
  }
  assert.ok(SONLU(dunya.isik) && dunya.isik >= 0 && dunya.isik <= ISIK.MAKS, `${yer}: ışık ${dunya.isik}`);
  assert.ok(Number.isInteger(dunya.can) && dunya.can >= 0 && dunya.can <= CAN.MAKS, `${yer}: can ${dunya.can}`);
  assert.equal(dunya.kristalSayisi, dunya.kristaller.filter((k) => k.toplandi).length, `${yer}: kristalSayisi tutarsız`);
  assert.ok(dunya.kristalSayisi <= dunya.toplamKristal);
  assert.ok(dunya.sonKontrolNoktasi >= -1 && dunya.sonKontrolNoktasi < dunya.kontrolNoktalari.length);
  if (dunya.sonKontrolNoktasi >= 0) assert.ok(dunya.kontrolNoktalari[dunya.sonKontrolNoktasi].etkin);
  assert.ok(SONLU(dunya.isikYaricapi) && dunya.isikYaricapi >= 0);
  for (const d of dunya.dusmanlar) {
    for (const a of ["x", "y", "vx", "vy"]) assert.ok(SONLU(d[a]), `${yer}: ${d.tur}.${a} sonlu değil (${d[a]})`);
    assert.ok(d.x >= -EPS && d.x + d.genislik <= dunya.haritaGenislikPx + EPS, `${yer}: ${d.tur} x harita dışı (${d.x})`);
    assert.ok(d.y >= -EPS && d.y + d.yukseklik <= dunya.haritaYukseklikPx + EPS, `${yer}: ${d.tur} y harita dışı (${d.y})`);
    assert.ok(!kutuKayaIcinde(dunya.harita, d.kutu(), 1e-6), `${yer}: ${d.tur} kayanın içinde (${d.x}, ${d.y}) durum ${d.durum}`);
    assert.ok(d.yon === 1 || d.yon === -1, `${yer}: ${d.tur}.yon ${d.yon}`);
    if (d.tur === "balcik") assert.ok(Math.abs(d.y - d.baslangicY) < 1e-6, `${yer}: balçık düştü ya da yükseldi (y ${d.y}, başlangıç ${d.baslangicY}) durum ${d.durum}`);
  }
}

function dunyaKosusu(i, tohum, adimSayisi) {
  const hatalar = [];
  const olaylar = new Ol.OlayYayici({ hataIsleyici: (h, ad) => hatalar.push(`${ad}: ${h?.message}`) });
  const kayit = olayKaydet(olaylar);
  const dunya = D.dunyaOlustur(Dizin.bolumler[i], i, olaylar);
  const dusmanSayisi = dunya.dusmanlar.length;
  const oyuncu = rastgeleOyuncu(rastgele(tohum));
  const istatistik = { sonme: 0, yenidenDogma: 0, bolumBitti: 0, hasar: 0 };
  let durum = "oyna";
  let bekle = 0;
  for (let a = 1; a <= adimSayisi; a++) {
    if (durum === "oyna") {
      const r = D.dunyaAdimla(dunya, oyuncu());
      if (r.sonme) {
        istatistik.sonme++;
        assert.equal(dunya.oyuncu.sonuk, true);
        durum = "sonme";
        bekle = SONME_ADIM;
      } else if (r.bolumBitti) {
        istatistik.bolumBitti++;
        // bölüm bitince aynı bölümü baştan başlatıp koşuyu sürdür (yalnızca kararlılık denemesi)
        const yeni = D.dunyaOlustur(Dizin.bolumler[i], i, olaylar);
        Object.assign(dunya, yeni);
      }
    } else if (durum === "sonme") {
      const once = dunya.adim;
      D.dunyaSonmeAdimla(dunya);
      assert.equal(dunya.adim, once + 1);
      if (--bekle <= 0) {
        D.dunyaYenidenDogur(dunya);
        istatistik.yenidenDogma++;
        assert.equal(dunya.oyuncu.sonuk, false);
        assert.equal(dunya.can, CAN.MAKS);
        durum = "oyna";
      }
    }
    degismezleriDenetle(dunya, a, `bölüm ${i + 1} tohum ${tohum}`);
    assert.equal(dunya.dusmanlar.length, dusmanSayisi, "KO-46: düşman sayısı değişmemeli");
  }
  istatistik.hasar = kayit.say("oyuncu-hasar-aldi");
  assert.deepEqual(hatalar, [], "olay dinleyicisi hatası");
  return istatistik;
}

[0, 1, 2].forEach((i) => {
  test(`kararlılık (KO-12/44/46): bölüm ${i + 1}: 3 tohum x 6000 adım rastgele girdi; NaN yok, kayaya gömülme yok, düşmanlar haritada, balçık düşmez`, (t) => {
    const toplam = { sonme: 0, yenidenDogma: 0, bolumBitti: 0, hasar: 0 };
    for (const tohum of [1, 20241207, 987654321]) {
      const s = dunyaKosusu(i, tohum, 6000);
      for (const k of Object.keys(toplam)) toplam[k] += s[k];
    }
    t.diagnostic(`sönme ${toplam.sonme}, yeniden doğma ${toplam.yenidenDogma}, bölüm bitti ${toplam.bolumBitti}, hasar ${toplam.hasar}`);
    assert.ok(toplam.sonme >= 0);
  });
});

test("kararlılık: ışık sıfırlanana kadar bekleyen hareketsiz oyuncu: 2400 adımda sönme, sönme sonrası yeniden doğma P'de ışık 80, süre ilerlemeye devam", () => {
  const olaylar = new Ol.OlayYayici();
  const dunya = D.dunyaOlustur(Dizin.bolumler[0], 0, olaylar);
  dunya.dusmanlar = [];
  let sonme = null;
  let a = 0;
  while (!sonme && a < 5000) {
    sonme = D.dunyaAdimla(dunya, girdi()).sonme;
    a++;
  }
  assert.equal(sonme, "isik");
  assert.ok(a >= 2399 && a <= 2401, `sönme adımı ${a}`);
  assert.equal(dunya.olumSayisi, 1);
  D.dunyaYenidenDogur(dunya);
  assert.equal(dunya.isik, ISIK.YENIDEN_DOGMA);
  assert.equal(dunya.adim, a, "yeniden doğma süreyi sıfırlamaz");
});

// ---------------------------------------------------------------- oturum düzeyi (Girdi + durum makinesi)

const TUSLAR = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Enter", "Escape", "KeyP", "KeyM", "KeyQ"];

test("kararlılık: OyunOturumu + Girdi: rastgele tuş olaylarıyla 20000 adım; geçersiz durum geçişi, NaN ve çökme yok; süre yalnızca ilerler", () => {
  for (const tohum of [7, 31337]) {
    const rnd = rastgele(tohum);
    const hatalar = [];
    const olaylar = new Ol.OlayYayici({ hataIsleyici: (h, ad) => hatalar.push(`${ad}: ${h?.message}`) });
    const kayit = olayKaydet(olaylar);
    const oturum = new Og.OyunOturumu({ olaylar });
    const g = new Gi.Girdi();
    const gecisler = new Map();
    olaylar.dinle("durum-degisti", (y) => gecisler.set(`${y.onceki}>${y.yeni}`, (gecisler.get(`${y.onceki}>${y.yeni}`) ?? 0) + 1));
    let oncekiDunya = null;
    let oncekiAdim = 0;
    for (let a = 1; a <= 20000; a++) {
      // Her adımda her tuş için küçük olasılıkla durum çevir; Enter/Escape/KeyQ/KeyM seyrek, hareket tuşları sık.
      for (const tus of TUSLAR) {
        const sik = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(tus);
        if (rnd() < (sik ? 0.06 : 0.004)) (g.tusBasili(tus) ? g.tusKalktu(tus) : g.tusIndi(tus));
      }
      oturum.guncelle(g);
      g.adimSonu();
      const d = oturum.dunya;
      if (d) {
        if (d === oncekiDunya) {
          const fark = d.adim - oncekiAdim;
          assert.ok(fark === 0 || fark === 1, `adım ${a}: dunya.adim sıçradı (${oncekiAdim} -> ${d.adim})`);
        }
        degismezleriDenetle(d, a, `oturum tohum ${tohum}`);
        oncekiDunya = d;
        oncekiAdim = d.adim;
      } else oncekiDunya = null;
      assert.ok(oturum.durumAdimi >= 0 && Number.isInteger(oturum.durumAdimi));
      assert.ok(SONLU(oturum.toplamSure()) && oturum.toplamSure() >= 0);
    }
    assert.deepEqual(hatalar, [], "olay dinleyicisi hatası");
    assert.ok(kayit.say("durum-degisti") > 10, "rastgele girdi durum makinesini hareket ettirmedi: " + kayit.say("durum-degisti"));
  }
});

test("kararlılık: bölüm sayısı ve ad uyumu (BOLUMLER ile src/levels)", () => {
  assert.equal(Dizin.bolumler.length, BOLUMLER.length);
  Dizin.bolumler.forEach((b, i) => assert.equal(b.ad, BOLUMLER[i].ad));
});
