// tests/entegrasyon.test.js — src/main.js bağlantısı (sözleşme 12) sahte belge/pencere/tuval ile Node'da çalıştırılır.
// main.js modül düzeyinde yalnızca `typeof document/window` yoklar (Node'da güvenli); `oyunuBaslat(belge, pencere)` dışa aktarılır.
// Sahte tuval, HTML spesifikasyonundaki davranışı taklit eder: tuval `width`/`height` atanınca 2B bağlamın durumu sıfırlanır
// (imageSmoothingEnabled varsayılan true'ya döner) ve bitmap temizlenir.
import test from "node:test";
import assert from "node:assert/strict";
import { sahteCtx, sahteDepo, sahteAudioContext, sahteOffscreenKur } from "./yardimci/ortak.js";
import { EKRAN, ZAMAN } from "../src/ayarlar.js";

const Main = await import("../src/main.js");

function sahteOrtam({ genislik = 1000, yukseklik = 700, depo = sahteDepo() } = {}) {
  const dinleyiciler = { pencere: new Map(), belge: new Map() };
  const ekle = (m) => (ad, fn) => {
    if (!m.has(ad)) m.set(ad, []);
    m.get(ad).push(fn);
  };
  const { ctx, ozellikler, cagrilar } = sahteCtx();
  ozellikler.imageSmoothingEnabled = true; // tuval bağlamının varsayılanı
  let w = 300;
  let h = 150;
  const durumuSifirla = () => {
    ozellikler.imageSmoothingEnabled = true; // HTML: width/height atamak bağlam durumunu sıfırlar
    cagrilar.length = 0; // ve bitmap'i temizler
  };
  const tuval = {
    style: {},
    get width() {
      return w;
    },
    set width(v) {
      w = v;
      durumuSifirla();
    },
    get height() {
      return h;
    },
    set height(v) {
      h = v;
      durumuSifirla();
    },
    getContext: () => ctx,
    focus() {},
  };
  const belge = { hidden: false, getElementById: (id) => (id === "oyun" ? tuval : null), addEventListener: ekle(dinleyiciler.belge) };
  const pencere = {
    innerWidth: genislik,
    innerHeight: yukseklik,
    localStorage: depo,
    addEventListener: ekle(dinleyiciler.pencere),
    removeEventListener() {},
  };
  const yay = (hedef, ad, olay = {}) => {
    for (const fn of dinleyiciler[hedef].get(ad) ?? []) fn({ preventDefault() {}, ...olay });
  };
  return { belge, pencere, tuval, ctx, ozellikler, cagrilar, depo, yay, dinleyiciler };
}

/** requestAnimationFrame'i elle süren kare üreteci. */
function kareKur() {
  const bekleyen = [];
  const onceki = { raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame };
  globalThis.requestAnimationFrame = (cb) => {
    bekleyen.push(cb);
    return bekleyen.length;
  };
  globalThis.cancelAnimationFrame = () => {};
  let ms = 1000;
  return {
    /** `n` kare, her biri `aralikMs`. */
    kare(n = 1, aralikMs = 1000 / ZAMAN.ADIM_HZ) {
      for (let i = 0; i < n; i++) {
        ms += aralikMs;
        const cb = bekleyen.shift();
        assert.ok(cb, "bekleyen kare yok (döngü durmuş)");
        cb(ms);
      }
    },
    bekleyenSayisi: () => bekleyen.length,
    geriAl() {
      if (onceki.raf === undefined) delete globalThis.requestAnimationFrame;
      else globalThis.requestAnimationFrame = onceki.raf;
      if (onceki.caf === undefined) delete globalThis.cancelAnimationFrame;
      else globalThis.cancelAnimationFrame = onceki.caf;
    },
  };
}

function kos(govde, secenek) {
  const o = sahteOrtam(secenek);
  const k = kareKur();
  const offscreenGeriAl = sahteOffscreenKur(); // sprite ara tuvalleri ve karanlık katmanı için (Node'da OffscreenCanvas yok)
  try {
    const oyun = Main.oyunuBaslat(o.belge, o.pencere);
    return govde({ ...o, ...oyun, k });
  } finally {
    offscreenGeriAl();
    k.geriAl();
  }
}

