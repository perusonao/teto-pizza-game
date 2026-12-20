/** 起動スプラッシュを出しておく時間（ms）。Owner 指示 2026-12-20: 約 2 秒。 */
export const LAUNCH_SPLASH_DURATION_MS = 2000
/** フェードアウトの長さ（ms）。CSS の transition と揃える。 */
export const LAUNCH_SPLASH_FADE_MS = 180

/**
 * 自動操作（Playwright 等）では出さない: 全画面の覆いが 231 本の e2e のクリックを 2 秒止めるため。
 * 確認したいときは `?splash=on` で強制的に出せる。
 */
export function isLaunchSplashEnabled(nav: Pick<Navigator, 'webdriver'> | undefined, search: string): boolean {
  const flag = new URLSearchParams(search).get('splash')
  if (flag === 'on') return true
  if (flag === 'off') return false
  return !nav?.webdriver
}

