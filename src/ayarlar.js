// src/ayarlar.js
// "Fener: Karanlık Mağara" — TÜM sayısal ayarlar. Sahibi: oyun-tasarimcisi.
// Saf veridir: hiçbir şey içe aktarmaz, tarayıcı nesnelerine dokunmaz.
// Tek doğru kaynak: docs/oyun-tasarim-belgesi.md ile bu dosya birlikte. İkisi aynı değerleri göstermelidir.
//
// Birim kuralları (aksi yazılmadıkça):
//   uzunluk = piksel (iç çözünürlükte), hız = piksel/saniye, ivme = piksel/saniye², süre = saniye.
//   Işık değeri 0–100 arası birimsiz sayıdır ("ışık puanı").
// Koordinat: y aşağı doğru artar. Karo 16×16 piksel.
// Süreleri adıma çevirme kuralı: adım = Math.round(saniye * ZAMAN.ADIM_HZ).

// ---------------------------------------------------------------------------
// Ekran ve zaman
// ---------------------------------------------------------------------------
export const EKRAN = {
  GENISLIK: 320, // piksel, iç çözünürlük
  YUKSEKLIK: 180, // piksel, iç çözünürlük
  KARO: 16, // piksel, karo kenarı
  EN_AZ_OLCEK: 1, // tam sayı katı; ölçek = max(1, min(floor(pencereG/320), floor(pencereY/180)))
};

export const ZAMAN = {
  ADIM_HZ: 60, // güncelleme/saniye
  ADIM: 1 / 60, // saniye, sabit güncelleme adımı
  MAKS_KARE_SURESI: 0.25, // saniye; biriktiriciye bir karede en çok bu kadar eklenir (en çok 15 adım)
};

// ---------------------------------------------------------------------------
// Kontroller (KeyboardEvent.code değerleri)
// ---------------------------------------------------------------------------
export const KONTROL = {
  SOL: ["ArrowLeft", "KeyA"],
  SAG: ["ArrowRight", "KeyD"],
  ZIPLA: ["Space", "ArrowUp", "KeyW"],
  ASAGI: ["ArrowDown", "KeyS"], // tek yönlü platformdan inmek için ZIPLA ile birlikte
  DURAKLAT: ["Escape", "KeyP"],
  ONAY: ["Enter", "Space"], // başlık, bölüm sonu, ölüm ekranı
  BASLIGA_DON: ["KeyQ"], // yalnızca duraklatma ekranında
  SESI_KAPAT: ["KeyM"], // sesi aç/kapat
};

// ---------------------------------------------------------------------------
// Dokunmatik kontroller (iç çözünürlük 320x180 koordinatları)
// Her düğme bir klavye tuşunu taklit eder: sol->ArrowLeft, sag->ArrowRight, asagi->ArrowDown,
// zipla->Space, duraklat->Escape, baslik->KeyQ (yalnızca duraklatmada çizilir/etkin), ses->KeyM.
// Hiçbir düğmeye denk gelmeyen dokunuş Enter'ı taklit eder. Dokunma alanı = çizim dikdörtgeni.
// ---------------------------------------------------------------------------
export const DOKUNMATIK = {
  DUGMELER: {
    sol: { x: 6, y: 146, genislik: 28, yukseklik: 28 }, // piksel
    sag: { x: 38, y: 146, genislik: 28, yukseklik: 28 }, // piksel
    asagi: { x: 70, y: 146, genislik: 28, yukseklik: 28 }, // piksel
    zipla: { x: 282, y: 142, genislik: 32, yukseklik: 32 }, // piksel
    duraklat: { x: 298, y: 14, genislik: 18, yukseklik: 18 }, // piksel; y 14: üstteki kalp simgeleri (y 4–12) ile çakışmaz
    ses: { x: 276, y: 14, genislik: 18, yukseklik: 18 }, // piksel; y 14: kalplerle çakışmaz
    baslik: { x: 136, y: 140, genislik: 48, yukseklik: 18 }, // piksel; yalnızca duraklatmada; duraklatma menüsü yazıları y 92–135'te biter
  },
  SAYDAMLIK: 0.35, // saydamlık (0–1); basılı olmayan düğme
  BASILI_SAYDAMLIK: 0.65, // saydamlık (0–1); basılı düğme
};

