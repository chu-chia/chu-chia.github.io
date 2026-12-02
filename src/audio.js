// 環境音與粒子音效都用 Web Audio 即時合成，不用外部音檔，也沒有版權問題。
export class Sound {
  constructor() {
    this.ctx = null
    this.on = false
  }

  init() {
    const ctx = new AudioContext()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    // 白噪音緩衝，給沙沙聲與爆開聲共用
    const len = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1

    // 低頻氛圍：兩個稍微走音的正弦波＋濾過的噪音，濾波器慢慢呼吸
    const drone = ctx.createGain()
    drone.gain.value = 0.5
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 380
    lp.Q.value = 0.7
    drone.connect(lp).connect(this.master)
    for (const [f, g] of [[55, 0.16], [82.6, 0.1], [110.3, 0.05]]) {
      const o = ctx.createOscillator()
      o.frequency.value = f
      const og = ctx.createGain()
      og.gain.value = g
      o.connect(og).connect(drone)
      o.start()
    }
    const n = ctx.createBufferSource()
    n.buffer = this.noise
    n.loop = true
    const ng = ctx.createGain()
    ng.gain.value = 0.05
    n.connect(ng).connect(drone)
    n.start()
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoG = ctx.createGain()
    lfoG.gain.value = 160
    lfo.connect(lfoG).connect(lp.frequency)
    lfo.start()
  }

  toggle() {
    if (!this.ctx) this.init()
    this.ctx.resume()
    this.on = !this.on
    const t = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setTargetAtTime(this.on ? 0.55 : 0, t, 0.4)
    return this.on
  }

  // 粒子重組：帶通濾波的噪音由低掃到高再落下
  whoosh(duration = 1.6) {
    if (!this.on) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.2
    bp.frequency.setValueAtTime(260, t)
    bp.frequency.exponentialRampToValueAtTime(2600, t + duration * 0.45)
    bp.frequency.exponentialRampToValueAtTime(500, t + duration)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.22, t + duration * 0.4)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(bp).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + duration + 0.05)
  }

  // 點擊爆開：低頻一下＋短促的高頻碎裂
  burst() {
    if (!this.on) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(120, t)
    o.frequency.exponentialRampToValueAtTime(38, t + 0.35)
    const og = ctx.createGain()
    og.gain.setValueAtTime(0.5, t)
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
    o.connect(og).connect(this.master)
    o.start(t)
    o.stop(t + 0.45)
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2400
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.18, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    src.connect(hp).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + 0.55)
  }
}
