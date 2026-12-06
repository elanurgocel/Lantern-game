// tests/ses.test.js — src/audio/ses.js: KO-64, KO-65 (ses tarafı). Sesin kulağa gelişi (EL-03) otomatik test edilemez.
import test from "node:test";
import assert from "node:assert/strict";
import { yukle, sahteAudioContext, yakin, OLAY_TABLOSU } from "./yardimci/ortak.js";
import { SES } from "../src/ayarlar.js";

const S = await yukle("src/audio/ses.js");
const Ol = await yukle("src/engine/olaylar.js");

const OLAY_ADLARI = Object.keys(SES.OLAYLAR);

function sistemKur(secenek) {
  const f = sahteAudioContext(secenek);
  let uretilen = 0;
  const sistem = S.sesSistemiOlustur({
    audioContextUretici: () => {
      uretilen++;
      return f.ctx;
    },
  });
  return { sistem, ...f, uretildi: () => uretilen };
}

test("KO-64: SENTEZLEYICILER anahtarları tam olarak SES.OLAYLAR'daki 19 ad; hepsi işlev", () => {
  assert.equal(OLAY_ADLARI.length, 19);
  assert.deepEqual(Object.keys(S.SENTEZLEYICILER).sort(), [...OLAY_ADLARI].sort());
  for (const ad of OLAY_ADLARI) assert.equal(typeof S.SENTEZLEYICILER[ad], "function", ad);
});

for (const ad of OLAY_ADLARI) {
  test(`KO-64: sentezleyici '${ad}': çökmez, ses üretir, süreler pozitif, ses düzeyleri [0, 1] içinde`, () => {
    const { ctx, kayit } = sahteAudioContext();
    const hedef = ctx.destination;
    S.SENTEZLEYICILER[ad](ctx, hedef, 5, 1);
    assert.ok(kayit.baslatilan >= 1, "hiç kaynak başlatılmadı (ses yok)");
    for (const t of kayit.baslatmaZamanlari) assert.ok(t >= 5 - 1e-9, `başlama ${t} < t0`);
    for (const t of kayit.durdurmaZamanlari) assert.ok(Number.isFinite(t) && t > 5, `durdurma ${t} t0'dan sonra olmalı`);
    const ilkBaslama = Math.min(...kayit.baslatmaZamanlari);
    const sonDurdurma = Math.max(...kayit.durdurmaZamanlari, ilkBaslama);
    assert.ok(sonDurdurma - ilkBaslama > 0, "süre pozitif olmalı");
    assert.ok(sonDurdurma - 5 < 8, `ses ${sonDurdurma - 5} sn sürüyor (çok uzun)`);
    assert.ok(kayit.gainYazimlari.length >= 1, "hiç gain ayarlanmadı");
    for (const g of kayit.gainYazimlari) assert.ok(Number.isFinite(g.deger) && g.deger >= 0 && g.deger <= 1 + 1e-9, `gain ${g.deger} [0,1] dışında`);
  });

  test(`KO-64: sentezleyici '${ad}': düzey 0.5 en yüksek gain'i düzey 1'inkinden büyük yapmaz`, () => {
    const tepe = (duzey) => {
      const { ctx, kayit } = sahteAudioContext();
      S.SENTEZLEYICILER[ad](ctx, ctx.destination, 0, duzey);
      return Math.max(...kayit.gainYazimlari.map((g) => g.deger));
    };
    assert.ok(tepe(0.5) <= tepe(1) + 1e-9);
  });
}

test("KO-64: ses sistemi oluşturulurken AudioContext oluşturulmaz; etkinleştirmeden cal() false", () => {
  const f = sistemKur();
  assert.equal(f.uretildi(), 0);
  assert.equal(f.sistem.cal("ziplama"), false);
  assert.equal(f.uretildi(), 0);
  assert.equal(f.kayit.baslatilan, 0);
});

test("KO-64: etkinlestir() AudioContext'i bir kez oluşturur (tekrar çağrıda yenisini değil); askıdaysa resume()", () => {
  const f = sistemKur({ durum: "suspended" });
  assert.equal(f.sistem.etkinlestir(), true);
  assert.equal(f.uretildi(), 1);
  assert.ok(f.kayit.resumeSayisi >= 1, "askıdaki context resume edilmeli");
  assert.equal(f.sistem.etkinlestir(), true);
  assert.equal(f.uretildi(), 1);
});

test("KO-64: AudioContext yoksa etkinlestir() false döner, hata yok; cal() false", () => {
  const s = S.sesSistemiOlustur();
  assert.equal(typeof globalThis.AudioContext, "undefined");
  assert.equal(s.etkinlestir(), false);
  assert.equal(s.cal("ziplama"), false);
});