// ---------------------------------------------------------------------------
// Oyuncu (Fener)
// ---------------------------------------------------------------------------
export const OYUNCU = {
  KUTU_GENISLIK: 10, // piksel, çarpışma kutusu
  KUTU_YUKSEKLIK: 14, // piksel, çarpışma kutusu
  SPRITE_OFSET_X: 3, // piksel; sprite sol üstü = kutu sol üstü - (3, 2)
  SPRITE_OFSET_Y: 2, // piksel
  // Işık merkezi sırttaki lambadan çıkar (fenerLambaNoktasi, sprite koordinatı x 6.0, y 1.5; aynalı x 10.0; sağa bakarken lamba solda).
  // Kutu merkezi sprite koordinatında (8, 9) olduğundan lamba kutu merkezine göre (-2.0, -7.5) uzaklıktadır.
  // ışık merkezi x = kutu merkezi x - yon * ISIK_NOKTASI_OFSET_X   (yon: sağa bakış +1, sola bakış -1)
  // ışık merkezi y = kutu merkezi y + ISIK_NOKTASI_OFSET_Y
  ISIK_NOKTASI_OFSET_X: 2.0, // piksel; yatay uzaklığın büyüklüğü (işareti yönle belirlenir, lamba hep sırtta)
  ISIK_NOKTASI_OFSET_Y: -7.5, // piksel; kutu merkezinden yukarı (eskiden -2)
};

// ---------------------------------------------------------------------------
// Hareket
// ---------------------------------------------------------------------------
export const HAREKET = {
  MAKS_HIZ_X: 100, // piksel/sn; 320 px ekranı ~3 sn'de geçer, sakin mağara ritmi
  YER_IVME: 800, // piksel/sn²; 0'dan azami hıza 0.125 sn (7.5 adım)
  YER_SURTUNME: 1000, // piksel/sn²; girdi yokken yerde durma (100 px/sn'den 0.1 sn'de durur)
  HAVA_IVME: 600, // piksel/sn²; havada kontrol biraz daha ağır
  HAVA_SURTUNME: 200, // piksel/sn²; havada girdi yokken ivme korunur (zıplama momentumu)
  YERCEKIMI: 1500, // piksel/sn²; adım başına 25 px/sn eklenir (temiz sayı)
  MAKS_DUSME_HIZI: 480, // piksel/sn; en yüksek düşme hızı (480/60 = 8 px/adım; karo boyutunun (16 px) altında, karo içinden geçmez)
  ASAGI_INIS_SURESI: 0.2, // saniye; Aşağı+Zıpla ile tek yönlü platformu yok sayma süresi (>=32 px düşülür)
};

export const ZIPLAMA = {
  ZIPLAMA_HIZI: 400, // piksel/sn; yukarı. Ayrık integrasyonla tepe = 50 px (3.1 karo), 16 adımda
  KISA_ZIPLAMA_HIZ_SINIRI: 150, // piksel/sn; tuş bırakılınca yukarı hız bu değere kırpılır (yalnızca bir kez, yalnızca yükselirken)
  COYOTE_SURESI: 0.1, // saniye (6 adım); kenardan ayrıldıktan sonra zıplayabilme
  TAMPON_SURESI: 0.1, // saniye (6 adım); yere inmeden önce basılan zıplamayı hatırlama
  // Tepe yüksekliği ayrık adımla hesaplanır (her adım: önce vy += g*dt, sonra y += vy*dt); ayrıntı belgede 3. bölüm.
  BEKLENEN_TEPE_YUKSEKLIGI: 50, // piksel; ZIPLAMA_HIZI=400, YERCEKIMI=1500 için tam değer (ölçüt ±1 px)
  BEKLENEN_KISA_TEPE_YUKSEKLIGI: 12.5, // piksel; tuş zıplamanın ikinci adımında bırakılırsa (ölçüt ±1 px)
  BEKLENEN_TEPE_ADIMI: 16, // adım; basılı tutulan zıplamanın tepeye (vy>=0) ulaştığı adım
};

