// PROTOTYPE - throwaway. Reads the selected card from the real app and turns the whole page into its weather.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const KINDS = {
  sunny: 'Nắng', cloudy: 'Có mây', drizzle: 'Mưa phùn', rain: 'Mưa', heavy: 'Mưa to', storm: 'Dông', fog: 'Sương mù', night: 'Đêm quang', cloudynight: 'Đêm nhiều mây',
}
const BG = {sunny: 'sunny', cloudy: 'cloudy', drizzle: 'rain', rain: 'rain', heavy: 'rain', storm: 'storm', fog: 'fog', night: 'night', cloudynight: 'night'}

/* ---------- detect weather of the selected province from the real UI ---------- */
function detect(card = document.querySelector('.card[aria-pressed=true]')) {
  if (!card) return null
  const t = card.innerText, night = card.classList.contains('night')
  const name = card.querySelector('h3')?.innerText || ''
  let kind
  if (/Dông/.test(t)) kind = 'storm'
  else if (/Có mưa/.test(t)) kind = 'heavy'
  else if (/Mưa nhẹ/.test(t)) kind = 'rain'
  else if (/Mưa phùn/.test(t)) kind = 'drizzle'
  else if (/Sương mù/.test(t)) kind = 'fog'
  else if (/Nhiều mây|Có mây|Tuyết/.test(t)) kind = night ? 'cloudynight' : 'cloudy'
  else if (/Trời quang/.test(t)) kind = 'night'
  else if (/Trời nắng/.test(t)) kind = 'sunny'
  else return {name, kind: null}
  return {name, kind}
}

/* ---------- background tint layers ---------- */
const bg = document.getElementById('fx-bg')
for (const k of new Set(Object.values(BG))) bg.insertAdjacentHTML('beforeend', `<div class="bg-${k}" data-k="${k}"></div>`)
const flash = Object.assign(document.createElement('div'), {id: 'fx-flash'})
document.body.append(flash)

/* ---------- canvas particle scenes ---------- */
const cv = document.getElementById('fx'), ctx = cv.getContext('2d')
let W = 0, H = 0, dpr = 1
function resize() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
addEventListener('resize', resize); resize()
const rnd = (a, b) => a + Math.random() * (b - a)

// surfaces rain can hit: top edges of cards and panels on screen
let surfaces = []
function scanSurfaces() {
  surfaces = [...document.querySelectorAll('.card,.panel,.week>div')].map(e => e.getBoundingClientRect()).filter(r => r.top > 60 && r.top < H)
}
setInterval(scanSurfaces, 700); addEventListener('scroll', scanSurfaces, {passive: true})

function rainScene(opt) {
  const drops = [], splashes = []
  const spawn = (init) => {
    const z = Math.random() // depth: 0 far .. 1 near
    const x = rnd(-100, W + 100), y = init ? rnd(-H, H) : rnd(-200, -20)
    let floor = H + 20
    const vx = opt.wind * (0.6 + z), vy = opt.speed * (0.55 + z * 0.8)
    const landX = x + vx * ((H - y) / vy)
    if (z > 0.35) for (const r of surfaces) if (landX > r.left && landX < r.right && r.top > y && r.top < floor && Math.random() < 0.7) floor = r.top
    drops.push({x, y, z, vx, vy, len: opt.len * (0.5 + z), floor})
  }
  for (let i = 0; i < opt.count; i++) spawn(true)
  return {
    draw(dt, a) {
      ctx.lineCap = 'round'
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        d.x += d.vx * dt; d.y += d.vy * dt
        if (d.y >= d.floor) {
          if (d.z > 0.4) for (let k = 0; k < 3; k++) splashes.push({x: d.x, y: d.floor, vx: rnd(-60, 60), vy: rnd(-140, -50), life: 0.35})
          drops.splice(i, 1); spawn(false); continue
        }
        ctx.strokeStyle = `rgba(200,220,255,${(0.12 + d.z * 0.38) * a * opt.alpha})`
        ctx.lineWidth = 0.6 + d.z * 1.1
        const k = d.len / Math.hypot(d.vx, d.vy)
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.vx * k, d.y - d.vy * k); ctx.stroke()
      }
      ctx.fillStyle = `rgba(210,230,255,${0.5 * a})`
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i]; s.life -= dt; if (s.life <= 0) { splashes.splice(i, 1); continue }
        s.vy += 600 * dt; s.x += s.vx * dt; s.y += s.vy * dt
        ctx.fillRect(s.x, s.y, 1.6, 1.6)
      }
    },
  }
}

