import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { WIREFRAMES } from './wireframes.js'
import { skills } from './content.js'
import { loadPointCloud } from './point-cloud.js'

const SKILL_WORDS = skills.cloud

// 每個形狀的設定：model＝GLB 檔，rot＝擺正用的旋轉（弧度），size＝外接球半徑。
export const SHAPES = {
  ar: { model: '/models/ar-glasses.glb', rot: [0.25, -0.5, 0], size: 1.05 },
  ninja: { points: '/models/ninja-h2r-points.bin' },
  // Elementza Bike Helmet：稜線 60%＋表面 40% 取樣，已轉成側前方角度
  helmet: { points: '/models/helmet-elementza-points.bin' },
  // 騎跡頁和首頁同一台 H2R，轉成斜側面
  ride: { points: '/models/ninja-h2r-points.bin', rot: [0.08, -0.3, 0] },
}

const rand = () => Math.random()

// 線條細的形狀粒子太密會疊成一團亮光，看不出細節。
// 這裡設定每個形狀最多顯示幾顆（以桌機 268×268 顆為準，手機粒子少、形狀畫得小，依總數開根號縮小），
// 多的移到相機看不到的遠處（main.js 相機 z=9，距離 >16 透明）。
export const VISIBLE = {
  helmet: 49000,
  tower101: 43000,
  chip: 36000,
  clapper: 35000,
  gamepad: 34000,
  coins: 41000,
  luggage: 35000,
  skills: 34000,
  hello: 32000,
  ninja: 55000,
  esp32: 67000,
  camera: 57000,
  ride: 47000,
}
export const FULL = 268 * 268

// H2R 點雲車身太密、輪胎太稀：把車身的粒子搬到輪胎上。
// 數值是輪胎佔全部粒子的比例（原始約 0.15）；輪子位置是點雲側面投影量出來的（x, y, 半徑）。
export const BALANCE = { ninja: 0.36, ride: 0.36 }
const H2R_WHEELS = [[-1.41, -0.51, 0.7], [1.51, -0.61, 0.62]]
const WHEELS = { ninja: H2R_WHEELS, ride: H2R_WHEELS }

function balanceWheels(points, wheels, share) {
  const n = points.length / 3
  const tire = []
  const body = []
  for (let i = 0; i < n; i++) {
    const x = points[i * 3], y = points[i * 3 + 1]
    let inWheel = false
    for (const [cx, cy, r] of wheels) {
      const d = Math.hypot(x - cx, y - cy)
      if (d < r + 0.03) inWheel = true
      if (d > r * 0.6 && d < r + 0.03) { tire.push(i); break }
    }
    if (!inWheel) body.push(i)
  }
  const move = Math.min(body.length, Math.round(share * n) - tire.length)
  if (move <= 0 || !tire.length) return points
  // 輪胎和前叉、土除重疊的地方本來就密，依側面投影的格子密度挑目標：越稀疏越容易被補
  const cell = (i) => `${Math.floor(points[i * 3] / 0.06)},${Math.floor(points[i * 3 + 1] / 0.06)}`
  const dens = new Map()
  for (const i of tire) dens.set(cell(i), (dens.get(cell(i)) || 0) + 1)
  const counts = [...dens.values()].sort((a, b) => a - b)
  const c0 = counts[Math.floor(counts.length * 0.3)]
  const pickTire = () => {
    for (let t = 0; t < 30; t++) {
      const i = tire[Math.floor(rand() * tire.length)]
      if (rand() < c0 / dens.get(cell(i))) return i
    }
    return tire[Math.floor(rand() * tire.length)]
  }
  // 隨機挑車身的點，改放到挑中的輪胎點旁邊
  for (let k = 0; k < move; k++) {
    const j = k + Math.floor(rand() * (body.length - k))
    const from = body[j]
    body[j] = body[k]
    const to = pickTire()
    for (let c = 0; c < 3; c++) points[from * 3 + c] = points[to * 3 + c] + (rand() - 0.5) * 0.025
  }
  return points
}

