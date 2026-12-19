// Issue #1301: suppress the OS long-press menu and native image drag on the app UI (iOS WKWebView / Safari
// show a copy / look-up / link-preview bubble on touch-and-hold). The CSS half lives in src/index.css.
// Editable fields and `[data-selectable]` regions are left alone so typing and copy/paste keep working.

const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-selectable], .dse'

/** True when the event target is somewhere the native menu / selection must keep working. */
export function isNativeMenuAllowed(target: EventTarget | null): boolean {
  const el = target instanceof Element ? target : target instanceof Node ? target.parentElement : null
  return el ? el.closest(EDITABLE_SELECTOR) !== null : false
}

/** Registers the two document-level guards; returns a function that removes them. */
export function installNativeFeel(doc: Document = document): () => void {
  const onContextMenu = (e: Event) => {
    if (!isNativeMenuAllowed(e.target)) e.preventDefault()
  }
  const onDragStart = (e: Event) => {
    if (isNativeMenuAllowed(e.target)) return
    const el = e.target
    if (el instanceof Element && el.closest('img, svg, canvas, a')) e.preventDefault()
  }
  doc.addEventListener('contextmenu', onContextMenu)
  doc.addEventListener('dragstart', onDragStart)
  return () => {
    doc.removeEventListener('contextmenu', onContextMenu)
    doc.removeEventListener('dragstart', onDragStart)
  }
}
