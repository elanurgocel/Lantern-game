// Bölüm 1 "İlk Kıvılcım" — tehlikesiz ortamda hareket, zıplama, tek yönlü platform, ışık ve kristal; yalnızca sivri kaya.
//
// ERİŞİLEBİLİRLİK (src/ayarlar.js: ZIPLAMA_HIZI 400, YERCEKIMI 1500, MAKS_HIZ_X 100, karo 16 px)
//   En yüksek zıplama: 400²/(2*1500) ≈ 53 px teorik; ayrık adımla 50 px = 3.1 karo.
//   Zorunlu basamak sınırı: 3 karo (48 px); bu bölümde zorunlu rotadaki en yüksek basamak: 2 karo.
//   Havada kalma ≈ 16 adım çıkış + 15 adım iniş ≈ 0.52 sn; 100 px/sn ile yatay menzil ≈ 52 px ≈ 3.3 karo.
//   Zorunlu boşluk sınırı: 3 karo (çok sıkı); bu bölümde zorunlu rotadaki en geniş boşluk: 2 karo.
//   Tek yönlü platformlar arası dikey aralık hep 2 karo (32 px), yani rahat.
// IŞIK EKONOMİSİ (ISIK: AZALMA_HIZI 2.5/sn, KRISTAL.KAZANC 25, KONTROL_NOKTASI.ISIK_ODULU 40)
//   Fener 100 px/sn = 6.25 karo/sn yürür. Bölüm için izin verilen azami kaynak arası mesafe 20 karo
//   (Öklid); yürüyüş ≈ 3.2 sn, yani ≈ 8.0 ışık puanı kaybı. Dolu ışık 40 sn, bir kristal 10 sn verir; boşluk/basamak
//   kıvrımları ve düşman kaçınması payıyla bile her ışık kaynağından bir sonrakine ışık bitmeden varılır.
//   Ölçülen en büyük en-yakın-kaynak mesafesi: 9.1 karo.

export default {
  ad: "İlk Kıvılcım",
  harita: [
    "##########################################################################################",
    "##########################################################################################",
    "##########################################################################################",
    "#####################...............................................................######",
    "#...........................................................................*.*..........#",
    "#...........................................................................==...........#",
    "#........................................................................................#",
    "#........................................................................==..............#",
    "#..................................*..............*.......*..............................#",
    "#.................................====....C.*..######^^########.......==.................#",
    "#...............*..........*.............######################..*.........C.............#",
    "#..P.....*..............######^^###################################^^############...*..E.#",
    "###############^^#########################################################################",
    "##########################################################################################",
  ],
};
