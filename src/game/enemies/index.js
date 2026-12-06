// src/game/enemies/index.js — düşman fabrikaları (sözleşme bölüm 6).
import { yarasaOlustur, yarasaAlgilamaMesafesi, yarasaDurumGecisi } from "./yarasa.js";
import { balcikOlustur, balcikDurumGecisi } from "./balcik.js";

export { yarasaOlustur, yarasaAlgilamaMesafesi, yarasaDurumGecisi, balcikOlustur, balcikDurumGecisi };

// Harita karakterleri: B = yarasa, S = balçık (karo konumları haritaAyristir'dan gelir).
export function dusmanOlustur(tur, kx, ky) {
  if (tur === "yarasa") return yarasaOlustur(kx, ky);
  if (tur === "balcik") return balcikOlustur(kx, ky);
  throw new Error(`Bilinmeyen düşman türü: ${tur}`);
}

// Önce yarasalar, sonra balçıklar; listedeki sırayla.
export function dusmanlariOlustur(ayristirilmis) {
  const liste = [];
  for (const k of ayristirilmis.yarasalar ?? []) liste.push(yarasaOlustur(k.kx, k.ky));
  for (const k of ayristirilmis.balciklar ?? []) liste.push(balcikOlustur(k.kx, k.ky));
  return liste;
}
