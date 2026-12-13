/**
 * Tint the existing sauce raster only. Anchor bits of zest and green chilli
 * to the dough grid so repainting a stroke never reshuffles them. The alpha
 * plane still describes exactly the player's deposits, including soft edges.
 */
export function textureYuzuKosho(pixels: Uint8ClampedArray) {
  let seed = 824;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    if (!pixels[i + 3]) continue;
    const grain = seed >>> 24;
    if (grain < 32) {
      pixels[i] = 54;
      pixels[i + 1] = 86;
      pixels[i + 2] = 28;
    } else if (grain > 225) {
      pixels[i] = 255;
      pixels[i + 1] = 226;
      pixels[i + 2] = 95;
    }
  }
}
