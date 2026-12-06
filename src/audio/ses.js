// Fener: Karanlık Mağara — ses sistemi (Web Audio API; ses dosyası yok, her şey koddan üretilir).
// Modül yüklenirken AudioContext/window/document'a dokunmaz; yalnızca fonksiyonlar çağrıldığında arar.
// Ses tanımları saf veri olarak ./sesTanimlari.js içindedir.

import { SES } from "../ayarlar.js";
import {
  EFEKT_TANIMLARI, MUZIK_EZGISI, MUZIK_BAS, MUZIK_AYRINTI, MUZIK_DONGU_VURUSU,
  MUZIK_TABAN_YARIM_SES, SISTEM_AYRINTI, DUZEY_SINIRI, SESSIZ, BITIS_PAYI, notaHz,
} from "./sesTanimlari.js";

// ---------------------------------------------------------------------------
// Düşük düzey yardımcılar (hepsi bir ctx parametresiyle çalışır)
// ---------------------------------------------------------------------------

// Eğriyi bir AudioParam'a uygular: ilk nokta başlangıç, sonrakilere üstel geçiş.
function egriUygula(param, egri, t0) {
  if (!param || !egri || egri.length === 0) return;
  param.setValueAtTime(Math.max(egri[0][1], SESSIZ), t0 + egri[0][0]);
  for (let i = 1; i < egri.length; i++) {
    param.exponentialRampToValueAtTime(Math.max(egri[i][1], SESSIZ), t0 + egri[i][0]);
  }
}

// Tek sefer çalınan gürültü tamponu (sabit tohumlu; rastgelelik kullanılmaz). ctx başına önbelleklenir.
const gurultuOnbellegi = new WeakMap();
function gurultuTamponu(ctx) {
  let tampon = gurultuOnbellegi.get(ctx);
  if (tampon) return tampon;
  const uzunluk = Math.max(1, Math.floor(ctx.sampleRate * SISTEM_AYRINTI.GURULTU_SURESI));
  tampon = ctx.createBuffer(1, uzunluk, ctx.sampleRate);
  const veri = tampon.getChannelData(0);
  let durum = SISTEM_AYRINTI.GURULTU_TOHUM >>> 0;
  for (let i = 0; i < uzunluk; i++) {
    durum = (Math.imul(durum, 1664525) + 1013904223) >>> 0; // doğrusal eşlenik üreteç
    veri[i] = (durum / 4294967296) * 2 - 1;
  }
  gurultuOnbellegi.set(ctx, tampon);
  return tampon;
}

// Bir katmanı hedefe çalar. duzey: efektin (ana*efekt*olay) düzeyi.
function katmanCal(ctx, hedef, t0, duzey, katman) {
  const baslangic = t0 + (katman.gecikme || 0);
  const bitis = baslangic + katman.sure;
  const tepe = Math.min(Math.max(katman.duzey, 0), DUZEY_SINIRI) * duzey;
  if (!(tepe > 0)) return;

  let kaynak;
  if (katman.tip === "gurultu") {
    kaynak = ctx.createBufferSource();
    kaynak.buffer = gurultuTamponu(ctx);
    kaynak.loop = true;
  } else {
    kaynak = ctx.createOscillator();
    kaynak.type = katman.dalga;
    egriUygula(kaynak.frequency, katman.f, baslangic);
  }

  const zarf = ctx.createGain();
  const atakBitis = Math.min(baslangic + katman.atak, bitis);
  zarf.gain.setValueAtTime(SESSIZ, baslangic);
  zarf.gain.linearRampToValueAtTime(Math.max(tepe, SESSIZ), atakBitis);
  zarf.gain.exponentialRampToValueAtTime(SESSIZ, bitis);

  let cikis = kaynak;
  if (katman.filtre) {
    const filtre = ctx.createBiquadFilter();
    filtre.type = katman.filtre.tip;
    filtre.Q.setValueAtTime(katman.filtre.q ?? 1, baslangic);
    egriUygula(filtre.frequency, katman.filtre.f, baslangic);
    cikis.connect(filtre);
    cikis = filtre;
  }
  cikis.connect(zarf);
  zarf.connect(hedef);
  kaynak.start(baslangic);
  kaynak.stop(bitis + BITIS_PAYI);
}

