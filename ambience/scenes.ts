import type {Kind} from './kind'

/** Canvas scene layers, ported from the approved prototype (proto/fx.js in commit 6127f54) with the same numbers. */
export type SceneLayerConfig =
  | {type: 'rain'; count: number; speed: number; wind: number; len: number; alpha: number}
  | {type: 'cloud'; count: number; band: number; speed: number; color: string; alpha: number}
  | {type: 'sun'}
  | {type: 'night'}
  | {type: 'lightning'}

export type Env = {w(): number; h(): number; surfaces(): DOMRect[]; flash(): void; thunder(delay: number): void}
export type Layer = {draw(ctx: CanvasRenderingContext2D, dt: number, alpha: number): void}

const cloud = (count: number, band: number, speed: number, color: string, alpha: number): SceneLayerConfig => ({type: 'cloud', count, band, speed, color, alpha})
const rain = (count: number, speed: number, wind: number, len: number, alpha: number): SceneLayerConfig => ({type: 'rain', count, speed, wind, len, alpha})

const SCENES: Record<Kind, SceneLayerConfig[]> = {
  sunny: [{type: 'sun'}, cloud(3, 0.25, 1, '255,255,255', 0.06)],
  cloudy: [cloud(14, 0.5, 1.2, '200,212,228', 0.12)],
  drizzle: [cloud(10, 0.4, 1, '150,165,185', 0.1), rain(260, 520, 40, 9, 0.6)],
  rain: [cloud(10, 0.4, 1.4, '120,135,160', 0.12), rain(420, 900, 90, 18, 0.9)],
  heavy: [cloud(12, 0.4, 2, '90,105,130', 0.16), rain(850, 1250, 180, 26, 1)],
  storm: [cloud(14, 0.45, 3, '70,70,110', 0.2), rain(950, 1400, 320, 30, 1), {type: 'lightning'}],
  fog: [cloud(22, 1.1, 0.7, '200,210,220', 0.13)],
  night: [{type: 'night'}],
  cloudynight: [{type: 'night'}, cloud(12, 0.5, 1, '60,70,110', 0.25)],
}

/** Layers for a kind; phones (<= 780 px) get half the particles. */
export function sceneConfig(kind: Kind, opts: {mobile: boolean}): SceneLayerConfig[] {
  return SCENES[kind].map(l => ('count' in l && opts.mobile ? {...l, count: Math.round(l.count / 2)} : l))
}

/** Seconds until the next lightning strike: 6–14 s. */
export const nextFlashDelay = (rand = Math.random) => 6 + rand() * 8
/** Seconds until the first strike of a storm: 3–7 s. */
export const firstFlashDelay = (rand = Math.random) => 3 + rand() * 4

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export function createLayer(cfg: SceneLayerConfig, env: Env): Layer {
  switch (cfg.type) {
    case 'rain': return rainLayer(cfg, env)
    case 'cloud': return cloudLayer(cfg, env)
    case 'sun': return sunLayer(env)
    case 'night': return nightLayer(env)
    case 'lightning': return lightningLayer(env)
  }
}

type Drop = {x: number; y: number; z: number; vx: number; vy: number; len: number; floor: number}

