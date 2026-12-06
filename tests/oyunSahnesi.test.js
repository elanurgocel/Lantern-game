// tests/oyunSahnesi.test.js — src/game/oyunSahnesi.js (sözleşme 4, 7.8, 10.2, 10.3, 11.2 "ekran verisinin kaynağı").
// Faz 2'de bu modül yoktu; Faz 4'te eklendi. Çizim sahte bağlamla denetlenir; karanlık katmanı ve düşman çizimleri
// "casus" (spy) nesnelerle sıralanır. Işık listesi, OyunSahnesi'nin `katman` alanına konan bir casus `ciz` ile yakalanır.
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, bolumYap, olayKaydet, sahteCtx, sahteTuvalUretici, sahteOffscreenKur, sahteDepo, yakin } from "./yardimci/ortak.js";
import { BOLUMLER, EKRAN, GECIS, ISIK, KAPI, KAYIT, KONTROL_NOKTASI, KRISTAL, ZAMAN } from "../src/ayarlar.js";

const Sa = await yukle("src/game/oyunSahnesi.js");
const Dizin = await yukle("src/levels/index.js");
const Og = await yukle("src/game/oyun.js");
const Gi = await yukle("src/engine/girdi.js");
const Ol = await yukle("src/engine/olaylar.js");
const Ka = await yukle("src/engine/kamera.js");
const Sp = await yukle("src/engine/sprite.js");
const Oy = await yukle("src/player/oyuncu.js");
const Is = await yukle("src/game/isik.js");

// Düşman `draw`/`gozCiz` yöntemlerine sprite önbelleği enjekte edilemez (sözleşme 6: draw(ctx, kamera, zaman?)); bu yüzden
// düşmanlı sahneleri çizebilmek için küresel OffscreenCanvas bu dosyanın sürecinde sahteyle değiştirilir (her test dosyası ayrı süreçtir).
sahteOffscreenKur();

const A = ZAMAN.ADIM_HZ;
const ONAY_ADIM = Math.round(GECIS.ONAY_BEKLEMESI * A);

// Dar (17 karo x 5 satır = 272 x 80 px): her şey bir ekrana sığar, kamera (0,0)'da kalır.
// P(1,3) *(2,3) C(5,3) ^(8,3) S(10,3) *(12,3) E(14,3); B(4,1)
const DAR = bolumYap(["...B...........", "", "P*..C..^.S.*.E"], "dar");
const UC_DAR = [0, 1, 2].map(() => DAR);
// Hızlı bitirilebilen, tehlikesiz bölümler (3 kristal; BOLUMLER[i].gerekliKristal = 3, 4, 5 için yeterli)
const MINI = [0, 1, 2].map((i) => bolumYap(["", "", "P" + "*".repeat(BOLUMLER[i].gerekliKristal) + "...E"], BOLUMLER[i].ad));