function sunScene() {
  const motes = Array.from({length: 70}, () => ({x: rnd(0, W), y: rnd(0, H), r: rnd(0.8, 2.6), s: rnd(6, 20), p: rnd(0, 6)}))
  let t = 0
  return {
    draw(dt, a) {
      t += dt
      const sx = W * 0.9, sy = -H * 0.08
      ctx.save(); ctx.globalCompositeOperation = 'lighter'
      // slowly turning god rays
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI * 0.55 + i * 0.13 + Math.sin(t * 0.15 + i) * 0.03
        const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * H * 1.4, sy + Math.sin(ang) * H * 1.4)
        const al = (0.05 + 0.035 * Math.sin(t * 0.4 + i * 1.7)) * a
        g.addColorStop(0, `rgba(255,220,140,${al})`); g.addColorStop(1, 'rgba(255,220,140,0)')
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy)
        ctx.lineTo(sx + Math.cos(ang - 0.035) * H * 1.6, sy + Math.sin(ang - 0.035) * H * 1.6)
        ctx.lineTo(sx + Math.cos(ang + 0.035) * H * 1.6, sy + Math.sin(ang + 0.035) * H * 1.6); ctx.fill()
      }
      // sun disc + bloom
      const pulse = 1 + Math.sin(t * 0.8) * 0.04
      const b = ctx.createRadialGradient(sx, sy, 0, sx, sy, 420 * pulse)
      b.addColorStop(0, `rgba(255,245,200,${0.75 * a})`); b.addColorStop(0.25, `rgba(255,200,100,${0.25 * a})`); b.addColorStop(1, 'rgba(255,170,60,0)')
      ctx.fillStyle = b; ctx.fillRect(sx - 460, sy - 460, 920, 920)
      // warm haze over the whole page: hot afternoon feel
      const w = ctx.createLinearGradient(W, 0, 0, H)
      w.addColorStop(0, `rgba(255,170,70,${(0.1 + 0.02 * Math.sin(t * 0.6)) * a})`); w.addColorStop(1, `rgba(255,120,40,${0.04 * a})`)
      ctx.fillStyle = w; ctx.fillRect(0, 0, W, H)
      // floating dust in the light
      for (const m of motes) {
        m.y -= m.s * dt * 0.4; m.x += Math.sin(t * 0.5 + m.p) * 0.2
        if (m.y < -5) { m.y = H + 5; m.x = rnd(0, W) }
        ctx.fillStyle = `rgba(255,225,160,${(0.25 + 0.25 * Math.sin(t * 2 + m.p)) * a})`
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 7); ctx.fill()
      }
      ctx.restore()
    },
  }
}

function cloudScene(opt) {
  const puffs = Array.from({length: opt.count}, () => ({x: rnd(-300, W + 300), y: rnd(-80, H * opt.band), r: rnd(140, 320), s: rnd(6, 18) * opt.speed, o: rnd(0.4, 1)}))
  return {
    draw(dt, a) {
      for (const p of puffs) {
        p.x += p.s * dt; if (p.x - p.r > W) { p.x = -p.r; p.y = rnd(-80, H * opt.band) }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
        g.addColorStop(0, `rgba(${opt.color},${opt.alpha * p.o * a})`); g.addColorStop(1, `rgba(${opt.color},0)`)
        ctx.fillStyle = g; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
      }
    },
  }
}

function nightScene() {
  const stars = Array.from({length: 160}, () => ({x: rnd(0, W), y: rnd(0, H * 0.75), r: rnd(0.4, 1.5), p: rnd(0, 6), s: rnd(0.5, 2)}))
  const flies = Array.from({length: 14}, () => ({x: rnd(0, W), y: rnd(H * 0.55, H), p: rnd(0, 6)}))
  let t = 0, shoot = null, next = rnd(4, 9)
  return {
    draw(dt, a) {
      t += dt; next -= dt
      for (const s of stars) { ctx.fillStyle = `rgba(230,235,255,${(0.35 + 0.45 * Math.sin(t * s.s + s.p)) * a})`; ctx.fillRect(s.x, s.y, s.r, s.r) }
      if (next < 0 && !shoot) { shoot = {x: rnd(W * 0.2, W), y: rnd(0, H * 0.3), l: 0}; next = rnd(6, 14) }
      if (shoot) {
        shoot.l += dt; const k = shoot.l / 0.9, x = shoot.x - k * 380, y = shoot.y + k * 160
        const g = ctx.createLinearGradient(x, y, x + 120, y - 50); g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y - 50); ctx.stroke()
        if (k > 1) shoot = null
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'
      for (const f of flies) {
        f.x += Math.sin(t * 0.7 + f.p) * 0.5; f.y += Math.cos(t * 0.5 + f.p * 2) * 0.3
        const al = Math.max(0, Math.sin(t * 1.3 + f.p)) * 0.8 * a
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10); g.addColorStop(0, `rgba(200,255,140,${al})`); g.addColorStop(1, 'rgba(200,255,140,0)')
        ctx.fillStyle = g; ctx.fillRect(f.x - 10, f.y - 10, 20, 20)
      }
      ctx.restore()
    },
  }
}

