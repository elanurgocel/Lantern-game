// tests/oturum.test.js — src/game/oyun.js, durumlar.js: KO-24/25 (oturum), 35, 50, 52, 53, 59, 60, 65, 69
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, bolumYap, olayKaydet, sahteDepo, hataliDepo, yakin, OLAY_TABLOSU } from "./yardimci/ortak.js";
import { ISIK, CAN, GECIS, ZAMAN, KAYIT, BOLUMLER, OYUNCU } from "../src/ayarlar.js";

const Og = await yukle("src/game/oyun.js");
const Du = await yukle("src/game/durumlar.js");
const Gi = await yukle("src/engine/girdi.js");
const Ol = await yukle("src/engine/olaylar.js");
const Ha = await yukle("src/game/hasar.js");

const A = ZAMAN.ADIM_HZ;
const ONAY_ADIM = Math.round(GECIS.ONAY_BEKLEMESI * A); // 48
const OYUN_SONU_ADIM = Math.round(GECIS.OYUN_SONU_ONAY_BEKLEMESI * A); // 90
const SONME_ADIM = Math.round(GECIS.SONME_ANIMASYONU * A); // 72

// Küçük, hızlı üç bölüm (tehlikesiz). Gerçek bölümlerden bağımsız.
const MINI = [0, 1, 2].map((i) => bolumYap(["", "", "P......*...E"], BOLUMLER[i].ad));

function kur({ bolumler = MINI, depo } = {}) {
  const olaylar = new Ol.OlayYayici();
  const kayit = olayKaydet(olaylar);
  const oturum = new Og.OyunOturumu({ olaylar, bolumler, depo });
  const girdi = new Gi.Girdi();
  return { oturum, olaylar, kayit, girdi };
}
const adim = (k, n = 1) => {
  for (let i = 0; i < n; i++) {
    k.oturum.guncelle(k.girdi);
    k.girdi.adimSonu();
  }
};
/** Tuşa bas ve bu adımda oturumu güncelle (kenar algılama için tek adım). */
const bas = (k, kod) => {
  k.girdi.tusIndi(kod);
  adim(k);
  k.girdi.tusKalktu(kod);
  k.girdi.adimSonu();
};
const baslat = (k) => {
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "OYNANIYOR");
};
/** Oyuncuyu E karosuna koyup kapıyı açar; bir adımla bölümü bitirir. */
function bolumuBitir(k) {
  const d = k.oturum.dunya;
  d.kristalSayisi = d.gerekliKristal;
  d.kapi.acik = true;
  d.oyuncu.x = d.kapi.kx * 16 + 8 - OYUNCU.KUTU_GENISLIK / 2;
  d.oyuncu.y = (d.kapi.ky + 1) * 16 - OYUNCU.KUTU_YUKSEKLIK;
  d.oyuncu.vx = d.oyuncu.vy = 0;
  d.oyuncu.yerde = true;
  adim(k);
}
const bekleVeOnayla = (k, bekle = ONAY_ADIM + 2) => {
  adim(k, bekle);
  bas(k, "Enter");
};
const oyunuBitir = (k) => {
  baslat(k);
  adim(k, 100);
  bolumuBitir(k); // 1 -> BOLUM_SONU
  bekleVeOnayla(k);
  adim(k, 100);
  bolumuBitir(k); // 2 -> BOLUM_SONU
  bekleVeOnayla(k);
  adim(k, 100);
  bolumuBitir(k); // 3 -> OYUN_SONU
};
function oldur(k, sebep = "isik") {
  const d = k.oturum.dunya;
  if (sebep === "isik") d.isik = 0.01;
  else {
    d.can = 1;
    Ha.hasarUygula(d, "balcik", 0);
  }
  adim(k);
}

