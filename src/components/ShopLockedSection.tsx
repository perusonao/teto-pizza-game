import { UiIcon } from "./UiIcon";
import { t } from "../i18n";

/** #970: only the aggregate count crosses the Shop's anonymity boundary. */
export function ShopLockedSection({ count }: { count: number }) {
  if (!Number.isInteger(count) || count <= 0) return null;
  return (
    <section className="shop-locked" data-shop-locked-section="true" aria-label={t("commonUi.shopLocked.title")}>
      <h3 className="shop-locked__title">
        <UiIcon name="lock" size="status" /> {t("commonUi.shopLocked.summary", { count })}
      </h3>
    </section>
  );
}
