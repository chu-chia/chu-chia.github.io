import * as THREE from 'three'
import gsap from 'gsap'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ParticleMorph } from './particles.js'
import { loadShapes } from './shapes.js'
import { createBackground, createDust } from './background.js'
import { Sound } from './audio.js'
import { hero, projects, about, skills, contact } from './content.js'
import { heroShapeLabel, heroVisualProfile } from './hero-visual.js'

const params = new URLSearchParams(location.search)
const previewShape = params.get('shape') // ?shape=ar 只看單一形狀，挑模型用
const isMobile = matchMedia('(max-width: 760px)').matches
const SIM = isMobile ? 160 : 268 // 模擬貼圖邊長，粒子數＝邊長平方
const COUNT = SIM * SIM

/* ---------- DOM ---------- */
const $sections = document.getElementById('sections')
const pad = (n) => String(n).padStart(2, '0')

function heroHTML() {
  return `
  <section class="section hero" id="top" data-shape="${hero.shapes[0]}">
    <div class="section-inner">
      <p class="hero-shape-label mono" id="hero-shape-label" aria-live="off">${heroShapeLabel(hero.shapes[0])}</p>
      <p class="hero-en mono">${hero.en}</p>
      <p class="hero-sub">${hero.sub}</p>
    </div>
  </section>`
}

