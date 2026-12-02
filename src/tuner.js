// 開發用亮度調整面板：npm run dev 時網址加 ?tune 才載入，build 出去的正式網站不會有。
// 調「顯示粒子數」會即時重算形狀；「複製參數」把數值複製成 JSON，貼回 shapes.js 的 VISIBLE 與 main.js 的 look.brightness。
import { VISIBLE, BALANCE, FULL, visiblePoints } from './shapes.js'

export function createTuner({ names, shapes, morph, look, currentName, pauseHero, setSpin }) {
  const box = document.createElement('div')
  box.id = 'tuner'
  box.innerHTML = `
    <b>亮度調整</b>
    <label class="t-pick"><span>形狀</span>
      <select data-shape><option value="">（跟著目前畫面）</option>${names.map((n) => `<option>${n}</option>`).join('')}</select></label>
    <label><span>顯示粒子數（越多越亮）</span><output data-o="count"></output>
      <input type="range" data-k="count" min="2000" max="${FULL}" step="1000"></label>
    <label class="t-balance"><span>輪胎比例（車身粒子搬到輪胎）</span><output data-o="balance"></output>
      <input type="range" data-k="balance" min="0.1" max="0.6" step="0.01"></label>
    <label><span>全站亮度</span><output data-o="opacity"></output>
      <input type="range" data-k="opacity" min="0.2" max="1.5" step="0.05" value="${look.brightness}"></label>
    <label><span>首頁轉動幅度</span><output data-o="spin"></output>
      <input type="range" data-k="spin" min="0" max="1" step="0.02" value="${look.heroSpin}"></label>
    <label class="t-check"><input type="checkbox" data-pause> 暫停首頁輪播</label>
    <div class="t-row"><button data-copy>複製參數</button><button data-hide>收合</button></div>`
  document.body.appendChild(box)
  const $shape = box.querySelector('[data-shape]')
  const $count = box.querySelector('[data-k="count"]')
  const $opacity = box.querySelector('[data-k="opacity"]')
  const $balance = box.querySelector('[data-k="balance"]')
  const target = () => $shape.value || currentName()
  const show = () => {
    const n = target()
    $count.value = VISIBLE[n] || FULL
    box.querySelector('[data-o="count"]').textContent = `${n}：${VISIBLE[n] || FULL}${VISIBLE[n] ? '' : '（不限）'}`
    // 輪胎比例只有機車（ninja）有
    box.querySelector('.t-balance').style.display = n in BALANCE ? '' : 'none'
    if (n in BALANCE) { $balance.value = BALANCE[n]; box.querySelector('[data-o="balance"]').textContent = BALANCE[n].toFixed(2) }
    box.querySelector('[data-o="spin"]').textContent = look.heroSpin.toFixed(2)
    box.querySelector('[data-o="opacity"]').textContent = look.brightness.toFixed(2)
  }
  show()
  // 目前畫面換了形狀，面板跟著更新
  setInterval(() => { if (!$shape.value && document.activeElement !== $count && document.activeElement !== $balance) show() }, 500)

  $shape.addEventListener('change', () => {
    show()
    if ($shape.value) morph.setTarget(shapes[$shape.value])
  })
  $count.addEventListener('input', () => {
    const n = target()
    // 拉到最右邊＝不限（全部粒子都顯示）
    if (+$count.value >= FULL - 1000) delete VISIBLE[n]
    else VISIBLE[n] = +$count.value
    shapes[n] = visiblePoints(n)
    morph.setTarget(shapes[n])
    show()
  })
  $balance.addEventListener('input', () => {
    const n = target()
    BALANCE[n] = +$balance.value
    shapes[n] = visiblePoints(n)
    morph.setTarget(shapes[n])
    show()
  })
  box.querySelector('[data-k="spin"]').addEventListener('input', (e) => { look.heroSpin = +e.target.value; setSpin(); show() })
  $opacity.addEventListener('input', () => {
    // 目前亮度依比例跟著變，之後換頁也用新的基準
    morph.uniforms.uOpacity.value *= +$opacity.value / look.brightness
    look.brightness = +$opacity.value
    show()
  })
  box.querySelector('[data-pause]').addEventListener('change', (e) => pauseHero(e.target.checked))
  // 面板上的操作不要觸發換頁、爆開
  for (const ev of ['wheel', 'pointerdown', 'keydown', 'touchstart']) box.addEventListener(ev, (e) => e.stopPropagation())
  box.querySelector('[data-copy]').onclick = async (e) => {
    const json = JSON.stringify({ VISIBLE, BALANCE, brightness: look.brightness, heroSpin: look.heroSpin })
    await navigator.clipboard.writeText(json)
    e.target.textContent = '已複製'
    setTimeout(() => (e.target.textContent = '複製參數'), 1200)
  }
  box.querySelector('[data-hide]').onclick = () => box.classList.toggle('min')
}
