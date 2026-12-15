import { t } from "../i18n";
import { UiIcon } from "../components/UiIcon";
import type { HomeTab } from "../state/appNavigation";

/**
 * Phase 4 UI P5 (Q5(a), Owner 2026-12-01) + Issue #1038: bottom tab bar under the shop model --
 * ホーム／更新情報／市場／設定. Each tab switches to its own full screen (not a modal overlay) and
 * marks the active screen via `home-tab-bar__tab--current` + `aria-current="page"`.
 */
interface HomeTabBarProps {
  activeTab?: HomeTab;
  onHome: () => void;
  onOpenChangelog?: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
}

export function HomeTabBar({
  activeTab = "HOME",
  onHome,
  onOpenChangelog,
  onOpenShop,
  onOpenSettings,
}: HomeTabBarProps) {
  return (
    <nav className="home-tab-bar" aria-label={t("home.tabBar.aria")} data-testid="home-tab-bar" data-active-tab={activeTab}>
      <button
        type="button"
        className={`home-tab-bar__tab${activeTab === "HOME" ? " home-tab-bar__tab--current" : ""}`}
        aria-current={activeTab === "HOME" ? "page" : undefined}
        onClick={onHome}
      >
        <span className="home-tab-bar__icon" aria-hidden="true">
          <UiIcon name="home" size="button" />
        </span>
        <span className="home-tab-bar__label">{t("home.tabBar.home")}</span>
      </button>
      {onOpenChangelog && (
        <button
          type="button"
          className={`home-tab-bar__tab${activeTab === "CHANGELOG" ? " home-tab-bar__tab--current" : ""}`}
          aria-label={t("home.tabBar.changelogAria")}
          aria-current={activeTab === "CHANGELOG" ? "page" : undefined}
          onClick={onOpenChangelog}
        >
          <span className="home-tab-bar__icon" aria-hidden="true">
            <UiIcon name="bell" size="button" />
          </span>
          <span className="home-tab-bar__label" aria-hidden="true">
            {t("home.tabBar.changelog")}
          </span>
        </button>
      )}
      <button
        type="button"
        className={`home-tab-bar__tab${activeTab === "SHOP" ? " home-tab-bar__tab--current" : ""}`}
        aria-label={t("home.tabBar.market")}
        aria-current={activeTab === "SHOP" ? "page" : undefined}
        onClick={onOpenShop}
        data-testid="home-action-shop"
      >
        <span className="home-tab-bar__icon" aria-hidden="true">
          <UiIcon name="bag" size="button" />
        </span>
        <span className="home-tab-bar__label" aria-hidden="true">
          {t("home.tabBar.market")}
        </span>
      </button>
      <button
        type="button"
        className={`home-tab-bar__tab${activeTab === "SETTINGS" ? " home-tab-bar__tab--current" : ""}`}
        aria-label={t("home.tabBar.settings")}
        aria-current={activeTab === "SETTINGS" ? "page" : undefined}
        onClick={onOpenSettings}
      >
        <span className="home-tab-bar__icon" aria-hidden="true">
          <UiIcon name="gear" size="button" />
        </span>
        <span className="home-tab-bar__label" aria-hidden="true">
          {t("home.tabBar.settings")}
        </span>
      </button>
    </nav>
  );
}
