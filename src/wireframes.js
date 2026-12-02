import * as THREE from 'three'

// 用程式畫的線框形狀。每個形狀是一組「產生器」，各自依權重分配粒子。
// 線條比實心面更容易被認出來，所以這裡大多畫外框、格線和少量填色。

const R = Math.random
const lerp = (a, b, t) => a + (b - a) * t

// 線段
const seg = (a, b) => () => {
  const t = R()
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}

// 長方形外框（xy 平面，z 固定）
function rectEdges(cx, cy, z, w, h) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2
  return [
    [seg([x0, y0, z], [x1, y0, z]), w],
    [seg([x0, y1, z], [x1, y1, z]), w],
    [seg([x0, y0, z], [x0, y1, z]), h],
    [seg([x1, y0, z], [x1, y1, z]), h],
  ]
}

// 圓角長方形外框
function roundRect(cx, cy, z, w, h, r) {
  const parts = []
  const sx = w / 2 - r, sy = h / 2 - r
  parts.push([seg([cx - sx, cy - h / 2, z], [cx + sx, cy - h / 2, z]), 2 * sx])
  parts.push([seg([cx - sx, cy + h / 2, z], [cx + sx, cy + h / 2, z]), 2 * sx])
  parts.push([seg([cx - w / 2, cy - sy, z], [cx - w / 2, cy + sy, z]), 2 * sy])
  parts.push([seg([cx + w / 2, cy - sy, z], [cx + w / 2, cy + sy, z]), 2 * sy])
  const corners = [[sx, sy, 0], [-sx, sy, Math.PI / 2], [-sx, -sy, Math.PI], [sx, -sy, Math.PI * 1.5]]
  for (const [ox, oy, a0] of corners) {
    parts.push([() => { const a = a0 + R() * Math.PI / 2; return [cx + ox + Math.cos(a) * r, cy + oy + Math.sin(a) * r, z] }, (Math.PI / 2) * r])
  }
  return parts
}

// 長方形填滿（稀疏）
const rectFill = (cx, cy, z, w, h) => () => [cx + (R() - 0.5) * w, cy + (R() - 0.5) * h, z]

// 圓（arc 指定弧度範圍）
const ring = (cx, cy, z, r, a0 = 0, a1 = Math.PI * 2) => () => {
  const a = lerp(a0, a1, R())
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]
}

// 立方體的 12 條邊
function boxEdges(cx, cy, cz, w, h, d) {
  const xs = [cx - w / 2, cx + w / 2], ys = [cy - h / 2, cy + h / 2], zs = [cz - d / 2, cz + d / 2]
  const out = []
  for (const y of ys) for (const z of zs) out.push([seg([xs[0], y, z], [xs[1], y, z]), w])
  for (const x of xs) for (const z of zs) out.push([seg([x, ys[0], z], [x, ys[1], z]), h])
  for (const x of xs) for (const y of ys) out.push([seg([x, y, zs[0]], [x, y, zs[1]]), d])
  return out
}

// 依權重抽樣產生 count 個點，最後套旋轉
function build(parts, count, rot = [0, 0, 0]) {
  const total = parts.reduce((s, p) => s + p[1], 0)
  const cum = []
  let acc = 0
  for (const p of parts) { acc += p[1] / total; cum.push(acc) }
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))
  const v = new THREE.Vector3()
  const out = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const r = R()
    let k = 0
    while (k < cum.length - 1 && cum[k] < r) k++
    const p = parts[k][0]()
    v.set(p[0], p[1], p[2]).applyMatrix4(m)
    out[i * 3] = v.x + (R() - 0.5) * 0.015
    out[i * 3 + 1] = v.y + (R() - 0.5) * 0.015
    out[i * 3 + 2] = v.z + (R() - 0.5) * 0.015
  }
  return out
}

const scale = (parts, k) => parts.map(([f, w]) => [f, w * k])

/* ---------- 各專案形狀 ---------- */

// Phone Agent：iPhone 外框＋App 圖示格＋游標箭頭，右下角一塊 ESP32 板子，中間藍牙訊號弧線
function phoneAgent(count) {
  const parts = []
  const px = -0.55
  parts.push(...scale(roundRect(px, 0, 0, 1.9, 3.8, 0.32), 1.6))
  parts.push(...roundRect(px, 0, 0, 1.7, 3.6, 0.24))
  parts.push(...scale(roundRect(px, 1.6, 0, 0.5, 0.14, 0.07), 0.6))
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
    parts.push(...scale(roundRect(px - 0.6 + c * 0.4, 1.1 - r * 0.48, 0, 0.26, 0.26, 0.07), 0.55))
  }
  // 游標箭頭
  const ax = px + 0.25, ay = -0.95
  parts.push([seg([ax, ay, 0.02], [ax, ay - 0.5, 0.02]), 0.5 * 1.4])
  parts.push([seg([ax, ay, 0.02], [ax + 0.36, ay - 0.36, 0.02]), 0.5 * 1.4])
  parts.push([seg([ax, ay - 0.5, 0.02], [ax + 0.36, ay - 0.36, 0.02]), 0.38 * 1.4])
  // ESP32 板子
  const bx = 1.45, by = -1.25, bz = -0.3
  parts.push(...scale(rectEdges(bx, by, bz, 1.3, 0.75), 1.3))
  parts.push(...rectEdges(bx + 0.15, by, bz, 0.42, 0.42))
  parts.push([rectFill(bx + 0.15, by, bz, 0.4, 0.4), 0.5])
  for (let i = 0; i < 12; i++) {
    const x = bx - 0.58 + i * 0.105
    parts.push([ring(x, by + 0.3, bz, 0.025), 0.06], [ring(x, by - 0.3, bz, 0.025), 0.06])
  }
  // 藍牙訊號
  for (const r of [0.35, 0.55, 0.75]) parts.push([ring(bx - 0.2, by + 0.5, bz / 2, r, Math.PI * 0.55, Math.PI * 0.95), r * 0.7])
  return build(parts, count, [0.05, -0.35, 0])
}