function efektSentezleyici(ad) {
  const katmanlar = EFEKT_TANIMLARI[ad];
  return (ctx, hedef, t0, duzey) => {
    for (const katman of katmanlar) katmanCal(ctx, hedef, t0, duzey, katman);
  };
}

// ---------------------------------------------------------------------------
// Dışa aktarımlar: sentezleyiciler ve olay eşlemesi
// ---------------------------------------------------------------------------

// Anahtarlar tam olarak Object.keys(SES.OLAYLAR) (sözleşme 11.1).
export const SENTEZLEYICILER = {};
for (const ad of Object.keys(SES.OLAYLAR)) {
  SENTEZLEYICILER[ad] = efektSentezleyici(ad);
}

// Olay adı -> ses adı (sözleşme 11.1). Çözücü işlev null dönerse ses çalmaz.
export const OLAY_SES_ESLEMESI = {
  "oyuncu-ziplad": "ziplama",
  "oyuncu-indi": "inis",
  "oyuncu-adim": "adim",
  "kristal-toplandi": "kristal",
  "isik-az-uyarisi": "isik_az",
  "oyuncu-hasar-aldi": "hasar",
  "oyuncu-sondu": "sonme",
  "oyuncu-yeniden-dogdu": "yeniden_dogma",
  "kontrol-noktasi-etkin": "kontrol_noktasi",
  "kapi-acildi": "kapi_acildi",
  "kapi-kapali-temas": "kapi_kapali",
  // Son bölümde oyun_bitti çalar; ayrı bölüm sesi çalınmaz.
  "bolum-bitti": (yuk) => (yuk && yuk.sonBolum ? null : "bolum_bitti"),
  "oyun-bitti": "oyun_bitti",
  "yeni-rekor": "yeni_rekor",
  "dusman-fark-etti": (yuk) => (yuk && yuk.tur === "yarasa" ? "yarasa_fark_etti" : "balcik_fark_etti"),
  "menu-onay": "menu_onay",
  "duraklatildi": "duraklat",
  "devam-edildi": "devam",
};

export function sesAdiBul(olayAdi, yuk) {
  if (!Object.prototype.hasOwnProperty.call(OLAY_SES_ESLEMESI, olayAdi)) return null;
  const eslem = OLAY_SES_ESLEMESI[olayAdi];
  const sonuc = typeof eslem === "function" ? eslem(yuk || {}) : eslem;
  return sonuc ?? null;
}

// Müzik döngüsü süresi (saniye).
export function vuruSuresi() {
  return 60 / SES.MUZIK.BPM;
}
export function muzikDongusuSuresi() {
  return (SES.MUZIK.OLCU_SAYISI * SES.MUZIK.VURU_SAYISI_OLCUDE * 60) / SES.MUZIK.BPM;
}

// ---------------------------------------------------------------------------
// Ses sistemi
// ---------------------------------------------------------------------------

function varsayilanContextUretici() {
  const Sinif = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Sinif ? new Sinif() : null;
}

// Parametreyi yumuşakça değere götürür; setTargetAtTime yoksa doğrudan atar.
function parametreyiAyarla(param, deger, ctx, zamanSabiti) {
  if (typeof param.setTargetAtTime === "function") {
    if (typeof param.cancelScheduledValues === "function") param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(deger, ctx.currentTime, zamanSabiti);
  } else {
    param.value = deger;
  }
}