// ---------------------------------------------------------------------------
// Işık
// ---------------------------------------------------------------------------
export const ISIK = {
  MAKS: 100, // ışık puanı, üst sınır
  BASLANGIC: 100, // ışık puanı, her bölümün başında
  AZALMA_HIZI: 2.5, // puan/sn; dolu ışık 40 sn dayanır (adım başına 2.5/60)
  YARICAP_MIN: 12, // piksel; ışık > 0 iken en küçük yarıçap
  YARICAP_MAX: 72, // piksel; ışık = MAKS iken yarıçap (ekranın yarım yüksekliğine yakın)
  // yarıçap = ışık <= 0 ? 0 : YARICAP_MIN + (YARICAP_MAX - YARICAP_MIN) * (ışık / MAKS)   [piksel]
  DUSUK_ISIK_ESIGI: 25, // puan; ışık <= bu değer ise uyarı (çubuk yanıp söner, titreşim, ses); karşılaştırma "<=" ile yapılır
  DUSUK_ISIK_SES_TEKRARI: 4, // saniye; düşük ışık uyarı sesi tekrar aralığı
  KIRPISMA_GENLIGI: 0.08, // oran; düşük ışıkta ÇİZİLEN yarıçapın salınımı (oyun mantığı bunu kullanmaz)
  KIRPISMA_HIZI: 9, // radyan/sn
  YUMUSAK_KENAR: 10, // piksel; ışık dairesinin kenarındaki geçiş bandı kalınlığı (yalnızca çizim)
  YENIDEN_DOGMA: 80, // puan; kontrol noktasında yeniden doğunca
  HASAR_KAYBI: 15, // puan; her hasarda ışık kaybı (en az 0'a iner)
};

export const KRISTAL = {
  KAZANC: 25, // puan; toplanınca ışığa eklenir (üst sınırda kesilir) = 10 sn ömür
  KUTU: 10, // piksel; toplama kutusu kenarı, karo ortasında
  PARLAMA_YARICAPI: 12, // piksel; kristalin kendi ışığı (karanlıkta da görünür)
  SALINIM_GENLIGI: 1.5, // piksel; yukarı-aşağı süzülme (çizim)
  SALINIM_PERIYODU: 1.6, // saniye (çizim)
};

// ---------------------------------------------------------------------------
// Can ve hasar
// ---------------------------------------------------------------------------
export const CAN = {
  MAKS: 3, // can; bölüm başında ve yeniden doğunca dolu
  DOKUNULMAZLIK: 1.5, // saniye (90 adım); hasar sonrası
  YENIDEN_DOGMA_DOKUNULMAZLIK: 1.0, // saniye; yeniden doğduktan sonra
  YANIP_SONME_ARALIGI: 0.08, // saniye; dokunulmazken sprite görünür/görünmez (çizim)
  DUSMAN_GERI_TEPME_X: 140, // piksel/sn; düşmandan uzağa yatay hız
  DUSMAN_GERI_TEPME_Y: -180, // piksel/sn; yukarı
  GERI_TEPME_KILIDI: 0.2, // saniye; bu sürede sol/sağ girdi yok sayılır (vx'e ivme uygulanmaz, yalnızca sürtünme)
  HASAR: 1, // can; her temasta
};

