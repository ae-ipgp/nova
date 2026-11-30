import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { playSound } from '@/lib/sound'

/** Optional tones (off unless the user turned sound on): a tap on buttons and a soft chime when the page changes. */
export function SoundEffects() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    playSound('page')
  }, [pathname])
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.('button, [role="tab"], [role="switch"]')
      if (el && !el.hasAttribute('disabled')) playSound(el.getAttribute('role') === 'tab' ? 'tab' : 'click')
    }
    document.addEventListener('pointerdown', onDown, { passive: true })
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])
  return null
}