test("DURUM sabitleri ve GECIS_TABLOSU (sözleşme 7.5)", () => {
  assert.deepEqual({ ...Du.DURUM }, {
    BASLIK: "BASLIK", OYNANIYOR: "OYNANIYOR", DURAKLATMA: "DURAKLATMA", SONME: "SONME", OLUM: "OLUM", BOLUM_SONU: "BOLUM_SONU", OYUN_SONU: "OYUN_SONU",
  });
  const gecerli = [["BASLIK", "OYNANIYOR"], ["OYNANIYOR", "DURAKLATMA"], ["DURAKLATMA", "OYNANIYOR"], ["DURAKLATMA", "BASLIK"], ["OYNANIYOR", "SONME"],
    ["SONME", "OLUM"], ["OLUM", "OYNANIYOR"], ["OYNANIYOR", "BOLUM_SONU"], ["OYNANIYOR", "OYUN_SONU"], ["BOLUM_SONU", "OYNANIYOR"], ["OYUN_SONU", "BASLIK"]];
  for (const [a, b] of gecerli) assert.equal(Du.durumGecisiGecerliMi(a, b), true, `${a} -> ${b}`);
  for (const [a, b] of [["BASLIK", "OLUM"], ["OLUM", "BASLIK"], ["BOLUM_SONU", "OYUN_SONU"], ["SONME", "OYNANIYOR"], ["OYUN_SONU", "OYNANIYOR"]])
    assert.equal(Du.durumGecisiGecerliMi(a, b), false, `${a} -> ${b}`);
  assert.ok(Array.isArray(Du.GECIS_TABLOSU.BASLIK));
});

test("oturum: başlangıç BASLIK, dunya null; Onay ile OYNANIYOR (bölüm 1 yüklenir, olaylar)", () => {
  const k = kur();
  assert.equal(k.oturum.durum, "BASLIK");
  assert.equal(k.oturum.dunya, null);
  assert.equal(k.oturum.bolumIndeks, 0);
  baslat(k);
  assert.ok(k.oturum.dunya);
  assert.deepEqual(k.kayit.bul(OLAY_TABLOSU.BOLUM_YUKLENDI).map((o) => o.yuk), [{ bolumIndeks: 0, ad: BOLUMLER[0].ad }]);
  assert.deepEqual(k.kayit.bul(OLAY_TABLOSU.DURUM_DEGISTI).map((o) => o.yuk), [{ onceki: "BASLIK", yeni: "OYNANIYOR" }]);
  assert.ok(k.kayit.say(OLAY_TABLOSU.MENU_ONAY) >= 1, "başlık onayı menu-onay yayımlar");
});

test("KO-24 (oturum): OYNANIYOR'da 60 adım sonra ışık 100 -> 97.5", () => {
  const k = kur();
  baslat(k);
  adim(k, 60);
  yakin(k.oturum.dunya.isik, 97.5, 1e-9);
});

test("KO-59: Escape ve KeyP OYNANIYOR <-> DURAKLATMA geçişi yapar; olaylar; Q başlığa döner", () => {
  for (const tus of ["Escape", "KeyP"]) {
    const k = kur();
    baslat(k);
    adim(k, 5);
    bas(k, tus);
    assert.equal(k.oturum.durum, "DURAKLATMA", `${tus} ile duraklat`);
    assert.equal(k.kayit.say(OLAY_TABLOSU.DURAKLATILDI), 1);
    bas(k, tus);
    assert.equal(k.oturum.durum, "OYNANIYOR", `${tus} ile devam`);
    assert.equal(k.kayit.say(OLAY_TABLOSU.DEVAM_EDILDI), 1);
  }
  const k = kur();
  baslat(k);
  bas(k, "KeyQ");
  assert.equal(k.oturum.durum, "OYNANIYOR", "Q yalnızca duraklatmada çalışır");
  bas(k, "Escape");
  bas(k, "KeyQ");
  assert.equal(k.oturum.durum, "BASLIK");
  assert.equal(k.oturum.dunya, null);
  assert.equal(k.oturum.bolumIndeks, 0);
  assert.deepEqual(k.oturum.bolumSureleri, []);
});