export const SIVRI_KAYA = {
  HASAR: 1, // can
  ZIPLATMA_HIZI: -260, // piksel/sn; temasta yukarı hız (sivri çukurdan çıkarır, 22 px)
  KUTU_X: 2, // piksel; karo içinde hasar kutusu sol kenarı
  KUTU_Y: 8, // piksel; karo içinde hasar kutusu üst kenarı (alt yarı)
  KUTU_GENISLIK: 12, // piksel
  KUTU_YUKSEKLIK: 8, // piksel
};

// ---------------------------------------------------------------------------
// Düşmanlar
// ---------------------------------------------------------------------------
export const YARASA = {
  KUTU_GENISLIK: 12, // piksel
  KUTU_YUKSEKLIK: 8, // piksel
  DEVRIYE_HIZI: 30, // piksel/sn; yatay
  DEVRIYE_GENISLIGI: 40, // piksel; başlangıç x'inin her iki yanında
  SALINIM_GENLIGI: 4, // piksel; dikey süzülme
  SALINIM_PERIYODU: 2, // saniye
  ALGILAMA_TABAN: 48, // piksel
  ALGILAMA_ISIK_KATSAYISI: 0.5, // algılama = TABAN + KATSAYI * ışıkYarıçapı → ışık 100'de 84 px, ışık 1'de ~54 px
  BIRAKMA_CARPANI: 1.5, // kovalarken oyuncu algılamanın bu katından uzaklaşırsa bırakır
  KOVALAMA_HIZI: 55, // piksel/sn; oyuncunun azami hızının (100) yarısından biraz fazla, kaçılabilir
  KOVALAMA_AZAMI_SURE: 6, // saniye; sonra DONUS
  YENIDEN_ALGILAMA_BEKLEMESI: 2, // saniye; süre aşımı sonrası algılamama
  GERI_CEKILME_SURESI: 0.8, // saniye; oyuncuya hasar verdikten sonra
  GERI_CEKILME_HIZI: 80, // piksel/sn
  DONUS_HIZI: 50, // piksel/sn
  DONUS_VARIS_MESAFESI: 2, // piksel; başlangıca bu kadar yaklaşınca DEVRIYE
  GOZ_PARLAMA_YARICAPI: 2, // piksel; gözler karanlıkta da görünür
};

export const BALCIK = {
  KUTU_GENISLIK: 12, // piksel
  KUTU_YUKSEKLIK: 10, // piksel
  DEVRIYE_HIZI: 28, // piksel/sn; karanlıkta (oyuncunun ışığı üstünde değilken)
  KOVALAMA_HIZI: 44, // piksel/sn; karanlıkta
  ISIK_HIZ_CARPANI: 0.5, // oyuncunun ışık dairesi içindeyken hız çarpanı (çekinir)
  ALGILAMA_X: 64, // piksel; yatay merkez uzaklığı
  ALGILAMA_Y: 20, // piksel; dikey merkez uzaklığı
  BIRAKMA_X: 96, // piksel; kovalarken bu yatay uzaklık aşılırsa DEVRIYE
  BIRAKMA_Y: 32, // piksel; kovalarken bu dikey uzaklık aşılırsa DEVRIYE
  DONUS_BEKLEMESI: 0.6, // saniye; devriyede kenar/duvarda durup sonra döner
  KENAR_YOKLAMA: 1, // piksel; ön ayağın ve duvar yoklamasının kutudan dışarıya uzaklığı
  GOZ_PARLAMA_YARICAPI: 2, // piksel
};

// ---------------------------------------------------------------------------
// Kontrol noktası ve çıkış
// ---------------------------------------------------------------------------
export const KONTROL_NOKTASI = {
  KUTU: 12, // piksel; etkinleşme kutusu, karo alt-ortasında
  ISIK_ODULU: 40, // puan; ilk etkinleşmede (üst sınırda kesilir)
  PARLAMA_YARICAPI_AKTIF: 28, // piksel
  PARLAMA_YARICAPI_PASIF: 10, // piksel
};