function rainLayer(o: Extract<SceneLayerConfig, {type: 'rain'}>, env: Env): Layer {
  const drops: Drop[] = [], splashes: {x: number; y: number; vx: number; vy: number; life: number}[] = []
  const spawn = (init: boolean) => {
    const W = env.w(), H = env.h(), z = Math.random() // depth: 0 far .. 1 near
    const x = rnd(-100, W + 100), y = init ? rnd(-H, H) : rnd(-200, -20)
    const vx = o.wind * (0.6 + z), vy = o.speed * (0.55 + z * 0.8)
    const landX = x + vx * ((H - y) / vy)
    let floor = H + 20
    if (z > 0.35) for (const r of env.surfaces()) if (landX > r.left && landX < r.right && r.top > y && r.top < floor && Math.random() < 0.7) floor = r.top
    drops.push({x, y, z, vx, vy, len: o.len * (0.5 + z), floor})
  }
  for (let i = 0; i < o.count; i++) spawn(true)
  return {
    draw(ctx, dt, a) {
      ctx.lineCap = 'round'
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        d.x += d.vx * dt; d.y += d.vy * dt
        if (d.y >= d.floor) {
          if (d.z > 0.4) for (let k = 0; k < 3; k++) splashes.push({x: d.x, y: d.floor, vx: rnd(-60, 60), vy: rnd(-140, -50), life: 0.35})
          drops.splice(i, 1); spawn(false); continue
        }
        ctx.strokeStyle = `rgba(200,220,255,${(0.12 + d.z * 0.38) * a * o.alpha})`
        ctx.lineWidth = 0.6 + d.z * 1.1
        const k = d.len / Math.hypot(d.vx, d.vy)
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.vx * k, d.y - d.vy * k); ctx.stroke()
      }
      ctx.fillStyle = `rgba(210,230,255,${0.5 * a})`
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i]
        s.life -= dt
        if (s.life <= 0) { splashes.splice(i, 1); continue }
        s.vy += 600 * dt; s.x += s.vx * dt; s.y += s.vy * dt
        ctx.fillRect(s.x, s.y, 1.6, 1.6)
      }
    },
  }
}

function sunLayer(env: Env): Layer {
  const motes = Array.from({length: 70}, () => ({x: rnd(0, env.w()), y: rnd(0, env.h()), r: rnd(0.8, 2.6), s: rnd(6, 20), p: rnd(0, 6)}))
  let t = 0
  return {
    draw(ctx, dt, a) {
      t += dt
      const W = env.w(), H = env.h(), sx = W * 0.9, sy = -H * 0.08
      ctx.save(); ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 9; i++) { // slowly turning god rays
        const ang = Math.PI * 0.55 + i * 0.13 + Math.sin(t * 0.15 + i) * 0.03
        const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * H * 1.4, sy + Math.sin(ang) * H * 1.4)
        const al = (0.05 + 0.035 * Math.sin(t * 0.4 + i * 1.7)) * a
        g.addColorStop(0, `rgba(255,220,140,${al})`); g.addColorStop(1, 'rgba(255,220,140,0)')
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy)
        ctx.lineTo(sx + Math.cos(ang - 0.035) * H * 1.6, sy + Math.sin(ang - 0.035) * H * 1.6)
        ctx.lineTo(sx + Math.cos(ang + 0.035) * H * 1.6, sy + Math.sin(ang + 0.035) * H * 1.6); ctx.fill()
      }
      const pulse = 1 + Math.sin(t * 0.8) * 0.04 // sun bloom
      const b = ctx.createRadialGradient(sx, sy, 0, sx, sy, 420 * pulse)
      b.addColorStop(0, `rgba(255,245,200,${0.75 * a})`); b.addColorStop(0.25, `rgba(255,200,100,${0.25 * a})`); b.addColorStop(1, 'rgba(255,170,60,0)')
      ctx.fillStyle = b; ctx.fillRect(sx - 460, sy - 460, 920, 920)
      const w = ctx.createLinearGradient(W, 0, 0, H) // warm haze: hot afternoon
      w.addColorStop(0, `rgba(255,170,70,${(0.1 + 0.02 * Math.sin(t * 0.6)) * a})`); w.addColorStop(1, `rgba(255,120,40,${0.04 * a})`)
      ctx.fillStyle = w; ctx.fillRect(0, 0, W, H)
      for (const m of motes) { // dust floating in the light
        m.y -= m.s * dt * 0.4; m.x += Math.sin(t * 0.5 + m.p) * 0.2
        if (m.y < -5) { m.y = H + 5; m.x = rnd(0, W) }
        ctx.fillStyle = `rgba(255,225,160,${(0.25 + 0.25 * Math.sin(t * 2 + m.p)) * a})`
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.fill()
      }
      ctx.restore()
    },
  }
}

