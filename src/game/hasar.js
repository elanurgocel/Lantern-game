// src/game/hasar.js — hasar kararı (saf mantık). Sözleşme 7.4.
import { CAN, ISIK, SIVRI_KAYA } from "../ayarlar.js";
import { OLAY } from "../engine/olaylar.js";
import { dokunulmazlikBaslat, geriTepmeUygula, oyuncuDokunulmazMi, sivriKayaZiplat } from "../player/oyuncu.js";

/**
 * Oyuncuya hasar uygular.
 * - Sönme sürüyorsa (sonmeSebebi !== null) hiçbir şey değişmez, false döner.
 * - Oyuncu dokunulmazsa hasar uygulanmaz ve false döner; ancak kaynak "sivri" ve oyuncu
 *   aşağı doğru ya da duruyorsa (vy >= 0) sivriKayaZiplat çağrılır (can, ışık, dokunulmazlık,
 *   vx ve olaylar değişmez).
 * Sönmeyi tetiklemez; bunu dunyaAdimla yapar.
 * @param {object} dunya
 * @param {"sivri"|"yarasa"|"balcik"} kaynak
 * @param {number} kaynakMerkezX
 * @returns {boolean} hasar uygulandı mı
 */
export function hasarUygula(dunya, kaynak, kaynakMerkezX) {
  if (dunya.sonmeSebebi !== null) return false;
  if (oyuncuDokunulmazMi(dunya.oyuncu)) {
    if (kaynak === "sivri" && dunya.oyuncu.vy >= 0) sivriKayaZiplat(dunya.oyuncu);
    return false;
  }
  dunya.can -= kaynak === "sivri" ? SIVRI_KAYA.HASAR : CAN.HASAR;
  dunya.isik = Math.max(0, dunya.isik - ISIK.HASAR_KAYBI);
  dokunulmazlikBaslat(dunya.oyuncu, CAN.DOKUNULMAZLIK);
  if (kaynak === "sivri") sivriKayaZiplat(dunya.oyuncu);
  else geriTepmeUygula(dunya.oyuncu, kaynakMerkezX);
  dunya.olaylar.yayimla(OLAY.OYUNCU_HASAR_ALDI, { kaynak, can: dunya.can, isik: dunya.isik });
  return true;
}
