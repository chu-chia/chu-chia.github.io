const LABELS = {
  ninja: '重機',
  road: '山路',
  helmet: '全罩安全帽',
  fujiPlane: '日本旅行',
  tower101: '台北 101',
  luggage: '行李箱',
  esp32: 'ESP32',
  raspi: 'Raspberry Pi ＋鏡頭',
  camera: '攝影機',
  waveform: '影片剪輯',
  gamepad: '遊戲手把',
  coins: '記帳',
}

export const heroShapeLabel = (shape) => LABELS[shape] || ''

// 線框的點都落在少數線段上；顯示一小部分即可保留輪廓，也避免重疊成白塊。
export function heroVisualProfile(shape) {
  return shape === 'ninja'
    ? { density: 0.5, size: 17, opacity: 0.72 }
    : { density: 0.14, size: 13, opacity: 0.7 }
}