// Block Blast：8×8 盤面格線＋已放的方塊（立方體線框）＋下方 3 個候選方塊
function blockBlast(count) {
  const parts = []
  const s = 0.4, n = 8, y0 = 0.55, half = (n * s) / 2
  for (let i = 0; i <= n; i++) {
    const t = -half + i * s
    parts.push([seg([t, y0 - half, 0], [t, y0 + half, 0]), n * s * 0.45])
    parts.push([seg([-half, y0 + t, 0], [half, y0 + t, 0]), n * s * 0.45])
  }
  const filled = ['00000000', '00110000', '01111000', '00110110', '00000110', '11100000', '11101111', '11111111']
  filled.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '1') parts.push(...scale(boxEdges(-half + s / 2 + c * s, y0 + half - s / 2 - r * s, s * 0.45, s * 0.86, s * 0.86, s * 0.86), 0.9))
  }))
  const pieces = [
    [[0, 0], [0, 1], [0, 2], [1, 2]], // L
    [[0, 0], [1, 0], [2, 0]], // 一字
    [[0, 0], [1, 0], [0, 1], [1, 1]], // 方塊
  ]
  const ps = 0.3
  pieces.forEach((cells, k) => {
    const ox = -1.35 + k * 1.15
    for (const [cx, cy] of cells) parts.push(...scale(boxEdges(ox + cx * ps, -1.55 - cy * ps, 0.2, ps * 0.86, ps * 0.86, ps * 0.86), 0.9))
  })
  return build(parts, count, [-0.35, -0.45, 0])
}

// 北商美食地圖：地面街道格線＋幾棟建築＋一條步行路線，上方一根地圖圖釘
function foodMap(count) {
  const parts = []
  const gy = -1.3
  for (let i = -4; i <= 4; i++) {
    const t = i * 0.45
    parts.push([seg([t, gy, -1.8], [t, gy, 1.8]), 1.2])
    parts.push([seg([-1.8, gy, t], [1.8, gy, t]), 1.2])
  }
  const blds = [[-1.1, -0.9, 0.5], [0.9, -1.1, 0.8], [1.35, 0.9, 0.4], [-1.3, 1.0, 0.65], [0.45, 1.3, 0.35]]
  for (const [x, z, h] of blds) parts.push(...scale(boxEdges(x, gy + h / 2, z, 0.32, h, 0.32), 0.8))
  const route = [[-1.35, 1.35], [-1.35, 0.45], [-0.45, 0.45], [-0.45, 0], [0, 0]]
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i], [bx, bz] = route[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    parts.push([() => { const t = Math.floor(R() * 12) / 12 + R() * 0.04; return [lerp(ax, bx, t), gy + 0.02, lerp(az, bz, t)] }, len * 1.6])
  }
  // 圖釘：上方圓弧＋兩條切線收到尖端，中間小圓；前後兩層做出厚度
  const r = 0.62, cy = 0.75, tipY = -1.25
  const d = cy - tipY
  const a = Math.asin(r / d)
  const ang = Math.PI / 2 - a
  for (const z of [-0.1, 0.1]) {
    parts.push([ring(0, cy, z, r, -ang, Math.PI + ang), r * 4.2 * 1.3])
    const tx = Math.cos(ang) * r, ty = cy - Math.sin(ang) * r
    parts.push([seg([tx, ty, z], [0, tipY, z]), 1.6], [seg([-tx, ty, z], [0, tipY, z]), 1.6])
    parts.push([ring(0, cy, z, 0.24), 0.24 * 6.3 * 1.3])
  }
  return build(parts, count, [0.32, -0.5, 0])
}

// 期中資料庫「富國不一定人人富」：各國財富階層的 3D 長條圖（4 個階層 × 5 個國家）
function wealthBars(count) {
  const parts = []
  const shares = [
    [0.08, 0.32, 0.6, 0.35],
    [0.05, 0.28, 0.67, 0.42],
    [0.12, 0.38, 0.5, 0.25],
    [0.02, 0.22, 0.76, 0.48],
    [0.1, 0.36, 0.54, 0.3],
  ]
  const w = 0.42, gap = 0.62, H = 3.4
  shares.forEach((row, z) => row.forEach((v, x) => {
    const h = Math.max(0.12, v * H)
    const cx = -0.93 + x * gap, cz = -1.1 + z * 0.55
    parts.push(...scale(boxEdges(cx, -1.4 + h / 2, cz, w, h, w * 0.8), 0.4))
  }))
  parts.push([seg([-1.4, -1.4, -1.5], [1.4, -1.4, -1.5]), 1.5], [seg([-1.4, -1.4, -1.5], [-1.4, 1.4, -1.5]), 1.5])
  for (let i = 1; i <= 4; i++) parts.push([seg([-1.4, -1.4 + i * 0.7, -1.5], [1.4, -1.4 + i * 0.7, -1.5]), 0.6])
  return build(parts, count, [0.2, -0.5, 0])
}