// 每個形狀未裁減的原始點，調整面板改數量時從這裡重算
const ORIGINAL = {}

// 依 VISIBLE 重算某個形狀要顯示的點（手機粒子少，依總數開根號縮小）
export function visiblePoints(name) {
  const src = ORIGINAL[name]
  const n = src.length / 3
  const rot = SHAPES[name]?.points && SHAPES[name].rot
  if (!VISIBLE[name] && !BALANCE[name] && !rot) return src
  // 正式網站不會再重算，直接在原陣列上改，省記憶體
  let pts = import.meta.env.DEV ? src.slice() : src
  if (BALANCE[name]) pts = balanceWheels(pts, WHEELS[name], BALANCE[name])
  // 點雲的旋轉放在輪胎平衡之後（輪子位置是用原始側面座標量的）
  if (rot) pts = rotatePoints(pts, rot)
  if (VISIBLE[name]) pts = thin(pts, Math.round(VISIBLE[name] * Math.sqrt(n / FULL)))
  return pts
}

function rotatePoints(points, rot) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))
  const v = new THREE.Vector3()
  for (let i = 0; i < points.length; i += 3) {
    v.set(points[i], points[i + 1], points[i + 2]).applyMatrix4(m)
    points[i] = v.x
    points[i + 1] = v.y
    points[i + 2] = v.z
  }
  return points
}

function thin(points, keep) {
  const n = points.length / 3
  if (!keep || keep >= n) return points
  // 打亂順序再取前 keep 顆，避免某一段線條整段消失
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    for (let k = 0; k < 3; k++) {
      const t = points[i * 3 + k]
      points[i * 3 + k] = points[j * 3 + k]
      points[j * 3 + k] = t
    }
  }
  for (let i = keep; i < n; i++) {
    points[i * 3] = (rand() - 0.5) * 24
    points[i * 3 + 1] = (rand() - 0.5) * 16
    points[i * 3 + 2] = -10 - rand() * 6
  }
  return points
}

// AR 工作台：前方一副 AR 眼鏡，後面一圈弧形排列的浮空視窗（3×2），就是專案實際在做的事。
async function sampleArWorkspace(loader, count) {
  const nGlasses = Math.floor(count * 0.13)
  const glasses = await sampleModel(loader, SHAPES.ar, nGlasses)
  const out = new Float32Array(count * 3)
  for (let i = 0; i < nGlasses; i++) {
    out[i * 3] = glasses[i * 3]
    out[i * 3 + 1] = glasses[i * 3 + 1] - 1.05
    out[i * 3 + 2] = glasses[i * 3 + 2] + 1.3
  }
  const R = 3.1
  const cols = [-0.62, 0, 0.62] // 弧度
  const rows = [0.62, -0.2]
  const w = 0.56 // 每個視窗的角寬
  const h = 0.72
  for (let i = nGlasses; i < count; i++) {
    const c = cols[Math.floor(rand() * 3)]
    const r = rows[Math.floor(rand() * 2)]
    let u = rand() - 0.5
    let v = rand() - 0.5
    const k = rand()
    if (k < 0.55) {
      // 外框
      if (rand() < 0.5) u = rand() < 0.5 ? -0.5 : 0.5
      else v = rand() < 0.5 ? -0.5 : 0.5
    } else if (k < 0.68) {
      v = 0.38 // 標題列
    } else if (k < 0.8) {
      // 視窗內幾條「文字」短線
      v = Math.floor(rand() * 5) * -0.13 + 0.2
      u = (rand() - 0.5) * (0.4 + (Math.abs(v * 7) % 1) * 0.5) - 0.1
    }
    const a = c + u * w
    out[i * 3] = Math.sin(a) * R
    out[i * 3 + 1] = r + v * h
    out[i * 3 + 2] = 1.3 - Math.cos(a) * R + (rand() - 0.5) * 0.02
  }
  return out
}

