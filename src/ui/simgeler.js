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

// --- Dokunmatik düğme simgeleri (12x12; zipla 16x16). Dokunmatik çizimi (dokunmatik.js) bunları düğme ortasına yerleştirir. ---

const sol = {
  palet: { a: PALET.METIN },
  kareler: [
    [
      "............",
      "......aaaa..",
      ".....aaaaa..",
      "....aaaaaa..",
      "...aaaaaaa..",
      "..aaaaaaaa..",
      "..aaaaaaaa..",
      "...aaaaaaa..",
      "....aaaaaa..",
      ".....aaaaa..",
      "......aaaa..",
      "............",
    ],
  ],
};

const sag = {
  palet: { a: PALET.METIN },
  kareler: [
    [
      "............",
      "..aaaa......",
      "..aaaaa.....",
      "..aaaaaa....",
      "..aaaaaaa...",
      "..aaaaaaaa..",
      "..aaaaaaaa..",
      "..aaaaaaa...",
      "..aaaaaa....",
      "..aaaaa.....",
      "..aaaa......",
      "............",
    ],
  ],
};

const asagi = {
  palet: { a: PALET.METIN },
  kareler: [
    [
      "............",
      "............",
      "aaaaaaaaaaaa",
      ".aaaaaaaaaa.",
      "..aaaaaaaa..",
      "..aaaaaaaa..",
      "...aaaaaa...",
      "....aaaa....",
      ".....aa.....",
      ".....aa.....",
      "............",
      "............",
    ],
  ],
};

const zipla = {
  palet: { a: PALET.METIN },
  kareler: [
    [
      "................",
      "......aaaa......",
      ".....aaaaaa.....",
      "....aaaaaaaa....",
      "...aaaaaaaaaa...",
      "..aaaaaaaaaaaa..",
      ".aaaaaaaaaaaaaa.",
      "aaaaaaaaaaaaaaaa",
      "aaaaaaaaaaaaaaaa",
      "......aaaa......",
      "......aaaa......",
      "......aaaa......",
      "......aaaa......",
      "......aaaa......",
      "......aaaa......",
      "................",
    ],
  ],
};

const duraklat = {
  palet: { a: PALET.METIN },
  kareler: [
    [
      "............",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "..aaa..aaa..",
      "............",
    ],
  ],
};

const ses = {
  palet: { a: PALET.METIN },
  kareler: [
    [
      "............",
      "......a.....",
      ".....aa...a.",
      "....aaa...a.",
      ".aaaaaa.a.a.",
      ".aaaaaa.a.a.",
      ".aaaaaa.a.a.",
      ".aaaaaa.a.a.",
      "....aaa...a.",
      ".....aa...a.",
      "......a.....",
      "............",
    ],
  ],
};

const sesKapali = {
  palet: { a: PALET.METIN, b: PALET.TEHLIKE },
  kareler: [
    [
      "............",
      "......a.....",
      ".....aa.....",
      "....aaa.....",
      ".aaaaaa.b..b",
      ".aaaaaa..bb.",
      ".aaaaaa..bb.",
      ".aaaaaa.b..b",
      "....aaa.....",
      ".....aa.....",
      "......a.....",
      "............",
    ],
  ],
};

export const simgeler = { kalp, kristal, sol, sag, asagi, zipla, duraklat, ses, sesKapali };
