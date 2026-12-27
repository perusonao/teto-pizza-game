import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LaunchSplash, LaunchSplashGate } from './LaunchSplash'
import { LAUNCH_SPLASH_DURATION_MS, LAUNCH_SPLASH_FADE_MS, isLaunchSplashEnabled } from './launchSplashConfig'

describe('LaunchSplash', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  const mount = (enabled = true) =>
    render(
      <LaunchSplashGate enabled={enabled}>
        <div data-testid="app">app</div>
      </LaunchSplashGate>,
    )

  it('is about 2 seconds', () => {
    expect(LAUNCH_SPLASH_DURATION_MS).toBe(2000)
  })

  it('covers the app, which stays mounted underneath, and leaves after the duration', () => {
    mount()
    expect(screen.getByTestId('launch-splash')).toBeInTheDocument()
    expect(screen.getByTestId('app')).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_DURATION_MS - 1))
    expect(screen.getByTestId('launch-splash')).toHaveAttribute('data-leaving', 'false')
    act(() => void vi.advanceTimersByTime(1))
    expect(screen.getByTestId('launch-splash')).toHaveAttribute('data-leaving', 'true')
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_FADE_MS))
    expect(screen.queryByTestId('launch-splash')).toBeNull()
    expect(screen.getByTestId('app')).toBeInTheDocument()
  })

  it('a tap skips it straight away', () => {
    mount()
    fireEvent.click(screen.getByTestId('launch-splash'))
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_FADE_MS))
    expect(screen.queryByTestId('launch-splash')).toBeNull()
  })

  it('a second tap and the timer after a tap do nothing more', () => {
    mount()
    const splash = screen.getByTestId('launch-splash')
    fireEvent.click(splash)
    fireEvent.click(splash)
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_DURATION_MS * 2))
    expect(screen.queryByTestId('launch-splash')).toBeNull()
    expect(screen.getByTestId('app')).toBeInTheDocument()
  })

  it.each(['Enter', ' ', 'Escape'])('a key press (%j) skips it and does not reach the app underneath', (key) => {
    mount()
    const delivered = fireEvent.keyDown(window, { key })
    expect(delivered).toBe(false) // preventDefault 済み
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_FADE_MS))
    expect(screen.queryByTestId('launch-splash')).toBeNull()
  })

  it('leaves Tab and browser shortcuts alone, and stops listening once gone', () => {
    mount()
    expect(fireEvent.keyDown(window, { key: 'Tab' })).toBe(true)
    expect(fireEvent.keyDown(window, { key: 'r', metaKey: true })).toBe(true)
    expect(screen.getByTestId('launch-splash')).toHaveAttribute('data-leaving', 'false')
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_DURATION_MS + LAUNCH_SPLASH_FADE_MS))
    expect(fireEvent.keyDown(window, { key: 'Enter' })).toBe(true)
  })

  it('renders nothing extra when disabled', () => {
    mount(false)
    expect(screen.queryByTestId('launch-splash')).toBeNull()
    expect(screen.getByTestId('app')).toBeInTheDocument()
  })

  it('never touches storage', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem')
    const remove = vi.spyOn(Storage.prototype, 'removeItem')
    const get = vi.spyOn(Storage.prototype, 'getItem')
    mount()
    fireEvent.click(screen.getByTestId('launch-splash'))
    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_DURATION_MS))
    expect(set).not.toHaveBeenCalled()
    expect(remove).not.toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
  })

  it('does not reset the auto-dismiss timer when onDone reference changes during wait', () => {
    const firstDone = vi.fn()
    const secondDone = vi.fn()
    const { rerender } = render(<LaunchSplash onDone={firstDone} />)

    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_DURATION_MS / 2))
    rerender(<LaunchSplash onDone={secondDone} />)

    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_DURATION_MS / 2 + LAUNCH_SPLASH_FADE_MS))
    expect(firstDone).not.toHaveBeenCalled()
    expect(secondDone).toHaveBeenCalledTimes(1)
  })

  it('does not cancel the fade-out timer when onDone reference changes after dismiss starts', () => {
    const firstDone = vi.fn()
    const secondDone = vi.fn()
    const { rerender } = render(<LaunchSplash onDone={firstDone} />)

    fireEvent.click(screen.getByTestId('launch-splash'))
    expect(screen.getByTestId('launch-splash')).toHaveAttribute('data-leaving', 'true')

    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_FADE_MS / 2))
    rerender(<LaunchSplash onDone={secondDone} />)

    act(() => void vi.advanceTimersByTime(LAUNCH_SPLASH_FADE_MS / 2))
    expect(firstDone).not.toHaveBeenCalled()
    expect(secondDone).toHaveBeenCalledTimes(1)
  })
})

describe('isLaunchSplashEnabled', () => {
  it('is on for a normal browser and off under automation', () => {
    expect(isLaunchSplashEnabled({ webdriver: false }, '')).toBe(true)
    expect(isLaunchSplashEnabled({ webdriver: true }, '')).toBe(false)
    expect(isLaunchSplashEnabled(undefined, '')).toBe(true)
  })
  it('?splash=on / off overrides', () => {
    expect(isLaunchSplashEnabled({ webdriver: true }, '?splash=on')).toBe(true)
    expect(isLaunchSplashEnabled({ webdriver: false }, '?splash=off')).toBe(false)
  })
})
