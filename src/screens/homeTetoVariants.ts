import tetoWave from "../assets/characters/variants/teto-wave.webp";
import tetoLaugh from "../assets/characters/variants/teto-laugh.webp";
import tetoGuts from "../assets/characters/variants/teto-guts.webp";
import tetoThinking from "../assets/characters/variants/teto-thinking.webp";
import tetoSleepy from "../assets/characters/variants/teto-sleepy.webp";
import tetoPizza from "../assets/characters/variants/teto-pizza.webp";
import tetoWink from "../assets/characters/variants/teto-wink.webp";
import tetoSurprised from "../assets/characters/variants/teto-surprised.webp";
import tetoChef from "../assets/characters/variants/teto-chef.webp";
import tetoWinter from "../assets/characters/variants/teto-winter.webp";
import tetoRollingpin from "../assets/characters/variants/teto-rollingpin.webp";
import tetoWarrior from "../assets/characters/variants/teto-warrior.webp";
import tetoBlacktee from "../assets/characters/variants/teto-blacktee.webp";
import tetoSilver from "../assets/characters/variants/teto-silver.webp";
import tetoFlex from "../assets/characters/variants/teto-flex.webp";
import tetoVarsityWave from "../assets/characters/variants/teto-varsity-wave.webp";
import tetoVarsityPizza from "../assets/characters/variants/teto-varsity-pizza.webp";
import tetoVarsityJump from "../assets/characters/variants/teto-varsity-jump.webp";
import tetoVarsityThinking from "../assets/characters/variants/teto-varsity-thinking.webp";
import tetoSittingStall from "../assets/characters/variants/teto-sitting-stall.webp";
import tetoSittingSmall from "../assets/characters/variants/teto-sitting-small.webp";
import tetoSittingPopular from "../assets/characters/variants/teto-sitting-popular.webp";
import tetoSittingFamous from "../assets/characters/variants/teto-sitting-famous.webp";

// The legendary sitting cutout has background artifacts and is kept out of the pool.
export const HOME_TETO_VARIANTS = [
  tetoWave,
  tetoLaugh,
  tetoGuts,
  tetoThinking,
  tetoSleepy,
  tetoPizza,
  tetoWink,
  tetoSurprised,
  tetoChef,
  tetoWinter,
  tetoRollingpin,
  tetoWarrior,
  tetoBlacktee,
  tetoSilver,
  tetoFlex,
  tetoVarsityWave,
  tetoVarsityPizza,
  tetoVarsityJump,
  tetoVarsityThinking,
  tetoSittingStall,
  tetoSittingSmall,
  tetoSittingPopular,
  tetoSittingFamous,
] as const;

export function pickHomeTetoVariant(): string {
  return HOME_TETO_VARIANTS[Math.floor(Math.random() * HOME_TETO_VARIANTS.length)];
}
