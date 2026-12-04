/**
 * Phase 4 UI P4: the HOME hero's shop background follows the shop's stage.
 *
 * The stage is not decided here: it is `ShopRank.stage` from the existing title ladder (../logic/progression/shopRank.ts,
 * `rankForReputation`), which the HOME already receives as `ShopReputationStatus.rank`. The ladder's stages start on the chapter
 * floors 0 / 40 / 110 / 210 / 340 (見習い・駆け出し 屋台 / 一人前 小さな店 / 職人 人気店 / 達人 有名店 / 匠 伝説の店), so the picture
 * changes exactly when materials open. Nothing is saved: the picture is derived from the reputation on every render.
 *
 * A later 「店の規模」 system (paying for an expansion) may pick the picture instead; that is a separate change.
 */
import shopStallImg from "../assets/shops/shop-stall-bg.webp";
import shopSmallImg from "../assets/shops/shop-small-bg.webp";
import shopPopularImg from "../assets/shops/shop-popular-bg.webp";
import shopFamousImg from "../assets/shops/shop-famous-bg.webp";
import shopLegendaryImg from "../assets/shops/shop-legendary-bg.webp";
import type { ShopRank } from "../logic/progression/shopRank";

export interface ShopHeroArt {
  /** Stable key for tests / data attributes. */
  key: "stall" | "small" | "popular" | "famous" | "legendary";
  src: string;
  /** The shop form as the ladder names it (屋台 ... 伝説の店). */
  stage: string;
}

const ART_BY_STAGE: Readonly<Record<string, ShopHeroArt>> = Object.freeze({
  屋台: { key: "stall", src: shopStallImg, stage: "屋台" },
  小さな店: { key: "small", src: shopSmallImg, stage: "小さな店" },
  人気店: { key: "popular", src: shopPopularImg, stage: "人気店" },
  有名店: { key: "famous", src: shopFamousImg, stage: "有名店" },
  伝説の店: { key: "legendary", src: shopLegendaryImg, stage: "伝説の店" },
});

/** The hero picture for a rank's shop stage (an unknown stage falls back to the 屋台). */
export function shopHeroArtFor(rank: Pick<ShopRank, "stage">): ShopHeroArt {
  return ART_BY_STAGE[rank.stage] ?? ART_BY_STAGE["屋台"];
}
