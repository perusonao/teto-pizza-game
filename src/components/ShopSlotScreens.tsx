import { getIngredient } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import { activeShopCatalog, catalogChapterOf } from "../logic/progression/shopProgression";
import { stageMenuHeading } from "../logic/progression/shopStageView";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import {
  menuIdsByTimesMade,
  menuUseCount,
  supplyIdsByLowStock,
  supplyIdsByTimesMade,
  supplyWarningIngredientIds,
  type ShopSlotView,
} from "../state/shopSlots";
import { IngredientGlyph } from "./IngredientGlyph";
import { PizzaThumbnail } from "./PizzaThumbnail";
import { ShopSlotPicker } from "./ShopSlotPicker";
import { t } from "../i18n";

interface CommonProps {
  view: ShopSlotView;
  dex: DexState;
  onConfirm: (ids: string[]) => void;
  onClose: () => void;
}

const chapterOf = (id: string) => catalogChapterOf(id, activeShopCatalog()) ?? 1;

export function MenuSlotScreen({ view, dex, onConfirm, onClose }: CommonProps) {
  const ids = view.candidateIds;
  return (
    <ShopSlotPicker
      titleJa={t("shopSlots.menu.title")}
      scaleLabelJa={view.scale.nameJa}
      unitJa={t("shopSlots.menu.unit")}
      slots={view.slots}
      minSelected={1}
      items={ids.map((id) => {
        const recipe = getRecipe(id as RecipeId)!;
        return { id, nameJa: recipe.nameJa, noteJa: stageMenuHeading(chapterOf(id)), icon: <PizzaThumbnail recipe={recipe} /> };
      })}
      sorts={[
        { id: "made", labelJa: t("shopSlots.sort.mostMade"), orderedIds: menuIdsByTimesMade(ids, dex) },
        { id: "stage", labelJa: t("shopSlots.sort.newest"), orderedIds: [...ids].sort((a, b) => chapterOf(b) - chapterOf(a)) },
      ]}
      initialIds={view.needsSelection ? undefined : view.selectedIds}
      introJa={view.needsSelection ? t("shopSlots.menu.firstOpenIntro", { slots: view.slots }) : undefined}
      introIcon={view.needsSelection ? "receipt" : undefined}
      hintJa={t("shopSlots.menu.note")}
      onConfirm={onConfirm}
      confirmLabelJa={view.needsSelection ? t("shopSlots.menu.confirmFirst") : undefined}
      confirmIcon={view.needsSelection ? "receipt" : undefined}
      onClose={onClose}
      closeLabelJa={view.needsSelection ? t("shopSlots.home") : t("shopSlots.cancel")}
    />
  );
}

export function SupplySlotScreen({
  view,
  dex,
  menuIds,
  inventory,
  onConfirm,
  onClose,
}: CommonProps & { menuIds: readonly string[]; inventory: InventoryState }) {
  const ids = view.candidateIds;
  return (
    <ShopSlotPicker
      titleJa={t("shopSlots.supply.title")}
      scaleLabelJa={view.scale.nameJa}
      unitJa={t("shopSlots.supply.unit")}
      slots={view.slots}
      minSelected={0}
      items={ids.map((id) => {
        const ingredient = getIngredient(id)!;
        const uses = menuUseCount(id, menuIds);
        const rawStock = inventory[id];
        const stock = typeof rawStock === "number" && Number.isFinite(rawStock) && rawStock > 0 ? Math.floor(rawStock) : 0;
        return {
          id,
          nameJa: ingredient.nameJa,
          noteJa: uses > 0 ? t("shopSlots.supply.stockAndUses", { stock, uses }) : t("shopSlots.supply.stock", { stock }),
          icon: <IngredientGlyph ingredient={ingredient} />,
        };
      })}
      sorts={[
        { id: "made", labelJa: t("shopSlots.sort.mostMade"), orderedIds: supplyIdsByTimesMade(ids, menuIds, dex) },
        { id: "lowStock", labelJa: t("shopSlots.sort.lowStock"), orderedIds: supplyIdsByLowStock(ids, inventory, menuIds) },
      ]}
      initialIds={view.needsSelection ? undefined : view.selectedIds}
      introJa={view.needsSelection ? t("shopSlots.supply.firstOpenIntro", { slots: view.slots }) : undefined}
      introIcon={view.needsSelection ? "cart" : undefined}
      hintJa={t("shopSlots.supply.note")}
      warningJa={(chosen) => {
        const missing = supplyWarningIngredientIds(chosen, ids, menuIds, inventory);
        if (missing.length === 0) return null;
        const names = missing.slice(0, 3).map((id) => getIngredient(id)?.nameJa ?? id);
        return t("shopSlots.missing", { names: names.join(t("shopSlots.separator")), more: missing.length > 3 ? t("shopSlots.moreSuffix", { n: missing.length - 3 }) : "" });
      }}
      onConfirm={onConfirm}
      confirmLabelJa={view.needsSelection ? t("shopSlots.supply.confirmFirst") : undefined}
      confirmIcon={view.needsSelection ? "cart" : undefined}
      onClose={onClose}
      closeLabelJa={view.needsSelection ? t("shopSlots.home") : t("shopSlots.cancel")}
    />
  );
}
