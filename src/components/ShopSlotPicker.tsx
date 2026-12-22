import { t } from "../i18n";
import { useState, type ReactNode } from "react";
import "./ShopSlotPicker.css";
import { IconText } from "./IconText";
import { UiIcon, type UiIconName } from "./UiIcon";

/**
 * 店の規模 P3（設計書 §4.9）: メニュー枠・仕入れ枠で共通の選択画面。1 画面に収め、スクロールするのは一覧だけ。
 * 「この内容で決める」を押すまで何も保存しない（F-6・Q-9b）。閉じたときの行き先は呼び出し側が決める（Q-9c）。
 */
export interface SlotPickerItem {
  id: string;
  nameJa: string;
  noteJa?: string;
  icon?: ReactNode;
}

export interface SlotPickerSort {
  id: string;
  labelJa: string;
  /** 全 id をおすすめ順に並べたもの（先頭から枠の数だけチェックする）。 */
  orderedIds: readonly string[];
}

export interface ShopSlotPickerProps {
  titleJa: string;
  scaleLabelJa: string;
  /** 数え方（「品」「種」）。 */
  unitJa: string;
  slots: number;
  /** 決定に必要な最小の数。 */
  minSelected: number;
  items: readonly SlotPickerItem[];
  /** おすすめの並び。先頭が既定。 */
  sorts: readonly SlotPickerSort[];
  /** 開いたときのチェック。省略（初回）なら既定のおすすめ。 */
  initialIds?: readonly string[];
  /** 初回選択時（`needsSelection`）のみ出す案内文。なぜ先にこの画面が出たか・決めると目的の画面へ入れることを伝える。 */
  introJa?: string;
  /** `introJa` の先頭に添える専用 SVG アイコン（省略可）。 */
  introIcon?: UiIconName;
  hintJa: string;
  warningJa?: (selectedIds: readonly string[]) => string | null;
  onConfirm: (ids: string[]) => void;
  /** 決定ボタンのラベル。省略時は既定の「この内容で決める」。 */
  confirmLabelJa?: string;
  /** 決定ボタンの先頭に添える専用 SVG アイコン（省略可）。 */
  confirmIcon?: UiIconName;
  onClose: () => void;
  closeLabelJa: string;
}

export function ShopSlotPicker({
  titleJa,
  scaleLabelJa,
  unitJa,
  slots,
  minSelected,
  items,
  sorts,
  initialIds,
  introJa,
  introIcon,
  hintJa,
  warningJa,
  onConfirm,
  confirmLabelJa,
  confirmIcon,
  onClose,
  closeLabelJa,
}: ShopSlotPickerProps) {
  const suggestion = (sortId: string) => sorts.find((s) => s.id === sortId)?.orderedIds.slice(0, slots) ?? [];
  const [sortId, setSortId] = useState(sorts[0]?.id ?? "");
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(initialIds ?? suggestion(sorts[0]?.id ?? "")),
  );
  // 並びは開いたときのおすすめ順で固定（チェックのたびにカードが動かないように）。
  const order = sorts.find((s) => s.id === sortId)?.orderedIds ?? items.map((i) => i.id);
  const byId = new Map(items.map((i) => [i.id, i]));
  const chosen = order.filter((id) => selected.has(id));
  const over = chosen.length - slots;
  const under = minSelected - chosen.length;
  const warning = warningJa?.(chosen) ?? null;

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  return (
    <div className="slot-picker" data-testid="shop-slot-picker">
      <header className="app-header">
        <button type="button" className="app-header__home-button" onClick={onClose} data-testid="slot-picker-close">
          <IconText text={closeLabelJa} />
        </button>
        <h1 className="app-header__title">{titleJa}</h1>
      </header>
      {introJa && (
        <p className="slot-picker__intro" data-testid="slot-picker-intro">
          {introIcon && <UiIcon name={introIcon} size="text" />}
          <span>{introJa}</span>
        </p>
      )}
      <div className="slot-picker__bar">
        <p className="slot-picker__count" data-testid="slot-picker-count" role="status">
          {t("smallPanels.slotPicker.limit", { scale: scaleLabelJa, slots, unit: unitJa })}
          <strong className={over > 0 ? "slot-picker__count--over" : undefined}>
            {t("smallPanels.slotPicker.chosen", { n: chosen.length, slots })}
          </strong>
        </p>
        <label className="slot-picker__sort">
          {t("smallPanels.slotPicker.sort")}
          <select
            value={sortId}
            data-testid="slot-picker-sort"
            onChange={(e) => {
              setSortId(e.target.value);
              setSelected(new Set(suggestion(e.target.value)));
            }}
          >
            {sorts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.labelJa}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="slot-picker__grid">
        {order.map((id) => {
          const item = byId.get(id);
          if (!item) return null;
          const on = selected.has(id);
          return (
            <li key={id}>
              <button
                type="button"
                className={`slot-picker__card${on ? " slot-picker__card--on" : ""}`}
                aria-pressed={on}
                data-slot-id={id}
                onClick={() => toggle(id)}
              >
                <span className="slot-picker__check" aria-hidden="true">
                  {on ? <UiIcon name="check" size="text" /> : null}
                </span>
                {item.icon}
                <span className="slot-picker__name">{item.nameJa}</span>
                {item.noteJa && <span className="slot-picker__note">{item.noteJa}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <footer className="slot-picker__footer">
        {warning && (
          <p className="slot-picker__warning" data-testid="slot-picker-warning">
            {warning}
          </p>
        )}
        <p className="slot-picker__hint">
          {over > 0 ? t("smallPanels.slotPicker.remove", { n: over, unit: unitJa }) : under > 0 ? t("smallPanels.slotPicker.choose", { n: under, unit: unitJa }) : hintJa}
        </p>
        <button
          type="button"
          className="cta-button cta-button--primary slot-picker__confirm"
          data-testid="slot-picker-confirm"
          disabled={over > 0 || under > 0}
          onClick={() => onConfirm(chosen)}
        >
          {confirmIcon && <UiIcon name={confirmIcon} size="status" />}
          <span>{confirmLabelJa ?? t("smallPanels.slotPicker.confirm")}</span>
        </button>
      </footer>
    </div>
  );
}
