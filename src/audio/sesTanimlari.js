// Fener: Karanlık Mağara — ses tanımları (SAF VERİ; AudioContext'e dokunmaz).
// Her efekt, "katman" listesidir. Katmanlar ses.js içindeki oynatıcı tarafından çalınır.
//
// Katman biçimi:
//   osilatör: { tip: "osc", dalga, f: [[saniye, Hz], ...], gecikme, sure, atak, duzey, filtre? }
//   gürültü : { tip: "gurultu", f?: ..., gecikme, sure, atak, duzey, filtre? }
//   filtre  : { tip: "lowpass"|"highpass"|"bandpass", f: [[saniye, Hz], ...], q }
// - f: frekans eğrisi; ilk nokta başlangıç değeri, sonrakilere üstel geçiş yapılır.
// - gecikme: efektin başından itibaren (saniye); sure: katmanın sesli süresi (saniye).
// - atak: zarfın tepeye çıkma süresi (saniye); sonra tepe değerden sessizliğe üstel düşer.
// - duzey: katmanın göreli tepe düzeyi (0..DUZEY_SINIRI); gerçek düzey = duzey * efekt düzeyi.
//
// Not: Bu dosyadaki frekans/süre/zarf sayıları ses tasarımının iç ayrıntısıdır;
// oyun dengesi değildir ve src/ayarlar.js'te karşılığı yoktur (ayarlar.js yalnızca düzeyleri tutar).
// Rastgelelik yoktur: gürültü tamponu sabit tohumlu bir doğrusal eşlenik üreteçle doldurulur (ses.js).

import { SES } from "../ayarlar.js";

export const DUZEY_SINIRI = 1; // bir katmanın duzey alanı bu değeri aşamaz
export const SESSIZ = 0.0001; // üstel zarfın sıfıra yakın tabanı (tam 0 üstel geçişte geçersizdir)
export const BITIS_PAYI = 0.03; // katman bittikten sonra düğümün durdurulma payı (saniye)

// Nota frekansı: yarım ses kaydırması (A4 = 440 Hz'ye göre; 0 = La4).
const A4 = 440;
export function notaHz(yarimSes) {
  return A4 * Math.pow(2, yarimSes / 12);
}

// Kolaylık kurucuları (yalnızca veri üretir).
const osc = (dalga, f, sure, duzey, ekstra = {}) => ({
  tip: "osc", dalga, f, gecikme: 0, sure, atak: 0.005, duzey, ...ekstra,
});
const gurultu = (filtre, sure, duzey, ekstra = {}) => ({
  tip: "gurultu", filtre, gecikme: 0, sure, atak: 0.003, duzey, ...ekstra,
});
const nota = (dalga, hz, gecikme, sure, duzey, ekstra = {}) =>
  osc(dalga, [[0, hz]], sure, duzey, { gecikme, atak: 0.008, ...ekstra });

// Frekans sabitleri (Hz) — kolay okunsun diye adlandırıldı.
const HZ = {
  SOL4: 392.0, SI4: 493.88, RE5: 587.33, DO5: 523.25, MI5: 659.25, SOL5: 783.99,
  LA5: 880.0, SI5: 987.77, DO6: 1046.5, MI6: 1318.5, SOL6: 1568.0, DO7: 2093.0,
};