function lightning() {
  let next = rnd(3, 7), bolt = null
  return {
    draw(dt, a) {
      next -= dt
      if (next < 0 && a > 0.5) {
        next = rnd(6, 14)
        const pts = [[rnd(W * 0.15, W * 0.85), 0]]
        while (pts.at(-1)[1] < H * rnd(0.45, 0.7)) { const [x, y] = pts.at(-1); pts.push([x + rnd(-45, 45), y + rnd(20, 55)]) }
        bolt = {pts, life: 0.35}
        flash.animate([{opacity: 0}, {opacity: 0.55}, {opacity: 0.1}, {opacity: 0.4}, {opacity: 0}], {duration: 650})
        audio.thunder(rnd(0.6, 1.8))
      }
      if (bolt) {
        bolt.life -= dt; if (bolt.life <= 0) { bolt = null; return }
        ctx.save(); ctx.shadowColor = '#bcd0ff'; ctx.shadowBlur = 18
        ctx.strokeStyle = `rgba(235,240,255,${bolt.life * 2.6})`; ctx.lineWidth = 2.2
        ctx.beginPath(); bolt.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore()
      }
    },
  }
}

const SCENES = {
  sunny: () => [sunScene(), cloudScene({count: 3, band: 0.25, speed: 1, color: '255,255,255', alpha: 0.06})],
  cloudy: () => [cloudScene({count: 14, band: 0.5, speed: 1.2, color: '200,212,228', alpha: 0.12})],
  drizzle: () => [cloudScene({count: 10, band: 0.4, speed: 1, color: '150,165,185', alpha: 0.1}), rainScene({count: 260, speed: 520, wind: 40, len: 9, alpha: 0.6})],
  rain: () => [cloudScene({count: 10, band: 0.4, speed: 1.4, color: '120,135,160', alpha: 0.12}), rainScene({count: 420, speed: 900, wind: 90, len: 18, alpha: 0.9})],
  heavy: () => [cloudScene({count: 12, band: 0.4, speed: 2, color: '90,105,130', alpha: 0.16}), rainScene({count: 850, speed: 1250, wind: 180, len: 26, alpha: 1})],
  storm: () => [cloudScene({count: 14, band: 0.45, speed: 3, color: '70,70,110', alpha: 0.2}), rainScene({count: 950, speed: 1400, wind: 320, len: 30, alpha: 1}), lightning()],
  fog: () => [cloudScene({count: 22, band: 1.1, speed: 0.7, color: '200,210,220', alpha: 0.13})],
  night: () => [nightScene()],
  cloudynight: () => [nightScene(), cloudScene({count: 12, band: 0.5, speed: 1, color: '60,70,110', alpha: 0.25})],
}

let layers = [] // {kind, parts, a, target}
function setScene(kind) {
  for (const l of layers) l.target = 0
  bg.querySelectorAll('div').forEach(d => d.classList.toggle('on', d.dataset.k === BG[kind]))
  if (!reduce) layers.push({kind, parts: SCENES[kind](), a: 0, target: 1})
  audio.set(kind)
}
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  ctx.clearRect(0, 0, W, H)
  for (const l of layers) { l.a += Math.sign(l.target - l.a) * Math.min(Math.abs(l.target - l.a), dt / 1.8); for (const p of l.parts) p.draw(dt, l.a) }
  layers = layers.filter(l => l.target > 0 || l.a > 0.001)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