// 校務管理系統：後台畫面線框（側欄、統計卡、折線圖、表格）
function dashboard(count) {
  const parts = []
  const W = 4.2, H = 2.8
  parts.push(...scale(roundRect(0, 0, 0, W, H, 0.12), 1.4))
  parts.push([seg([-W / 2, H / 2 - 0.25, 0], [W / 2, H / 2 - 0.25, 0]), W * 0.6])
  for (let i = 0; i < 3; i++) parts.push([ring(-W / 2 + 0.18 + i * 0.15, H / 2 - 0.125, 0, 0.04), 0.15])
  const sx = -W / 2 + 0.75
  parts.push([seg([sx, H / 2 - 0.25, 0], [sx, -H / 2, 0]), 2])
  parts.push([rectFill(-W / 2 + 0.375, -0.125, -0.01, 0.75, H - 0.25), 0.9])
  for (let i = 0; i < 6; i++) parts.push([seg([-W / 2 + 0.15, 0.9 - i * 0.3, 0.01], [-W / 2 + 0.55, 0.9 - i * 0.3, 0.01]), 0.35])
  for (let i = 0; i < 3; i++) {
    const cx = sx + 0.62 + i * 1.12
    parts.push(...scale(roundRect(cx, 0.75, 0, 0.98, 0.6, 0.06), 0.8))
    parts.push([seg([cx - 0.35, 0.82, 0], [cx + 0.1, 0.82, 0]), 0.45], [seg([cx - 0.35, 0.62, 0], [cx - 0.05, 0.62, 0]), 0.25])
  }
  const chart = [[0, 0], [0.3, 0.2], [0.6, 0.1], [0.9, 0.38], [1.2, 0.3], [1.5, 0.52]]
  const ox = sx + 0.2, oy = -0.35
  for (let i = 0; i < chart.length - 1; i++) {
    parts.push([seg([ox + chart[i][0], oy + chart[i][1], 0.02], [ox + chart[i + 1][0], oy + chart[i + 1][1], 0.02]), 0.45])
  }
  parts.push(...scale(rectEdges(ox + 0.75, oy + 0.22, 0, 1.7, 0.75), 0.5))
  for (let i = 0; i < 4; i++) {
    const y = 0.05 - i * 0.28
    parts.push([seg([sx + 2.1, y, 0], [W / 2 - 0.15, y, 0]), 0.7])
    parts.push([seg([sx + 2.2, y - 0.13, 0], [sx + 2.7, y - 0.13, 0]), 0.22])
  }
  return build(parts, count, [0.12, -0.42, 0])
}

// 校園活動系統：活動票券（兩側半圓缺口、撕線、票面文字、QR 點陣）
function ticket(count) {
  const parts = []
  const W = 3.9, H = 1.9, nr = 0.24, cut = 1.0
  const x0 = -W / 2, x1 = W / 2, y0 = -H / 2, y1 = H / 2
  for (const z of [-0.06, 0.06]) {
    const k = z < 0 ? 0.5 : 1.3
    parts.push([seg([x0, y1, z], [x1, y1, z]), W * k], [seg([x0, y0, z], [x1, y0, z]), W * k])
    for (const x of [x0, x1]) {
      parts.push([seg([x, y0, z], [x, -nr, z]), (H / 2 - nr) * k], [seg([x, nr, z], [x, y1, z]), (H / 2 - nr) * k])
    }
    parts.push([ring(x0, 0, z, nr, -Math.PI / 2, Math.PI / 2), nr * 3.14 * k], [ring(x1, 0, z, nr, Math.PI / 2, Math.PI * 1.5), nr * 3.14 * k])
  }
  parts.push([() => { const t = Math.floor(R() * 14) / 14 + R() * 0.03; return [cut, lerp(y0, y1, t), 0.06] }, 1.4])
  parts.push([seg([x0 + 0.35, 0.45, 0.06], [x0 + 2.0, 0.45, 0.06]), 1.6])
  parts.push([seg([x0 + 0.35, 0.18, 0.06], [x0 + 1.5, 0.18, 0.06]), 0.9])
  parts.push([seg([x0 + 0.35, -0.3, 0.06], [x0 + 1.1, -0.3, 0.06]), 0.6], [seg([x0 + 1.4, -0.3, 0.06], [x0 + 2.4, -0.3, 0.06]), 0.8])
  parts.push([seg([x0 + 0.35, -0.55, 0.06], [x0 + 1.9, -0.55, 0.06]), 0.9])
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
    if (((i * 7 + j) * 2654435761) % 7 < 3 || (i < 2 && j < 2) || (i > 4 && j < 2) || (i < 2 && j > 4)) {
      parts.push([rectFill(cut + 0.28 + i * 0.09 + 0.05, -0.33 + j * 0.09 + 0.05, 0.06, 0.07, 0.07), 0.16])
    }
  }
  parts.push(...scale(rectEdges(cut + 0.6, -0.03, 0.06, 0.72, 0.72), 0.6))
  return build(parts, count, [0.25, -0.5, 0.08])
}

