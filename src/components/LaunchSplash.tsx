import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import splashArt from '../assets/splash/launch-splash.webp'
import './LaunchSplash.css'
import { LAUNCH_SPLASH_DURATION_MS, LAUNCH_SPLASH_FADE_MS } from './launchSplashConfig'

interface LaunchSplashProps {
  durationMs?: number
  fadeMs?: number
  onDone: () => void
}

/**
 * 全画面のスプラッシュ。`durationMs` 経過、またはタップ / キー操作で閉じる。保存データにも
 * ゲーム進行にも触れない（見た目だけの覆い。下の App は普通に起動を続ける）。
 */
export function LaunchSplash({ durationMs = LAUNCH_SPLASH_DURATION_MS, fadeMs = LAUNCH_SPLASH_FADE_MS, onDone }: LaunchSplashProps) {
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false)
  const timers = useRef<number[]>([])
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  const dismiss = useCallback(() => {
    if (leavingRef.current) return
    leavingRef.current = true
    setLeaving(true)
    timers.current.push(window.setTimeout(() => onDoneRef.current(), fadeMs))
  }, [fadeMs])

  useEffect(() => {
    const pending = timers.current
    const auto = window.setTimeout(dismiss, durationMs)
    return () => {
      window.clearTimeout(auto)
      pending.forEach((t) => window.clearTimeout(t))
      pending.length = 0
      leavingRef.current = false
    }
  }, [dismiss, durationMs])

  // スプラッシュはフォーカスを持たないので window で受ける（#1221）。capture で受け、下の画面へは渡さない。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      dismiss()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [dismiss])

  return (
    <button
      type="button"
      className="launch-splash"
      data-testid="launch-splash"
      data-leaving={leaving ? 'true' : 'false'}
      aria-label="スキップ（タップ）"
      onClick={dismiss}
    >
      <img className="launch-splash__art" src={splashArt} alt="" draggable={false} />
    </button>
  )
}

/** アプリを下で起動したまま、その上にスプラッシュを重ねる。閉じたら何も残さない。 */
export function LaunchSplashGate({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [visible, setVisible] = useState(enabled)
  const hide = useCallback(() => setVisible(false), [])
  return (
    <>
      {children}
      {visible && <LaunchSplash onDone={hide} />}
    </>
  )
}