test("KO-64: tanımsız ad çağrılırsa hata fırlatılmaz, false döner", () => {
  const f = sistemKur();
  f.sistem.etkinlestir();
  for (const ad of ["yok_boyle_ses", "", "ZIPLAMA", undefined, null, 42]) {
    assert.doesNotThrow(() => f.sistem.cal(ad));
    assert.equal(f.sistem.cal(ad), false, String(ad));
  }
});

test("KO-64: etkin sistemde 19 sesin hepsi çalınır (cal true, kaynak başlatılır)", () => {
  const f = sistemKur();
  f.sistem.etkinlestir();
  for (const ad of OLAY_ADLARI) {
    const once = f.kayit.baslatilan;
    assert.equal(f.sistem.cal(ad), true, ad);
    assert.ok(f.kayit.baslatilan > once, `${ad}: kaynak başlatılmadı`);
  }
});

test("KO-64: sessizAcKapat: yeni sessiz durumunu döndürür; sessizken cal() false", () => {
  const f = sistemKur();
  f.sistem.etkinlestir();
  assert.equal(f.sistem.sessizMi(), false);
  assert.equal(f.sistem.sessizAcKapat(), true);
  assert.equal(f.sistem.sessizMi(), true);
  assert.equal(f.sistem.cal("ziplama"), false);
  assert.equal(f.sistem.sessizAcKapat(), false);
  assert.equal(f.sistem.cal("ziplama"), true);
});

test("KO-66 (ses): muzikKis(true) düzeyi MUZIK_DUZEYI x MUZIK_KISMA_CARPANI, false iken MUZIK_DUZEYI olur", () => {
  const f = sistemKur();
  try {
    f.sistem.etkinlestir();
    f.sistem.muzikBaslat();
    const sonHedef = () => {
      const yazimlar = f.kayit.gainYazimlari.filter((g) => g.yontem === "setTargetAtTime" || g.yontem === "value");
      return yazimlar.at(-1).deger;
    };
    f.sistem.muzikKis(true);
    const kisik = sonHedef();
    f.sistem.muzikKis(false);
    const acik = sonHedef();
    yakin(acik, SES.MUZIK_DUZEYI, 1e-6, "açık düzey");
    yakin(kisik, SES.MUZIK_DUZEYI * SES.MUZIK_KISMA_CARPANI, 1e-6, "kısık düzey");
  } finally {
    f.sistem.muzikDurdur();
  }
});

test("müzik: muzikDongusuSuresi = OLCU_SAYISI x VURU_SAYISI_OLCUDE x 60 / BPM (~25 sn); vuruSuresi = 60 / BPM", () => {
  const beklenen = (SES.MUZIK.OLCU_SAYISI * SES.MUZIK.VURU_SAYISI_OLCUDE * 60) / SES.MUZIK.BPM;
  yakin(S.muzikDongusuSuresi(), beklenen, 1e-9);
  yakin(S.muzikDongusuSuresi(), 25.26, 0.01);
  yakin(S.vuruSuresi(), 60 / SES.MUZIK.BPM, 1e-12);
});

test("KO-65: sesAdiBul olay -> ses eşlemesi (sözleşme 11.1)", () => {
  const eslesme = [
    ["oyuncu-ziplad", "ziplama"], ["oyuncu-indi", "inis"], ["oyuncu-adim", "adim"], ["kristal-toplandi", "kristal"],
    ["isik-az-uyarisi", "isik_az"], ["oyuncu-hasar-aldi", "hasar"], ["oyuncu-sondu", "sonme"], ["oyuncu-yeniden-dogdu", "yeniden_dogma"],
    ["kontrol-noktasi-etkin", "kontrol_noktasi"], ["kapi-acildi", "kapi_acildi"], ["kapi-kapali-temas", "kapi_kapali"],
    ["oyun-bitti", "oyun_bitti"], ["yeni-rekor", "yeni_rekor"], ["menu-onay", "menu_onay"], ["duraklatildi", "duraklat"], ["devam-edildi", "devam"],
  ];
  for (const [olay, ses] of eslesme) assert.equal(S.sesAdiBul(olay, {}), ses, olay);
  assert.equal(S.sesAdiBul("bolum-bitti", { sonBolum: false }), "bolum_bitti");
  assert.equal(S.sesAdiBul("bolum-bitti", { sonBolum: true }), null, "son bölümde bolum_bitti çalmaz (karar 14)");
  assert.equal(S.sesAdiBul("oyun-bitti", {}), "oyun_bitti");
  assert.equal(S.sesAdiBul("dusman-fark-etti", { tur: "yarasa" }), "yarasa_fark_etti");
  assert.equal(S.sesAdiBul("dusman-fark-etti", { tur: "balcik" }), "balcik_fark_etti");
  assert.equal(S.sesAdiBul("olmayan-olay", {}), null);
});

