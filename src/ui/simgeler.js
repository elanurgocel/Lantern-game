// src/ui/simgeler.js
// Arayüz simgeleri (8x8), CLAUDE.md sprite biçiminde. src/art/'a bağımlı değildir (sözleşme 1.1).
// Renkler PALET'ten gelir. Çizim: spriteCiz(ctx, simgeler.kalp, 0, x, y).
import { PALET } from "../ayarlar.js";

const kalp = {
  palet: { a: PALET.TEHLIKE, b: PALET.METAL_ACIK },
  kareler: [
    [
      ".aa..aa.",
      "abaaaaaa",
      "aaaaaaaa",
      "aaaaaaaa",
      ".aaaaaa.",
      "..aaaa..",
      "...aa...",
      "........",
    ],
  ],
};

const kristal = {
  palet: { a: PALET.KRISTAL, b: PALET.METAL_ACIK, c: PALET.KRISTAL_KOYU },
  kareler: [
    [
      "...aa...",
      "..aaaa..",
      ".aabaaa.",
      "aabaaacc",
      "aabaaacc",
      ".aaaacc.",
      "..aacc..",
      "...cc...",
    ],
  ],
};

export const simgeler = { kalp, kristal };
