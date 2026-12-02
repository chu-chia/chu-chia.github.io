// 換頁時取消舊的平滑捲動，讓說明文字從序號和標題開始。
export function resetSectionScroll(section) {
  section.querySelector('.section-inner').scrollTop = 0
}