test("KO-59/KO-25: duraklatmada 600 adım oyuncu, düşman, ışık ve süreyi değiştirmez", () => {
  const k = kur();
  baslat(k);
  adim(k, 30);
  bas(k, "Escape");
  const d = k.oturum.dunya;
  const once = JSON.stringify([d.isik, d.adim, d.oyuncu.x, d.oyuncu.y, d.oyuncu.vx, d.oyuncu.vy, d.can, d.dusmanlar.map((x) => [x.x, x.y])]);
  adim(k, 600);
  assert.equal(k.oturum.durum, "DURAKLATMA");
  assert.equal(JSON.stringify([d.isik, d.adim, d.oyuncu.x, d.oyuncu.y, d.oyuncu.vx, d.oyuncu.vy, d.can, d.dusmanlar.map((x) => [x.x, x.y])]), once);
});

test("KO-25: ölüm ekranı ve bölüm sonu durumlarında 600 adım ışığı (ve süreyi) değiştirmez", () => {
  const k = kur();
  baslat(k);
  oldur(k, "can");
  adim(k, SONME_ADIM + 2);
  assert.equal(k.oturum.durum, "OLUM");
  const d = k.oturum.dunya;
  const isik = d.isik;
  const sure = d.adim;
  adim(k, 600);
  assert.equal(k.oturum.durum, "OLUM");
  assert.equal(d.isik, isik);
  assert.equal(d.adim, sure);
  const b = kur();
  baslat(b);
  adim(b, 20);
  bolumuBitir(b);
  assert.equal(b.oturum.durum, "BOLUM_SONU");
  const d2 = b.oturum.dunya ?? null;
  const toplam = b.oturum.toplamSure();
  const isik2 = d2?.isik;
  adim(b, 600);
  assert.equal(b.oturum.durum, "BOLUM_SONU");
  assert.equal(b.oturum.toplamSure(), toplam);
  if (d2) assert.equal(d2.isik, isik2);
});

test("KO-50: 600 adım oynanıyor -> süre 10.0 sn; başlık/duraklatma sayılmaz", () => {
  const k = kur();
  adim(k, 100);
  assert.equal(k.oturum.durum, "BASLIK");
  baslat(k);
  const d = k.oturum.dunya;
  const adim0 = d.adim;
  adim(k, 600);
  yakin(k.oturum.toplamSure() - adim0 / A, 10, 1e-9);
  const k2 = kur();
  baslat(k2);
  adim(k2, 600);
  const sure = k2.oturum.dunya.adim / A;
  yakin(sure, 10, 1 / A + 1e-9, "dunyaSureSaniye");
  bas(k2, "Escape");
  const s2 = k2.oturum.dunya.adim;
  adim(k2, 300);
  assert.equal(k2.oturum.dunya.adim, s2);
});

test("KO-50/KO-35: sönme animasyonunun 72 adımı süreye sayılır; 72 adım sonra OLUM; sönme boyunca konumlar sabit", () => {
  const k = kur();
  baslat(k);
  adim(k, 10);
  oldur(k, "isik");
  assert.equal(k.oturum.durum, "SONME");
  const d = k.oturum.dunya;
  const adim0 = d.adim;
  const poz = [d.oyuncu.x, d.oyuncu.y];
  let n = 0;
  while (k.oturum.durum === "SONME" && n < 200) {
    adim(k);
    n++;
    assert.deepEqual([d.oyuncu.x, d.oyuncu.y], poz, "sönme sırasında oyuncu hareket etmemeli");
  }
  assert.ok(Math.abs(n - SONME_ADIM) <= 1, `SONME ${n} adım sürdü (≈ ${SONME_ADIM})`);
  assert.equal(k.oturum.durum, "OLUM");
  assert.ok(Math.abs(d.adim - adim0 - SONME_ADIM) <= 2, `sönme adımları süreye ${d.adim - adim0} olarak sayıldı`);
  assert.equal(d.olumSayisi, 1);
  assert.ok(k.kayit.say(OLAY_TABLOSU.OYUNCU_SONDU) === 1);
});

