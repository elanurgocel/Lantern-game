// src/main.js — oyunun TEK tarayıcıya bağlı giriş noktası (sözleşme 12).
// Küresel tarayıcı nesnelerine (window, document, localStorage vb.) yalnızca bu dosya modül düzeyinde erişebilir.
// Motoru başlatır, sahne akışını kurar, ilk kullanıcı etkileşiminde sesi başlatır.
import { EKRAN } from "./ayarlar.js";
import { Girdi, Kamera, OLAY, OlayYayici, OyunDongusu, SahneYoneticisi, ctxHazirla, tuvaliPencereyeUydur } from "./engine/index.js";
import { sesSistemiOlustur } from "./audio/ses.js";
import { OyunOturumu } from "./game/oyun.js";
import { OyunSahnesi } from "./game/oyunSahnesi.js";

const TUVAL_KIMLIGI = "oyun";
const SAHNE_OYUN = "oyun";

/**
 * Oyunu kurar ve başlatır.
 * @param {Document} belge
 * @param {Window} pencere
 */
export function oyunuBaslat(belge, pencere) {
  // 1. Tuval ve çizim bağlamı
  const tuval = belge.getElementById(TUVAL_KIMLIGI);
  if (!tuval) throw new Error(`#${TUVAL_KIMLIGI} tuvali bulunamadı`);
  const ctx = ctxHazirla(tuval.getContext("2d"));
  const uydur = () => tuvaliPencereyeUydur(tuval, pencere);
  uydur();
  pencere.addEventListener("resize", uydur);

  // 2. Olaylar, girdi, ses
  const olaylar = new OlayYayici();
  const girdi = new Girdi();
  // Tarayıcı otomatik oynatma politikası: ses yalnızca ilk kullanıcı etkileşiminden sonra başlar
  // (ses sistemi `kullanici-etkilesimi` olayını dinleyip etkinlestir() çağırır).
  // Dokunmatik: tuval verilince etkinleşir; iç çözünürlük açıkça EKRAN'dan geçirilir (tuval.width'e güvenilmez).
  girdi.olayBagla(pencere, {
    ilkEtkilesim: () => olaylar.yayimla(OLAY.KULLANICI_ETKILESIMI, {}),
    tuval,
    icGenislik: EKRAN.GENISLIK,
    icYukseklik: EKRAN.YUKSEKLIK,
  });
  const sesSistemi = sesSistemiOlustur();
  sesSistemi.olaylaraBagla(olaylar);

  // 3. Oturum, kamera, sahne
  const oturum = new OyunOturumu({ olaylar, depo: yerelDepo(pencere) });
  const kamera = new Kamera(EKRAN.GENISLIK, EKRAN.YUKSEKLIK);
  const sahneler = new SahneYoneticisi();
  sahneler.kaydet(SAHNE_OYUN, new OyunSahnesi({ oturum, girdi, kamera, olaylar, sesSistemi }));
  sahneler.gec(SAHNE_OYUN, null, { aninda: true });

  // 4. Sekme arka plana geçince oyunu duraklat
  belge.addEventListener("visibilitychange", () => {
    if (belge.hidden) oturum.duraklat();
  });

  // 5. Döngü: kenar bayrakları adım bazındadır (adimSonrasi)
  const dongu = new OyunDongusu({
    guncelle: (dt) => sahneler.update(dt),
    adimSonrasi: () => girdi.adimSonu(),
    ciz: () => sahneler.draw(ctx),
  });
  dongu.baslat();
  tuval.focus?.();
  return { dongu, olaylar, girdi, oturum, sahneler, kamera, sesSistemi };
}

/** localStorage erişimi hata verebilir (gizlilik ayarları); o durumda kayıt devre dışı kalır, oyun çökmez. */
function yerelDepo(pencere) {
  try {
    return pencere.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

if (typeof document !== "undefined" && typeof window !== "undefined") oyunuBaslat(document, window);