// 關於我：富士山（山稜線＋山頂積雪）、前方鳥居、後面一顆太陽
function fuji(count, { plane = false } = {}) {
  const parts = []
  const ridge = [[-2.3, -1.2], [-1.3, -0.55], [-0.55, 0.55], [-0.28, 0.92], [0.28, 0.92], [0.55, 0.55], [1.3, -0.55], [2.3, -1.2]]
  for (let i = 0; i < ridge.length - 1; i++) {
    const [ax, ay] = ridge[i], [bx, by] = ridge[i + 1]
    parts.push([seg([ax, ay, -0.6], [bx, by, -0.6]), Math.hypot(bx - ax, by - ay) * 1.6])
  }
  // 積雪鋸齒線
  const snow = [[-0.62, 0.42], [-0.42, 0.28], [-0.25, 0.45], [-0.05, 0.25], [0.15, 0.44], [0.36, 0.27], [0.62, 0.42]]
  for (let i = 0; i < snow.length - 1; i++) parts.push([seg([...snow[i], -0.6], [...snow[i + 1], -0.6]), 0.35])
  parts.push([() => { const x = (R() - 0.5) * 0.5; const top = 0.92; const y = lerp(0.45, top, R()); return Math.abs(x) < (top - y) * 0.8 + 0.25 ? [x, y, -0.6] : [x * 0.4, top - 0.02, -0.6] }, 0.6])
  parts.push([ring(1.35, 0.85, -0.9, 0.42), 2.6 * 0.9])
  // 鳥居：放在左前方，比山小，不要跟山重疊
  const tz = 0.6, tx = -1.75, ts = 0.6
  const T = (x, y) => [tx + x * ts, -1.25 + (y + 1.25) * ts, tz]
  parts.push([seg(T(-0.62, -1.25), T(-0.52, 0.0)), 0.9], [seg(T(0.62, -1.25), T(0.52, 0.0)), 0.9])
  parts.push([seg(T(-0.85, 0.12), T(0.85, 0.12)), 1.1], [seg(T(-0.95, 0.24), T(0.95, 0.24)), 1.2])
  parts.push([seg(T(-0.7, -0.18), T(0.7, -0.18)), 0.8], [seg(T(0, -0.18), T(0, 0.12)), 0.2])
  // 地面水平線
  parts.push([seg([-2.4, -1.25, 0], [2.4, -1.25, 0]), 1.6])
  if (plane) parts.push(...scale(airplane(-1.05, 1.55, -0.2, 1.15), 0.75))
  return build(parts, count, [0.08, -0.2, 0])
}

// 側面的客機：機身、駕駛艙、窗戶點、後掠機翼、尾翼，後面拖一條虛線航跡
function airplane(cx, cy, z, k) {
  const P = (x, y) => [cx + x * k, cy + y * k, z]
  const parts = []
  const L = 1.6, R0 = 0.16
  // 機身上下緣＋機頭圓弧＋機尾收窄
  parts.push([seg(P(-L / 2, R0), P(L / 2 - 0.2, R0)), 1.3], [seg(P(-L / 2 + 0.15, -R0), P(L / 2 - 0.2, -R0)), 1.2])
  parts.push([() => { const a = -Math.PI / 2 + R() * Math.PI; return P(L / 2 - 0.2 + Math.cos(a) * 0.22, Math.sin(a) * R0) }, 0.45])
  parts.push([seg(P(-L / 2, R0), P(-L / 2 - 0.12, 0.05)), 0.15], [seg(P(-L / 2 + 0.15, -R0), P(-L / 2 - 0.12, 0.05)), 0.3])
  // 駕駛艙窗
  parts.push([seg(P(L / 2 - 0.12, 0.07), P(L / 2 - 0.0, 0.02)), 0.08])
  // 窗戶
  for (let i = 0; i < 9; i++) parts.push([ring(cx + (-0.45 + i * 0.1) * k, cy + 0.05 * k, z, 0.012 * k), 0.012])
  // 主翼（往後掠，朝鏡頭外斜）
  parts.push([seg(P(0.15, -0.05), P(-0.25, -0.62)), 0.6], [seg(P(-0.25, -0.62), P(-0.38, -0.62)), 0.1], [seg(P(-0.38, -0.62), P(-0.12, -0.05)), 0.55])
  // 引擎
  parts.push([() => { const a = R() * Math.PI * 2; return P(-0.02 + Math.cos(a) * 0.12, -0.3 + Math.sin(a) * 0.05) }, 0.12])
  // 垂直尾翼與水平尾翼
  parts.push([seg(P(-L / 2 + 0.05, R0), P(-L / 2 - 0.1, 0.55)), 0.4], [seg(P(-L / 2 - 0.1, 0.55), P(-L / 2 - 0.25, 0.55)), 0.12], [seg(P(-L / 2 - 0.25, 0.55), P(-L / 2 - 0.12, 0.05)), 0.4])
  parts.push([seg(P(-L / 2 + 0.05, -0.02), P(-L / 2 - 0.2, -0.2)), 0.2], [seg(P(-L / 2 - 0.2, -0.2), P(-L / 2 - 0.08, 0.02)), 0.18])
  // 航跡虛線
  parts.push([() => { const t = Math.floor(R() * 10) / 10 + R() * 0.05; return P(-L / 2 - 0.3 - t * 1.6, 0.05 - t * 0.35) }, 0.7])
  return parts
}

