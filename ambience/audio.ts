import type {Kind} from './kind'
import {FILES, mixFor, type Track} from './mix'

type FileTrack = Exclude<Track, 'wind'>
type Loop = {el: HTMLAudioElement; gain: GainNode; stop?: number}
const FADE_S = 2
const GESTURES = ['click', 'keydown', 'touchend'] as const

/** Brown noise, which sounds like distant wind or rumble rather than hiss. */
function brownNoise(ac: AudioContext, seconds: number, gain: number) {
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate), d = buf.getChannelData(0)
  let b = 0
  for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * gain }
  return buf
}

/**
 * Ambient soundscape: CC0 loops plus synthesized wind and thunder.
 * Every loop is mixed through a Web Audio gain (iOS ignores HTMLMediaElement.volume).
 * Files load lazily (only when enabled, only the tracks the current kind needs).
 * Keeps playing when the tab is hidden, by design.
 */
export class AudioEngine {
  private on = false
  private kind: Kind | null = null
  private loops: Partial<Record<FileTrack, Loop>> = {}
  private broken = new Set<FileTrack>()
  private ac?: AudioContext
  private master?: GainNode
  private windGain?: GainNode
  private readonly unlock = () => { // retry on every gesture: mobile browsers only unlock audio inside one
    this.ac?.resume().catch(() => {})
    this.apply()
  }

  get enabled() { return this.on }

  setKind(kind: Kind | null) { this.kind = kind; this.apply() }

  setEnabled(on: boolean) {
    this.on = on
    for (const g of GESTURES) on ? addEventListener(g, this.unlock, true) : removeEventListener(g, this.unlock, true)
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
    this.setEnabled(false)
    for (const l of Object.values(this.loops)) { clearTimeout(l.stop); l.el.pause(); l.el.removeAttribute('src'); l.el.load() }
    this.loops = {}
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
    const ac = this.ac
    const mix = this.on && this.kind ? mixFor(this.kind) : {}
    if (!ac) return
    for (const t of Object.keys(FILES) as FileTrack[]) {
      const v = mix[t] ?? 0
      if (v > 0 && !this.loops[t] && !this.broken.has(t)) this.loops[t] = this.load(ac, t)
      const l = this.loops[t]
      if (!l) continue
      clearTimeout(l.stop)
      l.gain.gain.setTargetAtTime(v, ac.currentTime, FADE_S / 3)
      if (v > 0) { if (l.el.paused) l.el.play().catch(() => {}) }
      else l.stop = window.setTimeout(() => l.el.pause(), FADE_S * 1000 + 200)
    }
    this.windGain?.gain.setTargetAtTime((mix.wind ?? 0) * 0.6, ac.currentTime, 0.8)
  }

  private load(ac: AudioContext, t: FileTrack): Loop {
    const el = new Audio(FILES[t])
    el.loop = true
    const gain = ac.createGain(); gain.gain.value = 0
    ac.createMediaElementSource(el).connect(gain).connect(this.master!)
    el.addEventListener('error', () => { this.broken.add(t); el.pause(); delete this.loops[t] })
    return {el, gain}
  }

  /** Debug view for end-to-end checks: mix level of each loaded track. */
  levels(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.loops).map(([t, l]) => [t, l.el.paused ? 0 : l.gain.gain.value]))
  }

  /** Debug view: gain and element volume per loaded track. */
  raw(): Record<string, {gain: number; el: number}> {
    return Object.fromEntries(Object.entries(this.loops).map(([t, l]) => [t, {gain: l.gain.gain.value, el: l.el.volume}]))
  }
}
