import {useEffect, useState} from 'react'
import type {AudioEngine} from './audio'

const PREF = 'ambience-sound'
const stored = () => { try { return localStorage.getItem(PREF) } catch { return null } }

/** Header button that turns the ambient sound on and off, and remembers the choice. */
export function SoundToggle({engine}: {engine: AudioEngine}) {
  const [on, set] = useState(false)
  const change = (v: boolean) => {
    engine.setEnabled(v); set(v)
    try { localStorage.setItem(PREF, v ? '1' : '0') } catch {}
  }
  useEffect(() => {
    // browsers unlock sound only inside a click, tap or key press: if it was on last time, start on the first one
    if (stored() !== '1') return
    const events = ['click', 'keydown'] as const
    const off = () => events.forEach(n => removeEventListener(n, once))
    const once = (e: Event) => {
      off()
      if ((e.target as Element | null)?.closest?.('#sound')) return // the button toggles by itself
      engine.setEnabled(true); set(true)
    }
    events.forEach(n => addEventListener(n, once))
    return off
  }, [engine])
  return <button id="sound" aria-pressed={on} title={on ? 'Tắt âm thanh' : 'Bật âm thanh'} onClick={() => change(!on)}>
    <span className="eq" aria-hidden><i/><i/><i/></span><span className="lbl">Âm thanh</span>
  </button>
}