export const KAPI = {
  KUTU: 12, // piksel; geçiş kutusu, karo ortasında
  PARLAMA_YARICAPI_KAPALI: 14, // piksel
  PARLAMA_YARICAPI_ACIK: 28, // piksel
  KAPALI_MESAJ_SURESI: 2, // saniye; "n kristal daha" iletisi
  KAPALI_SES_ARALIGI: 1, // saniye; kapalı kapı sesi en sık bu aralıkla
};

// ---------------------------------------------------------------------------
// Kamera
// ---------------------------------------------------------------------------
export const KAMERA = {
  YUMUSAKLIK: 0.12, // adım başına hedefe yaklaşma oranı (0–1); kamera += (hedef - kamera) * oran
  OLU_BOLGE_GENISLIK: 24, // piksel; oyuncu bu bölge içindeyken yatay kayma yok
  OLU_BOLGE_YUKSEKLIK: 16, // piksel
  YUKARI_BAKIS_OFSETI: 8, // piksel; hedef, oyuncunun biraz yukarısını gösterir
  // Kamera konumu tam sayıya yuvarlanarak çizilir ve bölüm sınırlarına [0, haritaPx - ekranPx] kırpılır.
};

// ---------------------------------------------------------------------------
// Bölümler (tasarım yönergeleri; biçim ve kurallar belgede)
// ---------------------------------------------------------------------------
export const BOLUM_GENEL = {
  SAYI: 3,
  HEDEF_SURE_MIN_DK: 10, // dakika; 3 bölüm toplam, ilk oynayış
  HEDEF_SURE_MAKS_DK: 15, // dakika
  ILK_BOLUM_INDEKSI: 0,
  MAKS_BOSLUK_KARO: 3, // karo; mutlak azami yatay boşluk (zıplanabilir)
  MAKS_YUKSELIS_KARO: 3, // karo; zıplanarak çıkılabilen en yüksek basamak (3 karo = 48 px < 50 px tepe)
};

export const BOLUMLER = [
  {
    ad: "İlk Kıvılcım", // öğretir: hareket, zıplama, ışık/kristal, sivri kaya, tek yönlü platform
    minGenislik: 80, // karo
    maxGenislik: 100,
    minYukseklik: 12,
    maxYukseklik: 16,
    gerekliKristal: 3, // kapı için
    minKristal: 8, // haritadaki toplam
    minKontrolNoktasi: 1,
    maxKontrolNoktasi: 2,
    minSivriKaya: 4,
    maxSivriKaya: 12,
    minYarasa: 0,
    maxYarasa: 0,
    minBalcik: 0,
    maxBalcik: 0,
    azamiBosluk: 2, // karo; rota üzerinde zorunlu yatay boşluk
    azamiYukselis: 2, // karo; rota üzerinde zorunlu basamak yüksekliği
    isikKaynagiAzamiMesafe: 20, // karo (Öklid); ardışık ışık kaynakları (P, *, C) arası
  },
  {
    ad: "Sızıntı Galerisi", // öğretir: balçık (ilk yarı), yarasa (ikinci yarı), ışığın düşmana etkisi
    minGenislik: 100,
    maxGenislik: 130,
    minYukseklik: 14,
    maxYukseklik: 20,
    gerekliKristal: 4,
    minKristal: 10,
    minKontrolNoktasi: 2,
    maxKontrolNoktasi: 3,
    minSivriKaya: 6,
    maxSivriKaya: 16,
    minYarasa: 2,
    maxYarasa: 4,
    minBalcik: 3,
    maxBalcik: 6,
    azamiBosluk: 2,
    azamiYukselis: 3,
    isikKaynagiAzamiMesafe: 22,
  },
  {
    ad: "Kara Kalp", // hepsi birlikte
    minGenislik: 130,
    maxGenislik: 170,
    minYukseklik: 16,
    maxYukseklik: 24,
    gerekliKristal: 5,
    minKristal: 12,
    minKontrolNoktasi: 3,
    maxKontrolNoktasi: 4,
    minSivriKaya: 12,
    maxSivriKaya: 24,
    minYarasa: 4,
    maxYarasa: 7,
    minBalcik: 5,
    maxBalcik: 8,
    azamiBosluk: 3,
    azamiYukselis: 3,
    isikKaynagiAzamiMesafe: 24,
  },
];