// ESP32 開發板：PCB 外框（有厚度）、金屬屏蔽模組＋蛇形天線、兩排排針、USB-C、兩顆按鈕、LED
function esp32(count) {
  const parts = []
  const W = 1.55, H = 3.5
  for (const z of [-0.06, 0.06]) parts.push(...scale(roundRect(0, 0, z, W, H, 0.1), z > 0 ? 1.3 : 0.5))
  for (const [x, y] of [[-W / 2, -H / 2], [W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2]]) parts.push([seg([x * 0.94, y * 0.97, -0.06], [x * 0.94, y * 0.97, 0.06]), 0.05])
  // 模組：屏蔽罩＋天線
  const my = 0.95, mz = 0.12
  parts.push(...scale(boxEdges(0, my - 0.12, 0.09, 1.0, 1.1, 0.06), 1))
  parts.push([rectFill(0, my - 0.12, mz, 0.9, 1.0), 0.12])
  parts.push(...scale(rectEdges(0, my + 0.68, 0.08, 1.0, 0.42), 0.7))
  const zig = []
  for (let i = 0; i <= 8; i++) zig.push([-0.4 + i * 0.1, my + (i % 2 ? 0.82 : 0.55)])
  for (let i = 0; i < zig.length - 1; i++) parts.push([seg([...zig[i], 0.08], [...zig[i + 1], 0.08]), 0.22])
  // 模組上的刻字
  parts.push([seg([-0.3, my - 0.05, mz + 0.01], [0.3, my - 0.05, mz + 0.01]), 0.25], [seg([-0.2, my - 0.25, mz + 0.01], [0.2, my - 0.25, mz + 0.01]), 0.15])
  // 兩排排針（方形底座＋圓孔）
  for (const x of [-W / 2 + 0.14, W / 2 - 0.14]) {
    for (let i = 0; i < 19; i++) {
      const y = 1.35 - i * 0.165
      parts.push(...scale(rectEdges(x, y, 0.07, 0.11, 0.11), 0.12))
      parts.push([ring(x, y, 0.075, 0.03), 0.06])
    }
  }
  // USB-C
  parts.push(...scale(roundRect(0, -H / 2 + 0.12, 0.1, 0.5, 0.2, 0.08), 0.8))
  parts.push(...scale(boxEdges(0, -H / 2 + 0.12, 0.05, 0.5, 0.22, 0.12), 0.5))
  // 按鈕、LED、旁邊的小晶片
  for (const x of [-0.42, 0.42]) { parts.push(...scale(rectEdges(x, -H / 2 + 0.42, 0.08, 0.22, 0.16), 0.3)); parts.push([ring(x, -H / 2 + 0.42, 0.09, 0.045), 0.12]) }
  parts.push([ring(0.2, -0.65, 0.08, 0.04), 0.1])
  parts.push(...scale(boxEdges(-0.15, -0.75, 0.09, 0.36, 0.36, 0.05), 0.35))
  parts.push(...scale(boxEdges(0.25, -1.05, 0.09, 0.22, 0.14, 0.04), 0.2))
  const out = build(parts, count, [0.45, 0.2, -1.5])
  for (let i = 0; i < out.length; i++) out[i] *= 1.6
  return out
}

// 攝影機（剪片的代表）：機身、鏡頭一圈圈往前凸、上方兩個膠卷盤、提把、觀景窗、側邊螢幕
function cinemaCamera(count) {
  const parts = []
  // 機身
  parts.push(...scale(boxEdges(-0.2, -0.3, 0, 2.2, 1.4, 1.0), 1.1))
  parts.push([rectFill(-0.2, -0.3, 0.5, 2.2, 1.4), 0.4])
  // 鏡頭：往 +x 方向凸出的同心圓（yz 平面）
  const lens = [[0.95, 0.42], [1.2, 0.46], [1.45, 0.5], [1.75, 0.56], [1.95, 0.56]]
  for (const [x, r] of lens) parts.push([() => { const a = R() * Math.PI * 2; return [x, -0.3 + Math.cos(a) * r, Math.sin(a) * r] }, r * 3])
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; parts.push([seg([0.95, -0.3 + Math.cos(a) * 0.42, Math.sin(a) * 0.42], [1.95, -0.3 + Math.cos(a) * 0.56, Math.sin(a) * 0.56]), 0.18]) }
  parts.push([() => { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 0.36; return [1.97, -0.3 + Math.cos(a) * r, Math.sin(a) * r] }, 0.5])
  // 膠卷盤：兩個大圓＋輪輻＋中心
  for (const [x, rr] of [[-0.85, 0.62], [0.35, 0.55]]) {
    const y = 0.4 + rr
    parts.push([ring(x, y, 0, rr), rr * 4.5], [ring(x, y, 0, rr * 0.92), rr * 2])
    parts.push([ring(x, y, 0, 0.1), 0.3])
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; parts.push([seg([x + Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, 0], [x + Math.cos(a) * rr * 0.85, y + Math.sin(a) * rr * 0.85, 0]), 0.35]) }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 1.55; parts.push([ring(x + Math.cos(a) * rr * 0.5, y + Math.sin(a) * rr * 0.5, 0, rr * 0.22), 0.25]) }
  }
  // 觀景窗（往後）＋側邊螢幕
  parts.push(...scale(boxEdges(-1.55, -0.05, 0, 0.5, 0.34, 0.34), 0.5))
  parts.push(...scale(rectEdges(-0.55, -0.35, 0.52, 0.8, 0.55), 0.6))
  parts.push([seg([-0.8, -0.25, 0.53], [-0.35, -0.25, 0.53]), 0.15], [seg([-0.8, -0.42, 0.53], [-0.45, -0.42, 0.53]), 0.12])
  // 錄影紅點（REC）
  parts.push([ring(0.55, 0.1, 0.51, 0.07), 0.2])
  return build(parts, count, [0.18, -0.6, 0.02])
}

// 折線：依長度分配粒子
function poly(pts, w = 1, z = 0, close = false) {
  const out = []
  const P = close ? [...pts, pts[0]] : pts
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i].length === 3 ? P[i] : [P[i][0], P[i][1], z]
    const b = P[i + 1].length === 3 ? P[i + 1] : [P[i + 1][0], P[i + 1][1], z]
    out.push([seg(a, b), Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * w])
  }
  return out
}
// 參數曲線取樣成折線
const curve = (f, n, t0 = 0, t1 = 1) => Array.from({ length: n + 1 }, (_, i) => f(t0 + ((t1 - t0) * i) / n))
const ellipse = (cx, cy, z, rx, ry, a0 = 0, a1 = Math.PI * 2) => () => { const a = lerp(a0, a1, R()); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z] }