function projectHTML(p, i) {
  const links = (p.links || []).map((l) => `<a class="p-link" href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('')
  const shots = (p.shots || [])
    .filter(Boolean)
    .map((s) => `<img src="${s}" alt="" loading="lazy" />`)
    .join('')
  return `
  <section class="section project" id="${p.id}" data-shape="${p.shape}">
    <div class="section-inner">
      <p class="p-index mono"><i>${pad(i + 1)}</i>${p.zh}</p>
      <h2 class="p-title">${p.title}</h2>
      <p class="p-line">${p.line}</p>
      <div class="p-tags mono">${p.tags.map((t) => `<span>${t}</span>`).join('')}</div>
      <div class="p-actions">
        <button class="p-btn" type="button" data-toggle>MORE ＋</button>
        ${links}
      </div>
      <div class="p-card"><div>
        <div class="p-card-body">
          <p>${p.body}</p>
          <ul>${p.points.map((x) => `<li>${x}</li>`).join('')}</ul>
          ${p.role ? `<p class="p-role">ROLE · ${p.role}</p>` : ''}
          ${shots ? `<div class="p-shots">${shots}</div>` : ''}
        </div>
      </div></div>
    </div>
  </section>`
}

function aboutHTML(n) {
  return `
  <section class="section project" id="about" data-shape="${about.shape}">
    <div class="section-inner">
      <p class="p-index mono"><i>${pad(n)}</i>${about.zh}</p>
      <h2 class="p-title">${about.title}</h2>
      ${about.body.map((t) => `<p class="p-line">${t}</p>`).join('')}
      <div class="p-tags mono">${about.interests.map((t) => `<span>${t}</span>`).join('')}</div>
    </div>
  </section>`
}

function skillsHTML(n) {
  return `
  <section class="section project" id="skills" data-shape="${skills.shape}">
    <div class="section-inner">
      <p class="p-index mono"><i>${pad(n)}</i>${skills.zh}</p>
      <h2 class="p-title">${skills.title}</h2>
      <dl class="skill-list">${skills.groups.map(([k, v]) => `<div><dt class="mono">${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    </div>
  </section>`
}

function contactHTML(n) {
  return `
  <section class="section hero contact" id="contact" data-shape="${contact.shape}" data-layout="center">
    <div class="section-inner">
      <p class="p-index mono"><i>${pad(n)}</i>${contact.zh}</p>
      <p class="p-line">${contact.line}</p>
      <ul class="contact-list">${contact.links.map(([k, v, href]) => `<li><a href="${href}" target="_blank" rel="noopener"><span class="mono">${k}</span>${v}</a></li>`).join('')}</ul>
      <p class="credits">${contact.credits}</p>
    </div>
  </section>`
}

const n = projects.length
$sections.innerHTML = heroHTML() + projects.map(projectHTML).join('') + aboutHTML(n + 1) + skillsHTML(n + 2) + contactHTML(n + 3)
const sectionEls = [...document.querySelectorAll('.section')]

// 標題一律單行：寬度放不下就把字縮小到剛好
function fitTitles() {
  for (const el of document.querySelectorAll('.p-title')) {
    el.style.fontSize = ''
    const max = el.parentElement.clientWidth
    const w = el.scrollWidth
    if (w > max) el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * (max / w) * 0.98}px`
  }
}
document.fonts.ready.then(fitTitles)
addEventListener('resize', fitTitles)

/* ---------- three ---------- */
const canvas = document.getElementById('gl')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.setClearColor(0x000000, 1)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 60)
camera.position.set(0, 0, 9)

const bg = createBackground(`/bg/${params.get('bg') || 'mist'}.jpg`)
scene.add(bg.mesh)
const dust = createDust(isMobile ? 220 : 520)
scene.add(dust.points)

const morph = new ParticleMorph(renderer, SIM, { half: isMobile })
const group = new THREE.Group()
group.add(morph.points)
scene.add(group)

const composer = new EffectComposer(renderer)
composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.25, 0.72)
composer.addPass(bloom)
composer.addPass(new OutputPass())

/* ---------- 版面：粒子放哪裡 ---------- */
function layoutFor(index) {
  const isHero = index === 0 || sectionEls[index].dataset.layout === 'center'
  const visibleW = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect
  // 首頁輪播的形狀：放在 ALLEN CHU 文字上方
  if (index === 0) return isMobile ? { x: 0.15, y: 1.35, scale: (visibleW * 0.56) / 4.8 } : { x: 0, y: 0.8, scale: 0.7 }
  if (isMobile) {
    const scale = isHero ? (visibleW * 0.86) / 6.4 : (visibleW * 0.82) / 4.8
    return { x: 0, y: isHero ? 0.6 : 1.55, scale }
  }
  const scale = Math.min(1, isHero ? (visibleW * 0.7) / 6.4 : (visibleW * 0.42) / 4.8)
  return { x: isHero ? 0 : visibleW * 0.17, y: isHero ? 0.35 : 0, scale }
}

/* ---------- 狀態 ---------- */
const sound = new Sound()
let shapes = {}
let current = -1
let ready = false
let spin = 0 // 形狀轉動幅度：名字幾乎不轉，模型慢慢擺
const mouse = new THREE.Vector2()
const mouseSmooth = new THREE.Vector2()
const tilt = new THREE.Vector2() // 陀螺儀傾斜（-1～1），手機用
const tiltSmooth = new THREE.Vector2()
const view = new THREE.Vector2()
const mouseWorld = new THREE.Vector3()
const raycaster = new THREE.Raycaster()
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
const lastLocal = new THREE.Vector3()
const mouseVel = new THREE.Vector3()
let mouseOn = 0

// 首頁輪播：停在首頁時每隔幾秒換下一個形狀
let heroIdx = 0
let heroTimer = 0
function setHeroVisual(shape) {
  const profile = heroVisualProfile(shape)
  gsap.to(morph.uniforms.uSize, { value: profile.size, duration: 0.7 })
  gsap.to(morph.uniforms.uOpacity, { value: profile.opacity, duration: 0.7 })
  gsap.to(morph.uniforms.uDensity, { value: profile.density, duration: 0.7 })
  document.getElementById('hero-shape-label').textContent = heroShapeLabel(shape)
}

function scheduleHero() {
  clearTimeout(heroTimer)
  if (current !== 0) return
  heroTimer = setTimeout(() => {
    if (current !== 0 || document.hidden) return scheduleHero()
    heroIdx = (heroIdx + 1) % hero.shapes.length
    morph.setTarget(shapes[hero.shapes[heroIdx]])
    setHeroVisual(hero.shapes[heroIdx])
    scheduleHero()
  }, 4200)
}

function goTo(index) {
  if (index === current || !shapes) return
  current = index
  const el = sectionEls[index]
  const shape = shapes[index === 0 ? hero.shapes[heroIdx] : el.dataset.shape]
  scheduleHero()
  // 離開的頁面把展開的細項收起來，下次回來是關著的
  for (const sec of sectionEls) {
    if (sec === el || !sec.classList.contains('open')) continue
    sec.classList.remove('open')
    const btn = sec.querySelector('[data-toggle]')
    if (btn) btn.textContent = 'MORE ＋'
    setTimeout(() => { if (!sec.classList.contains('active')) sec.querySelector('.section-inner').scrollTop = 0 }, 900)
  }
  sectionEls.forEach((s, i) => s.classList.toggle('active', i === index))
  document.body.classList.toggle('reading', sectionEls[index].classList.contains('open'))
  document.getElementById('counter').textContent = `${pad(index)} / ${pad(sectionEls.length - 1)}`
  if (!shape) return
  morph.setTarget(shape)
  const l = layoutFor(index)
  gsap.to(group.position, { x: l.x, y: l.y, duration: 2, ease: 'power3.inOut' })
  gsap.to(group.scale, { x: l.scale, y: l.scale, z: l.scale, duration: 2, ease: 'power3.inOut' })
  // 縮小時粒子變密，點也跟著縮小、變淡，避免糊成一團
  if (index === 0) setHeroVisual(hero.shapes[heroIdx])
  else {
    gsap.to(morph.uniforms.uSize, { value: 26 * Math.pow(l.scale, 0.45), duration: 2 })
    gsap.to(morph.uniforms.uOpacity, { value: 0.85 * Math.min(1, Math.pow(l.scale, 0.4)), duration: 2 })
    gsap.to(morph.uniforms.uDensity, { value: 1, duration: 2 })
  }
  gsap.to({ v: spin }, { v: index === 0 ? 0.12 : sectionEls[index].dataset.layout === 'center' || sectionEls[index].id === 'skills' ? 0.12 : 0.32, duration: 2, onUpdate() { spin = this.targets()[0].v } })
  sound.whoosh()
}

/* ---------- 換頁：一次一頁 ---------- */
let lockUntil = 0
let wheelAcc = 0
let lastInner = 0
let lastStepAt = 0
let lastWheelAt = 0
let prevAbs = 0

function step(dir) {
  const next = Math.min(Math.max(current + dir, 0), sectionEls.length - 1)
  if (next === current) return
  lastStepAt = performance.now()
  lockUntil = lastStepAt + 1100
  wheelAcc = 0
  goTo(next)
}

// 只多出幾 px（字的行高、陰影）不算能捲，免得每頁都要多滑一次
const scrollable = (box) => box.scrollHeight - box.clientHeight > 40

// 展開卡片裡的內容如果還能往該方向捲，就讓它自己捲，不換頁
function canScrollInside(target, dy) {
  const box = target.closest?.('.section-inner')
  if (!box || !scrollable(box)) return false
  return dy > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0
}

addEventListener('wheel', (e) => {
  if (!ready) return
  const now = performance.now()
  if (canScrollInside(e.target, e.deltaY)) { lastInner = lastWheelAt = now; prevAbs = Math.abs(e.deltaY); return }
  e.preventDefault()
  // 觸控板慣性的 delta 會越來越小；突然變大代表手指又滑了一次（新手勢）
  const a = Math.abs(e.deltaY)
  const gap = now - lastWheelAt
  const fresh = gap > 250 || (a > 12 && a > prevAbs * 1.6)
  const inertia = !fresh && (a < prevAbs || a <= 6)
  prevAbs = a
  lastWheelAt = now
  // 卡片剛捲到底：這一串慣性不換頁，要重新滑一次
  if (now - lastInner < 450 && !fresh) { lastInner = now; return }
  lastInner = 0
  // 鎖定期間（換頁後 1.1 秒）：新手勢超過 0.45 秒就放行，其餘忽略
  if (now < lockUntil) {
    if (fresh && now - lastStepAt > 450) lockUntil = 0
    else return
  }
  // 慣性尾巴不算數；持續滾動（delta 沒在變小）照常換頁
  if (inertia) { wheelAcc = 0; return }
  if (fresh) wheelAcc = 0
  wheelAcc += e.deltaY
  if (Math.abs(wheelAcc) > 30) step(Math.sign(wheelAcc))
}, { passive: false })

// 手機：滑動途中有捲到卡片內容就不換頁；卡片捲到底後要另外再滑一次才換頁
let touch = null
addEventListener('touchstart', (e) => {
  // 手指不在卡片上（例如按在背景粒子上）也算在捲目前這頁的內容
  const inside = e.target.closest?.('.section-inner')
  const box = inside || sectionEls[current]?.querySelector('.section-inner')
  const t = e.touches[0]
  touch = {
    x: t.clientX, y: t.clientY, lastY: t.clientY, time: performance.now(), box, inside: !!inside,
    top: box ? box.scrollTop : 0,
    atTop: !box || !scrollable(box) || box.scrollTop <= 0,
    atEnd: !box || !scrollable(box) || box.scrollTop + box.clientHeight >= box.scrollHeight - 1,
  }
}, { passive: true })
addEventListener('touchmove', (e) => {
  if (!touch) return
  const y = e.touches[0].clientY
  const box = touch.box
  if (!touch.inside && box && scrollable(box)) box.scrollTop += touch.lastY - y
  touch.lastY = y
  if (!canScrollInside(e.target, touch.y - y)) e.preventDefault()
}, { passive: false })
addEventListener('touchend', (e) => {
  const t = touch
  touch = null
  if (!t || !ready) return
  const c = e.changedTouches[0]
  const dy = t.y - c.clientY
  const dx = t.x - c.clientX
  if (Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx) * 1.5) return
  if (t.box && scrollable(t.box) && Math.abs(t.box.scrollTop - t.top) > 2) return
  if (dy > 0 && !t.atEnd) return
  if (dy < 0 && !t.atTop) return
  if (performance.now() >= lockUntil) step(Math.sign(dy))
})

addEventListener('keydown', (e) => {
  if (!ready) return
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); step(1) }
  if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); step(-1) }
  if (e.key === 'Home') goTo(0)
  if (e.key === 'End') goTo(sectionEls.length - 1)
})

document.querySelector('.brand').addEventListener('click', (e) => { e.preventDefault(); if (ready) goTo(0) })

/* ---------- 事件 ---------- */
// 陀螺儀：手機左右、前後轉動時，背景和視角跟著微微位移。
// 以第一次讀到的角度當基準，慢慢跟著使用者的拿法漂移，所以不管怎麼拿都從中間開始。
let tiltBase = null
function onOrient(e) {
  if (e.gamma == null || e.beta == null) return
  const angle = screen.orientation?.angle ?? window.orientation ?? 0
  let x = e.gamma, y = e.beta
  if (angle === 90) { x = e.beta; y = -e.gamma }
  if (angle === -90 || angle === 270) { x = -e.beta; y = e.gamma }
  if (!tiltBase) tiltBase = { x, y }
  tiltBase.x += (x - tiltBase.x) * 0.004
  tiltBase.y += (y - tiltBase.y) * 0.004
  const clamp = (v) => Math.max(-1, Math.min(1, v))
  tilt.set(clamp((x - tiltBase.x) / 25), clamp(-(y - tiltBase.y) / 25))
}
function enableTilt() {
  addEventListener('deviceorientation', onOrient)
}
if (matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window) {
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    // iPhone：要在使用者點擊時才能要權限
    const ask = () => {
      DeviceOrientationEvent.requestPermission().then((r) => r === 'granted' && enableTilt()).catch(() => {})
    }
    addEventListener('touchend', ask, { once: true })
  } else enableTilt()
}

addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
  mouseOn = 1
})
document.addEventListener('pointerleave', () => { mouseOn = 0 })

addEventListener('pointerdown', (e) => {
  if (e.target.closest('a, button, .p-card-body, img')) return
  morph.burst(group.worldToLocal(mouseWorld.clone()))
  sound.burst()
})

$sections.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-toggle]')
  if (!btn) return
  const sec = btn.closest('.section')
  const open = sec.classList.toggle('open')
  btn.textContent = open ? 'LESS －' : 'MORE ＋'
  document.body.classList.toggle('reading', open)
  // 手機：展開後把卡片捲進畫面；收合時捲回頂端
  const box = sec.querySelector('.section-inner')
  if (isMobile) setTimeout(() => box.scrollTo({ top: open ? Math.max(0, btn.offsetTop - 12) : 0, behavior: 'smooth' }), open ? 380 : 0)
})

const $sound = document.getElementById('sound')
$sound.addEventListener('click', () => {
  const on = sound.toggle()
  $sound.querySelector('b').textContent = on ? 'ON' : 'OFF'
  $sound.setAttribute('aria-pressed', String(on))
})

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  composer.setSize(innerWidth, innerHeight)
  bg.uniforms.uRes.value.set(innerWidth, innerHeight)
})

/* ---------- 游標 ---------- */
const dot = document.getElementById('cursor-dot')
const ring = document.getElementById('cursor-ring')
const cur = { x: innerWidth / 2, y: innerHeight / 2, rx: innerWidth / 2, ry: innerHeight / 2 }
addEventListener('pointermove', (e) => { cur.x = e.clientX; cur.y = e.clientY })
document.addEventListener('pointerover', (e) => {
  document.body.classList.toggle('cursor-hover', !!e.target.closest('a, button'))
})

/* ---------- 迴圈 ---------- */
const clock = new THREE.Timer()
function frame() {
  clock.update()
  const dt = Math.min(clock.getDelta(), 0.05)
  const t = clock.getElapsed()
  dust.uniforms.uTime.value = t

  mouseSmooth.lerp(mouse, 1 - Math.pow(0.001, dt))
  tiltSmooth.lerp(tilt, 1 - Math.pow(0.02, dt))
  view.copy(mouseSmooth).add(tiltSmooth).clampScalar(-1.2, 1.2)
  camera.position.x = view.x * 0.55
  camera.position.y = view.y * 0.35
  camera.lookAt(0, 0, 0)
  bg.uniforms.uMouse.value.copy(view)

  raycaster.setFromCamera(mouse, camera)
  raycaster.ray.intersectPlane(plane, mouseWorld)
  // 換算成粒子群組自己的座標（群組有位移和縮放）
  const local = group.worldToLocal(mouseWorld.clone())
  // 滑鼠速度（每秒移動多少），稍微平滑，避免單格抖動
  const v = local.clone().sub(lastLocal).divideScalar(Math.max(dt, 1e-3))
  if (v.length() > 40) v.setLength(40)
  mouseVel.lerp(v, Math.min(1, dt * 18))
  lastLocal.copy(local)
  const sim = morph.sim
  sim.uMouse.value.copy(local)
  sim.uMouseVel.value.copy(mouseVel)
  sim.uMouseActive.value += (mouseOn - sim.uMouseActive.value) * Math.min(1, dt * 6)
  morph.update(dt, t)

  group.rotation.y = Math.sin(t * 0.25) * spin
  group.rotation.x = Math.sin(t * 0.17) * spin * 0.15

  composer.render()

  cur.rx += (cur.x - cur.rx) * 0.18
  cur.ry += (cur.y - cur.ry) * 0.18
  dot.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0) translate(-50%, -50%)`
  ring.style.transform = `translate3d(${cur.rx}px, ${cur.ry}px, 0) translate(-50%, -50%)`

  requestAnimationFrame(frame)
}

/* ---------- 啟動 ---------- */
async function start() {
  document.body.classList.add('is-loading')
  const $pct = document.getElementById('loader-pct')
  const names = previewShape ? [previewShape] : [...new Set([...hero.shapes, ...sectionEls.map((s) => s.dataset.shape)])]
  const shown = { v: 0 }
  shapes = await loadShapes(names, COUNT, (p) => {
    gsap.to(shown, { v: p * 100, duration: 0.4, onUpdate: () => { $pct.textContent = Math.round(shown.v) } })
  })
  await new Promise((r) => setTimeout(r, 450))
  document.getElementById('loader').classList.add('done')
  document.body.classList.remove('is-loading')
  requestAnimationFrame(frame)

  if (previewShape) {
    morph.setTarget(shapes[previewShape])
    if (heroShapeLabel(previewShape)) setHeroVisual(previewShape)
    spin = 0.55
    return
  }
  ready = true
  goTo(0)
}

start()
