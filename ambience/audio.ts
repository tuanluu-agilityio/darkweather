import type {Kind} from './kind'
import {FILES, mixFor, type Track} from './mix'

type FileTrack = Exclude<Track, 'wind'>
const FADE_MS = 2000

/** Brown noise, which sounds like distant wind or rumble rather than hiss. */
function brownNoise(ac: AudioContext, seconds: number, gain: number) {
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate), d = buf.getChannelData(0)
  let b = 0
  for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * gain }
  return buf
}

/**
 * Ambient soundscape: CC0 loops plus synthesized wind and thunder.
 * Files load lazily (only when enabled, only the tracks the current kind needs).
 * Keeps playing when the tab is hidden, by design.
 */
export class AudioEngine {
  private on = false
  private kind: Kind | null = null
  private els: Partial<Record<FileTrack, HTMLAudioElement & {fade?: number}>> = {}
  private broken = new Set<FileTrack>()
  private ac?: AudioContext
  private master?: GainNode
  private windGain?: GainNode

  get enabled() { return this.on }

  setKind(kind: Kind | null) { this.kind = kind; this.apply() }

  setEnabled(on: boolean) {
    this.on = on
    if (on) { this.initContext(); this.ac?.resume().catch(() => {}) }
    this.apply()
  }

  /** A thunder rumble `delaySeconds` from now; silent when sound is off. */
  thunder(delaySeconds: number) {
    const ac = this.ac
    if (!this.on || !ac || !this.master) return
    const t = ac.currentTime + delaySeconds, len = 2.5 + Math.random() * 1.5
    const s = ac.createBufferSource(); s.buffer = brownNoise(ac, len, 6)
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160
    const g = ac.createGain()
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.4, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + len)
    s.connect(lp).connect(g).connect(this.master); s.start(t)
  }

  dispose() {
    for (const el of Object.values(this.els)) { el.pause(); el.removeAttribute('src'); el.load() }
    this.els = {}
    this.ac?.close().catch(() => {})
    this.ac = undefined
  }

  private initContext() {
    if (this.ac || typeof AudioContext === 'undefined') return
    const ac = new AudioContext(), master = ac.createGain()
    master.connect(ac.destination)
    const src = ac.createBufferSource(); src.buffer = brownNoise(ac, 3, 3.5); src.loop = true
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6
    const lfo = ac.createOscillator(), depth = ac.createGain()
    lfo.frequency.value = 0.08; depth.gain.value = 300; lfo.connect(depth).connect(bp.frequency); lfo.start()
    const windGain = ac.createGain(); windGain.gain.value = 0
    src.connect(bp).connect(windGain).connect(master); src.start()
    Object.assign(this, {ac, master, windGain})
  }

  private apply() {
    const mix = this.on && this.kind ? mixFor(this.kind) : {}
    for (const t of Object.keys(FILES) as FileTrack[]) {
      const v = mix[t] ?? 0
      if (v > 0 && !this.els[t] && !this.broken.has(t)) this.els[t] = this.load(t)
      const el = this.els[t]
      if (!el) continue
      if (v > 0 && el.paused) el.play().catch(() => {})
      this.fade(el, v)
    }
    if (this.ac && this.windGain) this.windGain.gain.setTargetAtTime((mix.wind ?? 0) * 0.6, this.ac.currentTime, 0.8)
  }

  private load(t: FileTrack) {
    const el = new Audio(FILES[t]) as HTMLAudioElement & {fade?: number}
    el.loop = true; el.volume = 0; el.dataset.track = t
    el.addEventListener('error', () => { this.broken.add(t); el.pause(); delete this.els[t] })
    return el
  }

  private fade(el: HTMLAudioElement & {fade?: number}, to: number) {
    clearInterval(el.fade)
    const from = el.volume, t0 = Date.now()
    el.fade = window.setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / FADE_MS)
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k))
      if (k >= 1) { clearInterval(el.fade); if (to === 0) el.pause() }
    }, 50)
  }

  /** Debug view for end-to-end checks: volume of each loaded track. */
  levels(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.els).map(([t, el]) => [t, el.paused ? 0 : el.volume]))
  }
}