const tusBas = (o, kod) => o.yay("pencere", "keydown", { code: kod });
const tusBirak = (o, kod) => o.yay("pencere", "keyup", { code: kod });

test("main: oyunuBaslat tuvali tam sayı ölçekler (1000x700 -> x3 = 960x540 CSS px) ve resize'da yeniden uydurur (1920x1080 -> x6)", () => {
  kos((s) => {
    assert.equal(s.tuval.width, EKRAN.GENISLIK);
    assert.equal(s.tuval.height, EKRAN.YUKSEKLIK);
    assert.equal(s.tuval.style.width, "960px");
    assert.equal(s.tuval.style.height, "540px");
    s.pencere.innerWidth = 1920;
    s.pencere.innerHeight = 1080;
    s.yay("pencere", "resize");
    assert.equal(s.tuval.style.width, "1920px");
    assert.equal(s.tuval.style.height, "1080px");
  });
});

test("main (CLAUDE.md): ctx.imageSmoothingEnabled başlangıçta VE resize sonrasında false olmalı (tuval boyutu atamak bağlam durumunu sıfırlar)", () => {
  // Beklenen: oyunuBaslat sonrası piksel sanatı için yumuşatma kapalı. Sözleşme 12 sırası: ctxHazirla, SONRA tuvaliPencereyeUydur;
  // oysa tuvaliPencereyeUydur `tuval.width/height` atar ve HTML spesifikasyonuna göre bu bağlam durumunu varsayılana döndürür.
  kos((s) => {
    assert.equal(s.ozellikler.imageSmoothingEnabled, false, "başlangıçta yumuşatma açık kaldı (ctxHazirla sonrası tuval yeniden boyutlandı)");
    s.ozellikler.imageSmoothingEnabled = false;
    s.pencere.innerWidth = 1280;
    s.yay("pencere", "resize");
    assert.equal(s.ozellikler.imageSmoothingEnabled, false, "resize sonrası yumuşatma yeniden açıldı");
  });
});