// ---------------------------------------------------------------------------
// Ekranlar, gösterge, kayıt
// ---------------------------------------------------------------------------
export const GECIS = {
  KARARMA_SURESI: 0.35, // saniye; ekranlar arası kararma/açılma
  SONME_ANIMASYONU: 1.2, // saniye; ışık/can bitince Fener söner (oyuncu donuk, süre sayılır)
  ONAY_BEKLEMESI: 0.8, // saniye; ölüm ve bölüm sonu ekranında Onay tuşu bu süreden önce yok sayılır
  OYUN_SONU_ONAY_BEKLEMESI: 1.5, // saniye
};

export const HUD = {
  ISIK_CUBUGU_X: 4, // piksel
  ISIK_CUBUGU_Y: 4, // piksel
  ISIK_CUBUGU_GENISLIK: 64, // piksel; dolu = ışık MAKS; doluluk = ışık/MAKS * 64 (yuvarlanır)
  ISIK_CUBUGU_YUKSEKLIK: 6, // piksel
  KRISTAL_X: 4, // piksel
  KRISTAL_Y: 14, // piksel
  CAN_SAG_BOSLUK: 4, // piksel; sağ kenardan
  CAN_Y: 4, // piksel
  CAN_ARALIK: 10, // piksel; kalp simgeleri arası
  SURE_Y: 4, // piksel; üst orta, süre metni
  MESAJ_Y: 40, // piksel; ortada kısa iletiler
  MESAJ_SURESI: 2, // saniye; "Kontrol noktası!" iletisinin ekranda kalma süresi (kapı iletileri KAPI.KAPALI_MESAJ_SURESI kullanır)
  CUBUK_YANIP_SONME_ARALIGI: 0.25, // saniye; düşük ışıkta
  ORTA_ISIK_ORANI: 0.5, // oran (0–1); ışık <= MAKS * bu değer ise çubuk "orta" (turuncu) renge geçer
  MESAJ_KUTU_ALFASI: 0.65, // saydamlık (0–1); ileti kutusunun zemin opaklığı
};

// Tam ekran katmanlarının ve başlık ekranının oyun hissini etkileyen değerleri.
// Saf yerleşim koordinatları (yazı y konumları, satır aralıkları, kenar payları) src/ui/ içinde kalır.
export const EKRANLAR = {
  IPUCU_YANIP_SONME_ARALIGI: 0.6, // saniye; "Başlamak için Enter" / onay ipuçlarının görünür-görünmez yarı periyodu
  KARARTMA_DURAKLATMA: 0.7, // saydamlık (0–1); duraklatma ekranı zemin opaklığı
  KARARTMA_OLUM: 0.8, // saydamlık (0–1); ölüm ekranı
  KARARTMA_BOLUM_SONU: 0.85, // saydamlık (0–1); bölüm sonu ekranı
  KARARTMA_OYUN_SONU: 0.88, // saydamlık (0–1); oyun sonu ekranı
  ISILTI_YARICAPLARI: [56, 42, 28], // piksel; başlıktaki lamba ışıltısı halkaları, dıştan içe
  ISILTI_ALFALARI: [0.05, 0.08, 0.12], // saydamlık (0–1); ISILTI_YARICAPLARI ile aynı sırada
  ISILTI_NEFES_GENLIGI: 2, // piksel; ışıltı yarıçapının salınımı
  ISILTI_NEFES_HIZI: 2, // radyan/sn
};

