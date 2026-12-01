/**
 * Phase 4 UI P5 (Q5(a), Owner 2026-12-01): HOME's bottom tab bar under the shop model -- ホーム／通知／仕入れ／設定.
 * ホーム is where the player already is (marked current, tapping it scrolls HOME back to the top). 通知 is the changelog
 * (更新情報; no unread mark, Owner 確認事項 C). 仕入れ opens the same Shop as the 2x2 action (材料 is reached from inside it).
 * 設定 replaces the header's ⚙️ (Owner 確認事項 A). HOME only: no other screen renders it. Legacy HOME does not use it (Q12).
 */
interface HomeTabBarProps {
  onHome: () => void;
  onOpenChangelog?: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
}

export function HomeTabBar({ onHome, onOpenChangelog, onOpenShop, onOpenSettings }: HomeTabBarProps) {
  return (
    <nav className="home-tab-bar" aria-label="ホームのタブ" data-testid="home-tab-bar">
      <button type="button" className="home-tab-bar__tab home-tab-bar__tab--current" aria-current="page" onClick={onHome}>
        <span className="home-tab-bar__icon" aria-hidden="true">
          {"\u{1F3E0}"}
        </span>
        <span className="home-tab-bar__label">ホーム</span>
      </button>
      {onOpenChangelog && (
        <button type="button" className="home-tab-bar__tab" aria-label="通知（更新情報）" onClick={onOpenChangelog}>
          <span className="home-tab-bar__icon" aria-hidden="true">
            {"\u{1F514}"}
          </span>
          <span className="home-tab-bar__label" aria-hidden="true">
            通知
          </span>
        </button>
      )}
      <button type="button" className="home-tab-bar__tab" aria-label="仕入れ" onClick={onOpenShop}>
        <span className="home-tab-bar__icon" aria-hidden="true">
          {"\u{1F6CD}\u{FE0F}"}
        </span>
        <span className="home-tab-bar__label" aria-hidden="true">
          仕入れ
        </span>
      </button>
      <button type="button" className="home-tab-bar__tab" aria-label="設定" onClick={onOpenSettings}>
        <span className="home-tab-bar__icon" aria-hidden="true">
          {"\u{2699}\u{FE0F}"}
        </span>
        <span className="home-tab-bar__label" aria-hidden="true">
          設定
        </span>
      </button>
    </nav>
  );
}