// ---------------------------------------------------------------------------
// Efektler: anahtarlar tam olarak Object.keys(SES.OLAYLAR) ile aynıdır (19 ad).
// ---------------------------------------------------------------------------
export const EFEKT_TANIMLARI = {
  // kısa yükselen "pip"
  ziplama: [
    osc("triangle", [[0, 380], [0.12, 760]], 0.13, 0.6),
    osc("sine", [[0, 760], [0.12, 1520]], 0.1, 0.12),
  ],
  // kısık, kısa tok
  inis: [
    osc("sine", [[0, 150], [0.12, 70]], 0.13, 0.8),
    gurultu({ tip: "lowpass", f: [[0, 500]], q: 0.7 }, 0.07, 0.25),
  ],
  // çok kısık metalik tık
  adim: [
    osc("triangle", [[0, 1800], [0.03, 1200]], 0.035, 0.45),
    gurultu({ tip: "bandpass", f: [[0, 3200]], q: 4 }, 0.025, 0.3),
  ],
  // iki notalı çınlama, yukarı
  kristal: [
    nota("sine", HZ.SOL5, 0, 0.35, 0.5),
    nota("triangle", HZ.SOL5 * 2, 0, 0.2, 0.08),
    nota("sine", HZ.DO6, 0.09, 0.5, 0.5),
    nota("triangle", HZ.DO6 * 2, 0.09, 0.25, 0.08),
  ],
  // alçak, kısa nabız
  isik_az: [
    osc("sine", [[0, 95], [0.18, 70]], 0.2, 0.9, { atak: 0.03 }),
    osc("sine", [[0, 190], [0.18, 140]], 0.12, 0.15, { atak: 0.03 }),
  ],
  // gürültülü "çat" + alçalan ton
  hasar: [
    gurultu({ tip: "bandpass", f: [[0, 2200], [0.15, 700]], q: 0.9 }, 0.16, 0.7),
    osc("sawtooth", [[0, 320], [0.26, 80]], 0.28, 0.35, { filtre: { tip: "lowpass", f: [[0, 1400]], q: 0.7 } }),
  ],
  // uzun alçalan süpürme
  sonme: [
    osc("triangle", [[0, 440], [1.2, 45]], 1.25, 0.6, { atak: 0.03 }),
    osc("sine", [[0, 220], [1.2, 30]], 1.25, 0.4, { atak: 0.05 }),
    osc("sawtooth", [[0, 330], [1.0, 60]], 1.05, 0.12, { filtre: { tip: "lowpass", f: [[0, 900], [1.0, 150]], q: 0.8 } }),
  ],
  // yumuşak yükselen ışıltı
  yeniden_dogma: [
    osc("sine", [[0, 523.25], [0.5, 1046.5]], 0.6, 0.5, { atak: 0.1 }),
    osc("triangle", [[0, 784], [0.5, 1568]], 0.55, 0.2, { atak: 0.12, gecikme: 0.08 }),
    nota("sine", HZ.DO7, 0.4, 0.35, 0.1, { atak: 0.04 }),
  ],
  // sıcak üç nota yükselen akor (sol-si-re, sona doğru üçü birlikte tınlar)
  kontrol_noktasi: [
    nota("triangle", HZ.SOL4, 0, 0.9, 0.4),
    nota("triangle", HZ.SI4, 0.12, 0.8, 0.4),
    nota("triangle", HZ.RE5, 0.24, 0.9, 0.4),
    nota("sine", HZ.SOL4 * 2, 0.24, 0.7, 0.15),
  ],
  // derin taş sürtme + parlak nota
  kapi_acildi: [
    gurultu({ tip: "lowpass", f: [[0, 320], [0.9, 140]], q: 0.8 }, 0.95, 0.6, { atak: 0.12 }),
    osc("sine", [[0, 110], [0.9, 85]], 0.95, 0.6, { atak: 0.1 }),
    nota("triangle", 1174.7, 0.5, 0.7, 0.4),
    nota("sine", 2349.3, 0.5, 0.4, 0.08),
  ],
  // kısa tok "tık"
  kapi_kapali: [
    osc("sine", [[0, 170], [0.06, 110]], 0.07, 0.8),
    gurultu({ tip: "lowpass", f: [[0, 900]], q: 0.7 }, 0.03, 0.3),
  ],
  // kısa zafer melodisi (4 nota)
  bolum_bitti: [
    nota("triangle", HZ.DO5, 0, 0.25, 0.4),
    nota("triangle", HZ.MI5, 0.14, 0.25, 0.4),
    nota("triangle", HZ.SOL5, 0.28, 0.25, 0.4),
    nota("triangle", HZ.DO6, 0.42, 0.8, 0.45),
    nota("sine", HZ.DO6 * 2, 0.42, 0.5, 0.08),
  ],
  // daha uzun, çözülen melodi
  oyun_bitti: [
    nota("triangle", HZ.MI5, 0, 0.3, 0.4),
    nota("triangle", HZ.SOL5, 0.22, 0.3, 0.4),
    nota("triangle", HZ.SI5, 0.44, 0.35, 0.4),
    nota("triangle", HZ.LA5, 0.7, 0.3, 0.35),
    nota("triangle", HZ.SOL5, 0.95, 0.3, 0.35),
    nota("triangle", HZ.MI5, 1.2, 0.35, 0.35),
    nota("triangle", HZ.DO5, 1.5, 1.2, 0.4),
    nota("sine", HZ.DO5 / 2, 1.5, 1.4, 0.35, { atak: 0.05 }),
    nota("sine", HZ.SOL5, 1.5, 1.1, 0.2, { atak: 0.05 }),
  ],
  // hızlı arpej
  yeni_rekor: [
    nota("triangle", HZ.DO5, 0, 0.18, 0.35),
    nota("triangle", HZ.MI5, 0.06, 0.18, 0.35),
    nota("triangle", HZ.SOL5, 0.12, 0.18, 0.35),
    nota("triangle", HZ.DO6, 0.18, 0.18, 0.35),
    nota("triangle", HZ.MI6, 0.24, 0.18, 0.35),
    nota("triangle", HZ.SOL6, 0.3, 0.2, 0.35),
    nota("sine", HZ.DO7, 0.36, 0.6, 0.3),
  ],
  // ince, kanat çırpan tiz cıyaklama (iki kısa tiz atılım)
  yarasa_fark_etti: [
    osc("sine", [[0, 2600], [0.08, 3900]], 0.09, 0.45),
    osc("sine", [[0, 3000], [0.09, 4300]], 0.1, 0.4, { gecikme: 0.1 }),
    gurultu({ tip: "highpass", f: [[0, 5000]], q: 0.7 }, 0.12, 0.08, { gecikme: 0.02 }),
  ],
  // ıslak "blup"
  balcik_fark_etti: [
    osc("sine", [[0, 170], [0.05, 430], [0.11, 260]], 0.13, 0.8, { atak: 0.01 }),
    gurultu({ tip: "bandpass", f: [[0, 600]], q: 2 }, 0.04, 0.1),
  ],
  // kısa tık
  menu_onay: [
    nota("triangle", 880, 0, 0.06, 0.45),
    nota("triangle", 1320, 0.04, 0.09, 0.35),
  ],
  // alçalan iki nota
  duraklat: [
    nota("triangle", HZ.DO5, 0, 0.12, 0.4),
    nota("triangle", HZ.SOL4, 0.1, 0.2, 0.4),
  ],
  // yükselen iki nota
  devam: [
    nota("triangle", HZ.SOL4, 0, 0.12, 0.4),
    nota("triangle", HZ.DO5, 0.1, 0.2, 0.4),
  ],
};