export function sesSistemiOlustur(secenek = {}) {
  const uretici = secenek.audioContextUretici || varsayilanContextUretici;

  let ctx = null;
  let ana = null; // ana çıkış: sessize alma burada (1 ya da 0)
  let efektYolu = null; // efektlerin hedefi (sınırlayıcı girişi)
  let muzikKanali = null; // müzik düzeyi düğümü (MUZIK_DUZEYI [* kısma çarpanı])
  let sessiz = false;
  let kisik = false;
  let muzikIstendi = false;
  let muzik = null; // çalan müzik oturumu
  let ilkEtkilesimYapildi = false;

  function muzikHedefDuzeyi() {
    return SES.MUZIK_DUZEYI * (kisik ? SES.MUZIK_KISMA_CARPANI : 1);
  }

  function grafigiKur() {
    ana = ctx.createGain();
    ana.gain.value = sessiz ? 0 : 1;

    // Ani sesleri önlemek için hafif sınırlayıcı (varsa).
    if (typeof ctx.createDynamicsCompressor === "function") {
      const sikistirici = ctx.createDynamicsCompressor();
      if (sikistirici.threshold) sikistirici.threshold.value = SISTEM_AYRINTI.SINIRLAYICI_ESIK_DB;
      if (sikistirici.ratio) sikistirici.ratio.value = SISTEM_AYRINTI.SINIRLAYICI_ORAN;
      ana.connect(sikistirici);
      sikistirici.connect(ctx.destination);
    } else {
      ana.connect(ctx.destination);
    }

    // Efektler: düzey zaten (ANA * EFEKT * OLAY) olarak sentezleyiciye verilir; bu yolun kazancı 1.
    efektYolu = ctx.createGain();
    efektYolu.gain.value = 1;
    efektYolu.connect(ana);

    // Müzik: kanal kazancı tam MUZIK_DUZEYI (* kısma); ANA_DUZEY ayrı bir düğümde uygulanır.
    const muzikAna = ctx.createGain();
    muzikAna.gain.value = SES.ANA_DUZEY;
    muzikAna.connect(ana);
    muzikKanali = ctx.createGain();
    muzikKanali.gain.value = muzikHedefDuzeyi();
    muzikKanali.connect(muzikAna);
  }

  function etkinlestir() {
    try {
      if (!ctx) {
        ctx = uretici();
        if (!ctx) return false;
        grafigiKur();
      }
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        const sonuc = ctx.resume();
        if (sonuc && typeof sonuc.catch === "function") sonuc.catch(() => {});
      }
      if (muzikIstendi && !muzik) muzikOturumuBaslat();
      return true;
    } catch (hata) {
      return false;
    }
  }

  function cal(ad, secenekler) {
    if (!ctx || sessiz) return false;
    if (typeof ad !== "string" || !Object.prototype.hasOwnProperty.call(SENTEZLEYICILER, ad)) return false;
    try {
      const duzey = secenekler && Number.isFinite(secenekler.duzey)
        ? secenekler.duzey
        : SES.ANA_DUZEY * SES.EFEKT_DUZEYI * SES.OLAYLAR[ad];
      SENTEZLEYICILER[ad](ctx, efektYolu, ctx.currentTime, duzey);
      return true;
    } catch (hata) {
      return false;
    }
  }

  // ---- Müzik ----
  function muzikNotasiCal(oturum, nota, baslangic, vuruSn, dalga, duzey, atak) {
    const sure = nota.sure * vuruSn * MUZIK_AYRINTI.NOTA_SONUM_CARPANI;
    katmanCal(ctx, oturum.giris, baslangic, 1, {
      tip: "osc", dalga: nota.dalga || dalga,
      f: [[0, notaHz(MUZIK_TABAN_YARIM_SES + nota.yarimSes)]],
      gecikme: 0, sure, atak, duzey: Math.min(nota.duzey * duzey, DUZEY_SINIRI),
    });
  }

  function muzikZamanla(oturum) {
    if (!ctx || muzik !== oturum) return;
    const simdi = ctx.currentTime;
    const sinir = simdi + MUZIK_AYRINTI.ILERI_PLANLAMA;
    const vuruSn = vuruSuresi();
    const donguSn = MUZIK_DONGU_VURUSU * vuruSn;
    const olaylar = oturum.olaylar;
    // Güvenlik: sonsuz döngüye karşı üst sınır.
    for (let guvenlik = 0; guvenlik < 512; guvenlik++) {
      const o = olaylar[oturum.indeks];
      const t = oturum.donguBaslangic + o.vuruMutlak * vuruSn;
      if (t > sinir) break;
      if (t >= simdi - MUZIK_AYRINTI.ATLAMA_TOLERANSI) {
        muzikNotasiCal(oturum, o.nota, Math.max(t, simdi), vuruSn,
          "sine", o.bas ? MUZIK_AYRINTI.BAS_DUZEYI : MUZIK_AYRINTI.NOTA_DUZEYI,
          MUZIK_AYRINTI.NOTA_ATAK);
      }
      oturum.indeks++;
      if (oturum.indeks >= olaylar.length) {
        oturum.indeks = 0;
        oturum.donguBaslangic += donguSn;
      }
    }
  }

  function muzikOturumuBaslat() {
    // Notaları vuruya göre tek sıralı listede birleştir.
    const olaylar = [
      ...MUZIK_EZGISI.map((nota) => ({ vuruMutlak: nota.vuru, nota, bas: false })),
      ...MUZIK_BAS.map((nota) => ({ vuruMutlak: nota.vuru, nota, bas: true })),
    ].sort((a, b) => a.vuruMutlak - b.vuruMutlak);

    const simdi = ctx.currentTime;
    const giris = ctx.createGain(); // oturum girişi; durdurunca buradan susturulur
    giris.gain.value = 1;

    // Yankı: kuru + (gecikme -> kararan geri besleme)
    giris.connect(muzikKanali);
    if (typeof ctx.createDelay === "function") {
      const gecikme = ctx.createDelay(1);
      gecikme.delayTime.value = MUZIK_AYRINTI.YANKI_GECIKMESI;
      const geriBesleme = ctx.createGain();
      geriBesleme.gain.value = MUZIK_AYRINTI.YANKI_GERI_BESLEME;
      const karisim = ctx.createGain();
      karisim.gain.value = MUZIK_AYRINTI.YANKI_KARISIMI;
      const yankiFiltresi = ctx.createBiquadFilter();
      yankiFiltresi.type = "lowpass";
      yankiFiltresi.frequency.value = MUZIK_AYRINTI.YANKI_FILTRE_HZ;
      giris.connect(gecikme);
      gecikme.connect(yankiFiltresi);
      yankiFiltresi.connect(geriBesleme);
      geriBesleme.connect(gecikme);
      yankiFiltresi.connect(karisim);
      karisim.connect(muzikKanali);
    }

    // Alçak sürekli vızıltı: iki sinüs + alçak geçiren filtre + çok yavaş genlik dalgası.
    const vizilti = ctx.createGain();
    vizilti.gain.value = MUZIK_AYRINTI.UGULTU_DUZEYI;
    const filtre = ctx.createBiquadFilter();
    filtre.type = "lowpass";
    filtre.frequency.value = MUZIK_AYRINTI.UGULTU_FILTRE_HZ;
    filtre.connect(vizilti);
    vizilti.connect(muzikKanali);
    const kaynaklar = [];
    MUZIK_AYRINTI.UGULTU_FREKANSLARI.forEach((hz, i) => {
      for (const sapma of [0, MUZIK_AYRINTI.UGULTU_DETUNE_HZ * (i + 1)]) {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = hz + sapma;
        o.connect(filtre);
        o.start(simdi);
        kaynaklar.push(o);
      }
    });
    if (typeof ctx.createOscillator === "function") {
      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = MUZIK_AYRINTI.UGULTU_TITRESIM_HZ;
      const derinlik = ctx.createGain();
      derinlik.gain.value = MUZIK_AYRINTI.UGULTU_TITRESIM_DERINLIGI;
      lfo.connect(derinlik);
      derinlik.connect(vizilti.gain);
      lfo.start(simdi);
      kaynaklar.push(lfo);
    }

    const oturum = {
      giris, vizilti, kaynaklar, olaylar, indeks: 0, zamanlayici: null,
      donguBaslangic: simdi + MUZIK_AYRINTI.BASLANGIC_GECIKMESI,
    };
    muzik = oturum;
    muzikZamanla(oturum);
    if (typeof globalThis.setInterval === "function") {
      oturum.zamanlayici = globalThis.setInterval(() => muzikZamanla(oturum), MUZIK_AYRINTI.PLANLAMA_ARALIGI_MS);
      if (oturum.zamanlayici && typeof oturum.zamanlayici.unref === "function") oturum.zamanlayici.unref();
    }
  }

  function muzikBaslat() {
    muzikIstendi = true;
    if (!ctx || muzik) return;
    try {
      muzikOturumuBaslat();
    } catch (hata) {
      muzik = null;
    }
  }

  function muzikDurdur() {
    muzikIstendi = false;
    const oturum = muzik;
    muzik = null;
    if (!oturum) return;
    if (oturum.zamanlayici !== null && typeof globalThis.clearInterval === "function") {
      globalThis.clearInterval(oturum.zamanlayici);
    }
    try {
      const simdi = ctx.currentTime;
      const son = simdi + MUZIK_AYRINTI.KAPANIS_SURESI;
      parametreyiAyarla(oturum.giris.gain, 0, ctx, MUZIK_AYRINTI.KAPANIS_SURESI / 4);
      parametreyiAyarla(oturum.vizilti.gain, 0, ctx, MUZIK_AYRINTI.KAPANIS_SURESI / 4);
      for (const k of oturum.kaynaklar) {
        if (typeof k.stop === "function") k.stop(son);
      }
    } catch (hata) {
      // sessizce geç
    }
  }

  function muzikKis(deger) {
    kisik = Boolean(deger);
    if (!ctx || !muzikKanali) return;
    parametreyiAyarla(muzikKanali.gain, muzikHedefDuzeyi(), ctx, MUZIK_AYRINTI.KISMA_GECISI);
  }

  function sessizAcKapat() {
    sessiz = !sessiz;
    if (ctx && ana) parametreyiAyarla(ana.gain, sessiz ? 0 : 1, ctx, MUZIK_AYRINTI.KISMA_GECISI);
    return sessiz;
  }

  function sessizMi() {
    return sessiz;
  }

  function olaylaraBagla(olaylar) {
    const cozuculer = [];
    for (const olayAdi of Object.keys(OLAY_SES_ESLEMESI)) {
      cozuculer.push(olaylar.dinle(olayAdi, (yuk) => {
        const ad = sesAdiBul(olayAdi, yuk);
        if (ad) cal(ad);
      }));
    }
    cozuculer.push(olaylar.dinle("kullanici-etkilesimi", () => {
      etkinlestir();
      if (!ilkEtkilesimYapildi) {
        ilkEtkilesimYapildi = true;
        muzikBaslat();
      }
    }));
    cozuculer.push(olaylar.dinle("durum-degisti", (yuk) => {
      muzikKis(Boolean(yuk) && yuk.yeni === "DURAKLATMA");
    }));
    cozuculer.push(olaylar.dinle("ses-ac-kapat", () => {
      sessizAcKapat();
    }));
    return () => {
      for (const coz of cozuculer) coz();
    };
  }

  return { etkinlestir, cal, muzikBaslat, muzikDurdur, muzikKis, sessizAcKapat, sessizMi, olaylaraBagla };
}