// 全罩安全帽（側面）：外殼、鏡片開口、下巴、通風孔、頸部襯墊
function helmet(count) {
  const parts = []
  for (const z of [-0.25, 0.25]) {
    const k = z > 0 ? 1.2 : 0.45
    // 外殼：後下方 → 頭頂 → 前方鏡片上緣
    parts.push(...poly(curve((t) => { const a = lerp(Math.PI * 1.08, -0.05, t); return [Math.cos(a) * 1.55, 0.15 + Math.sin(a) * 1.35] }, 40), k, z))
    // 下巴護罩往前凸、再收回下緣
    parts.push(...poly([[1.55, 0.08], [1.62, -0.45], [1.35, -1.05], [0.6, -1.25], [-0.4, -1.2], [-1.25, -0.95], [-1.45, -0.25]], k, z))
  }
  // 鏡片開口（只畫在外側）
  parts.push(...poly(curve((t) => { const a = lerp(Math.PI * 0.95, Math.PI * 0.05, t); return [0.55 + Math.cos(a) * 0.95, -0.05 + Math.sin(a) * 0.55] }, 24), 1.6, 0.27))
  parts.push(...poly([[1.5, -0.05], [1.35, -0.3], [-0.2, -0.35], [-0.4, -0.05]], 1.6, 0.27))
  // 鏡片反光斜線
  parts.push(...poly([[0.3, 0.35], [0.75, 0.1]], 1, 0.28), ...poly([[0.6, 0.42], [0.95, 0.22]], 0.8, 0.28))
  // 鏡片轉軸、頭頂通風孔、下巴通風孔
  parts.push([ring(-0.45, -0.15, 0.27, 0.12), 0.6])
  for (let i = 0; i < 3; i++) parts.push(...poly([[-0.2 + i * 0.25, 1.32 - i * 0.04], [0.0 + i * 0.25, 1.38 - i * 0.05]], 1.4, 0.2))
  for (let i = 0; i < 3; i++) parts.push(...poly([[1.25 - i * 0.05, -0.55 - i * 0.12], [1.42 - i * 0.04, -0.52 - i * 0.12]], 1.2, 0.27))
  // 兩側殼面連接線
  for (const [x, y] of [[-1.5, 0.3], [0, 1.5], [1.2, 1.0], [0.6, -1.25], [-1.25, -0.95]]) parts.push([seg([x, y, -0.25], [x, y, 0.25]), 0.15])
  return build(parts, count, [0.05, -0.35, 0])
}

// 山路：地面上一條 S 彎延伸到遠方，路緣、中線虛線、外側護欄，後面是山稜線
function mountainRoad(count) {
  const parts = []
  const center = (t) => [Math.sin(t * Math.PI * 1.6) * 1.1 * (1 - t * 0.3), -1.2, 2.2 - t * 5.5]
  const half = (t) => 0.42 * (1 - t * 0.35)
  const edge = (side) => curve((t) => { const [x, y, z] = center(t); return [x + side * half(t), y, z] }, 60)
  parts.push(...poly(edge(-1), 1.2), ...poly(edge(1), 1.2))
  parts.push([() => { const t = Math.floor(R() * 26) / 26 + R() * 0.016; const [x, y, z] = center(t); return [x, y + 0.005, z] }, 1.4])
  // 護欄：沿右側一排短柱＋上方橫桿
  const rail = curve((t) => { const [x, y, z] = center(t); return [x + half(t) + 0.15, y + 0.18, z] }, 60)
  parts.push(...poly(rail, 0.7))
  for (let i = 0; i <= 24; i++) { const t = i / 24; const [x, y, z] = center(t); const xx = x + half(t) + 0.15; parts.push([seg([xx, y, z], [xx, y + 0.18, z]), 0.08]) }
  // 遠山
  parts.push(...poly([[-3, -1.2, -3.6], [-2.1, 0.1, -3.6], [-1.4, -0.4, -3.6], [-0.4, 0.9, -3.6], [0.5, 0.1, -3.6], [1.3, 0.6, -3.6], [2.2, -0.3, -3.6], [3, -1.2, -3.6]], 0.8))
  return build(parts, count, [0.42, 0.25, 0])
}

// 行李箱＋登機證
function luggage(count) {
  const parts = []
  const x = -0.55
  parts.push(...scale(boxEdges(x, -0.25, 0, 1.5, 2.2, 0.75), 1.2))
  for (const dx of [-0.35, 0, 0.35]) parts.push([seg([x + dx, -1.3, 0.38], [x + dx, 0.8, 0.38]), 0.6])
  // 拉桿
  parts.push([seg([x - 0.3, 0.85, -0.2], [x - 0.3, 1.6, -0.2]), 0.5], [seg([x + 0.3, 0.85, -0.2], [x + 0.3, 1.6, -0.2]), 0.5], [seg([x - 0.3, 1.6, -0.2], [x + 0.3, 1.6, -0.2]), 0.4])
  // 輪子
  for (const [dx, dz] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) parts.push([() => { const a = R() * Math.PI * 2; return [x + dx, -1.45 + Math.sin(a) * 0.1, dz + Math.cos(a) * 0.1] }, 0.12])
  // 登機證：靠在旁邊，左邊票面、右邊存根
  const bx = 1.15, by = -0.5, bz = 0.55, W = 1.5, H = 0.8
  parts.push(...scale(roundRect(bx, by, bz, W, H, 0.06), 0.9))
  parts.push([() => { const t = Math.floor(R() * 9) / 9 + R() * 0.05; return [bx + 0.3, by - H / 2 + t * H, bz] }, 0.35])
  parts.push(...poly([[bx - 0.6, by + 0.2], [bx - 0.1, by + 0.2]], 1, bz), ...poly([[bx - 0.6, by + 0.02], [bx - 0.25, by + 0.02]], 1, bz))
  for (let i = 0; i < 10; i++) parts.push(...poly([[bx - 0.6 + i * 0.05, by - 0.3], [bx - 0.6 + i * 0.05, by - 0.12 - (i % 3) * 0.03]], 0.8, bz))
  // 小飛機圖示
  parts.push(...poly([[bx + 0.38, by + 0.12], [bx + 0.62, by + 0.12]], 1.5, bz), ...poly([[bx + 0.5, by + 0.22], [bx + 0.47, by + 0.12], [bx + 0.5, by + 0.02]], 1.5, bz))
  return build(parts, count, [0.12, -0.45, 0.05])
}