test("main: ilk tuş ya da tıklama 'kullanici-etkilesimi' yayımlar (bir kez); AudioContext ilk etkileşimden ÖNCE oluşturulmaz", () => {
  const { ctx: sesCtx, kayit } = sahteAudioContext();
  const onceki = globalThis.AudioContext;
  globalThis.AudioContext = function () {
    return sesCtx;
  };
  try {
    kos((s) => {
      let sayi = 0;
      s.olaylar.dinle("kullanici-etkilesimi", () => sayi++);
      s.k.kare(5);
      assert.equal(kayit.olusturulan.length, 0, "etkileşimden önce AudioContext düğümü oluşturuldu");
      tusBas(s, "ArrowRight");
      tusBirak(s, "ArrowRight");
      s.yay("pencere", "pointerdown");
      tusBas(s, "Enter");
      assert.equal(sayi, 1, "kullanici-etkilesimi tam bir kez yayımlanmalı");
      assert.ok(kayit.olusturulan.length > 0, "ilk etkileşimden sonra ses grafiği kurulmalı");
    });
  } finally {
    if (onceki === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = onceki;
  }
});

test("main: Enter ile başlık -> OYNANIYOR; aynı karede basılıp bırakılan tuş kaybolmaz; 0 adımlık karede kenar bayrağı korunur", () => {
  kos((s) => {
    s.k.kare(2);
    assert.equal(s.oturum.durum, "BASLIK");
    // 8 ms'lik kare: biriktirici bir adıma ulaşmaz (0 adım) -> kenar bayrağı silinmemeli
    tusBas(s, "Enter");
    tusBirak(s, "Enter");
    s.k.kare(1, 8);
    s.k.kare(1, 20);
    assert.equal(s.oturum.durum, "OYNANIYOR", "Enter dokunuşu yutuldu");
    assert.equal(s.oturum.dunya.bolumIndeks, 0);
  });
});

test("main: kenar bayrakları adım bazındadır: 3 adımlık tek karede zıplama tuşu bir kez yeni basış sayılır", () => {
  kos((s) => {
    s.k.kare(2);
    tusBas(s, "Enter");
    tusBirak(s, "Enter");
    s.k.kare(2);
    assert.equal(s.oturum.durum, "OYNANIYOR");
    s.k.kare(30); // yere otursun
    const ziplamalar = [];
    s.olaylar.dinle("oyuncu-ziplad", () => ziplamalar.push(s.dongu.toplamAdim));
    tusBas(s, "ArrowUp");
    const once = s.dongu.toplamAdim;
    s.k.kare(1, 3 * (1000 / ZAMAN.ADIM_HZ) + 1); // tek kare, 3 adım
    assert.equal(s.dongu.toplamAdim - once, 3);
    assert.equal(ziplamalar.length, 1, "tuş basılı tutulurken bir kez zıplanmalı");
    assert.equal(s.girdi.tusBasildi("ArrowUp"), false, "kare sonunda 'yeni basıldı' bayrağı silinmiş olmalı");
    assert.equal(s.girdi.tusBasili("ArrowUp"), true);
  });
});

test("main: pencere odağı kaybolunca (blur) basılı tuşlar bırakılır; oyuncu koşmayı sürdürmez", () => {
  kos((s) => {
    s.k.kare(2);
    tusBas(s, "Enter");
    tusBirak(s, "Enter");
    s.k.kare(2);
    s.oturum.dunya.dusmanlar = [];
    s.k.kare(30);
    tusBas(s, "ArrowRight");
    s.k.kare(20);
    assert.ok(s.oturum.dunya.oyuncu.vx > 50, "sağa koşmalı");
    s.yay("pencere", "blur");
    assert.equal(s.girdi.tusBasili("ArrowRight"), false);
    s.k.kare(30);
    assert.equal(s.oturum.dunya.oyuncu.vx, 0, "odak kaybından sonra oyuncu durmalı");
  });
});

test("main: sekme arka plana geçince (visibilitychange, hidden) OYNANIYOR -> DURAKLATMA; başlıkta etkisiz", () => {
  kos((s) => {
    s.k.kare(2);
    s.belge.hidden = true;
    s.yay("belge", "visibilitychange");
    assert.equal(s.oturum.durum, "BASLIK", "başlıkta duraklatma olmamalı");
    s.belge.hidden = false;
    tusBas(s, "Enter");
    tusBirak(s, "Enter");
    s.k.kare(3);
    assert.equal(s.oturum.durum, "OYNANIYOR");
    s.belge.hidden = true;
    s.yay("belge", "visibilitychange");
    assert.equal(s.oturum.durum, "DURAKLATMA");
    const adim = s.oturum.dunya.adim;
    s.belge.hidden = false;
    s.yay("belge", "visibilitychange");
    s.k.kare(60);
    assert.equal(s.oturum.dunya.adim, adim, "gizlenme sonrası süre ilerlememeli (duraklatmada)");
  });
});

test("main (KO-05): 5 saniyelik tek kare en çok 15 güncelleme adımı üretir (spiral önleme); 120 Hz ekranda adım kaybı yok", () => {
  kos((s) => {
    s.k.kare(2);
    const a = s.dongu.toplamAdim;
    s.k.kare(1, 5000);
    assert.ok(s.dongu.toplamAdim - a <= 15, `uzun karede ${s.dongu.toplamAdim - a} adım`);
    assert.ok(s.dongu.toplamAdim - a >= 14);
    const b = s.dongu.toplamAdim;
    s.k.kare(240, 1000 / 120); // 2 sn, 120 Hz
    assert.ok(Math.abs(s.dongu.toplamAdim - b - 120) <= 1, `120 Hz'te 2 sn = 120 adım olmalı, ${s.dongu.toplamAdim - b}`);
  });
});

test("main: 3000 karelik başlık -> oyun -> duraklat -> devam akışı sahte tuvalde çökmeden çizilir", () => {
  kos((s) => {
    for (let i = 0; i < 3000; i++) {
      if (i === 100) tusBas(s, "Enter");
      if (i === 102) tusBirak(s, "Enter");
      if (i === 500) tusBas(s, "ArrowRight");
      if (i === 900) tusBas(s, "Escape");
      if (i === 902) tusBirak(s, "Escape");
      if (i === 1000) tusBas(s, "Escape");
      if (i === 1002) tusBirak(s, "Escape");
      s.k.kare(1);
      s.cagrilar.length = 0;
    }
    assert.ok(["OYNANIYOR", "SONME", "OLUM"].includes(s.oturum.durum), `durum ${s.oturum.durum}`);
    assert.ok(s.dongu.calisiyor);
  });
});
