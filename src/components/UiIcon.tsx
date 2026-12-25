import type { ReactNode } from "react";

/**
 * Issue #1134 (pilot): dedicated UI icons that replace emoji characters used as button / heading / status glyphs.
 * Emoji are drawn by each OS's own emoji font (Apple / Noto differ), so the look drifts between iOS and Android and
 * does not match てっちゃん's warm, watercolor-leaning world. These are inline SVGs on one 24-unit grid (cropped to the glyph area, 21 units, so the art fills the fixed box):
 *   - outline: warm brown (`INK`), round joins, one stroke weight
 *   - fill:    warm hues; soft low-opacity highlights stand in for the watercolor wash
 * Ingredient / pizza visuals are NOT UI icons and are out of scope (they keep their own art / glyph pipeline).
 *
 * The display box is fixed per use (`size`): "button" 24px, "status" 20px, so swapping an icon never reflows the layout.
 * The icon is decorative (`aria-hidden`): the accessible name always comes from the adjacent text label.
 */
export type UiIconName =
  | "pizza"
  | "star"
  | "coin"
  | "menu"
  | "flag"
  | "microscope"
  | "receipt"
  | "palette"
  | "cart"
  | "stopwatch"
  | "moon"
  | "home"
  | "bell"
  | "bag"
  | "gear"
  | "lock"
  | "book"
  | "notebook"
  | "regulars"
  | "search"
  | "flame"
  | "basket"
  | "trophy"
  | "bulb"
  | "flask"
  | "sparkle"
  | "pan"
  | "box"
  | "warning"
  | "target"
  | "scissors"
  | "shop"
  | "chart"
  | "check"
  | "ruler"
  | "retry"
  | "smoke"
  | "megaphone"
  | "ban"
  | "clock"
  | "chef"
  | "drop"
  | "arrowLeft"
  | "arrowRight"
  | "soon"
  | "medal1"
  | "medal2"
  | "medal3"
  | "share"
  | "truck"
  | "checkbox"
  | "gradCap"
  | "cross"
  | "starEmpty"
  | "heart"
  | "heartEmpty"
  | "triangle"
  | "arrowUp"
  | "close"
  | "circle"
  | "undo"
  | "chevronLeft"
  | "chevronRight"
  | "chevronDown"
  | "disclosureRight"
  | "tomato"
  | "dough"
  | "grid"
  | "count"
  | "newBadge"
  | "pinch"
  | "familyMeat"
  | "familySeafood"
  | "familyVegetable"
  | "familyHerb"
  | "familySpice"
  | "familyFruit";

/** "text" (16px) is for icons inside compact chips / running labels where 20px would push the row taller. */
export type UiIconSize = "button" | "status" | "text";

const INK = "#6b4426";
const LINE = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const WASH = "#fff7e6";

