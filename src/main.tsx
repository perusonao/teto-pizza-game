import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applyPreviewHvSeed } from './preview/hvSeeds'
import { activateCookPrepHv } from './preview/cookPrepHv'
import { activateCookSearHv } from './preview/cookSearHv'

// Discovery Progression Inspector: a DEV / Preview only, read-only developer screen, opened with
// `?inspector=discovery`. Both env checks are replaced statically by Vite, so a production build
// drops this branch and the dynamically imported ./dev chunk with it (src/dev/inspectorAccess.gate.test.ts).
// No in-app link leads here. It replaces <App />, so no player state is loaded or saved.
const inspectorRequested =
  (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) &&
  new URLSearchParams(window.location.search).get('inspector') === 'discovery'

// DEV State Editor (Issue #403): a DEV / Preview only developer page, opened with `?dev=state`. The same static
// env gate as the Inspector, so a production build drops this branch and the dynamically imported ./devtools
// chunk with it (src/devtools/devtoolsAccess.test.ts, src/preview/previewIsolation.gate.test.ts). No in-app link
// leads here. It replaces <App />, and merely opening it never writes the save (it also never seeds, below).
const devStateRequested =
  (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) &&
  new URLSearchParams(window.location.search).get('dev') === 'state'

// FINISH D2-2a (Issue #518): a DEV / Preview only bench for the post-bake layer, opened with `?dev=postlayer` (same static gate).
const postLayerBenchRequested =
  (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) &&
  new URLSearchParams(window.location.search).get('dev') === 'postlayer'

// Dough Lab (生地作りの見直し 試作, docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md §8): DEV / Preview only, opened with `?dev=dough` (same static gate).
// It replaces <App />, never loads or writes the save, and no in-game link leads here.
const doughLabRequested =
  (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) &&
  new URLSearchParams(window.location.search).get('dev') === 'dough'

// An Inspector / DEV State Editor / post-layer bench / Dough Lab request never seeds: both are read-only on open, and a seed would reset / write the Preview save.
// Discovery Hint 5.0 H5-5: Preview builds only. `?hv=<scenario>` seeds the Preview save before the
// app loads it. `import.meta.env.VITE_PREVIEW_MODE` is set only by the Preview build pipeline and is
// replaced statically, so a production build drops this call and ./preview/hvSeeds.ts with it.
// Cooking Prep HV entry (`?cookPrepHv=1`): DEV / Preview only, same static gate; swaps in a disposable in-memory save, never touching the real one.
if ((import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) && !inspectorRequested && !devStateRequested && !postLayerBenchRequested) {
  try {
    // The two HV entries are exclusive: the 炒める one wins when both are asked for. The Dough Lab takes neither.
    if (!doughLabRequested && !activateCookPrepHv(window)) activateCookSearHv(window)
  } catch {
    // A failing entry must never stop the game from starting.
  }
}
if (import.meta.env.VITE_PREVIEW_MODE && !inspectorRequested && !devStateRequested && !postLayerBenchRequested) {
  try {
    if (!doughLabRequested) applyPreviewHvSeed(window.location.search, window.localStorage)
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

const root = createRoot(document.getElementById('root')!)

if (inspectorRequested) {
  void import('./dev/DiscoveryProgressionInspector').then(({ DiscoveryProgressionInspector }) => {
    root.render(
      <StrictMode>
        <DiscoveryProgressionInspector />
      </StrictMode>,
    )
  })
} else if (postLayerBenchRequested) {
  void import('./dev/PostLayerBench').then(({ PostLayerBench }) => {
    root.render(
      <StrictMode>
        <PostLayerBench />
      </StrictMode>,
    )
  })
} else if (doughLabRequested) {
  void import('./dev/doughLab/DoughLab').then(({ DoughLab }) => {
    root.render(
      <StrictMode>
        <DoughLab />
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
      <App />
    </StrictMode>,
  )
}
