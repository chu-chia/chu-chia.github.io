// 開發用調參面板：拖拉即時生效，「複製參數」把目前數值複製成 JSON。
// 只在 npm run dev 載入，build 出去的正式網站不會有。
const PARAMS = [
  ['uMRadius', '滑鼠影響半徑', 0.3, 3, 0.05],
  ['uMForce', '整體力道', 0, 15, 0.1],
  ['uMDrag', '順著滑鼠方向帶走', 0, 5, 0.05],
  ['uMPush', '往外撥開（靜止也有）', 0, 2, 0.05],
  ['uMPushSpd', '往外撥開（隨速度）', 0, 3, 0.05],
  ['uMSpeedCap', '滑鼠速度上限', 1, 40, 0.5],
  ['uTether', '拉回力道', 0, 60, 0.5],
  ['uTetherStart', '超過多遠開始拉回', 0, 3, 0.05],
  ['uFarDamp', '遠離時煞車', 0, 10, 0.1],
  ['uDamp', '整體阻尼', 0.5, 10, 0.1],
  ['uSpring', '回位彈力', 1, 20, 0.1],
  ['uBurstStr', '點擊爆開強度', 0, 3, 0.05],
]

export function createTuner(sim) {
  const box = document.createElement('div')
  box.id = 'tuner'
  box.innerHTML = `<b>粒子調參</b>` +
    PARAMS.map(([k, label, min, max, step]) => `
      <label><span>${label}</span><output data-o="${k}"></output>
      <input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${sim[k].value}"></label>`).join('') +
    `<div class="t-row"><button data-copy>複製參數</button><button data-reset>還原</button><button data-hide>收合</button></div>`
  document.body.appendChild(box)
  const defaults = Object.fromEntries(PARAMS.map(([k]) => [k, sim[k].value]))
  const show = () => PARAMS.forEach(([k]) => { box.querySelector(`[data-o="${k}"]`).textContent = (+sim[k].value).toFixed(2) })
  show()
  box.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { sim[k].value = +e.target.value; show() } })
  // 面板上的操作不要觸發換頁、爆開
  for (const ev of ['wheel', 'pointerdown', 'keydown', 'touchstart']) box.addEventListener(ev, (e) => e.stopPropagation())
  box.querySelector('[data-copy]').onclick = async (e) => {
    const json = JSON.stringify(Object.fromEntries(PARAMS.map(([k]) => [k, +(+sim[k].value).toFixed(2)])))
    await navigator.clipboard.writeText(json)
    e.target.textContent = '已複製'
    setTimeout(() => (e.target.textContent = '複製參數'), 1200)
  }
  box.querySelector('[data-reset]').onclick = () => {
    PARAMS.forEach(([k]) => { sim[k].value = defaults[k]; box.querySelector(`[data-k="${k}"]`).value = defaults[k] })
    show()
  }
  box.querySelector('[data-hide]').onclick = () => box.classList.toggle('min')
}
