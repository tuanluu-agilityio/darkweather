import {useEffect, useRef, useState} from 'react'
import type {Kind} from './kind'
import {createLayer, sceneConfig, type Env, type Layer} from './scenes'
import './ambience.css'

const BG: Record<Kind, string> = {sunny: 'sunny', cloudy: 'cloudy', drizzle: 'rain', rain: 'rain', heavy: 'rain', storm: 'storm', fog: 'fog', night: 'night', cloudynight: 'night'}
const TINTS = ['sunny', 'cloudy', 'rain', 'storm', 'fog', 'night']
const FADE_S = 1.8

type Live = {parts: Layer[]; a: number; target: number}

function useReducedMotion() {
  const [reduce, set] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)'), on = () => set(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduce
}

/** Full-page weather: tint layers behind the page, a canvas and a lightning flash above it. */
export function Ambience({kind, onThunder}: {kind: Kind | null; onThunder: (delay: number) => void}) {
  const canvas = useRef<HTMLCanvasElement>(null), flash = useRef<HTMLDivElement>(null)
  const layers = useRef<Live[]>([]), thunder = useRef(onThunder)
  thunder.current = onThunder
  const reduce = useReducedMotion()
  const env = useRef<Env & {rects: DOMRect[]}>(null)

  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext('2d')!
    const e: Env & {rects: DOMRect[]} = env.current = {
      rects: [] as DOMRect[],
      w: () => innerWidth, h: () => innerHeight, surfaces: () => e.rects,
      flash: () => flash.current?.animate([{opacity: 0}, {opacity: 0.55}, {opacity: 0.1}, {opacity: 0.4}, {opacity: 0}], {duration: 650}),
      thunder: (d: number) => thunder.current(d),
    }
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr)
      cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px' // 100vh != innerHeight on mobile
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const scan = () => { e.rects = [...document.querySelectorAll('.card,.panel,.week>div')].map(x => x.getBoundingClientRect()).filter(r => r.top > 60 && r.top < innerHeight) }
    resize(); scan()
    addEventListener('resize', resize); addEventListener('scroll', scan, {passive: true})
    const timer = setInterval(scan, 700)
    let raf = 0, last = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (document.hidden) return
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      for (const l of layers.current) {
        l.a += Math.sign(l.target - l.a) * Math.min(Math.abs(l.target - l.a), dt / FADE_S)
        for (const p of l.parts) p.draw(ctx, dt, l.a)
      }
      layers.current = layers.current.filter(l => l.target > 0 || l.a > 0.001)
    }
    raf = requestAnimationFrame(frame)
    if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, {__ambienceLayers: () => layers.current.length})
    return () => { cancelAnimationFrame(raf); clearInterval(timer); removeEventListener('resize', resize); removeEventListener('scroll', scan) }
  }, [])

  useEffect(() => {
    // keep at most the most visible fading layer plus the new one
    const fading = layers.current.sort((a, b) => b.a - a.a).slice(0, 1)
    for (const l of fading) l.target = 0
    layers.current = fading
    if (kind && !reduce && env.current) {
      const mobile = innerWidth <= 780
      layers.current.push({parts: sceneConfig(kind, {mobile}).map(c => createLayer(c, env.current!)), a: 0, target: 1})
    }
  }, [kind, reduce])

  return <>
    <div className="ambience-bg" aria-hidden>{TINTS.map(t => <div key={t} className={'bg-' + t + (kind && BG[kind] === t ? ' on' : '')}/>)}</div>
    <canvas ref={canvas} className="ambience-fx" aria-hidden/>
    <div ref={flash} className="ambience-flash" aria-hidden/>
  </>
}
