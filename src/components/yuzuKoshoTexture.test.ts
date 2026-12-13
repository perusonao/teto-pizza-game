import { expect, it } from "vitest";
import { SAUCE_DISPLAY_GRID } from "../logic/sauceDisplay";
import { textureYuzuKosho } from "./yuzuKoshoTexture";

it("keeps zest and chilli fixed as coverage grows without altering sauce opacity", () => {
  const full = new Uint8ClampedArray(SAUCE_DISPLAY_GRID ** 2 * 4);
  for (let i = 0; i < full.length; i += 4) full.set([163, 173, 82, 255], i);
  const partial = full.slice();
  for (let i = 3; i < partial.length; i += 4) partial[i] = (i >> 2) % 256;
  const before = partial.slice();
  textureYuzuKosho(full);
  textureYuzuKosho(partial);
  expect(new Set(full.filter((_, i) => i % 4 === 0)).size).toBe(3);
  expect(partial).toEqual(before.map((value, i) =>
    i % 4 === 3 || !before[i - (i % 4) + 3] ? value : full[i],
  ));
});
