/**
 * Cooking Prep (#696) on a short stage: where the "🍳 炒める" pill and its "✓ 炒め済み" mark sit (pure geometry).
 *
 * Their home is the Owner's S0b band: centred, 120x44, pill bottom = stage bottom - 18px (./CookingPrep.css). Since #1065 the shop model shows the
 * menu-development card above the stage, so on 360x800 the stage is shorter and the band sat ~8px ON the dough. Decided on 2026-12-11: when the
 * band would touch the dough, the pill goes to the stage's bottom-right CORNER, the place the sear pill already uses
 * (../sear/searPillPlacement.ts). Measured, never assumed: the same function decides from the live rects at every stage size.
 *
 * The dough is a circle, an oval (Pinsa) or a square pan. The band is checked against the dough's box: directly below the centre the box and the
 * shape share their bottom edge, so the check is the same for every shape.
 */
import type { Box } from "../sear/searPillPlacement";

export type { Box };

/** The centred band's own size and offset (./CookingPrep.css `.cooking-prep-pill`). */
export const PREP_BAND_PILL_W = 120;
export const PREP_BAND_PILL_H = 44;
export const PREP_BAND_BOTTOM = 18;
/**
 * The corner's size and offset (./CookingPrep.css `[data-placement="corner"]`): the sear pill's corner place and width, but 44px high (two short lines
 * need no more). At 360x800 the square pan reaches as far right as the corner and ends 54px above the stage bottom, so a 52px pill would sit 6px on it.
 */
export const PREP_CORNER_W = 56;
export const PREP_CORNER_H = 44;
export const PREP_CORNER_INSET = 8;
/**
 * The square pan's own corner (decided 2026-12-11): the pan is a box that reaches the stage's right side, so on a short stage (390x664, 360x640, and the
 * 390x844 app with the status bar and home bar) the 56px corner sat on its bottom-right rim. With the square pan the pill is a 44x44 square 4px in from
 * the right and 6px up from the bottom (just above the family chips, which reach 4px into the stage on the short layouts); the done mark keeps the same
 * place, 44x36. Measured on all seven Layout Contract profiles: at least 2px clear of the pan and of the chips.
 */
export const PREP_SQUARE_CORNER_W = 44;
export const PREP_SQUARE_CORNER_H = 44;
export const PREP_SQUARE_CORNER_RIGHT = 4;
export const PREP_SQUARE_CORNER_BOTTOM = 6;
export const PREP_SQUARE_DONE_H = 36;
/** Smallest gap kept between the band and the dough for the band to count as clear (the sear pill's margin). */
export const PREP_BAND_CLEARANCE = 3;

/** Distance from box `a` to box `b` (negative = they overlap; the larger of the two axis gaps, so 0 means they touch). */
export function clearanceToBox(a: Box, b: Box): number {
  const dx = Math.max(b.left - a.right, a.left - b.right);
  const dy = Math.max(b.top - a.bottom, a.top - b.bottom);
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
}

export function prepBandBox(stage: Box): Box {
  const centre = (stage.left + stage.right) / 2;
  return {
    left: centre - PREP_BAND_PILL_W / 2,
    right: centre + PREP_BAND_PILL_W / 2,
    bottom: stage.bottom - PREP_BAND_BOTTOM,
    top: stage.bottom - PREP_BAND_BOTTOM - PREP_BAND_PILL_H,
  };
}

export function prepCornerBox(stage: Box): Box {
  return {
    left: stage.right - PREP_CORNER_INSET - PREP_CORNER_W,
    right: stage.right - PREP_CORNER_INSET,
    bottom: stage.bottom - PREP_CORNER_INSET,
    top: stage.bottom - PREP_CORNER_INSET - PREP_CORNER_H,
  };
}

export function prepSquareCornerBox(stage: Box, height: number = PREP_SQUARE_CORNER_H): Box {
  return {
    left: stage.right - PREP_SQUARE_CORNER_RIGHT - PREP_SQUARE_CORNER_W,
    right: stage.right - PREP_SQUARE_CORNER_RIGHT,
    bottom: stage.bottom - PREP_SQUARE_CORNER_BOTTOM,
    top: stage.bottom - PREP_SQUARE_CORNER_BOTTOM - height,
  };
}

/** Where the pill and done mark sit: the centred band, the corner, or (square pan only) the square pan's smaller corner. */
export type PrepPillPlacement = "band" | "corner" | "corner-square";

/** True when the centred band would touch the dough, so the pill must use the corner. Non-finite / empty rects (not laid out yet) keep the band. */
export function prepPillNeedsCorner(stage: Box, dough: Box): boolean {
  const vals = [stage.left, stage.top, stage.right, stage.bottom, dough.left, dough.top, dough.right, dough.bottom];
  if (!vals.every(Number.isFinite)) return false;
  if (dough.right - dough.left <= 0 || dough.bottom - dough.top <= 0 || stage.right - stage.left <= 0 || stage.bottom - stage.top <= 0) return false;
  return clearanceToBox(prepBandBox(stage), dough) < PREP_BAND_CLEARANCE;
}

/** The pill's place for this stage and dough: the band while it is clear of the dough, else the corner (the square pan's own corner on a square pan). */
export function prepPillPlacement(stage: Box, dough: Box, squarePan: boolean): PrepPillPlacement {
  if (!prepPillNeedsCorner(stage, dough)) return "band";
  return squarePan ? "corner-square" : "corner";
}