// ---------------------------------------------------------------------------
// Müzik: re minör pentatonik (Re Fa Sol La Do). Özgün, sade, damlayan ezgi.
// Süre/konum "vuru" (çeyrek nota) cinsindendir. Döngü uzunluğu SES.MUZIK'ten gelir:
// OLCU_SAYISI * VURU_SAYISI_OLCUDE = 32 vuru.
// yarimSes: Re4'e göre (0 = Re4). Re4 = La4'ün 7 yarım ses altı.
// ---------------------------------------------------------------------------
export const MUZIK_TABAN_YARIM_SES = -7; // Re4, La4 (440) göre
export const MUZIK_DONGU_VURUSU = SES.MUZIK.OLCU_SAYISI * SES.MUZIK.VURU_SAYISI_OLCUDE;

// Ezgi: damlayan sinüs/üçgen notalar. Re minör pentatonik: 0=Re 3=Fa 5=Sol 7=La 10=Do 12=Re' 15=Fa'
export const MUZIK_EZGISI = [
  { vuru: 0, yarimSes: 12, sure: 1.5, dalga: "sine", duzey: 0.9 },
  { vuru: 2.5, yarimSes: 7, sure: 1, dalga: "triangle", duzey: 0.7 },
  { vuru: 4, yarimSes: 10, sure: 2, dalga: "sine", duzey: 0.8 },
  { vuru: 7, yarimSes: 5, sure: 1, dalga: "triangle", duzey: 0.6 },
  { vuru: 8, yarimSes: 3, sure: 1.5, dalga: "sine", duzey: 0.85 },
  { vuru: 10, yarimSes: 7, sure: 1.5, dalga: "triangle", duzey: 0.7 },
  { vuru: 12, yarimSes: 12, sure: 1, dalga: "sine", duzey: 0.8 },
  { vuru: 13.5, yarimSes: 10, sure: 2.5, dalga: "sine", duzey: 0.85 },
  { vuru: 16, yarimSes: 15, sure: 1.5, dalga: "sine", duzey: 0.8 },
  { vuru: 18, yarimSes: 12, sure: 1, dalga: "triangle", duzey: 0.65 },
  { vuru: 19.5, yarimSes: 10, sure: 1, dalga: "sine", duzey: 0.7 },
  { vuru: 21, yarimSes: 7, sure: 3, dalga: "sine", duzey: 0.85 },
  { vuru: 24, yarimSes: 5, sure: 1, dalga: "triangle", duzey: 0.7 },
  { vuru: 25.5, yarimSes: 7, sure: 1, dalga: "sine", duzey: 0.65 },
  { vuru: 27, yarimSes: 3, sure: 1.5, dalga: "sine", duzey: 0.8 },
  { vuru: 28.5, yarimSes: 0, sure: 3.5, dalga: "sine", duzey: 0.9 },
];