function cloudLayer(o: Extract<SceneLayerConfig, {type: 'cloud'}>, env: Env): Layer {
  const puffs = Array.from({length: o.count}, () => ({x: rnd(-300, env.w() + 300), y: rnd(-80, env.h() * o.band), r: rnd(140, 320), s: rnd(6, 18) * o.speed, o: rnd(0.4, 1)}))
  return {
    draw(ctx, dt, a) {
      for (const p of puffs) {
        p.x += p.s * dt
        if (p.x - p.r > env.w()) { p.x = -p.r; p.y = rnd(-80, env.h() * o.band) }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
        g.addColorStop(0, `rgba(${o.color},${o.alpha * p.o * a})`); g.addColorStop(1, `rgba(${o.color},0)`)
        ctx.fillStyle = g; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
      }
    },
  }
}

function nightLayer(env: Env): Layer {
  const W = env.w(), H = env.h()
  const stars = Array.from({length: 160}, () => ({x: rnd(0, W), y: rnd(0, H * 0.75), r: rnd(0.4, 1.5), p: rnd(0, 6), s: rnd(0.5, 2)}))
  const flies = Array.from({length: 14}, () => ({x: rnd(0, W), y: rnd(H * 0.55, H), p: rnd(0, 6)}))
  let t = 0, next = rnd(4, 9), shoot: {x: number; y: number; l: number} | null = null
  return {
    draw(ctx, dt, a) {
      t += dt; next -= dt
      for (const s of stars) { ctx.fillStyle = `rgba(230,235,255,${(0.35 + 0.45 * Math.sin(t * s.s + s.p)) * a})`; ctx.fillRect(s.x, s.y, s.r, s.r) }
      if (next < 0 && !shoot) { shoot = {x: rnd(env.w() * 0.2, env.w()), y: rnd(0, env.h() * 0.3), l: 0}; next = rnd(6, 14) }
      if (shoot) { // shooting star
        shoot.l += dt
        const k = shoot.l / 0.9, x = shoot.x - k * 380, y = shoot.y + k * 160
        const g = ctx.createLinearGradient(x, y, x + 120, y - 50)
        g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y - 50); ctx.stroke()
        if (k > 1) shoot = null
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'
      for (const f of flies) { // fireflies
        f.x += Math.sin(t * 0.7 + f.p) * 0.5; f.y += Math.cos(t * 0.5 + f.p * 2) * 0.3
        const al = Math.max(0, Math.sin(t * 1.3 + f.p)) * 0.8 * a
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10)
        g.addColorStop(0, `rgba(200,255,140,${al})`); g.addColorStop(1, 'rgba(200,255,140,0)')
        ctx.fillStyle = g; ctx.fillRect(f.x - 10, f.y - 10, 20, 20)
      }
      ctx.restore()
    },
  }
}

function lightningLayer(env: Env): Layer {
  let next = firstFlashDelay(), bolt: {pts: [number, number][]; life: number} | null = null
  return {
    draw(ctx, dt, a) {
      next -= dt
      if (next < 0 && a > 0.5) {
        next = nextFlashDelay()
        const W = env.w(), H = env.h(), pts: [number, number][] = [[rnd(W * 0.15, W * 0.85), 0]]
        const end = H * rnd(0.45, 0.7)
        while (pts[pts.length - 1][1] < end) { const [x, y] = pts[pts.length - 1]; pts.push([x + rnd(-45, 45), y + rnd(20, 55)]) }
        bolt = {pts, life: 0.35}
        env.flash()
        env.thunder(rnd(0.6, 1.8))
      }
      if (!bolt) return
      bolt.life -= dt
      if (bolt.life <= 0) { bolt = null; return }
      ctx.save(); ctx.shadowColor = '#bcd0ff'; ctx.shadowBlur = 18
      ctx.strokeStyle = `rgba(235,240,255,${bolt.life * 2.6})`; ctx.lineWidth = 2.2
      ctx.beginPath(); bolt.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore()
    },
  }
}
