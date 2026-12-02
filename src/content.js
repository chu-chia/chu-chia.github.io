// 網頁所有文字內容。shape 對應 shapes.js 裡的形狀設定。

export const hero = {
  shape: 'name',
  en: 'ALLEN CHU',
  sub: 'Developer · Maker · Rider',
}

export const projects = [
  {
    id: 'ar',
    shape: 'ar',
    title: 'AR Workspace',
    zh: 'AR 空間工作台',
    line: '把 Mac 上 5760×2160 的超寬虛擬螢幕放進 AR 眼鏡：轉頭就看到不同的 App，用手勢抓起視窗搬來搬去。',
    tags: ['TypeScript', 'WebRTC', 'MediaPipe', 'Electron', 'Swift', 'IMU'],
    body: '一般螢幕只有一塊，AR 眼鏡可以把整面牆當螢幕。我把超寬的虛擬螢幕貼到一個環繞的弧面上，依照頭轉的角度顯示對應的那一段，再用鏡頭辨識雙手手勢操作真實的 App。',
    points: [
      '頭部追蹤：讀眼鏡 IMU（1000 Hz），自適應平滑加 16 ms 預測，yaw 漂移壓到每分鐘 0.1°',
      '雙手手勢：捏合＝點擊、握拳＝抓視窗、兩指併攏＝捲動',
      '熱鍵把視窗搬到六格位置，看著哪個視窗就能讓它原地浮出',
      '眼鏡到貨前，先用 iPhone 當眼鏡，透過 WebRTC 即時串流驗證',
    ],
    shots: [null, null],
  },
  {
    id: 'jarvis',
    shape: 'jarvis',
    title: 'Jarvis',
    zh: '賈維斯 智慧助理',
    line: '幫 iPhone Siri 接上一顆擴充大腦：捷徑負責收音、拍照和朗讀，後端理解你要做什麼，幫你記待辦、記帳、查天氣路況。',
    tags: ['Spring Boot 4', 'Java 21', 'React 19', 'LLM', 'Docker', 'iOS Shortcuts'],
    body: '對著 iPhone 說一句話，捷徑把語音轉成文字送到家裡的伺服器，後端判斷意圖、呼叫工具，再把答案念回來。網頁介面是一顆會隨對話狀態變化的資料球。',
    points: [
      'Spring Boot 4 後端：Session、工具呼叫迴圈、自動化規則、SSE 即時推送',
      'LLM 多層備援：Gemini 額度用完自動切換，對話也能交給 Claude Code／Codex 側車',
      '生活工具：待辦、記帳、中央氣象署天氣、Google Maps 路況與常用地點',
      '透過 Tailscale，出門在外也能用 iPhone 捷徑連回家',
    ],
    shots: ['/shots/jarvis-ar-u1-idle.jpg', '/shots/jarvis-ar-u3-answer.jpg'],
  },
  {
    id: 'ride',
    shape: 'ride',
    title: 'RideTrace',
    zh: '騎跡 車隊即時定位',
    line: '整隊一起出發，一個都不少。騎車時每個人都看得到全隊位置，有人落隊、失聯或偏離路線會自動通知，騎完還能整隊回放。',
    tags: ['Redis 8', 'FastAPI', 'MapLibre GL', 'WebSocket', 'PWA', 'Valhalla'],
    body: '跟朋友騎山路最常發生的事：有人落隊沒人發現、在岔路走散、到了集合點不知道誰還沒到。騎跡是 DBMS 課程的 Redis 個人專題，重點是用 Redis 的進階功能，處理 SQL 不擅長的即時、地理和時間序列資料。',
    points: [
      '一筆 GPS 回報用一個 Pipeline 送出：GEO 位置、Stream 軌跡、TimeSeries、心跳 TTL、Pub/Sub 推播',
      'Streams＋Consumer Group 分三組 Worker 處理統計、警示和推播，當掉的工作自動接手',
      'RediSearch 做 15.6 萬筆地名中文搜尋，GEOSHAPE 判斷你在哪個鄉鎮',
      '戰情室：3D 自動運鏡、事件流、海拔剖面，沿途天氣與路況',
    ],
    links: [{ label: 'REPORT ↗', href: 'https://chu-chia.github.io/ride-trace/' }],
    shots: ['/shots/ride-replay.jpg', '/shots/ride-war.jpg', '/shots/ride-plan.jpg'],
  },
]
