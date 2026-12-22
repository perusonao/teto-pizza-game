import { t } from "../i18n";
import { UiIcon } from "../components/UiIcon";
import type { HomeTab } from "../state/appNavigation";

/** Every footer tab: the four tab screens plus the Dex (overlay) and the regulars book. */
export type HomeTabBarTab = HomeTab | "DEX" | "REGULARS";

interface HomeTabBarProps {
  activeTab: HomeTabBarTab;
  onHome: () => void;
  onOpenShop: () => void;
  onOpenDex: () => void;
  onOpenRegularsBook?: () => void;
  onOpenSettings: () => void;
  lowStock?: boolean;
}

export function HomeTabBar({ activeTab, onHome, onOpenShop, onOpenDex, onOpenRegularsBook, onOpenSettings, lowStock }: HomeTabBarProps) {
  const tabs = [
    { id: "HOME", icon: "home", label: t("home.tabBar.home"), open: onHome },
    { id: "SHOP", icon: "bag", label: t("home.tabBar.market"), open: onOpenShop },
    { id: "DEX", icon: "book", label: t("home.tabBar.dex"), open: onOpenDex },
    { id: "REGULARS", icon: "regulars", label: t("home.regulars.label"), open: onOpenRegularsBook },
    { id: "SETTINGS", icon: "gear", label: t("home.tabBar.settings"), open: onOpenSettings },
  ] as const;
  return (
    <nav className="home-tab-bar" aria-label={t("home.tabBar.aria")} data-testid="home-tab-bar" data-active-tab={activeTab}>
      {tabs.map(({ id, icon, label, open }) => open && (
        <button
          key={id}
          type="button"
          className={`home-tab-bar__tab${activeTab === id ? " home-tab-bar__tab--current" : ""}`}
          aria-current={activeTab === id ? "page" : undefined}
          aria-description={id === "SHOP" && lowStock ? t("home.tabBar.lowStock") : undefined}
          data-testid={id === "SHOP" ? "home-action-shop" : id === "REGULARS" ? "home-open-regulars-book" : undefined}
          onClick={open}
        >
          <span className="home-tab-bar__icon" aria-hidden="true">
            <UiIcon name={icon} size="button" />
            {id === "SHOP" && lowStock && <span className="home-tab-bar__dot" data-testid="market-low-stock" />}
          </span>
          <span className="home-tab-bar__label">{label}</span>
        </button>
      ))}
    </nav>
  );
}