test("KO-60: ölüm ekranında Onay 0.8 sn (48 adım) dolmadan etkisiz, sonra yeniden doğdurur", () => {
  const k = kur();
  baslat(k);
  oldur(k, "can");
  adim(k, SONME_ADIM + 1);
  assert.equal(k.oturum.durum, "OLUM");
  adim(k, 3);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "OLUM", "erken onay yok sayılmalı");
  adim(k, ONAY_ADIM - 10);
  bas(k, "Space");
  assert.equal(k.oturum.durum, "OLUM", `${ONAY_ADIM - 6}. adımda hâlâ etkisiz`);
  adim(k, 15);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "OYNANIYOR");
  assert.equal(k.oturum.dunya.can, CAN.MAKS);
  assert.equal(k.oturum.dunya.isik, ISIK.YENIDEN_DOGMA);
  assert.equal(k.kayit.say(OLAY_TABLOSU.OYUNCU_YENIDEN_DOGDU), 1);
});

test("KO-36 (oturum): yeniden doğma süreyi sıfırlamaz, ölüm sayısı 1 kalır, kristaller korunur", () => {
  const k = kur();
  baslat(k);
  adim(k, 40);
  const d = k.oturum.dunya;
  d.kristaller[0].toplandi = true;
  d.kristalSayisi = 1;
  oldur(k, "isik");
  adim(k, SONME_ADIM + ONAY_ADIM + 5);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "OYNANIYOR");
  assert.ok(d.adim >= 40 + SONME_ADIM - 2, "bölüm süresi sıfırlanmamalı");
  assert.equal(d.olumSayisi, 1);
  assert.equal(d.kristalSayisi, 1);
  assert.equal(d.kristaller[0].toplandi, true);
  assert.equal(k.oturum.toplamOlumSayisi(), 1);
});

test("KO-69: Bölüm 1 ve 2 bitince BOLUM_SONU; bölüm 3 bitince BOLUM_SONU'na uğramadan OYUN_SONU", () => {
  const k = kur();
  baslat(k);
  adim(k, 30);
  bolumuBitir(k);
  assert.equal(k.oturum.durum, "BOLUM_SONU");
  bekleVeOnayla(k);
  assert.equal(k.oturum.durum, "OYNANIYOR");
  assert.equal(k.oturum.bolumIndeks, 1);
  adim(k, 30);
  bolumuBitir(k);
  assert.equal(k.oturum.durum, "BOLUM_SONU");
  bekleVeOnayla(k);
  assert.equal(k.oturum.bolumIndeks, 2);
  adim(k, 30);
  const oncekiSayi = k.kayit.filter((o) => o.ad === OLAY_TABLOSU.DURUM_DEGISTI).length;
  bolumuBitir(k);
  assert.equal(k.oturum.durum, "OYUN_SONU");
  const yeniGecisler = k.kayit.filter((o) => o.ad === OLAY_TABLOSU.DURUM_DEGISTI).slice(oncekiSayi).map((o) => o.yuk);
  assert.deepEqual(yeniGecisler, [{ onceki: "OYNANIYOR", yeni: "OYUN_SONU" }], "son bölümde BOLUM_SONU görülmemeli");
  const bitti = k.kayit.bul(OLAY_TABLOSU.BOLUM_BITTI).map((o) => o.yuk);
  assert.deepEqual(bitti.map((b) => b.sonBolum), [false, false, true]);
  assert.deepEqual(bitti.map((b) => b.bolumIndeks), [0, 1, 2]);
  assert.deepEqual(bitti.map((b) => b.ad), BOLUMLER.map((b) => b.ad));
  for (const b of bitti) for (const a of ["sure", "kristal", "toplamKristal", "olum"]) assert.equal(typeof b[a], "number", a);
});