// 台北 101：基座、八節往外斜的竹節、頂部與尖塔
function taipei101(count) {
  const parts = []
  const add = (pts, w) => { for (const z of [-0.1, 0.1]) parts.push(...poly(pts.map(([x, y]) => [x, y, z]), z > 0 ? w : w * 0.4)) }
  // 基座（往上收）
  add([[-0.62, -2.1], [-0.48, -1.2], [0.48, -1.2], [0.62, -2.1]], 1.2)
  let y = -1.2
  for (let i = 0; i < 8; i++) {
    const h = 0.38
    add([[-0.36, y], [-0.46, y + h], [0.46, y + h], [0.36, y]], 1)
    // 竹節上的窗格線
    for (const x of [-0.18, 0, 0.18]) parts.push([seg([x * 0.95, y + 0.02, 0.1], [x * 1.15, y + h - 0.02, 0.1]), 0.12])
    y += h
  }
  // 頂部與尖塔
  add([[-0.32, y], [-0.22, y + 0.3], [0.22, y + 0.3], [0.32, y]], 1)
  add([[-0.12, y + 0.3], [-0.08, y + 0.6], [0.08, y + 0.6], [0.12, y + 0.3]], 1)
  parts.push([seg([0, y + 0.6, 0], [0, y + 1.15, 0]), 0.9])
  // 兩側的如意裝飾
  parts.push([ring(-0.5, -1.0, 0.12, 0.09), 0.25], [ring(0.5, -1.0, 0.12, 0.09), 0.25])
  // 地面
  parts.push(...poly([[-1.5, -2.1], [1.5, -2.1]], 0.8, 0))
  return build(parts, count, [0.05, -0.3, 0])
}

// 樹莓派＋鏡頭模組（跌倒偵測用的那套）
function raspberryPi(count) {
  const parts = []
  const W = 3.0, H = 2.0
  for (const z of [-0.05, 0.05]) parts.push(...scale(roundRect(0, 0, z, W, H, 0.12), z > 0 ? 1.2 : 0.4))
  for (const [x, y] of [[-1.3, 0.8], [1.0, 0.8], [-1.3, -0.8], [1.0, -0.8]]) parts.push([ring(x, y, 0.06, 0.08), 0.3])
  // 40 針排針（兩排）
  for (let i = 0; i < 20; i++) for (const yy of [0.84, 0.72]) parts.push([ring(-1.05 + i * 0.11, yy, 0.12, 0.025), 0.035])
  parts.push(...scale(rectEdges(0.0, 0.78, 0.1, 2.25, 0.25), 0.4))
  // SoC、記憶體
  parts.push(...scale(boxEdges(-0.45, 0.05, 0.12, 0.6, 0.6, 0.08), 0.6), [rectFill(-0.45, 0.05, 0.16, 0.5, 0.5), 0.15])
  parts.push(...scale(boxEdges(0.3, 0.05, 0.1, 0.45, 0.35, 0.05), 0.35))
  // 右側 USB、網路孔
  parts.push(...scale(boxEdges(1.3, 0.55, 0.25, 0.55, 0.45, 0.4), 0.6), ...scale(boxEdges(1.3, 0.0, 0.25, 0.55, 0.45, 0.4), 0.6), ...scale(boxEdges(1.3, -0.6, 0.28, 0.6, 0.55, 0.45), 0.7))
  // 鏡頭模組：小板子＋鏡頭圓圈，用排線接到板子
  const cx = -1.0, cy = -1.75, cz = 0.4
  parts.push(...scale(rectEdges(cx, cy, cz, 0.8, 0.8), 0.6))
  for (const r of [0.22, 0.15, 0.07]) parts.push([ring(cx, cy, cz + 0.02, r), r * 3])
  parts.push(...poly([[cx - 0.2, cy + 0.4, cz], [cx - 0.2, -0.75, 0.1]], 0.5), ...poly([[cx + 0.2, cy + 0.4, cz], [cx + 0.2, -0.75, 0.1]], 0.5))
  return build(parts, count, [0.55, -0.25, 0.08])
}

