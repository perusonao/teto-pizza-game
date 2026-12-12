import { getIngredient } from "../data/ingredients";
import { getRecipe, type RecipeId } from "../data/recipes";
import { activeShopCatalog, catalogChapterOf } from "../logic/progression/shopProgression";
import { stageMenuHeading } from "../logic/progression/shopStageView";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import {
  menuIdsByTimesMade,
  menuUseCount,
  supplyIdsByTimesMade,
  supplyWarningIngredientIds,
  type ShopSlotView,
} from "../state/shopSlots";
import { IngredientGlyph } from "./IngredientGlyph";
import { PizzaThumbnail } from "./PizzaThumbnail";
import { ShopSlotPicker } from "./ShopSlotPicker";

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
      titleJa="メニューを選ぼう"
      scaleLabelJa={view.scale.nameJa}
      unitJa="品"
      slots={view.slots}
      minSelected={1}
      items={ids.map((id) => {
        const recipe = getRecipe(id as RecipeId)!;
        return { id, nameJa: recipe.nameJa, noteJa: stageMenuHeading(chapterOf(id)), icon: <PizzaThumbnail recipe={recipe} /> };
      })}
      sorts={[
        { id: "made", labelJa: "よく作った順", orderedIds: menuIdsByTimesMade(ids, dex) },
        { id: "stage", labelJa: "新しい段階から", orderedIds: [...ids].sort((a, b) => chapterOf(b) - chapterOf(a)) },
      ]}
      initialIds={view.needsSelection ? undefined : view.selectedIds}
      hintJa="はずしたピザの注文はお休みになるよ。あとからいつでも入れ替えられるよ"
      onConfirm={onConfirm}
      onClose={onClose}
      closeLabelJa={view.needsSelection ? "\u{1F3E0} ホーム" : "やめる"}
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
      titleJa="仕入れる材料を選ぼう"
      scaleLabelJa={view.scale.nameJa}
      unitJa="種"
      slots={view.slots}
      minSelected={0}
      items={ids.map((id) => {
        const ingredient = getIngredient(id)!;
        const uses = menuUseCount(id, menuIds);
        return {
          id,
          nameJa: ingredient.nameJa,
          noteJa: uses > 0 ? `メニュー${uses}品で使うよ` : undefined,
          icon: <IngredientGlyph ingredient={ingredient} />,
        };
      })}
      sorts={[{ id: "made", labelJa: "よく作った順", orderedIds: supplyIdsByTimesMade(ids, menuIds, dex) }]}
      initialIds={view.needsSelection ? undefined : view.selectedIds}
      hintJa="はずした材料も、残っている分は使えるよ"
      warningJa={(chosen) => {
        const missing = supplyWarningIngredientIds(chosen, ids, menuIds, inventory);
        if (missing.length === 0) return null;
        const names = missing.slice(0, 3).map((id) => getIngredient(id)?.nameJa ?? id);
        return `${names.join("・")}${missing.length > 3 ? ` ほか${missing.length - 3}種` : ""}がないと、作れないピザが出ちゃうよ`;
      }}
      onConfirm={onConfirm}
      onClose={onClose}
      closeLabelJa={view.needsSelection ? "\u{1F3E0} ホーム" : "やめる"}
    />
  );
}
