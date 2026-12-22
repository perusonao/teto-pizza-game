import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applyPreviewHvSeed } from './preview/hvSeeds'
import { activateCookPrepHv } from './preview/cookPrepHv'
import { activateCookSearHv } from './preview/cookSearHv'
import { hasFullGameAccess } from './state/purchase/entitlement'
import { installFullGameAccessResolver } from './state/purchase/fullGameAccess'
import { installNativeFeel } from './shared/nativeFeel'
import { LaunchSplashGate } from './components/LaunchSplash'
import { isLaunchSplashEnabled } from './components/launchSplashConfig'

// 本編購入 1.0 PR-2: ゲームが読む「本編を遊べるか」の判定を渡す（読むのは最初に要ったとき 1 回）。購入の機能フラグが OFF の
// 本番では判定が常に true なので、挙動は変わらない（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §4）。
installFullGameAccessResolver(() => hasFullGameAccess())

// DEV State Editor (Issue #403): a DEV / Preview only developer page, opened with `?dev=state`. Static
// env gate, so a production build drops this branch and the dynamically imported ./devtools
// chunk with it (src/devtools/devtoolsAccess.test.ts, src/preview/previewIsolation.gate.test.ts). No in-app link
// leads here. It replaces <App />, and merely opening it never writes the save (it also never seeds, below).
const devStateRequested =
  (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) &&
  new URLSearchParams(window.location.search).get('dev') === 'state'

// FINISH D2-2a (Issue #518): a DEV / Preview only bench for the post-bake layer, opened with `?dev=postlayer` (same static gate).
const postLayerBenchRequested =
  (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) &&
  new URLSearchParams(window.location.search).get('dev') === 'postlayer'

// A DEV State Editor / post-layer bench request never seeds: both are read-only on open, and a seed would reset / write the Preview save.
// Discovery Hint 5.0 H5-5: Preview builds only. `?hv=<scenario>` seeds the Preview save before the
// app loads it. `import.meta.env.VITE_PREVIEW_MODE` is set only by the Preview build pipeline and is
// replaced statically, so a production build drops this call and ./preview/hvSeeds.ts with it.
// Cooking Prep HV entry (`?cookPrepHv=1`): DEV / Preview only, same static gate; swaps in a disposable in-memory save, never touching the real one.
if ((import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) && !devStateRequested && !postLayerBenchRequested) {
  try {
    // The two HV entries are exclusive: the 炒める one wins when both are asked for.
    if (!activateCookPrepHv(window)) activateCookSearHv(window)
  } catch {
    // A failing entry must never stop the game from starting.
  }
}
// #1002 R-10: `?promotion=on` / `?promotionPreset=<id>` -- the rank-up promotion for this page load (DEV / Preview only, same static
// gate, so a production build drops ./preview/promotionPreview.ts). A preset replaces the Preview save (Preview build only).
if ((import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) && !devStateRequested && !postLayerBenchRequested) {
  try {
    const { activatePromotionPreview } = await import('./preview/promotionPreview')
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    activatePromotionPreview(window.location.search, window.localStorage, Boolean(import.meta.env.VITE_PREVIEW_MODE), navigation?.type)
  } catch {
    // A failing switch must never stop the game from starting.
  }
}
if (import.meta.env.VITE_PREVIEW_MODE && !devStateRequested && !postLayerBenchRequested) {
  try {
    applyPreviewHvSeed(window.location.search, window.localStorage)
  } catch {
    // A failing seed must never stop the game from starting.
  }
}

// Native app build only (`vite build --mode app`, M1 of #571): load the native save into memory BEFORE anything renders or
// reads the save, so no render, save or reset can run against an unhydrated store. `import.meta.env.MODE` is replaced
// statically, so the browser build drops this branch and the native storage code with it.
if (import.meta.env.MODE === 'app') {
  const { initNativeStorage } = await import('./state/nativeStorageBoot')
  await initNativeStorage()
}

// Issue #1301: no OS long-press menu / image drag on the app UI (form fields excluded; see src/shared/nativeFeel.ts).
installNativeFeel()

const root = createRoot(document.getElementById('root')!)

if (postLayerBenchRequested) {
  void import('./dev/PostLayerBench').then(({ PostLayerBench }) => {
    root.render(
      <StrictMode>
        <PostLayerBench />
      </StrictMode>,
    )
  })
} else if (devStateRequested) {
  void import('./devtools/StateEditorShell').then(({ StateEditorShell }) => {
    root.render(
      <StrictMode>
        <StateEditorShell />
      </StrictMode>,
    )
  })
} else {
  root.render(
    <StrictMode>
      {/* 起動スプラッシュ（約 2 秒・タップでスキップ）。App は下で普通に起動し、保存データには触れない。 */}
      <LaunchSplashGate enabled={isLaunchSplashEnabled(navigator, window.location.search)}>
        <App />
      </LaunchSplashGate>
    </StrictMode>,
  )
}
