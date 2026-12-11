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
  | "gear";

export type UiIconSize = "button" | "status";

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
