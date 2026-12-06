/**
 * Scoring 3.0 (Issue #176) S1 -- every tunable number of the five axes, the CUT deduction and the weight profiles, in one place.
 *
 * Design: docs/design/TETO_SCORING-3.0_DESIGN-DRAFT_2026-12-06.md (decided by the Owner on 2026-12-06, Issue #176 O-1..O-17).
 * Count / layout formulas: docs/design/scoring-redesign-draft-2026-11-25.md (O-14: the canonical source for those two axes).
 *
 * S1 is unwired: nothing outside src/logic/scoringV3/ imports this module (pinned by unwired.test.ts). Values marked
 * PROVISIONAL are tuned on a real device in S4; changing one is a ruleset-version change.
 */

/** Never equal to Scoring 2.0's `SCORING_V2_RULESET_VERSION`, so a stored result can never be misread across rulesets. */
export const SCORING_V3_RULESET_VERSION = "scoring-3.0-s1";

export type ScoringV3Axis = "dough" | "sauce" | "count" | "layout" | "bake";
export const SCORING_V3_AXES: readonly ScoringV3Axis[] = Object.freeze(["dough", "sauce", "count", "layout", "bake"]);

export type ScoringV3WeightProfileId = "STANDARD" | "NO_SAUCE";
export type ScoringV3WeightProfile = Readonly<{ id: ScoringV3WeightProfileId } & Record<ScoringV3Axis, number>>;

/**
 * O-1 = plan B (dough 15 / sauce 25 / count 20 / layout 20 / bake 20). O-4: a pizza made without a sauce moves the sauce axis's
 * 25 points to count and layout, half each (the same idea as Scoring 2.0's OD-TQ-S1); dough and bake keep their weight.
 */
export const SCORING_V3_WEIGHT_PROFILES: Readonly<Record<ScoringV3WeightProfileId, ScoringV3WeightProfile>> = Object.freeze({
  STANDARD: Object.freeze({ id: "STANDARD", dough: 15, sauce: 25, count: 20, layout: 20, bake: 20 }),
  NO_SAUCE: Object.freeze({ id: "NO_SAUCE", dough: 15, sauce: 0, count: 32.5, layout: 32.5, bake: 20 }),
});

// ------------------------------------------------------------------------------------------------- dough (O-2 / O-3, D-1)

/** O-3 PROVISIONAL: dough = 0.4 x size + 0.6 x balance. */
export const DOUGH_SIZE_WEIGHT = 0.4;
export const DOUGH_BALANCE_WEIGHT = 0.6;
/** Size (mean radius / DOUGH_RADIUS) with full credit: [FULL_MIN, FULL_MAX]. O-3 PROVISIONAL. */
export const DOUGH_SIZE_FULL_MIN = 0.97;
export const DOUGH_SIZE_FULL_MAX = 1.1;
/** The round dough's completion line (Dough Shaping 2.0 Q3 = 0.85): size credit there is DOUGH_SIZE_FLOOR. */
export const DOUGH_SIZE_LOW = 0.85;
/** Above FULL_MAX the credit falls to DOUGH_SIZE_FLOOR at this size (the legacy technical maximum, 58 / 48). */
export const DOUGH_SIZE_HIGH = 1.21;
export const DOUGH_SIZE_FLOOR = 0.5;
/** Same constant as dough2's on-screen roundness (`ROUNDNESS_CV_AT_ZERO`), so the dough step's words and the score agree. */
export const DOUGH_ROUNDNESS_CV_AT_ZERO = 0.22;
/** Balance credit breakpoints: the on-screen words まんまる (>= 0.90) / 少しいびつ (>= 0.55). O-3 PROVISIONAL. */
export const DOUGH_BALANCE_FULL = 0.9;
export const DOUGH_BALANCE_MID = 0.55;
export const DOUGH_BALANCE_MID_CREDIT = 0.6;
/** O-3 PROVISIONAL: the balance credit of a perfectly lopsided (roundness 0) dough. */
export const DOUGH_BALANCE_FLOOR = 0.3;

// ------------------------------------------------------------------------------------------------- layout (draft §3)

/** Draft §3 / 11-26 approval 1: six sectors x inner / outer ring (equal area) for a group of 3 or more pieces. */
export const LAYOUT_SECTORS = 6;
/** Draft §3 / 11-26 approval 1: a single piece's evenness is not measured; it is this default. */
export const LAYOUT_SINGLE_PIECE_DEFAULT = 0.8;
/** For 3+ pieces: base = EVENNESS_WEIGHT x evenness + CENTERING_WEIGHT x centering. PROVISIONAL (the draft names both terms, not the split). */
export const LAYOUT_EVENNESS_WEIGHT = 0.7;
export const LAYOUT_CENTERING_WEIGHT = 0.3;
/** Centering reaches 0 when the group's centroid is this fraction of the dough radius away from the centre. PROVISIONAL. */
export const LAYOUT_CENTROID_ZERO_FRACTION = 0.5;
/** Two pieces: full distance credit at this fraction of the dough diameter (the draft: "the larger the gap vs. the diameter"). PROVISIONAL. */
export const LAYOUT_PAIR_FULL_FRACTION = 0.5;
/** Two piece centres closer than this (dough-percent) overlap. ~ the on-screen piece size (28px on a ~320px stage). PROVISIONAL. */
export const LAYOUT_OVERLAP_DISTANCE = 6;
/** Penalty at "every piece of the group overlaps" / "every piece is off the dough". PROVISIONAL. */
export const LAYOUT_OVERLAP_PENALTY = 0.5;
export const LAYOUT_OVERFLOW_PENALTY = 0.5;

// ------------------------------------------------------------------------------------------------- bake (O-9)

/** O-9: credit at the bake window's edge (inside the JUST band it is 1). The JUST width itself is `JUST_HALF_WIDTH_PT` (#1026). */
export const BAKE_EDGE_CREDIT = 0.7;

// ------------------------------------------------------------------------------------------------- CUT deduction (O-10)

export type CutDeductionSignal = "uniformity" | "completeness" | "countCorrectness" | "centerAccuracy";

/** O-10: cap 10 = uniformity 5 / completeness 2 / count 2 / centre 1, each free down to `free` and at its cap at `zero`. */
export const CUT_DEDUCTION_RULES: Readonly<Record<CutDeductionSignal, Readonly<{ cap: number; free: number; zero: number }>>> = Object.freeze({
  uniformity: Object.freeze({ cap: 5, free: 0.85, zero: 0.35 }),
  completeness: Object.freeze({ cap: 2, free: 1, zero: 0 }),
  countCorrectness: Object.freeze({ cap: 2, free: 1, zero: 0.5 }),
  centerAccuracy: Object.freeze({ cap: 1, free: 0.8, zero: 0.3 }),
});
export const CUT_DEDUCTION_CAP = 10;
