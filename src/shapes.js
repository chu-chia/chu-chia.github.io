import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// 每個形狀的設定：model＝GLB 檔，rot＝擺正用的旋轉（弧度），size＝外接球半徑。
export const SHAPES = {
  ar: { model: '/models/ar-glasses.glb', rot: [0.25, -0.5, 0], size: 1.05 },
  hololens: { model: '/models/ar-hololens.glb', rot: [0.15, -0.5, 0], size: 2.1 },
  ride: { model: '/models/bike-sv650.glb', rot: [0.1, -0.7, 0], size: 2.3 },
  'ar-glasses': { model: '/models/ar-glasses.glb', rot: [0.2, -0.4, 0], size: 2.1 },
  'bike-moto': { model: '/models/bike-moto.glb', rot: [0.1, -0.9, 0], size: 2.3 },
  'jarvis-robot': { model: '/models/jarvis-robot.glb', rot: [0, -0.3, 0], size: 2.1 },
  phone: { model: '/models/phone.glb', rot: [0.2, -0.5, 0.1], size: 2.0 },
  phone2: { model: '/models/phone2.glb', rot: [0.2, -0.5, 0.1], size: 2.0 },
  blocks: { model: '/models/blocks.glb', rot: [0.3, -0.6, 0], size: 2.0 },
  pin: { model: '/models/pin.glb', rot: [0, -0.4, 0], size: 2.0 },
  coins: { model: '/models/coins.glb', rot: [0.3, -0.4, 0], size: 2.1 },
  school: { model: '/models/school.glb', rot: [0.15, -0.6, 0], size: 2.3 },
  concert: { model: '/models/concert.glb', rot: [0.2, -0.5, 0], size: 2.3 },
  'jarvis-mic': { model: '/models/jarvis-mic.glb', rot: [0, -0.3, 0], size: 2.0 },
}

const rand = () => Math.random()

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
export function sampleText(text, count, width = 6.4) {
  const c = document.createElement('canvas')
  const W = 1600
  const H = 560
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `300 420px "Noto Sans TC", sans-serif`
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
      } else if (name === 'ar') {
        result[name] = await sampleArWorkspace(loader, count)
      } else if (name === 'jarvis') {
        result[name] = sampleDataBall(count)
      } else {
        result[name] = await sampleModel(loader, SHAPES[name], count)
      }
      tick()
    }),
  )
  return result
}
