/**
 * 店の規模 P3（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md §3.1）: 枠のマスタ。
 *
 * 店の規模は保存したランク（`shopGrowth.rank`）から決まる（M-3・M-4）。枠の数は保存しない。
 * 見習い・駆け出し＝屋台／一人前＝小さな店／職人＝人気店／達人＝有名店／匠＝伝説の店。
 * 数値は Owner 決定（C-1・Q-11・Q-1・Q-1b）。スターター 3 種は仕入れ枠に数えない（M-8）。
 */
export interface ShopScale {
  nameJa: string;
  /** この規模になる最小のランク（`shopGrowth.rank`、1..6）。 */
  minRank: number;
  menuSlots: number;
  supplySlots: number;
}

export const SHOP_SCALES: readonly ShopScale[] = Object.freeze([
  { nameJa: "屋台", minRank: 1, menuSlots: 8, supplySlots: 10 },
  { nameJa: "小さな店", minRank: 3, menuSlots: 16, supplySlots: 20 },
  { nameJa: "人気店", minRank: 4, menuSlots: 26, supplySlots: 32 },
  { nameJa: "有名店", minRank: 5, menuSlots: 38, supplySlots: 50 },
  { nameJa: "伝説の店", minRank: 6, menuSlots: 52, supplySlots: 68 },
]);

export function shopScaleForRank(rank: number): ShopScale {
  let scale = SHOP_SCALES[0];
  for (const s of SHOP_SCALES) if (rank >= s.minRank) scale = s;
  return scale;
}