test("KO-60: bölüm sonu 48 adım, oyun sonu 90 adım dolmadan Onay etkisiz", () => {
  const k = kur();
  baslat(k);
  adim(k, 20);
  bolumuBitir(k);
  adim(k, 5);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "BOLUM_SONU", "erken onay");
  adim(k, ONAY_ADIM - 10);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "BOLUM_SONU", "48 adımdan önce");
  adim(k, 15);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "OYNANIYOR");

  const o = kur();
  oyunuBitir(o);
  assert.equal(o.oturum.durum, "OYUN_SONU");
  adim(o, 5);
  bas(o, "Enter");
  assert.equal(o.oturum.durum, "OYUN_SONU");
  adim(o, ONAY_ADIM + 2); // 48 adım geçti ama oyun sonunda 90 gerekir
  bas(o, "Enter");
  assert.equal(o.oturum.durum, "OYUN_SONU", "oyun sonunda 48. adım yetmez");
  adim(o, OYUN_SONU_ADIM - ONAY_ADIM - 6 + 12);
  bas(o, "Enter");
  assert.equal(o.oturum.durum, "BASLIK");
});

test("KO-53: bölüm 2 ve 3 yüklenince ışık 100, can 3, kristal 0, ölüm 0", () => {
  const k = kur();
  baslat(k);
  adim(k, 50);
  k.oturum.dunya.can = 2;
  k.oturum.dunya.kristaller[0].toplandi = true;
  k.oturum.dunya.kristalSayisi = 1;
  oldur(k, "isik");
  adim(k, SONME_ADIM + ONAY_ADIM + 5);
  bas(k, "Enter");
  bolumuBitir(k);
  bekleVeOnayla(k);
  for (const idx of [1, 2]) {
    const d = k.oturum.dunya;
    assert.equal(k.oturum.bolumIndeks, idx);
    assert.equal(d.isik, ISIK.BASLANGIC);
    assert.equal(d.can, CAN.MAKS);
    assert.equal(d.kristalSayisi, 0);
    assert.equal(d.olumSayisi, 0, "bölüm içi ölüm sayısı 0'dan başlar");
    assert.equal(d.adim, 0);
    assert.equal(d.bolumIndeks, idx);
    if (idx === 1) {
      adim(k, 20);
      bolumuBitir(k);
      bekleVeOnayla(k);
    }
  }
  assert.deepEqual(k.kayit.bul(OLAY_TABLOSU.BOLUM_YUKLENDI).map((o) => o.yuk.bolumIndeks), [0, 1, 2]);
});

test("KO-52: 3 bölüm bitince toplam süre = bölüm sürelerinin toplamı; kayıt yoksa yazılır ('yeni rekor')", () => {
  const depo = sahteDepo();
  const k = kur({ depo });
  oyunuBitir(k);
  assert.equal(k.oturum.durum, "OYUN_SONU");
  assert.equal(k.oturum.bolumSureleri.length, 3);
  const toplam = k.oturum.bolumSureleri.reduce((a, b) => a + b, 0);
  yakin(k.oturum.toplamSure(), toplam, 1e-9);
  assert.ok(toplam > 0);
  assert.equal(k.oturum.yeniRekor, true);
  const yazilan = depo.veri.get(KAYIT.ANAHTAR);
  assert.ok(yazilan !== undefined, "KAYIT.ANAHTAR altına yazılmadı");
  yakin(Number(yazilan), toplam, 1e-6);
  const son = k.kayit.bul(OLAY_TABLOSU.OYUN_BITTI);
  assert.equal(son.length, 1);
  assert.equal(son[0].yuk.yeniRekor, true);
  yakin(son[0].yuk.toplamSure, toplam, 1e-9);
  assert.equal(son[0].yuk.toplamOlum, 0);
  assert.equal(k.kayit.say(OLAY_TABLOSU.YENI_REKOR), 1);
  yakin(k.kayit.bul(OLAY_TABLOSU.YENI_REKOR)[0].yuk.sure, toplam, 1e-6);
});

