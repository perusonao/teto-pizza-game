import { afterEach, describe, expect, it } from 'vitest'
import { installNativeFeel, isNativeMenuAllowed } from './nativeFeel'

describe('nativeFeel (Issue #1301)', () => {
  let off: (() => void) | null = null
  afterEach(() => {
    off?.()
    off = null
    document.body.innerHTML = ''
  })

  function fire(el: Element, type: string): boolean {
    const ev = new Event(type, { bubbles: true, cancelable: true })
    el.dispatchEvent(ev)
    return ev.defaultPrevented
  }

  it('prevents the context menu on plain UI but not on form fields', () => {
    document.body.innerHTML = '<div id="a"><span id="t">x</span></div><input id="i"><textarea id="ta"></textarea><p data-selectable><b id="s">y</b></p>'
    off = installNativeFeel(document)
    expect(fire(document.getElementById('t')!, 'contextmenu')).toBe(true)
    expect(fire(document.getElementById('i')!, 'contextmenu')).toBe(false)
    expect(fire(document.getElementById('ta')!, 'contextmenu')).toBe(false)
    expect(fire(document.getElementById('s')!, 'contextmenu')).toBe(false)
  })

  it('prevents dragging images / links / svg but not text selection drags in inputs', () => {
    document.body.innerHTML = '<img id="im" src="x.png"><a id="l" href="#">l</a><svg><circle id="c"/></svg><input id="i"><div id="d">d</div>'
    off = installNativeFeel(document)
    expect(fire(document.getElementById('im')!, 'dragstart')).toBe(true)
    expect(fire(document.getElementById('l')!, 'dragstart')).toBe(true)
    expect(fire(document.getElementById('c')!, 'dragstart')).toBe(true)
    expect(fire(document.getElementById('i')!, 'dragstart')).toBe(false)
    expect(fire(document.getElementById('d')!, 'dragstart')).toBe(false)
  })

  it('prevents dragging when dragstart targets a Text node inside a link', () => {
    document.body.innerHTML = '<a id="l" href="#">link text</a><div id="d">plain text</div>'
    off = installNativeFeel(document)
    const linkText = document.getElementById('l')!.firstChild!
    const plainText = document.getElementById('d')!.firstChild!

    const linkEvent = new Event('dragstart', { bubbles: true, cancelable: true })
    linkText.dispatchEvent(linkEvent)
    expect(linkEvent.defaultPrevented).toBe(true)

    const plainEvent = new Event('dragstart', { bubbles: true, cancelable: true })
    plainText.dispatchEvent(plainEvent)
    expect(plainEvent.defaultPrevented).toBe(false)
  })

  it('stops guarding after the returned disposer runs', () => {
    document.body.innerHTML = '<div id="d"></div>'
    installNativeFeel(document)()
    expect(fire(document.getElementById('d')!, 'contextmenu')).toBe(false)
  })

  it('isNativeMenuAllowed handles null / non-element targets', () => {
    expect(isNativeMenuAllowed(null)).toBe(false)
    expect(isNativeMenuAllowed(document)).toBe(false)
  })
})