// 從 GLB 模型表面平均取 count 個點，回傳 Float32Array(count*3)。
async function sampleModel(loader, cfg, count) {
  const gltf = await loader.loadAsync(cfg.model)
  const root = gltf.scene
  root.updateMatrixWorld(true)
  const parts = []
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', o.geometry.attributes.position.clone())
    if (o.geometry.index) g.setIndex(o.geometry.index.clone())
    g.applyMatrix4(o.matrixWorld)
    parts.push(g.index ? g.toNonIndexed() : g)
  })
  const geo = mergeGeometries(parts, false)
  geo.computeBoundingBox()
  const center = new THREE.Vector3()
  geo.boundingBox.getCenter(center)
  geo.translate(-center.x, -center.y, -center.z)
  geo.computeBoundingSphere()
  const s = cfg.size / geo.boundingSphere.radius
  geo.scale(s, s, s)
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...cfg.rot)))

  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build()
  const out = new Float32Array(count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    sampler.sample(v)
    out[i * 3] = v.x
    out[i * 3 + 1] = v.y
    out[i * 3 + 2] = v.z
  }
  return out
}

// 把文字畫到 canvas 上，用有顏色的像素當粒子位置。
export function sampleText(text, count, width = 6.4, font = '300 420px "Noto Sans TC", sans-serif') {
  const c = document.createElement('canvas')
  const W = 1600
  const H = 560
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = font
  ctx.fillText(text, W / 2, H / 2 + 10)
  const data = ctx.getImageData(0, 0, W, H).data
  const pts = []
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (data[(y * W + x) * 4 + 3] > 140) pts.push(x, y)
    }
  }
  const out = new Float32Array(count * 3)
  const k = width / W
  const n = pts.length / 2
  for (let i = 0; i < count; i++) {
    const j = Math.floor(rand() * n) * 2
    out[i * 3] = (pts[j] - W / 2 + (rand() - 0.5) * 2) * k
    out[i * 3 + 1] = -(pts[j + 1] - H / 2 + (rand() - 0.5) * 2) * k + 0.35
    out[i * 3 + 2] = (rand() - 0.5) * 0.12
  }
  return out
}

// 技能雲：技能名稱用粒子寫出來，錯落排成幾行，前後深度不同
function sampleWordCloud(words, count) {
  const c = document.createElement('canvas')
  const W = 900, H = 160
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  // 每行放的字，大小依序遞減
  const rows = [[0, 1], [2, 3, 4], [5, 6], [7, 8, 9], [10, 11]]
  const items = []
  rows.forEach((idx, r) => {
    const sizes = idx.map((i) => (i < 2 ? 1.35 : i < 5 ? 1.05 : 0.85))
    ctx.font = '300 110px Inter, sans-serif'
    const widths = idx.map((i, j) => ctx.measureText(words[i]).width * sizes[j] * (2.2 / W) * 1.1)
    const gap = 0.7
    const total = widths.reduce((x, y) => x + y, 0) + gap * (idx.length - 1)
    let x = -total / 2 + (r % 2 ? 0.25 : -0.25)
    idx.forEach((i, j) => {
      items.push({ word: words[i], cx: x + widths[j] / 2, cy: 1.7 - r * 0.85, cz: ((i * 37) % 7) / 7 - 0.5, size: sizes[j] })
      x += widths[j] + gap
    })
  })
  const per = items.map((it) => {
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '300 110px Inter, sans-serif'
    ctx.fillText(it.word, W / 2, H / 2)
    const d = ctx.getImageData(0, 0, W, H).data
    const pts = []
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 140) pts.push(x, y)
    return pts
  })
  const weight = per.map((p, i) => p.length * items[i].size * items[i].size)
  const total = weight.reduce((x, y) => x + y, 0)
  const out = new Float32Array(count * 3)
  let i = 0
  items.forEach((it, w) => {
    const pts = per[w]
    const k = (2.2 / W) * it.size
    const m = w === items.length - 1 ? count - i : Math.round((weight[w] / total) * count)
    for (let j = 0; j < m && i < count; j++, i++) {
      const q = Math.floor(rand() * (pts.length / 2)) * 2
      out[i * 3] = it.cx + (pts[q] - W / 2) * k
      out[i * 3 + 1] = it.cy - (pts[q + 1] - H / 2) * k
      out[i * 3 + 2] = it.cz + (rand() - 0.5) * 0.03
    }
  })
  return out
}