test("KO-52: kayıtlı süre küçük ya da eşitse yazılmaz ve yeni rekor değildir; büyükse yazılır", () => {
  const kucuk = sahteDepo({ [KAYIT.ANAHTAR]: "1" });
  const k = kur({ depo: kucuk });
  oyunuBitir(k);
  assert.equal(k.oturum.yeniRekor, false);
  assert.equal(kucuk.yazilanlar.length, 0);
  assert.equal(k.kayit.say(OLAY_TABLOSU.YENI_REKOR), 0);
  assert.equal(k.kayit.bul(OLAY_TABLOSU.OYUN_BITTI)[0].yuk.enIyiSure, 1);
  const buyuk = sahteDepo({ [KAYIT.ANAHTAR]: "99999" });
  const k2 = kur({ depo: buyuk });
  oyunuBitir(k2);
  assert.equal(k2.oturum.yeniRekor, true);
  assert.ok(Number(buyuk.veri.get(KAYIT.ANAHTAR)) < 99999);
});

test("KO-52: bozuk kayıt ('abc', '-3', '') yok sayılır -> yeni rekor yazılır", () => {
  for (const bozuk of ["abc", "-3", ""]) {
    const depo = sahteDepo({ [KAYIT.ANAHTAR]: bozuk });
    const k = kur({ depo });
    oyunuBitir(k);
    assert.equal(k.oturum.yeniRekor, true, `kayıt ${JSON.stringify(bozuk)}`);
    assert.ok(Number(depo.veri.get(KAYIT.ANAHTAR)) > 0);
  }
});

test("KO-52: depo erişimi hata verirse oyun çökmez", () => {
  const k = kur({ depo: hataliDepo() });
  assert.doesNotThrow(() => oyunuBitir(k));
  assert.equal(k.oturum.durum, "OYUN_SONU");
});

test("KO-65: oturum olayları: bolum-bitti, oyun-bitti, durum-degisti, menu-onay, ses-ac-kapat (KeyM her durumda)", () => {
  const k = kur();
  bas(k, "KeyM");
  assert.equal(k.kayit.say(OLAY_TABLOSU.SES_AC_KAPAT), 1, "başlıkta da");
  baslat(k);
  bas(k, "KeyM");
  assert.equal(k.kayit.say(OLAY_TABLOSU.SES_AC_KAPAT), 2);
  oyunuBitirKalan(k);
  assert.equal(k.kayit.say(OLAY_TABLOSU.OYUN_BITTI), 1);
  assert.ok(k.kayit.say(OLAY_TABLOSU.BOLUM_BITTI) === 3);
});
function oyunuBitirKalan(k) {
  adim(k, 100);
  bolumuBitir(k);
  bekleVeOnayla(k);
  adim(k, 100);
  bolumuBitir(k);
  bekleVeOnayla(k);
  adim(k, 100);
  bolumuBitir(k);
}

test("oturum: başlığa dönünce oturum sıfırlanır; toplamOlumSayisi biten bölümler + mevcut", () => {
  const k = kur();
  baslat(k);
  oldur(k, "isik");
  assert.equal(k.oturum.toplamOlumSayisi(), 1);
  adim(k, SONME_ADIM + ONAY_ADIM + 5);
  bas(k, "Enter");
  bolumuBitir(k);
  bekleVeOnayla(k);
  assert.equal(k.oturum.toplamOlumSayisi(), 1, "biten bölümün ölümleri korunur, yeni bölüm 0");
  bas(k, "Escape");
  bas(k, "KeyQ");
  assert.equal(k.oturum.durum, "BASLIK");
  assert.equal(k.oturum.bolumIndeks, 0);
});

test("oturum.duraklat(): OYNANIYOR iken DURAKLATMA'ya geçirir (sekme arka plana geçince)", () => {
  const k = kur();
  baslat(k);
  k.oturum.duraklat();
  assert.equal(k.oturum.durum, "DURAKLATMA");
});

test("varsayılan bölümler: bolumler verilmezse src/levels/index.js kullanılır", () => {
  const olaylar = new Ol.OlayYayici();
  const o = new Og.OyunOturumu({ olaylar });
  const g = new Gi.Girdi();
  g.tusIndi("Enter");
  o.guncelle(g);
  assert.equal(o.durum, "OYNANIYOR");
  assert.equal(o.dunya.bolumAdi, BOLUMLER[0].ad);
});
