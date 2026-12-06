import { SausageSlices } from "../IngredientGlyph";

export function SausagePlaced() {
  return (
    <svg
      className="ingredient-glyph ingredient-glyph--sausage-slices"
      data-ingredient-visual="sausage-slices"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      style={{ width: "var(--sausage-glyph-width, 1em)", height: "auto" }}
      aria-hidden="true"
      focusable="false"
    >
      <SausageSlices />
    </svg>
  );
}