// 賈維斯的資料球：球殼＋兩圈軌道環＋中心亮核，對應 Jarvis 網頁介面的設計。
function sampleDataBall(count) {
  const out = new Float32Array(count * 3)
  const R = 1.7
  for (let i = 0; i < count; i++) {
    const r = rand()
    let x, y, z
    if (r < 0.62) {
      // 球殼：用經緯線加一點隨機，看起來像網格
      const u = rand() * Math.PI * 2
      const vv = Math.acos(2 * rand() - 1)
      const grid = rand() < 0.5
      const lon = grid ? Math.round(u / (Math.PI / 12)) * (Math.PI / 12) : u
      const lat = grid ? vv : Math.round(vv / (Math.PI / 10)) * (Math.PI / 10)
      const rr = R * (0.98 + rand() * 0.04)
      x = rr * Math.sin(lat) * Math.cos(lon)
      y = rr * Math.cos(lat)
      z = rr * Math.sin(lat) * Math.sin(lon)
    } else if (r < 0.88) {
      // 兩圈傾斜的軌道環
      const a = rand() * Math.PI * 2
      const ring = rand() < 0.5 ? 0 : 1
      const rr = R * (ring ? 1.32 : 1.18) + (rand() - 0.5) * 0.05
      const tilt = ring ? 0.45 : -0.25
      const px = rr * Math.cos(a)
      const pz = rr * Math.sin(a)
      x = px
      y = pz * Math.sin(tilt)
      z = pz * Math.cos(tilt)
    } else {
      // 中心亮核
      const u = rand() * Math.PI * 2
      const vv = Math.acos(2 * rand() - 1)
      const rr = Math.pow(rand(), 2) * 0.55
      x = rr * Math.sin(vv) * Math.cos(u)
      y = rr * Math.cos(vv)
      z = rr * Math.sin(vv) * Math.sin(u)
    }
    out[i * 3] = x
    out[i * 3 + 1] = y
    out[i * 3 + 2] = z
  }
  return out
}

// 載入指定的形狀，onProgress(0..1)。
export async function loadShapes(names, count, onProgress) {
  const loader = new GLTFLoader()
  const result = {}
  let done = 0
  const tick = () => onProgress?.(++done / names.length)
  await Promise.all(
    names.map(async (name) => {
      if (name === 'name') {
        await document.fonts.load('300 420px "Noto Sans TC"', '朱嘉瑋')
        result[name] = sampleText('朱嘉瑋', count)
      } else if (name === 'hello') {
        await document.fonts.load('200 300px Inter', 'Say Hello')
        result[name] = sampleText('Say Hello', count, 6, '200 300px Inter, sans-serif')
      } else if (name === 'skills') {
        await document.fonts.load('300 92px Inter', 'React')
        result[name] = sampleWordCloud(SKILL_WORDS, count)
      } else if (name === 'ar') {
        result[name] = await sampleArWorkspace(loader, count)
      } else if (SHAPES[name]?.points) {
        result[name] = await loadPointCloud(SHAPES[name].points, count)
      } else if (WIREFRAMES[name]) {
        result[name] = WIREFRAMES[name](count)
      } else if (name === 'jarvis') {
        result[name] = sampleDataBall(count)
      } else {
        result[name] = await sampleModel(loader, SHAPES[name], count)
      }
      ORIGINAL[name] = result[name]
      result[name] = visiblePoints(name)
      tick()
    }),
  )
  return result
}