const GLYPHS: Record<UiIconName, ReactNode> = {
  pizza: (
    <>
      <path d="M4 9.4 Q12 5.2 20 9.4 L12 21.6 Z" fill="#fbd779" {...LINE} />
      <path d="M3 7.2 Q12 1.6 21 7.2 L20 9.6 Q12 5.4 4 9.6 Z" fill="#e8a04a" {...LINE} />
      <circle cx="10" cy="12" r="1.6" fill="#d95b43" {...LINE} strokeWidth={1} />
      <circle cx="14.2" cy="10.6" r="1.5" fill="#d95b43" {...LINE} strokeWidth={1} />
      <circle cx="12" cy="16" r="1.4" fill="#d95b43" {...LINE} strokeWidth={1} />
      <path d="M7.4 9.8 Q10 8.6 12 8.6" stroke={WASH} strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.7} />
    </>
  ),
  star: (
    <>
      <path
        d="M12 3 L14.6 9 L21 9.6 L16.2 13.9 L17.6 20.3 L12 17 L6.4 20.3 L7.8 13.9 L3 9.6 L9.4 9 Z"
        fill="#f7c948"
        {...LINE}
      />
      <path d="M9.6 9.8 L12 5.8" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.75} fill="none" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="9" fill="#f4c242" {...LINE} />
      <circle cx="12" cy="12" r="6" fill="#f9dc7a" stroke="#c98a1c" strokeWidth={1} />
      <path
        d="M10.2 16 V8.6 H12.6 a2 2 0 0 1 0 4 H10.2"
        fill="none"
        stroke="#a8661a"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  menu: (
    <>
      <rect x="5" y="4.2" width="14" height="17" rx="2" fill="#fff1d0" {...LINE} />
      <rect x="9" y="2.4" width="6" height="3.6" rx="1" fill="#d9a35a" {...LINE} />
      <path d="M8.4 11 H15.6 M8.4 14.4 H15.6 M8.4 17.8 H12.6" stroke="#c98a50" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </>
  ),
  flag: (
    <>
      <path d="M6 21 V3.4" stroke={INK} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      <path d="M6.6 4.4 Q10 2.8 13 4.8 T19.6 4.8 V12.4 Q16.2 14 13 12 T6.6 12.4 Z" fill="#d95b43" {...LINE} />
      <path d="M8.2 6.2 Q10.4 5.4 12.2 6.4" stroke={WASH} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} fill="none" />
    </>
  ),
  microscope: (
    <>
      <rect x="5" y="19" width="14" height="2.6" rx="1.2" fill="#c98a50" {...LINE} />
      <path d="M12.4 9.2 Q18.6 10.4 17.2 16 Q15.8 18.6 11 18.8" fill="none" {...LINE} strokeWidth={2} />
      <path d="M8.4 15.2 H13.6" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <path d="M8.6 3.2 L12.6 5 L10.6 10.6 L6.6 8.8 Z" fill="#e8b86a" {...LINE} />
      <path d="M6.2 8.8 L10.2 10.6" stroke="#8fcbe4" strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3 H18 V21 L16 19.5 L14 21 L12 19.5 L10 21 L8 19.5 L6 21 Z" fill="#fffaf0" {...LINE} />
      <path d="M9 8 H15 M9 11.5 H15 M9 15 H12.6" stroke="#c98a50" strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <path d="M6.6 5 H17.4" stroke="#f4a340" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
    </>
  ),
  palette: (
    <>
      <path
        d="M12 3.5 C6.5 3.5 3 7.5 3 12 C3 16.8 6.8 20 10.5 20 C12.1 20 12.5 18.9 11.9 17.8 C11.2 16.5 12.1 15 13.6 15 H17 C19.4 15 21 13.3 21 11 C21 6.8 17 3.5 12 3.5 Z"
        fill="#f6d49a"
        {...LINE}
      />
      <circle cx="7.6" cy="10.6" r="1.5" fill="#d95b43" stroke={INK} strokeWidth={0.8} />
      <circle cx="11" cy="7.6" r="1.5" fill="#f7c948" stroke={INK} strokeWidth={0.8} />
      <circle cx="15.6" cy="8.4" r="1.5" fill="#8fbf6a" stroke={INK} strokeWidth={0.8} />
      <circle cx="7.8" cy="15" r="1.4" fill="#8fcbe4" stroke={INK} strokeWidth={0.8} />
    </>
  ),
  cart: (
    <>
      <path d="M6.4 7 H20.4 L18.4 14.6 H8.4 Z" fill="#f4a340" {...LINE} />
      <path d="M2.6 4 H5.4 L8.2 16.2 H17.6" fill="none" {...LINE} strokeWidth={1.7} />
      <path d="M9.4 9.6 L10 12.4 M13.4 9.4 V12.4 M17.2 9.6 L16.6 12.4" stroke={WASH} strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />
      <circle cx="9.6" cy="19.4" r="1.7" fill="#8a5a30" {...LINE} strokeWidth={1.2} />
      <circle cx="16.6" cy="19.4" r="1.7" fill="#8a5a30" {...LINE} strokeWidth={1.2} />
    </>
  ),
  stopwatch: (
    <>
      <rect x="10" y="2.4" width="4" height="2.4" rx="0.9" fill="#c98a50" {...LINE} strokeWidth={1.2} />
      <path d="M12 4.8 V6.4" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      <path d="M18.2 7.4 L19.6 6" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx="12" cy="13.6" r="7.6" fill="#fff1d0" {...LINE} />
      <path d="M12 13.6 L15.2 10.4" stroke="#d95b43" strokeWidth={1.9} strokeLinecap="round" />
      <circle cx="12" cy="13.6" r="1.1" fill={INK} />
      <path d="M12 7.8 V8.8 M12 18.4 V19.4 M6.2 13.6 H7.2 M16.8 13.6 H17.8" stroke="#c98a50" strokeWidth={1.2} strokeLinecap="round" />
    </>
  ),
  moon: (
    <>
      <path d="M15.4 3.4 A9 9 0 1 0 20.6 15.6 A7.2 7.2 0 0 1 15.4 3.4 Z" fill="#f7c948" {...LINE} />
      <path d="M7.4 9.6 Q8.4 6.8 10.6 5.6" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.75} fill="none" />
      <circle cx="18.2" cy="6.4" r="1" fill="#f7c948" stroke={INK} strokeWidth={0.8} />
    </>
  ),
  home: (
    <>
      <path d="M5.4 12 V20 H18.6 V12 L12 6.2 Z" fill="#fbd779" {...LINE} />
      <path d="M2.8 11.8 L12 3.4 L21.2 11.8 L19.8 13.2 L12 6.2 L4.2 13.2 Z" fill="#d95b43" {...LINE} />
      <rect x="10" y="14" width="4" height="6" rx="0.8" fill="#a8693a" {...LINE} strokeWidth={1.2} />
    </>
  ),
  bell: (
    <>
      <path
        d="M12 3.6 C8.6 3.6 6.5 6.1 6.5 9.6 V13 L4.7 16.2 H19.3 L17.5 13 V9.6 C17.5 6.1 15.4 3.6 12 3.6 Z"
        fill="#f7c948"
        {...LINE}
      />
      <path d="M10 18.4 A2 2 0 0 0 14 18.4 Z" fill="#c98a50" {...LINE} strokeWidth={1.2} />
      <path d="M9 8 Q9.6 6.2 11 5.6" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.75} fill="none" />
    </>
  ),
  bag: (
    <>
      <path d="M9 8 V6.6 A3 3 0 0 1 15 6.6 V8" fill="none" {...LINE} strokeWidth={1.6} />
      <path d="M5 8 H19 L20 20.4 H4 Z" fill="#d95b43" {...LINE} />
      <path d="M5.4 11.6 H18.6" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.7} />
      <circle cx="9.4" cy="8.4" r="0.7" fill={INK} />
      <circle cx="14.6" cy="8.4" r="0.7" fill={INK} />
    </>
  ),
  gear: (
    <>
      <g fill="#c9a46a" {...LINE} strokeWidth={1.3}>
        <rect x="9.9" y="2.4" width="4.2" height="19.2" rx="1.2" />
        <rect x="9.9" y="2.4" width="4.2" height="19.2" rx="1.2" transform="rotate(45 12 12)" />
        <rect x="9.9" y="2.4" width="4.2" height="19.2" rx="1.2" transform="rotate(90 12 12)" />
        <rect x="9.9" y="2.4" width="4.2" height="19.2" rx="1.2" transform="rotate(135 12 12)" />
      </g>
      <circle cx="12" cy="12" r="7" fill="#e0bd84" {...LINE} />
      <circle cx="12" cy="12" r="2.7" fill="#fff1d0" {...LINE} />
    </>
  ),
  lock: (
    <>
      <path d="M8.2 10.4 V7.8 A3.8 3.8 0 0 1 15.8 7.8 V10.4" fill="none" {...LINE} strokeWidth={1.8} />
      <rect x="5.2" y="10.4" width="13.6" height="10.4" rx="2.2" fill="#e8b86a" {...LINE} />
      <circle cx="12" cy="14.6" r="1.4" fill={INK} />
      <path d="M12 15.4 V18" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      <path d="M7.4 12.6 H10" stroke={WASH} strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />
    </>
  ),
  book: (
    <>
      <path d="M3.4 5.4 Q8 3.8 12 6 Q16 3.8 20.6 5.4 V19 Q16 17.6 12 19.8 Q8 17.6 3.4 19 Z" fill="#fff1d0" {...LINE} />
      <path d="M12 6 V19.8" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      <path d="M6 8.4 Q8.2 8 10 8.8 M6 11.6 Q8.2 11.2 10 12 M14 8.8 Q15.8 8 18 8.4 M14 12 Q15.8 11.2 18 11.6" stroke="#c98a50" strokeWidth={1.2} strokeLinecap="round" fill="none" />
    </>
  ),
  notebook: (
    <>
      <rect x="5.4" y="3" width="13.6" height="18" rx="2" fill="#e8a04a" {...LINE} />
      <rect x="9" y="3" width="10" height="18" rx="2" fill="#fff1d0" {...LINE} />
      <path d="M11.6 8 H16.4 M11.6 11.4 H16.4 M11.6 14.8 H14.6" stroke="#c98a50" strokeWidth={1.3} strokeLinecap="round" fill="none" />
      <path d="M5.4 7 H8 M5.4 12 H8 M5.4 17 H8" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
  // Issue #1221 P1-3: 常連帳の絵。表紙に常連さんの横顔がある手帳（本の絵 `book` は図鑑、`notebook` は試作ノート）。
  regulars: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" fill="#7fb3a0" {...LINE} />
      <path d="M8 3 V21" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      <rect x="10" y="7.4" width="7" height="8.6" rx="1.4" fill="#fff1d0" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
      <circle cx="13.5" cy="10.4" r="1.6" fill="#e8a04a" stroke={INK} strokeWidth={1} />
      <path d="M11.2 15.2 Q13.5 11.8 15.8 15.2" fill="#e8a04a" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
      <path d="M10.6 18.4 H16.4" stroke="#fff1d0" strokeWidth={1.3} strokeLinecap="round" opacity={0.8} />
    </>
  ),
  search: (
    <>
      <circle cx="10.2" cy="10.2" r="6.2" fill="#e6f3f8" {...LINE} />
      <path d="M14.8 14.8 L20.6 20.6" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M7 8.8 Q7.8 7 9.6 6.6" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" fill="none" />
    </>
  ),
  flame: (
    <>
      <path d="M12 2.8 C13.4 6 17.8 8.4 17.8 14 A5.8 5.8 0 0 1 6.2 14 C6.2 11.6 7.4 10.4 8.4 9 C8.8 10.2 9.4 10.8 10 11 C9.6 8 10.6 5 12 2.8 Z" fill="#ef7b3a" {...LINE} />
      <path d="M12 12.6 C13.6 14.2 14.4 15 14.4 16.4 A2.4 2.4 0 0 1 9.6 16.4 C9.6 15 11 14.2 12 12.6 Z" fill="#f7c948" {...LINE} strokeWidth={1.1} />
    </>
  ),
  basket: (
    <>
      <path d="M7.6 9.6 Q8.6 3.6 12 3.6 Q15.4 3.6 16.4 9.6" fill="none" {...LINE} strokeWidth={1.6} />
      <path d="M3.4 9.6 H20.6 L18.6 20.4 H5.4 Z" fill="#e0b46a" {...LINE} />
      <path d="M8 12 L8.8 18 M12 12 V18 M16 12 L15.2 18" stroke="#a8693a" strokeWidth={1.2} strokeLinecap="round" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 3.6 H17 V9.4 A5 5 0 0 1 7 9.4 Z" fill="#f7c948" {...LINE} />
      <path d="M7 5.4 H4.2 Q4.2 10 8 10.8 M17 5.4 H19.8 Q19.8 10 16 10.8" fill="none" {...LINE} strokeWidth={1.4} />
      <path d="M12 14.4 V17.4" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <rect x="7.6" y="17.4" width="8.8" height="3.4" rx="1.2" fill="#c98a50" {...LINE} />
      <path d="M9.4 5.8 V9" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.75} />
    </>
  ),
  bulb: (
    <>
      <path d="M12 2.8 A6.4 6.4 0 0 0 8.4 14.4 C9.2 15.2 9.4 15.8 9.4 16.6 H14.6 C14.6 15.8 14.8 15.2 15.6 14.4 A6.4 6.4 0 0 0 12 2.8 Z" fill="#f9dc7a" {...LINE} />
      <rect x="9.4" y="16.6" width="5.2" height="3.6" rx="1" fill="#c98a50" {...LINE} strokeWidth={1.2} />
      <path d="M8.6 8.4 Q9.2 6 11.4 5.2" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.8} fill="none" />
    </>
  ),
  flask: (
    <>
      <path d="M9.6 3.2 H14.4 M10.4 3.2 V9.4 L4.8 18.4 A2 2 0 0 0 6.5 21 H17.5 A2 2 0 0 0 19.2 18.4 L13.6 9.4 V3.2" fill="#e6f3f8" {...LINE} />
      <path d="M7.6 15.2 H16.4 L18.4 18.6 A1.2 1.2 0 0 1 17.4 20.4 H6.6 A1.2 1.2 0 0 1 5.6 18.6 Z" fill="#8fbf6a" {...LINE} strokeWidth={1.1} />
      <circle cx="11" cy="17.6" r="0.8" fill={WASH} />
    </>
  ),
  sparkle: (
    <>
      <path d="M11 3.6 Q11.8 9.4 17.4 10.2 Q11.8 11 11 16.8 Q10.2 11 4.6 10.2 Q10.2 9.4 11 3.6 Z" fill="#f7c948" {...LINE} />
      <path d="M18 14.6 Q18.4 17.4 21 17.8 Q18.4 18.2 18 21 Q17.6 18.2 15 17.8 Q17.6 17.4 18 14.6 Z" fill="#f9dc7a" {...LINE} strokeWidth={1.1} />
    </>
  ),
  pan: (
    <>
      <path d="M3.4 9.6 H16.6 V15 A5 5 0 0 1 11.6 20 H8.4 A5 5 0 0 1 3.4 15 Z" fill="#8a7a6a" {...LINE} />
      <path d="M16.6 11.2 H21 A1.2 1.2 0 0 1 21 13.6 H16.6" fill="#c98a50" {...LINE} />
      <path d="M6 12 H14" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.6} />
      <path d="M7 3.6 Q8 5 7 6.4 M11 3.6 Q12 5 11 6.4" stroke="#c98a50" strokeWidth={1.3} strokeLinecap="round" fill="none" />
    </>
  ),
  box: (
    <>
      <path d="M3.6 8 L12 4 L20.4 8 V17 L12 21 L3.6 17 Z" fill="#e0b46a" {...LINE} />
      <path d="M3.6 8 L12 12 L20.4 8 M12 12 V21" fill="none" {...LINE} strokeWidth={1.3} />
      <path d="M7.4 6 L15.8 10" stroke="#fff1d0" strokeWidth={1.8} strokeLinecap="round" opacity={0.7} />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.4 L21.4 19.8 H2.6 Z" fill="#f7c948" {...LINE} />
      <path d="M12 9.4 V14.2" stroke={INK} strokeWidth={1.9} strokeLinecap="round" />
      <circle cx="12" cy="17" r="1.1" fill={INK} />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" fill="#fff1d0" {...LINE} />
      <circle cx="12" cy="12" r="5.8" fill="#d95b43" {...LINE} strokeWidth={1.2} />
      <circle cx="12" cy="12" r="2.6" fill="#fff1d0" {...LINE} strokeWidth={1.2} />
      <path d="M12 12 L19.4 4.6" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
    </>
  ),
  scissors: (
    <>
      <path d="M8.4 14.6 L19.6 4.4 M15.6 14.6 L4.4 4.4" stroke={INK} strokeWidth={2} strokeLinecap="round" fill="none" />
      <circle cx="7.4" cy="17.6" r="3" fill="#f4a340" {...LINE} />
      <circle cx="16.6" cy="17.6" r="3" fill="#f4a340" {...LINE} />
    </>
  ),
  shop: (
    <>
      <path d="M4.6 10 V20.4 H19.4 V10" fill="#fbd779" {...LINE} />
      <path d="M3 5 H21 L22 9.6 Q19.4 11.4 17 9.8 Q14.6 11.4 12 9.8 Q9.4 11.4 7 9.8 Q4.6 11.4 2 9.6 Z" fill="#d95b43" {...LINE} />
      <rect x="9.8" y="13.6" width="4.4" height="6.8" rx="0.8" fill="#a8693a" {...LINE} strokeWidth={1.2} />
    </>
  ),
  chart: (
    <>
      <rect x="3.6" y="3.4" width="16.8" height="17.2" rx="2" fill="#fff7e6" {...LINE} />
      <rect x="6.6" y="12" width="2.8" height="5.6" fill="#8fcbe4" {...LINE} strokeWidth={1.1} />
      <rect x="10.6" y="8" width="2.8" height="9.6" fill="#f4a340" {...LINE} strokeWidth={1.1} />
      <rect x="14.6" y="10.4" width="2.8" height="7.2" fill="#8fbf6a" {...LINE} strokeWidth={1.1} />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" fill="#a9d484" {...LINE} />
      <path d="M7.6 12.4 L10.7 15.4 L16.6 8.8" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  ruler: (
    <>
      <path d="M3.4 15.6 L15.6 3.4 L20.6 8.4 L8.4 20.6 Z" fill="#f9dc7a" {...LINE} />
      <path d="M6.6 14 L8.6 16 M9.4 11.2 L11.4 13.2 M12.2 8.4 L14.2 10.4 M15 5.8 L17 7.8" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
    </>
  ),
  retry: (
    <>
      <path d="M19.4 12 A7.4 7.4 0 1 1 16.4 6.2" fill="none" {...LINE} strokeWidth={2} />
      <path d="M12.6 4.6 L17.4 5.6 L16 10.4 Z" fill="#d95b43" {...LINE} strokeWidth={1.2} />
    </>
  ),
  smoke: (
    <>
      <path d="M5 17.4 A3.6 3.6 0 0 1 6.4 10.6 A4.6 4.6 0 0 1 14.8 8.8 A3.8 3.8 0 0 1 18.8 14.8 A2.6 2.6 0 0 1 17.6 17.4 Z" fill="#f1ece4" {...LINE} />
      <path d="M8 20.6 Q9 19.4 8 18.6 M12 20.6 Q13 19.4 12 18.6 M16 20.6 Q17 19.4 16 18.6" stroke="#c9b9a6" strokeWidth={1.3} strokeLinecap="round" fill="none" />
    </>
  ),
  megaphone: (
    <>
      <path d="M4.2 9.6 H8.4 L17.6 4.6 V18.6 L8.4 14.2 H4.2 Z" fill="#f4a340" {...LINE} />
      <path d="M8 14.4 L9.2 19.4 H12 L11 15.6" fill="#c98a50" {...LINE} strokeWidth={1.2} />
      <path d="M20 9 Q21.4 11.6 20 14.2" stroke={INK} strokeWidth={1.5} strokeLinecap="round" fill="none" />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="8.6" fill="#fff1d0" {...LINE} stroke="#d95b43" strokeWidth={2.2} />
      <path d="M6.2 6.2 L17.8 17.8" stroke="#d95b43" strokeWidth={2.2} strokeLinecap="round" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" fill="#fff1d0" {...LINE} />
      <path d="M12 6.6 V12 L15.6 14" stroke={INK} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  chef: (
    <>
      <path d="M7 10.4 A3.4 3.4 0 0 1 8 4 A4 4 0 0 1 16 4 A3.4 3.4 0 0 1 17 10.4 V11.6 H7 Z" fill="#ffffff" {...LINE} />
      <circle cx="12" cy="15.6" r="4.6" fill="#f6d1a4" {...LINE} />
      <circle cx="10.2" cy="15.2" r="0.7" fill={INK} />
      <circle cx="13.8" cy="15.2" r="0.7" fill={INK} />
      <path d="M10.6 17.4 Q12 18.4 13.4 17.4" stroke={INK} strokeWidth={1.1} strokeLinecap="round" fill="none" />
    </>
  ),
  drop: (
    <>
      <path d="M12 3 C15 7.6 18 10.4 18 14.4 A6 6 0 0 1 6 14.4 C6 10.4 9 7.6 12 3 Z" fill="#8fcbe4" {...LINE} />
      <path d="M9 13.6 Q9.2 11.8 10.4 10.6" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.85} fill="none" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M20 12 H5.6 M11 5.8 L4.8 12 L11 18.2" stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  // Issue #1134: ナビゲーション・進行ボタンの → 記号を置き換える。背景色に応じて親の color（白・茶）を継承する。
  arrowRight: (
    <>
      <path d="M4 12 H18.4 M13 5.8 L19.2 12 L13 18.2" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  soon: (
    <>
      <rect x="3.4" y="6.4" width="17.2" height="11.2" rx="2.4" fill="#fff1d0" {...LINE} />
      <path d="M8 12 H15.6 M12.4 8.8 L15.8 12 L12.4 15.2" stroke={INK} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  medal1: (
    <>
      <path d="M8 3 L11 10 M16 3 L13 10" stroke="#d95b43" strokeWidth={2.2} strokeLinecap="round" />
      <circle cx="12" cy="15" r="6.2" fill="#f7c948" {...LINE} />
      <path d="M10.6 13.2 L12.4 12.2 V17.8" stroke={INK} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  medal2: (
    <>
      <path d="M8 3 L11 10 M16 3 L13 10" stroke="#5f8fb4" strokeWidth={2.2} strokeLinecap="round" />
      <circle cx="12" cy="15" r="6.2" fill="#d6d6d6" {...LINE} />
      <path d="M9.8 13 Q10.6 11.8 12 11.8 Q13.8 11.8 13.8 13.4 Q13.8 14.4 12 15.6 L9.8 17.8 H14.2" stroke={INK} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  medal3: (
    <>
      <path d="M8 3 L11 10 M16 3 L13 10" stroke="#8fbf6a" strokeWidth={2.2} strokeLinecap="round" />
      <circle cx="12" cy="15" r="6.2" fill="#d99a62" {...LINE} />
      <path d="M9.8 12.2 H14 L11.8 14.6 Q14.4 14.6 14.4 16.4 Q14.4 18 12 18 Q10.4 18 9.8 17" stroke={INK} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  share: (
    <>
      <path d="M7.6 10.4 H5.6 Q4.4 10.4 4.4 11.6 V19.2 Q4.4 20.4 5.6 20.4 H18.4 Q19.6 20.4 19.6 19.2 V11.6 Q19.6 10.4 18.4 10.4 H16.4" fill={WASH} {...LINE} />
      <path d="M12 15.2 V3.8 M8.4 7.2 L12 3.6 L15.6 7.2" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  // Issue #1221: 仕入れ（入荷）の絵。市場・食材庫の「仕入れ枠」ボタンで使う。
  truck: (
    <>
      <rect x="2.8" y="6" width="11.6" height="10.6" rx="1.2" fill="#e0b46a" {...LINE} />
      <path d="M14.4 9.2 H18.2 L21.2 12.8 V16.6 H14.4 Z" fill="#f4a340" {...LINE} />
      <path d="M15.8 10.6 H17.6 L19.4 12.8 H15.8 Z" fill="#bfe2f0" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
      <path d="M4.8 8.4 H11.6" stroke="#fff1d0" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
      <circle cx="7.4" cy="18" r="2" fill="#8a5a30" {...LINE} strokeWidth={1.2} />
      <circle cx="17.6" cy="18" r="2" fill="#8a5a30" {...LINE} strokeWidth={1.2} />
    </>
  ),
  // Issue #1221 item 9: 未達チェックボックスの絵。ホーム昇格条件行の ☐ を置き換える。
  checkbox: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.2" fill="#fff7e6" {...LINE} />
      <path d="M6.8 7.2 H13.2" stroke={WASH} strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
    </>
  ),
  // Issue #1134: 上級注文の学帽マーク（🎓 を置き換える）。
  gradCap: (
    <>
      <path d="M6.4 12 V16.4 Q12 19.6 17.6 16.4 V12 Z" fill="#465796" {...LINE} />
      <path d="M2.8 10 L12 5.2 L21.2 10 L12 14.8 Z" fill="#5e72b8" {...LINE} />
      <path d="M6.4 9.6 L11.4 7" stroke={WASH} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} fill="none" />
      <path d="M12 10 Q16.4 10.6 19.2 12.6 V16.8" stroke="#e8a04a" strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <circle cx="19.2" cy="17.6" r="1.4" fill="#f7c948" stroke={INK} strokeWidth={1} />
      <circle cx="12" cy="10" r="1.1" fill="#f7c948" stroke={INK} strokeWidth={0.9} />
    </>
  ),
  // Issue #1134: 不足・除外マーク（✗ を置き換える）。check と対になる円バッジ。
  cross: (
    <>
      <circle cx="12" cy="12" r="9" fill="#f2a696" {...LINE} />
      <path d="M8.6 8.6 L15.4 15.4 M15.4 8.6 L8.6 15.4" stroke={INK} strokeWidth={2} strokeLinecap="round" fill="none" />
    </>
  ),
  // Issue #1134: 未達成スター（☆ を置き換える）。star と同じ五芒星パスで中抜き枠線。
  starEmpty: (
    <path
      d="M12 3 L14.6 9 L21 9.6 L16.2 13.9 L17.6 20.3 L12 17 L6.4 20.3 L7.8 13.9 L3 9.6 L9.4 9 Z"
      fill="none"
      stroke="#d4be92"
      strokeWidth={1.6}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  // Issue #1134: 常連の達成ハート（♥ を置き換える）。既存の #d4533f 色と UiIcon の温かみのある枠線・ハイライト作法に揃える。
  heart: (
    <>
      <path
        d="M12 20.2 C10.4 18.8 3.4 14.2 3.4 8.9 C3.4 6.1 5.6 4.2 8.1 4.2 C9.8 4.2 11.2 5.1 12 6.5 C12.8 5.1 14.2 4.2 15.9 4.2 C18.4 4.2 20.6 6.1 20.6 8.9 C20.6 14.2 13.6 18.8 12 20.2 Z"
        fill="#d4533f"
        {...LINE}
      />
      <path d="M6.4 8.6 Q6.8 6.8 8.4 6.4" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" opacity={0.7} fill="none" />
    </>
  ),
  // Issue #1134: 常連の未達成ハート（♡ を置き換える）。heart と同じパスで既存の淡い赤枠線（rgba(212, 83, 63, 0.5)）の中抜き。
  heartEmpty: (
    <path
      d="M12 20.2 C10.4 18.8 3.4 14.2 3.4 8.9 C3.4 6.1 5.6 4.2 8.1 4.2 C9.8 4.2 11.2 5.1 12 6.5 C12.8 5.1 14.2 4.2 15.9 4.2 C18.4 4.2 20.6 6.1 20.6 8.9 C20.6 14.2 13.6 18.8 12 20.2 Z"
      fill="none"
      stroke="rgba(212, 83, 63, 0.5)"
      strokeWidth={1.6}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  // Issue #1134: 未絞り込み・カテゴリ情報マーク（△ を置き換える）。check / cross と対になる円バッジ。
  triangle: (
    <>
      <circle cx="12" cy="12" r="9" fill="#f7d88b" {...LINE} />
      <path d="M12 7.8 L16.4 15.4 H7.6 Z" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    </>
  ),
  // Issue #1134: 昇格・上向き矢印（↑ を置き換える）。arrowLeft / arrowRight と同じ筆致。
  arrowUp: (
    <>
      <path d="M12 20 V5.6 M5.8 11 L12 4.8 L18.2 11" stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  // Issue #1134: 閉じるボタンの × 記号を置き換える。背景色に応じて親の color（白・茶）を継承する。
  close: (
    <path
      d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  // Issue #1134: 研究結果の正解材料マーク（○ を置き換える）。check / cross / triangle と対になる円バッジ。
  circle: (
    <>
      <circle cx="12" cy="12" r="9" fill="#a9d484" {...LINE} />
      <circle cx="12" cy="12" r="4.4" stroke={INK} strokeWidth={2} fill="none" />
    </>
  ),
  // Issue #1134: 「1つ戻す」ボタンの ↩︎ 記号を置き換える。arrowLeft / arrowUp と同じ筆致。
  undo: (
    <path
      d="M9.8 5.4 L5.4 9.6 L9.8 13.8 M6.2 9.6 H14.4 A4.4 4.4 0 0 1 14.4 18.4 H9.4"
      stroke={INK}
      strokeWidth={2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  // Issue #1134: 素材トレイのページャー・スクロールキュー（◀ / ▶ / ▼）を置き換える。親の color を継承する丸角三角。
  chevronLeft: (
    <path
      d="M15.4 6.2 L7.8 12 L15.4 17.8 Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  chevronRight: (
    <path
      d="M8.6 6.2 L16.2 12 L8.6 17.8 Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  chevronDown: (
    <path
      d="M6.2 8.6 L12 16.2 L17.8 8.6 Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  // Issue #1134: 遷移バナー・イベントスロットの右シェブロン記号（›）を置き換える。親の color を継承する線画シェブロン。
  disclosureRight: (
    <path
      d="M9.2 5.8 L15.4 12 L9.2 18.2"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  // Issue #1134: 点数の内訳の軸アイコン（🍅 / 🫓 / ▦）を置き換える。
  tomato: (
    <>
      <ellipse cx="12" cy="13.4" rx="7.6" ry="6.6" fill="#e0583f" {...LINE} />
      <path d="M7.8 11.2 Q9.2 9.4 11.2 9.4" stroke={WASH} strokeWidth={1.4} strokeLinecap="round" opacity={0.75} fill="none" />
      <path d="M12 4.2 V7.4" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <path
        d="M12 7.2 L8.8 6.4 L10.4 8.6 L12 7.8 L13.6 8.6 L15.2 6.4 Z"
        fill="#76b05c"
        stroke={INK}
        strokeWidth={1.2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </>
  ),
  dough: (
    <>
      <ellipse cx="12" cy="12.4" rx="8.6" ry="6.4" fill="#e8b86a" {...LINE} />
      <ellipse cx="12" cy="12.2" rx="6.2" ry="4.2" fill="#f9e2b3" stroke="#c98a50" strokeWidth={1} />
      <circle cx="9.6" cy="11.6" r="0.9" fill="#c98a50" />
      <circle cx="13.8" cy="10.8" r="0.8" fill="#c98a50" />
      <circle cx="14.4" cy="13.6" r="0.9" fill="#c98a50" />
      <path d="M7.4 10.6 Q9.4 9.2 11.8 9.2" stroke={WASH} strokeWidth={1.2} strokeLinecap="round" opacity={0.75} fill="none" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2.4" fill="#fff1d0" {...LINE} />
      <rect x="4.8" y="4.8" width="4.6" height="4.6" rx="0.8" fill="#f7c948" opacity={0.65} />
      <rect x="14.6" y="14.6" width="4.6" height="4.6" rx="0.8" fill="#f4a340" opacity={0.65} />
      <path
        d="M9.4 4.2 V19.8 M14.6 4.2 V19.8 M4.2 9.4 H19.8 M4.2 14.6 H19.8"
        stroke="#c98a50"
        strokeWidth={1.3}
        strokeLinecap="round"
        fill="none"
      />
      <rect x="4" y="4" width="16" height="16" rx="2.4" fill="none" {...LINE} />
    </>
  ),
  // Issue #1134: メニュー開発の条件チップ（個数 🔢）を置き換える。1〜4 の点が入った 2×2 の温かい水彩調タイル。
  count: (
    <>
      <rect x="3.4" y="3.4" width="7.6" height="7.6" rx="1.8" fill="#f7c948" {...LINE} strokeWidth={1.3} />
      <rect x="13" y="3.4" width="7.6" height="7.6" rx="1.8" fill="#f4a340" {...LINE} strokeWidth={1.3} />
      <rect x="3.4" y="13" width="7.6" height="7.6" rx="1.8" fill="#8fbf6a" {...LINE} strokeWidth={1.3} />
      <rect x="13" y="13" width="7.6" height="7.6" rx="1.8" fill="#8fcbe4" {...LINE} strokeWidth={1.3} />
      <circle cx="7.2" cy="7.2" r="0.95" fill={INK} />
      <circle cx="15.4" cy="7.2" r="0.85" fill={INK} />
      <circle cx="18.2" cy="7.2" r="0.85" fill={INK} />
      <circle cx="5.7" cy="18.2" r="0.8" fill={INK} />
      <circle cx="7.2" cy="15.5" r="0.8" fill={INK} />
      <circle cx="8.7" cy="18.2" r="0.8" fill={INK} />
      <circle cx="15.4" cy="15.5" r="0.8" fill={INK} />
      <circle cx="18.2" cy="15.5" r="0.8" fill={INK} />
      <circle cx="15.4" cy="18.2" r="0.8" fill={INK} />
      <circle cx="18.2" cy="18.2" r="0.8" fill={INK} />
    </>
  ),
  // Issue #1134: 新材料入荷通知の 🆕 アイコンを置き換える。温かいトマト色の角丸バッジに線画の NEW。
  newBadge: (
    <>
      <rect x="2.8" y="5.2" width="18.4" height="13.6" rx="3.2" fill="#e0583f" {...LINE} />
      <path d="M5.4 7.1 H18.6" stroke={WASH} strokeWidth={1.1} strokeLinecap="round" opacity={0.55} fill="none" />
      <path
        d="M5.4 14.8 V9.4 L8.4 14.8 V9.4 M10.4 9.4 V14.8 M10.4 9.4 H12.8 M10.4 12.1 H12.4 M10.4 14.8 H12.8 M14.4 9.4 L15.3 14.8 L16.5 11.4 L17.7 14.8 L18.6 9.4"
        stroke={WASH}
        strokeWidth={1.45}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </>
  ),
  // Issue #1134: 「おしい！」ニアミスヒント・作り方ヒントの 🤏 を置き換える。親指と人差し指がほんの少しの隙間をつまむ線画。
  pinch: (
    <>
      <path d="M3.6 16.2 C6.4 14.6 8.6 12.2 10.4 9.8 C11.4 8.4 13.2 8.6 13.4 10 C13.6 11 13 11.8 12.2 12.6 L10.8 14" fill="#f3c9a0" {...LINE} />
      <path d="M4.2 20 C8 20.6 12.6 19.4 16.6 16 C18.4 14.4 19.4 12.6 20.2 10.6 C20.7 9.2 19.2 8.4 18.2 9.4 C16.8 10.8 15.2 12 13.2 12.8" fill="#f3c9a0" {...LINE} />
      <path d="M13.2 5.2 L14 3.4 M16.6 6.2 L18 5 M15.2 7 L15.4 6" stroke="#f7c948" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </>
  ),
  // Topping family marks (FamilyTag). They name a class, not an ingredient, so none of them copies an ingredient's art.
  familyMeat: (
    <>
      <path d="M4 14.6 C3.2 9.4 7.6 5 13 5.2 C18.2 5.4 21.2 8.6 20.6 12.4 C20 16.4 16.4 19.2 11.6 19.4 C7.2 19.6 4.5 17.8 4 14.6 Z" fill="#d95b43" {...LINE} />
      <path d="M7 14.4 C6.8 11.2 9.4 8.4 13 8.2" stroke="#fff1d0" strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <circle cx="14.6" cy="12.6" r="2.4" fill="#fff1d0" {...LINE} strokeWidth={1} />
    </>
  ),
  familySeafood: (
    <>
      <path d="M3 17.4 C4.4 9.8 9 5 15.2 5 C19 5 21 7.4 20.6 9.8 C19.2 8.4 16.2 8.4 15.2 10.8 C14.2 13.4 16.8 15.6 21 15 C19.6 18.2 16.6 19.8 12 19.8 C8 19.8 5.2 19 3 17.4 Z" fill="#6fb3d9" {...LINE} />
      <path d="M7 15.6 C7.6 11.8 10 9 13 8.2" stroke={WASH} strokeWidth={1.3} strokeLinecap="round" fill="none" opacity={0.8} />
    </>
  ),
  familyVegetable: (
    <>
      <path d="M9.4 12.4 L7.4 19 C7 20.6 9 21.4 12 21.4 C15 21.4 17 20.6 16.6 19 L14.6 12.4 Z" fill="#fff1d0" {...LINE} />
      <path d="M8 13.2 C4.6 13.4 3 10.6 4.6 8.4 C4.2 5.6 7 4 9.2 5.2 C10.2 2.8 13.8 2.8 14.8 5.2 C17 4 19.8 5.6 19.4 8.4 C21 10.6 19.4 13.4 16 13.2 C13.6 14.4 10.4 14.4 8 13.2 Z" fill="#7cb45a" {...LINE} />
      <path d="M12 13.4 V19 M12 16.4 L10.4 14.4" stroke="#9cbf74" strokeWidth={1.2} strokeLinecap="round" fill="none" />
    </>
  ),
  familyHerb: (
    <>
      <path d="M12 21 V8" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <path d="M12 9.4 C9.4 7.4 9.6 4.6 12 2.6 C14.4 4.6 14.6 7.4 12 9.4 Z" fill="#8cc46a" {...LINE} />
      <path d="M12 15 C8 15.8 4.6 13.6 3.8 9.6 C8 9.2 11.2 11.2 12 15 Z" fill="#6fa84f" {...LINE} />
      <path d="M12 18.4 C13 14.6 16 12.8 20.2 13 C19.4 17 16.2 19 12 18.4 Z" fill="#8cc46a" {...LINE} />
    </>
  ),
  familySpice: (
    <>
      <path d="M7 10 H17 L18 19.4 C18.1 20.6 17.2 21.4 16 21.4 H8 C6.8 21.4 5.9 20.6 6 19.4 Z" fill="#fff1d0" {...LINE} />
      <rect x="7" y="5.4" width="10" height="4.6" rx="1.6" fill="#c98a50" {...LINE} />
      <circle cx="10" cy="3" r="0.9" fill={INK} />
      <circle cx="14" cy="3" r="0.9" fill={INK} />
      <circle cx="10.2" cy="17" r="1.1" fill="#d95b43" />
      <circle cx="13.8" cy="17.8" r="1.1" fill="#d95b43" />
      <circle cx="13" cy="14" r="1.1" fill="#d95b43" />
    </>
  ),
  familyFruit: (
    <>
      <path d="M12 7.4 Q11.6 4.4 13.8 2.8" stroke={INK} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <path d="M13 4.8 C14.8 3.2 17.4 3.2 18.8 4.6 C17.2 6.4 14.6 6.6 13 4.8 Z" fill="#7cb45a" {...LINE} strokeWidth={1.1} />
      <circle cx="8" cy="10.4" r="3.1" fill="#9a6cb4" {...LINE} />
      <circle cx="16" cy="10.4" r="3.1" fill="#9a6cb4" {...LINE} />
      <circle cx="12" cy="11.6" r="3.1" fill="#b183c9" {...LINE} />
      <circle cx="10" cy="15.6" r="3.1" fill="#9a6cb4" {...LINE} />
      <circle cx="14" cy="15.6" r="3.1" fill="#9a6cb4" {...LINE} />
      <circle cx="12" cy="19" r="2.6" fill="#b183c9" {...LINE} />
    </>
  ),
};

export function UiIcon({ name, size = "status" }: { name: UiIconName; size?: UiIconSize }) {
  return (
    <span className={`ui-icon ui-icon--${size}`} data-ui-icon={name} aria-hidden="true">
      <svg viewBox="1.5 1.5 21 21" width="100%" height="100%" focusable="false">
        {GLYPHS[name]}
      </svg>
    </span>
  );
}