// 遊戲手把
function gamepad(count) {
  const parts = []
  // 外框：上緣、兩側握把、下緣中間
  const outline = [
    ...curve((t) => [lerp(-1.1, 1.1, t), 0.75 + Math.sin(t * Math.PI) * 0.08], 16),
    ...curve((t) => { const a = lerp(Math.PI / 2, -Math.PI * 0.6, t); return [1.1 + Math.cos(a) * 0.75, Math.sin(a) * 0.75] }, 20),
    [1.35, -1.25], ...curve((t) => { const a = lerp(-0.2, -Math.PI + 0.2, t); return [1.0 + Math.cos(a) * 0.35, -1.25 + Math.sin(a) * 0.3] }, 10),
    [0.45, -0.55], [-0.45, -0.55],
    ...curve((t) => { const a = lerp(-0.2, -Math.PI + 0.2, t); return [-1.0 + Math.cos(a) * 0.35, -1.25 + Math.sin(a) * 0.3] }, 10),
    [-1.35, -1.25],
    ...curve((t) => { const a = lerp(-Math.PI * 0.4, -Math.PI * 1.5, t); return [-1.1 + Math.cos(a) * 0.75, Math.sin(a) * 0.75] }, 20),
  ]
  for (const z of [-0.12, 0.12]) parts.push(...poly(outline, z > 0 ? 1.2 : 0.4, z, true))
  // 十字鍵
  const dx = -1.15, dy = 0.1, a = 0.1, b = 0.3
  parts.push(...poly([[dx - a, dy + b], [dx + a, dy + b], [dx + a, dy + a], [dx + b, dy + a], [dx + b, dy - a], [dx + a, dy - a], [dx + a, dy - b], [dx - a, dy - b], [dx - a, dy - a], [dx - b, dy - a], [dx - b, dy + a], [dx - a, dy + a]], 1.2, 0.13, true))
  // 四顆按鈕
  for (const [x, y] of [[1.15, 0.38], [1.15, -0.18], [0.87, 0.1], [1.43, 0.1]]) parts.push([ring(x, y, 0.13, 0.11), 0.5])
  // 兩支搖桿
  for (const x of [-0.45, 0.45]) { parts.push([ring(x, -0.25, 0.13, 0.24), 1.1], [ring(x, -0.25, 0.2, 0.15), 0.6]) }
  // 中間的小按鍵
  parts.push(...poly([[-0.3, 0.42], [-0.12, 0.42]], 1, 0.13), ...poly([[0.12, 0.42], [0.3, 0.42]], 1, 0.13))
  return build(parts, count, [0.45, -0.3, 0])
}

// 記帳：一疊疊錢幣＋往上的長條圖與趨勢箭頭
function coins(count) {
  const parts = []
  const stacks = [[-1.6, 3], [-1.0, 5], [-0.4, 7]]
  for (const [x, n] of stacks) {
    for (let i = 0; i < n; i++) {
      const y = -1.3 + i * 0.14
      parts.push([ellipse(x, y, 0, 0.28, 0.09), 0.5])
      parts.push([() => { const a = R() * Math.PI; return [x + Math.cos(a) * 0.28, y - Math.sin(a) * 0.09 - R() * 0.1, 0] }, 0.25])
    }
    const top = -1.3 + (n - 1) * 0.14
    parts.push([ellipse(x, top, 0, 0.16, 0.05), 0.2])
  }
  // 長條圖
  const bars = [0.5, 0.9, 0.75, 1.3, 1.8]
  bars.forEach((h, i) => parts.push(...scale(rectEdges(0.4 + i * 0.36, -1.35 + h / 2, -0.3, 0.24, h), 0.6)))
  parts.push(...poly([[0.25, -1.35], [2.15, -1.35]], 1, -0.3))
  // 趨勢線＋箭頭
  const tr = [[0.35, -0.6], [0.8, -0.25], [1.15, -0.45], [1.6, 0.15], [2.0, 0.65]]
  parts.push(...poly(tr.map(([x, y]) => [x, y, -0.2]), 1.3))
  parts.push(...poly([[1.78, 0.62, -0.2], [2.0, 0.65, -0.2], [1.95, 0.42, -0.2]], 1.3))
  return build(parts, count, [0.2, -0.35, 0])
}

// 剪輯：上面聲波、中間播放頭、下面字幕條和時間軸軌道
function waveform(count) {
  const parts = []
  const n = 56
  for (let i = 0; i < n; i++) {
    const x = -2.2 + (i / (n - 1)) * 4.4
    const h = (0.15 + Math.abs(Math.sin(i * 0.55) * Math.sin(i * 0.17 + 1)) * 0.75) * (0.7 + ((i * 7919) % 13) / 30)
    parts.push(...poly([[x, 0.55 - h], [x, 0.55 + h]], 0.9))
  }
  // 播放頭
  parts.push(...poly([[0.35, -1.5, 0.05], [0.35, 1.55, 0.05]], 1.2), ...poly([[0.25, 1.62, 0.05], [0.45, 1.62, 0.05], [0.35, 1.5, 0.05]], 1.2, 0, true))
  // 字幕條
  parts.push(...scale(roundRect(0, -0.55, 0.05, 2.6, 0.42, 0.12), 0.9))
  parts.push(...poly([[-1.0, -0.55, 0.06], [0.75, -0.55, 0.06]], 1.3))
  // 時間軸軌道
  for (const [x0, x1, y] of [[-2.2, -0.6, -1.1], [-0.5, 1.2, -1.1], [1.3, 2.2, -1.1], [-2.2, 0.1, -1.45], [0.2, 2.2, -1.45]]) parts.push(...scale(rectEdges((x0 + x1) / 2, y, 0, x1 - x0, 0.24), 0.5))
  return build(parts, count, [0.15, -0.35, 0])
}

export const WIREFRAMES = { helmet, road: mountainRoad, luggage, tower101: taipei101, raspi: raspberryPi, gamepad, coins, waveform, fuji, fujiPlane: (n) => fuji(n, { plane: true }), esp32, camera: cinemaCamera, phone: phoneAgent, blocks: blockBlast, map: foodMap, wealth: wealthBars, sms: dashboard, ticket }