test("KO-65: eşlemedeki her ses adı SES.OLAYLAR'da tanımlı bir sentezleyiciye çıkar", () => {
  for (const olay of Object.values(OLAY_TABLOSU)) {
    for (const yuk of [{}, { sonBolum: false }, { sonBolum: true }, { tur: "yarasa" }, { tur: "balcik" }]) {
      const ad = S.sesAdiBul(olay, yuk);
      if (ad !== null) assert.ok(OLAY_ADLARI.includes(ad), `${olay} -> ${ad} tanımsız ses`);
    }
  }
});

test("KO-65: olaylaraBagla: her oyun olayı yayımlanınca ilgili ses çalınır; çözücüden sonra çalınmaz", () => {
  const f = sistemKur();
  f.sistem.etkinlestir();
  const olaylar = new Ol.OlayYayici();
  const coz = f.sistem.olaylaraBagla(olaylar);
  const sesli = [
    ["OYUNCU_ZIPLADI", {}], ["OYUNCU_INDI", {}], ["OYUNCU_ADIM", {}], ["KRISTAL_TOPLANDI", { kx: 1, ky: 1, isik: 50, kristalSayisi: 1, gerekli: 3 }],
    ["ISIK_AZ_UYARISI", { isik: 20 }], ["OYUNCU_HASAR_ALDI", { kaynak: "sivri", can: 2, isik: 85 }], ["OYUNCU_SONDU", { sebep: "isik" }],
    ["OYUNCU_YENIDEN_DOGDU", { kx: 1, ky: 1, kontrolNoktasindan: false }], ["KONTROL_NOKTASI_ETKIN", { kx: 1, ky: 1, isik: 100, can: 3 }],
    ["KAPI_ACILDI", { kristalSayisi: 3 }], ["KAPI_KAPALI_TEMAS", { eksik: 1 }],
    ["BOLUM_BITTI", { bolumIndeks: 0, ad: "x", sure: 1, kristal: 3, toplamKristal: 8, olum: 0, sonBolum: false }],
    ["OYUN_BITTI", { toplamSure: 1, toplamOlum: 0, enIyiSure: null, yeniRekor: true }], ["YENI_REKOR", { sure: 1 }],
    ["DUSMAN_FARK_ETTI", { tur: "yarasa" }], ["DUSMAN_FARK_ETTI", { tur: "balcik" }], ["MENU_ONAY", {}], ["DURAKLATILDI", {}], ["DEVAM_EDILDI", {}],
  ];
  for (const [sabit, yuk] of sesli) {
    const once = f.kayit.baslatilan;
    olaylar.yayimla(OLAY_TABLOSU[sabit], yuk);
    assert.ok(f.kayit.baslatilan > once, `${sabit}: ses çalınmadı`);
  }
  coz();
  const once = f.kayit.baslatilan;
  olaylar.yayimla(OLAY_TABLOSU.OYUNCU_ZIPLADI, {});
  assert.equal(f.kayit.baslatilan, once, "çözüldükten sonra ses çalmamalı");
});

test("KO-65: kullanici-etkilesimi AudioContext'i etkinleştirir ve müziği başlatır; durum-degisti DURAKLATMA müziği kısar; ses-ac-kapat sessize alır", () => {
  const f = sistemKur();
  const olaylar = new Ol.OlayYayici();
  f.sistem.olaylaraBagla(olaylar);
  try {
    assert.equal(f.uretildi(), 0);
    olaylar.yayimla(OLAY_TABLOSU.KULLANICI_ETKILESIMI, {});
    assert.equal(f.uretildi(), 1);
    olaylar.yayimla(OLAY_TABLOSU.KULLANICI_ETKILESIMI, {});
    assert.equal(f.uretildi(), 1, "ikinci etkileşim yeni context yaratmamalı");
    olaylar.yayimla(OLAY_TABLOSU.DURUM_DEGISTI, { onceki: "OYNANIYOR", yeni: "DURAKLATMA" });
    const son = f.kayit.gainYazimlari.filter((g) => g.yontem === "setTargetAtTime" || g.yontem === "value").at(-1);
    yakin(son.deger, SES.MUZIK_DUZEYI * SES.MUZIK_KISMA_CARPANI, 1e-6, "duraklatmada kısık müzik");
    assert.equal(f.sistem.sessizMi(), false);
    olaylaraSessiz(olaylar);
    assert.equal(f.sistem.sessizMi(), true);
  } finally {
    f.sistem.muzikDurdur();
  }
});
function olaylaraSessiz(olaylar) {
  olaylar.yayimla(OLAY_TABLOSU.SES_AC_KAPAT, {});
}