// Animasyon kare süreleri: kare indeksi = floor(zaman / KARE_SURESI) % kareSayisi
export const ANIMASYON = {
  DURMA_KARE_SURESI: 0.5, // saniye; Fener duruş/nefes animasyonu, kare başına
  YURUME_KARE_SURESI: 0.12, // saniye; Fener yürüme, kare başına
  YARASA_KARE_SURESI: 0.1, // saniye; yarasa kanat çırpma, kare başına
  BALCIK_KARE_SURESI: 0.25, // saniye; balçık kıpırtısı, kare başına
  KRISTAL_KARE_SURESI: 0.2, // saniye; kristal parıltısı, kare başına
  ISARET_FENERI_KARE_SURESI: 0.15, // saniye; işaret feneri alevi, kare başına
  KAPI_KARE_SURESI: 0.2, // saniye; çıkış kapısı (açık kapı parıltısı), kare başına
};

export const KAYIT = {
  ANAHTAR: "fener-karanlik-magara.enIyiSure", // localStorage anahtarı; değer = toplam süre, saniye (sayı, metin olarak)
  SURE_ONDALIK: 1, // gösterimde ondalık basamak (M:SS.d)
};

// ---------------------------------------------------------------------------
// Ses (Web Audio API ile üretilir; düzeyler 0–1)
// ---------------------------------------------------------------------------
export const SES = {
  ANA_DUZEY: 0.5,
  EFEKT_DUZEYI: 0.6,
  MUZIK_DUZEYI: 0.25,
  MUZIK_KISMA_CARPANI: 0.5, // çarpan; duraklatmada müzik düzeyi = MUZIK_DUZEYI * bu değer
  ADIM_ARALIGI: 0.28, // saniye; yürürken ayak sesi
  MUZIK: {
    BPM: 76, // vuru/dk; sakin, damlayan mağara
    VURU_SAYISI_OLCUDE: 4,
    OLCU_SAYISI: 8, // döngü uzunluğu = 8 ölçü ≈ 25 sn
  },
  // Her olay adı için göreli düzey (0–1). Ses modülü bu adların hepsini tanımlamalıdır.
  OLAYLAR: {
    ziplama: 0.5,
    inis: 0.35,
    adim: 0.15,
    kristal: 0.7,
    isik_az: 0.5,
    hasar: 0.8,
    sonme: 0.8,
    yeniden_dogma: 0.6,
    kontrol_noktasi: 0.7,
    kapi_acildi: 0.7,
    kapi_kapali: 0.4,
    bolum_bitti: 0.8,
    oyun_bitti: 0.8,
    yeni_rekor: 0.8,
    yarasa_fark_etti: 0.5,
    balcik_fark_etti: 0.5,
    menu_onay: 0.5,
    duraklat: 0.4,
    devam: 0.4,
  },
};

// ---------------------------------------------------------------------------
// Renk paleti (en çok 16 renk). Tüm sprite renkleri bu değerlerden seçilir.
// ---------------------------------------------------------------------------
export const PALET = {
  ZIFIRI: "#0b0d17", // arka plan, karanlık
  KAYA_KOYU: "#1a1f33",
  KAYA_ORTA: "#2e3552",
  KAYA_ACIK: "#4a5578",
  METAL: "#7d8ab0", // Fener gövdesi
  METAL_ACIK: "#c9d3e8",
  LAMBA: "#ffcf6b", // ışık rengi, Fener gözleri
  LAMBA_TURUNCU: "#ff9a3c",
  LAMBA_CEKIRDEK: "#fff3c4",
  KRISTAL: "#4de0c8",
  KRISTAL_KOYU: "#1c8f8f",
  TEHLIKE: "#e8505b", // sivri uç, yarasa gözü, kalp
  YARASA: "#7a3fa0",
  BALCIK: "#6fbf4a",
  BALCIK_KOYU: "#3b7a33",
  METIN: "#f2f2f2",
};