function kur({ bolumler = UC_DAR, depo, sesSistemi } = {}) {
  const olaylar = new Ol.OlayYayici();
  const kayit = olayKaydet(olaylar);
  const oturum = new Og.OyunOturumu({ olaylar, bolumler, depo });
  const girdi = new Gi.Girdi();
  const kamera = new Ka.Kamera(EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
  const uretici = sahteTuvalUretici();
  const onbellek = new Sp.SpriteOnbellegi(uretici);
  const sahne = new Sa.OyunSahnesi({ oturum, girdi, kamera, olaylar, sesSistemi, tuvalUretici: uretici, spriteOnbellegi: onbellek });
  sahne.enter();
  return { sahne, oturum, girdi, kamera, olaylar, kayit, uretici };
}
const adim = (k, n = 1) => {
  for (let i = 0; i < n; i++) {
    k.sahne.update(ZAMAN.ADIM);
    k.girdi.adimSonu();
  }
};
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
const cizim = (k) => {
  const c = sahteCtx();
  k.sahne.draw(c.ctx);
  return c;
};
/** Karanlık katmanını casusla değiştirir; her ciz çağrısının ışık listesini saklar. */
function katmanCasusu(k, sira = []) {
  const kayitlar = { cagri: 0, son: null };
  k.sahne.katman = {
    ciz(ctx, isiklar) {
      kayitlar.cagri++;
      kayitlar.son = isiklar.map((l) => ({ ...l }));
      sira.push("karanlik");
    },
  };
  return kayitlar;
}
function bolumuBitir(k) {
  const d = k.oturum.dunya;
  d.kristalSayisi = d.gerekliKristal;
  d.kapi.acik = true;
  d.oyuncu.x = d.kapi.kx * 16 + 8 - 5;
  d.oyuncu.y = (d.kapi.ky + 1) * 16 - 14;
  d.oyuncu.vx = d.oyuncu.vy = 0;
  d.oyuncu.yerde = true;
  adim(k);
}

// ------------------------------------------------------------------ yaşam döngüsü

test("OyunSahnesi: enter beş olay dinleyicisi kurar, exit hepsini kaldırır (sızıntı yok)", () => {
  const olaylar = new Ol.OlayYayici();
  const adlar = ["bolum-yuklendi", "oyuncu-yeniden-dogdu", "bolum-bitti", "oyuncu-sondu", "durum-degisti"];
  const once = adlar.map((a) => olaylar.dinleyiciSayisi(a));
  const oturum = new Og.OyunOturumu({ olaylar, bolumler: UC_DAR });
  const sahne = new Sa.OyunSahnesi({ oturum, girdi: new Gi.Girdi(), kamera: new Ka.Kamera(320, 180), olaylar });
  sahne.enter();
  assert.deepEqual(adlar.map((a) => olaylar.dinleyiciSayisi(a)), once.map((n) => n + 1));
  sahne.exit();
  assert.deepEqual(adlar.map((a) => olaylar.dinleyiciSayisi(a)), once);
});

// ------------------------------------------------------------------ kamera (sözleşme 7.8)

test("OyunSahnesi: bölüm yüklenince kamera harita boyutunu alır ve yumuşatmasız odaklanır (bölüm 1: x 0, y 44)", () => {
  const olaylar = new Ol.OlayYayici();
  const oturum = new Og.OyunOturumu({ olaylar }); // varsayılan gerçek bölümler
  const girdi = new Gi.Girdi();
  const kamera = new Ka.Kamera(EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
  const sahne = new Sa.OyunSahnesi({ oturum, girdi, kamera, olaylar });
  sahne.enter();
  girdi.tusIndi("Enter");
  sahne.update(ZAMAN.ADIM);
  assert.equal(oturum.durum, "OYNANIYOR");
  const d = oturum.dunya;
  assert.equal(kamera.haritaGenislikPx, d.haritaGenislikPx);
  assert.equal(kamera.haritaYukseklikPx, d.haritaYukseklikPx);
  // Bölüm 1: P (3, 11) -> merkez (56, 185). odak y = 185 - 8 - 90 = 87 -> [0, 14*16-180 = 44] içine kırpılır; x = 56 - 160 < 0 -> 0.
  assert.equal(d.haritaYukseklikPx, 14 * 16);
  yakin(kamera.x, 0, 1e-9, "kamera.x");
  yakin(kamera.y, 44, 1e-9, "kamera.y");
});

test("OyunSahnesi: OYNANIYOR iken kamera oyuncuyu izler, oyuncu hep ekranda, kamera harita sınırında kalır (bölüm 1 koşusu)", () => {
  const olaylar = new Ol.OlayYayici();
  const oturum = new Og.OyunOturumu({ olaylar });
  const girdi = new Gi.Girdi();
  const kamera = new Ka.Kamera(320, 180);
  const sahne = new Sa.OyunSahnesi({ oturum, girdi, kamera, olaylar });
  sahne.enter();
  girdi.tusIndi("Enter");
  sahne.update(ZAMAN.ADIM);
  girdi.tusKalktu("Enter");
  girdi.adimSonu();
  const d = oturum.dunya;
  d.dusmanlar = [];
  // Bölüm 1'de sağa doğru yürürken ilk engele kadar (blok x = 24*16) ilerle; sonra zıplayarak aşmaya çalışma, yalnızca izlemeyi sına.
  girdi.tusIndi("ArrowRight");
  let oncekiX = kamera.x;
  for (let a = 0; a < 200; a++) {
    sahne.update(ZAMAN.ADIM);
    girdi.adimSonu();
    assert.ok(kamera.x >= oncekiX - 1e-9, "kamera sağa giderken geri gitmemeli");
    oncekiX = kamera.x;
    const ex = kamera.ekranX(d.oyuncu.x);
    assert.ok(ex >= 0 && ex + d.oyuncu.genislik <= EKRAN.GENISLIK, `adım ${a}: oyuncu ekran dışı (ekranX ${ex})`);
    assert.ok(kamera.x >= 0 && kamera.x <= d.haritaGenislikPx - EKRAN.GENISLIK + 1e-9);
    assert.ok(kamera.y >= 0 && kamera.y <= d.haritaYukseklikPx - EKRAN.YUKSEKLIK + 1e-9);
  }
  assert.ok(d.oyuncu.x > 3 * 16 + 20, "oyuncu sağa ilerlemeliydi");
});

test("OyunSahnesi: DURAKLATMA'da kamera ve çizim zamanı donar; devam edince zaman ilerler", () => {
  const k = kur();
  baslat(k);
  adim(k, 30);
  const zaman = k.sahne.zaman;
  assert.ok(zaman > 0);
  bas(k, "Escape");
  assert.equal(k.oturum.durum, "DURAKLATMA");
  const z0 = k.sahne.zaman;
  const kx = k.kamera.x;
  const ky = k.kamera.y;
  adim(k, 120);
  assert.equal(k.sahne.zaman, z0, "duraklatmada çizim zamanı donmalı");
  assert.equal(k.kamera.x, kx);
  assert.equal(k.kamera.y, ky);
  bas(k, "Escape");
  assert.equal(k.oturum.durum, "OYNANIYOR");
  adim(k, 30);
  assert.ok(k.sahne.zaman > z0 + 0.4);
});

// ------------------------------------------------------------------ çizim: durumlar

test("OyunSahnesi.draw: her oturum durumunda çökmeden çizer; ilk işlem ZIFIRI ile tuvali doldurmaktır", () => {
  const depo = sahteDepo();
  const k = kur({ bolumler: MINI, depo });
  const durumlar = [];
  const kontrol = (ad) => {
    assert.equal(k.oturum.durum, ad);
    const c = cizim(k);
    durumlar.push(ad);
    const ilkDolgu = c.cagrilar.find((x) => x.ad === "fillRect");
    assert.deepEqual(ilkDolgu.args, [0, 0, EKRAN.GENISLIK, EKRAN.YUKSEKLIK], `${ad}: ilk fillRect tüm ekranı kaplamalı`);
    assert.ok(c.cagrilar.length > 3, `${ad}: hiçbir şey çizilmedi`);
  };
  kontrol("BASLIK");
  baslat(k);
  adim(k, 5);
  kontrol("OYNANIYOR");
  bas(k, "Escape");
  kontrol("DURAKLATMA");
  bas(k, "Escape");
  k.oturum.dunya.can = 0;
  adim(k);
  kontrol("SONME");
  adim(k, 72);
  kontrol("OLUM");
  adim(k, ONAY_ADIM);
  bas(k, "Enter");
  assert.equal(k.oturum.durum, "OYNANIYOR");
  bolumuBitir(k);
  kontrol("BOLUM_SONU");
  adim(k, ONAY_ADIM + 2);
  bas(k, "Enter");
  bolumuBitir(k);
  assert.equal(k.oturum.durum, "BOLUM_SONU");
  adim(k, ONAY_ADIM + 2);
  bas(k, "Enter");
  bolumuBitir(k);
  kontrol("OYUN_SONU");
  assert.deepEqual(durumlar, ["BASLIK", "OYNANIYOR", "DURAKLATMA", "SONME", "OLUM", "BOLUM_SONU", "OYUN_SONU"]);
});

test("OyunSahnesi.draw: OYUN_SONU ekranı yeni rekoru ve en iyi süreyi oturumdan alır (rekorda ek metin çizilir)", () => {
  const cizimSayisi = (depo) => {
    const k = kur({ bolumler: MINI, depo });
    baslat(k);
    for (let i = 0; i < 3; i++) {
      adim(k, 5);
      bolumuBitir(k);
      if (i < 2) {
        adim(k, ONAY_ADIM + 2);
        bas(k, "Enter");
      }
    }
    assert.equal(k.oturum.durum, "OYUN_SONU");
    adim(k, 100);
    return { n: cizim(k).cagrilar.length, rekor: k.oturum.yeniRekor };
  };
  const rekorlu = cizimSayisi(sahteDepo());
  const rekorsuz = cizimSayisi(sahteDepo({ [KAYIT.ANAHTAR]: "0.001" }));
  assert.equal(rekorlu.rekor, true);
  assert.equal(rekorsuz.rekor, false);
  assert.ok(rekorlu.n > rekorsuz.n, `rekor ekranı daha çok çizim yapmalı ("Yeni rekor!"): ${rekorlu.n} <= ${rekorsuz.n}`);
});

// ------------------------------------------------------------------ çizim sırası (10.3)

test("OyunSahnesi.draw: sıra = düşman gövdeleri, karanlık katmanı, düşman gözleri, sonra HUD (sözleşme 10.3)", () => {
  const k = kur();
  baslat(k);
  adim(k, 3);
  const sira = [];
  const d = k.oturum.dunya;
  assert.equal(d.dusmanlar.length, 2, "DAR bölümde B ve S var");
  for (const e of d.dusmanlar) {
    const draw = e.draw.bind(e);
    const goz = e.gozCiz.bind(e);
    e.draw = (...a) => (sira.push(`govde:${e.tur}`), draw(...a));
    e.gozCiz = (...a) => (sira.push(`goz:${e.tur}`), goz(...a));
  }
  katmanCasusu(k, sira);
  const c = sahteCtx();
  let karanlikAnindaCagri = -1;
  const gercek = k.sahne.katman.ciz;
  k.sahne.katman.ciz = (ctx, i) => {
    karanlikAnindaCagri = c.cagrilar.length;
    gercek(ctx, i);
  };
  let gozAnindaCagri = -1;
  const g0 = d.dusmanlar[0].gozCiz;
  d.dusmanlar[0].gozCiz = (...a) => {
    gozAnindaCagri = c.cagrilar.length;
    g0(...a);
  };
  k.sahne.draw(c.ctx);
  assert.deepEqual(sira, ["govde:yarasa", "govde:balcik", "karanlik", "goz:yarasa", "goz:balcik"]);
  assert.ok(karanlikAnindaCagri > 0, "karanlıktan önce karolar/nesneler/oyuncu çizilmiş olmalı");
  assert.ok(c.cagrilar.length > gozAnindaCagri + 5, "gözlerden sonra HUD çizimi sürmeli");
});

// ------------------------------------------------------------------ ışık listesi (10.2)

test("OyunSahnesi: ışık listesi: oyuncu ışığı (r 72, lamba noktasında), kristaller 12, kontrol noktaları pasif 10, kapı kapalı 14", () => {
  const k = kur();
  baslat(k);
  const d = k.oturum.dunya;
  d.isik = ISIK.MAKS; // başlangıç ışığı (adımlar ışığı azalttığı için açıkça kuruldu)
  const ks = katmanCasusu(k);
  cizim(k);
  const l = ks.son;
  assert.equal(l.length, 1 + d.kristaller.length + d.kontrolNoktalari.length + 1, `ışık sayısı: ${JSON.stringify(l)}`);
  // 1. oyuncu: P(1,3): kutu merkezi (24, 57); sağa bakış -> lamba x = 24 - 2.0 = 22, y = 57 - 7.5 = 49.5 -> yuvarlanır 50
  const nokta = Oy.oyuncuIsikNoktasi(d.oyuncu);
  assert.equal(l[0].x, k.kamera.ekranX(nokta.x));
  assert.equal(l[0].y, k.kamera.ekranY(nokta.y));
  assert.equal(l[0].yaricap, Is.isikYaricapi(ISIK.BASLANGIC));
  assert.equal(l[0].yaricap, 72);
  const yaricaplar = l.slice(1).map((x) => x.yaricap).sort((a, b) => a - b);
  const beklenen = [
    ...d.kristaller.map(() => KRISTAL.PARLAMA_YARICAPI),
    ...d.kontrolNoktalari.map(() => KONTROL_NOKTASI.PARLAMA_YARICAPI_PASIF),
    KAPI.PARLAMA_YARICAPI_KAPALI,
  ].sort((a, b) => a - b);
  assert.deepEqual(yaricaplar, beklenen);
  for (const x of l) {
    assert.ok(Number.isInteger(x.x) && Number.isInteger(x.y), "ışık merkezleri tamsayı ekran koordinatı olmalı");
  }
});

test("OyunSahnesi: toplanan kristalin ışığı kalkar; etkin kontrol noktası 28, açık kapı 28 yarıçapa geçer", () => {
  const k = kur();
  baslat(k);
  const d = k.oturum.dunya;
  const ks = katmanCasusu(k);
  d.kristaller[0].toplandi = true;
  d.kontrolNoktalari[0].etkin = true;
  d.kapi.acik = true;
  cizim(k);
  const r = ks.son.slice(1).map((x) => x.yaricap).sort((a, b) => a - b);
  const beklenen = [
    KRISTAL.PARLAMA_YARICAPI, // 2. kristal
    KONTROL_NOKTASI.PARLAMA_YARICAPI_AKTIF,
    KAPI.PARLAMA_YARICAPI_ACIK,
  ].sort((a, b) => a - b);
  assert.deepEqual(r, beklenen);
});

test("OyunSahnesi: düşük ışıkta (<= 25) çizim yarıçapı ±%8 titrer; 26'da titremez; mantıktaki yarıçap titremesizdir", () => {
  const k = kur();
  baslat(k);
  const d = k.oturum.dunya;
  const ks = katmanCasusu(k);
  d.isik = 20;
  const temel = Is.isikYaricapi(20);
  const degerler = new Set();
  for (let i = 0; i < 90; i++) {
    k.sahne.zaman += 0.05;
    cizim(k);
    const r = ks.son[0].yaricap;
    degerler.add(r);
    assert.ok(r >= temel * (1 - ISIK.KIRPISMA_GENLIGI) - 1e-9 && r <= temel * (1 + ISIK.KIRPISMA_GENLIGI) + 1e-9, `r ${r} titreme aralığı dışı`);
  }
  assert.ok(degerler.size > 10, "düşük ışıkta yarıçap titremeli");
  d.isik = 26;
  const t26 = new Set();
  for (let i = 0; i < 30; i++) {
    k.sahne.zaman += 0.05;
    cizim(k);
    t26.add(ks.son[0].yaricap);
  }
  assert.equal(t26.size, 1, "26 > eşik: titreme yok");
  assert.equal([...t26][0], Is.isikYaricapi(26));
  d.isik = 25;
  const t25 = new Set();
  for (let i = 0; i < 30; i++) {
    k.sahne.zaman += 0.05;
    cizim(k);
    t25.add(ks.son[0].yaricap);
  }
  assert.ok(t25.size > 5, "eşikte (25, '<=') titreme var");
});

test("OyunSahnesi: SONME'de oyuncu ışığı doğrusal kapanır (başlangıç 72 -> yarıda 36 -> sonda 0); OLUM'da oyuncu ışığı yok", () => {
  const k = kur();
  baslat(k);
  adim(k, 2);
  const ks = katmanCasusu(k);
  k.oturum.dunya.can = 0;
  adim(k); // sönme tetiklenir
  assert.equal(k.oturum.durum, "SONME");
  assert.equal(k.oturum.durumAdimi, 0);
  cizim(k);
  yakin(ks.son[0].yaricap, 72, 0.1, "sönme başı (ışık 1 adım azaldığı için ~71.97)");
  adim(k, 36);
  cizim(k);
  yakin(ks.son[0].yaricap, 36, 0.1, "sönme ortası");
  adim(k, 35);
  cizim(k);
  assert.ok(ks.son[0].yaricap <= 1, `sönme sonu yarıçap ${ks.son[0].yaricap}`);
  adim(k);
  assert.equal(k.oturum.durum, "OLUM");
  cizim(k);
  const d = k.oturum.dunya;
  assert.equal(ks.son.length, d.kristaller.length + d.kontrolNoktalari.length + 1, "OLUM: oyuncu ışığı listede olmamalı");
  assert.ok(ks.son.every((x) => x.yaricap <= 14));
});

test("OyunSahnesi: ekran dışındaki ışık kaynakları listeye alınmaz (bölüm 1 başlangıcı: 11 kristal, 2 kontrol noktası, kapı)", () => {
  const k = kur({ bolumler: [Dizin.bolumler[0], Dizin.bolumler[1], Dizin.bolumler[2]] });
  baslat(k);
  const ks = katmanCasusu(k);
  cizim(k);
  const d = k.oturum.dunya;
  const kaynakSayisi = 1 + d.kristaller.length + d.kontrolNoktalari.length + 1;
  assert.ok(ks.son.length >= 2, "en az oyuncu ışığı ve yakın bir kaynak");
  assert.ok(ks.son.length < kaynakSayisi / 2, `ekran dışı kaynaklar elenmeli: ${ks.son.length} / ${kaynakSayisi}`);
  for (const l of ks.son) {
    assert.ok(l.x + l.yaricap + EKRAN.KARO >= 0 && l.x - l.yaricap - EKRAN.KARO <= EKRAN.GENISLIK, `ışık x ekran dışı: ${JSON.stringify(l)}`);
    assert.ok(l.y + l.yaricap + EKRAN.KARO >= 0 && l.y - l.yaricap - EKRAN.KARO <= EKRAN.YUKSEKLIK, `ışık y ekran dışı: ${JSON.stringify(l)}`);
  }
  // kamera bölüm içinde ilerleyince listeye yeni kaynaklar girer, eskileri çıkar
  const ilk = ks.son.length;
  d.dusmanlar = [];
  k.kamera.x = 640;
  k.kamera.gorunenX = 640;
  cizim(k);
  assert.ok(ks.son.length >= 1 && ks.son.every((l) => l.x - l.yaricap - EKRAN.KARO <= EKRAN.GENISLIK), `kamera 640'ta: ${ilk} -> ${ks.son.length}`);
});

// ------------------------------------------------------------------ dokunulmazlık yanıp sönmesi

test("OyunSahnesi.draw: dokunulmazken oyuncu sprite'ı yanıp söner (görünmez adımda tam bir drawImage eksik)", () => {
  const k = kur();
  baslat(k);
  const d = k.oturum.dunya;
  d.dusmanlar = [];
  d.oyuncu.dokunulmazlikAdim = 0;
  const gorunurSayi = cizim(k).say("drawImage");
  // dokunulmazlikAdim = 5 -> floor(5 / 60 / 0.08) = 1 (tek) -> görünmez
  d.oyuncu.dokunulmazlikAdim = 5;
  assert.equal(Oy.oyuncuGorunurMu(d.oyuncu), false);
  const gizliSayi = cizim(k).say("drawImage");
  assert.equal(gizliSayi, gorunurSayi - 1, `görünür ${gorunurSayi}, gizli ${gizliSayi}`);
  // dokunulmazlikAdim = 1 -> floor(1/60/0.08) = 0 (çift) -> görünür
  d.oyuncu.dokunulmazlikAdim = 1;
  assert.equal(cizim(k).say("drawImage"), gorunurSayi);
});

test("OyunSahnesi.draw: sönük (sonuk) oyuncu dokunulmazlık yanıp sönmesinden bağımsız çizilir", () => {
  const k = kur();
  baslat(k);
  const d = k.oturum.dunya;
  d.dusmanlar = [];
  d.oyuncu.dokunulmazlikAdim = 0;
  const gorunur = cizim(k).say("drawImage");
  d.oyuncu.sonuk = true;
  d.oyuncu.dokunulmazlikAdim = 5; // normalde görünmez
  assert.equal(cizim(k).say("drawImage"), gorunur, "sönük Fener hep görünür");
});

// ------------------------------------------------------------------ yeniden doğma sonrası kamera

test("OyunSahnesi: yeniden doğunca kamera yumuşatmasız son kontrol noktasına odaklanır", () => {
  const olaylar = new Ol.OlayYayici();
  const oturum = new Og.OyunOturumu({ olaylar });
  const girdi = new Gi.Girdi();
  const kamera = new Ka.Kamera(320, 180);
  const sahne = new Sa.OyunSahnesi({ oturum, girdi, kamera, olaylar });
  sahne.enter();
  girdi.tusIndi("Enter");
  sahne.update(ZAMAN.ADIM);
  girdi.tusKalktu("Enter");
  girdi.adimSonu();
  const d = oturum.dunya;
  d.dusmanlar = [];
  // oyuncuyu bölüm 1'de uzağa taşı, kamerayı oraya götür, söndür
  d.oyuncu.x = 60 * 16;
  d.oyuncu.y = 8 * 16 - 14;
  d.oyuncu.vx = d.oyuncu.vy = 0;
  d.oyuncu.yerde = true;
  for (let i = 0; i < 120; i++) {
    sahne.update(ZAMAN.ADIM);
    girdi.adimSonu();
  }
  assert.ok(kamera.x > 500, `kamera oyuncuyu izlemedi (x ${kamera.x})`);
  d.isik = 0.001;
  for (let i = 0; i < 80; i++) {
    sahne.update(ZAMAN.ADIM);
    girdi.adimSonu();
  }
  assert.equal(oturum.durum, "OLUM");
  for (let i = 0; i < 50; i++) {
    sahne.update(ZAMAN.ADIM);
    girdi.adimSonu();
  }
  girdi.tusIndi("Enter");
  sahne.update(ZAMAN.ADIM);
  girdi.tusKalktu("Enter");
  girdi.adimSonu();
  assert.equal(oturum.durum, "OYNANIYOR");
  const hedef = Ka.kameraOdakla(Oy.oyuncuMerkezi(d.oyuncu), d.haritaGenislikPx, d.haritaYukseklikPx);
  yakin(kamera.x, hedef.x, 1e-9, "kamera.x yeniden doğma odağı");
  yakin(kamera.y, hedef.y, 1e-9, "kamera.y yeniden doğma odağı");
  assert.ok(kamera.x < 10, "doğduğu yere (bölüm başı) dönmüş olmalı");
});