// Seyrek alçak notalar (ezginin altında yumuşak dayanak).
export const MUZIK_BAS = [
  { vuru: 0, yarimSes: -12, sure: 6, dalga: "sine", duzey: 0.8 }, // Re3
  { vuru: 8, yarimSes: -14, sure: 6, dalga: "sine", duzey: 0.7 }, // Do3
  { vuru: 16, yarimSes: -17, sure: 6, dalga: "sine", duzey: 0.8 }, // La2
  { vuru: 24, yarimSes: -19, sure: 6, dalga: "sine", duzey: 0.7 }, // Sol2
];

// Müzik katmanı iç ayrıntıları (ses tasarımı).
export const MUZIK_AYRINTI = {
  NOTA_ATAK: 0.02, // saniye
  NOTA_SONUM_CARPANI: 1.0, // nota süresi (saniye) = sure(vuru) * vuru süresi * bu değer
  NOTA_DUZEYI: 0.5, // ezgi notası tepe düzeyi (müzik kanalına göre)
  BAS_DUZEYI: 0.35,
  UGULTU_FREKANSLARI: [73.42, 110.0], // Re2 ve La2: alçak sürekli vızıltı
  UGULTU_DETUNE_HZ: 0.35, // iki ikinci osilatörün hafif ayrışması (vızıltı hissi)
  UGULTU_DUZEYI: 0.1,
  UGULTU_FILTRE_HZ: 220,
  UGULTU_TITRESIM_HZ: 0.11, // çok yavaş genlik dalgalanması
  UGULTU_TITRESIM_DERINLIGI: 0.04,
  YANKI_GECIKMESI: 0.395, // saniye (yaklaşık noktalı sekizlik @76 BPM)
  YANKI_GERI_BESLEME: 0.38,
  YANKI_KARISIMI: 0.35,
  YANKI_FILTRE_HZ: 2500, // yankı her turda kararır
  ILERI_PLANLAMA: 0.6, // saniye: notalar bu kadar önceden zamanlanır
  PLANLAMA_ARALIGI_MS: 200, // zamanlayıcı kontrol aralığı
  ATLAMA_TOLERANSI: 0.05, // saniye: bu kadar geçmişte kalan nota atlanır (patlama olmasın)
  BASLANGIC_GECIKMESI: 0.15, // saniye
  KAPANIS_SURESI: 0.25, // saniye: durdururken sönme
  KISMA_GECISI: 0.08, // saniye: kısma/açma yumuşatma zaman sabiti
};

// Ses sistemi iç ayrıntıları.
export const SISTEM_AYRINTI = {
  SINIRLAYICI_ESIK_DB: -10,
  SINIRLAYICI_ORAN: 6,
  GURULTU_SURESI: 1, // saniye; tek paylaşılan tampon
  GURULTU_TOHUM: 20241207, // sabit tohum (rastgelelik yok)
};