/* ---------- audio: real CC0 loops + synthesized wind and thunder ---------- */
const MIX = { // volume per loop for each weather
  sunny: {birds: 0.7}, cloudy: {wind: 0.35, birds: 0.2}, drizzle: {rain: 0.3, wind: 0.15}, rain: {rain: 0.6},
  heavy: {rain: 1, wind: 0.25}, storm: {storm: 0.8, rain: 0.5, wind: 0.35}, fog: {wind: 0.3}, night: {crickets: 0.7}, cloudynight: {crickets: 0.4, wind: 0.2},
}
const audio = (() => {
  let ac, master, windGain, on = false, mix = {}
  const els = {}
  for (const [k, f] of Object.entries({birds: 'birds.ogg', rain: 'rain.ogg', storm: 'storm.ogg', crickets: 'crickets.mp3'})) {
    const el = new Audio('/proto-sounds/' + f); el.loop = true; el.preload = 'auto'; el.volume = 0; els[k] = el
  }
  function init() {
    if (ac) return
    ac = new AudioContext(); master = ac.createGain(); master.connect(ac.destination)
    const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = buf.getChannelData(0)
    let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5 } // brown noise
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 300; lfo.connect(lg).connect(bp.frequency); lfo.start()
    windGain = ac.createGain(); windGain.gain.value = 0
    src.connect(bp).connect(windGain).connect(master); src.start()
  }
  function apply() {
    const target = on ? mix : {}
    for (const [k, el] of Object.entries(els)) {
      const v = target[k] || 0
      if (v > 0 && el.paused) el.play().catch(() => {})
      fade(el, v)
    }
    if (windGain) windGain.gain.setTargetAtTime((target.wind || 0) * 0.6, ac.currentTime, 0.8)
  }
  function fade(el, to) {
    cancelAnimationFrame(el._f)
    const from = el.volume, t0 = performance.now()
    const step = (n) => { const k = Math.max(0, Math.min(1, (n - t0) / 2000)); el.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k < 1) el._f = requestAnimationFrame(step); else if (to === 0) el.pause() }
    el._f = requestAnimationFrame(step)
  }
  return {
    set(kind) { mix = MIX[kind] || {}; apply() },
    toggle(v) { on = v; if (on) { init(); ac.resume() } apply() },
    get on() { return on },
    thunder(delay) {
      if (!on || !ac) return
      const t = ac.currentTime + delay, len = rnd(2.5, 4)
      const buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0)
      let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 6 }
      const s = ac.createBufferSource(); s.buffer = buf
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.4, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + len)
      s.connect(lp).connect(g).connect(master); s.start(t)
    },
  }
})()

/* ---------- UI: sound button in the header + prototype dock ---------- */
const PREF = 'proto-sound'
const btn = Object.assign(document.createElement('button'), {id: 'fx-sound'})
btn.innerHTML = '<span class="eq"><i></i><i></i><i></i></span><span class="lbl">Âm thanh</span>'
function syncBtn() { btn.setAttribute('aria-pressed', audio.on); btn.title = audio.on ? 'Tắt âm thanh' : 'Bật âm thanh' }
btn.onclick = () => { audio.toggle(!audio.on); localStorage.setItem(PREF, audio.on ? '1' : '0'); syncBtn() }
syncBtn()
// browsers block sound until the first gesture: if the user left it on last time, start on first click
if (localStorage.getItem(PREF) === '1') addEventListener('pointerdown', function once(e) { removeEventListener('pointerdown', once); if (e.target.closest('#fx-sound')) return; audio.toggle(true); syncBtn() })

const dock = document.createElement('div'); dock.id = 'fx-dock'
dock.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><b>PROTOTYPE · hiệu ứng</b><button data-min>–</button></div>
<div class="body"><div class="now"></div>
<div class="row"><button data-k="auto">Tự động theo tỉnh</button></div>
<div class="row">${Object.entries(KINDS).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join('')}</div>
<div class="hint">Tự động = lấy thời tiết thật của tỉnh đang chọn. Các nút khác để thử nhanh. Bật loa ở thanh trên cùng.</div></div>`
document.body.append(dock)
let override = null, current = null
dock.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return
  if (b.dataset.min !== undefined) { dock.classList.toggle('min'); b.textContent = dock.classList.contains('min') ? '+' : '–'; return }
  override = b.dataset.k === 'auto' ? null : b.dataset.k; tick()
})

function tick() {
  const bar = document.querySelector('.bar')
  if (bar && !btn.isConnected) bar.querySelector('.units')?.before(btn)
  const real = detect()
  const kind = override || real?.kind || 'cloudy'
  // every province picture follows its own real weather (the selected one follows the test override too)
  document.querySelectorAll('.card').forEach(card => {
    if (!card.querySelector('.wx-over')) card.querySelector('.art')?.after(Object.assign(document.createElement('div'), {className: 'wx-over'}))
    const k = card.getAttribute('aria-pressed') === 'true' && override ? override : detect(card)?.kind
    if (k && card.dataset.wx !== k) card.dataset.wx = k
  })
  if (kind !== current) { current = kind; setScene(kind) }
  dock.querySelector('.now').innerHTML = `${real?.name || '…'} · <b>${KINDS[kind]}</b> ${override ? '(thử)' : '(thời tiết thật)'}`
  dock.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (override || 'auto')))
}
setInterval(tick, 400); tick()
