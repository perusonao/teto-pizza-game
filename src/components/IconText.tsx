import type { ReactNode } from "react";
import { UiIcon, type UiIconName, type UiIconSize } from "./UiIcon";

/**
 * Issue #1134: copy strings (`"\u{1F6D2} 市場で…"`) keep their text but show the emoji as the dedicated SVG icon.
 * Only emoji in this table are converted; any other character is passed through untouched. The variation selector
 * (U+FE0F) that follows many of them is swallowed together with the emoji.
 */
export const EMOJI_ICON: Readonly<Record<string, UiIconName>> = {
  "\u{1F355}": "pizza", "\u{2B50}": "star", "\u{1F31F}": "star", "\u{1FA99}": "coin", "\u{1F4CB}": "menu", "\u{1F6A9}": "flag",
  "\u{1F52C}": "microscope", "\u{1F9FE}": "receipt", "\u{1F3A8}": "palette", "\u{1F6D2}": "cart", "\u{23F1}": "stopwatch",
  "\u{1F319}": "moon", "\u{1F3E0}": "home", "\u{1F514}": "bell", "\u{1F6CD}": "bag", "\u{2699}": "gear",
  "\u{1F512}": "lock", "\u{1F4D6}": "book", "\u{1F4D3}": "notebook", "\u{1F50E}": "search", "\u{1F50D}": "search",
  "\u{1F525}": "flame", "\u{1F9FA}": "basket", "\u{1F3C6}": "trophy", "\u{1F4A1}": "bulb", "\u{1F9EA}": "flask",
  "\u{1F389}": "sparkle", "\u{2728}": "sparkle", "\u{1F373}": "pan", "\u{1F4E6}": "box", "\u{26A0}": "warning",
  "\u{1F3AF}": "target", "\u{2702}": "scissors", "\u{1F3EA}": "shop", "\u{1F4CA}": "chart", "\u{2705}": "check",
  "\u{1F4D0}": "ruler", "\u{1F501}": "retry", "\u{1F4A8}": "smoke", "\u{1F4E3}": "megaphone", "\u{1F6AB}": "ban",
  "\u{23F0}": "clock", "\u{1F9D1}": "chef", "\u{1F4A7}": "drop", "\u{2B05}": "arrowLeft", "\u{27A1}": "arrowRight",
  "\u{1F51C}": "soon", "\u{1F947}": "medal1", "\u{1F948}": "medal2", "\u{1F949}": "medal3",
  "\u{1F69A}": "truck",
  "\u{2610}": "checkbox",
  "\u{1F393}": "gradCap",
  "\u{1F195}": "newBadge",
  "\u{2665}": "heart",
  "\u{1F90F}": "pinch",
};

const PATTERN = new RegExp(
  `(${Object.keys(EMOJI_ICON).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?:\\u{FE0F})?`,
  "u",
);

/** Splits `text` and renders every known emoji as a `UiIcon` (decorative); the rest stays as plain text. */
export function IconText({ text, size = "text" }: { text: string; size?: UiIconSize }): ReactNode {
  const parts = text.split(new RegExp(PATTERN.source, "gu"));
  // split with one capture group => [text, emoji, text, emoji, ...]
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <UiIcon key={i} name={EMOJI_ICON[part]} size={size} /> : part,
      )}
    </>
  );
}
