/** Synthesised sound effects (Web Audio): no audio files to download. */
export class Sound {
  on = true
  private ctx?: AudioContext
  private out?: GainNode
  private noise?: AudioBuffer
  private carve?: { gain: GainNode; filter: BiquadFilterNode }
  private grind?: { gain: GainNode }

  /** Call from a tap or key press: browsers only start audio after one. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.out = this.ctx.createGain()
      this.out.connect(this.ctx.destination)
      const n = this.ctx.sampleRate * 2
      this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate)
      const d = this.noise.getChannelData(0)
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
      this.carve = this.loop(600, 0.9, 'bandpass')
      this.grind = { gain: this.loop(3200, 2, 'highpass').gain }
    }
    void this.ctx.resume()
    this.setOn(this.on)
  }

  setOn(on: boolean) {
    this.on = on
    if (this.out) this.out.gain.value = on ? 0.5 : 0
  }

  /** Wind and snow hiss that follows the speed (m/s). Pass 0 to silence it. */
  carving(speed: number, grinding: boolean) {
    if (!this.ctx || !this.carve || !this.grind) return
    const t = this.ctx.currentTime
    this.carve.gain.gain.setTargetAtTime(speed ? 0.03 + speed * 0.0035 : 0, t, 0.1)
    this.carve.filter.frequency.setTargetAtTime(300 + speed * 22, t, 0.1)
    this.grind.gain.gain.setTargetAtTime(grinding ? 0.06 : 0, t, 0.03)
  }

  play(name: 'jump' | 'land' | 'stumble' | 'crash' | 'coin' | 'boost' | 'shield' | 'shieldBreak' | 'trick' | 'click') {
    const c = this.ctx
    if (!c || !this.on) return
    switch (name) {
      case 'jump': return this.sweep(180, 420, 0.18, 'sine', 0.12)
      case 'land': return this.thump(0.2, 90)
      case 'stumble': return this.thump(0.25, 70), this.burst(900, 0.2, 0.08)
      case 'crash': return this.thump(0.6, 55), this.burst(500, 0.6, 0.35)
      case 'coin': return this.tone(988, 0.07, 'square', 0.05), this.tone(1319, 0.14, 'square', 0.05, 0.07)
      case 'boost': return this.sweep(200, 1200, 0.5, 'sawtooth', 0.07)
      case 'shield': return [660, 880, 1320].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.08, i * 0.07))
      case 'shieldBreak': return this.burst(3500, 0.35, 0.2)
      case 'trick': return [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.08, i * 0.05))
      case 'click': return this.tone(440, 0.05, 'square', 0.04)
    }
  }

  private loop(freq: number, q: number, type: BiquadFilterType) {
    const c = this.ctx!
    const src = c.createBufferSource()
    src.buffer = this.noise!
    src.loop = true
    const filter = c.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = c.createGain()
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(this.out!)
    src.start()
    return { gain, filter }
  }

  private tone(freq: number, len: number, type: OscillatorType, vol: number, delay = 0) {
    const c = this.ctx!
    const t = c.currentTime + delay
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(this.out!)
    o.start(t)
    o.stop(t + len)
  }

  private sweep(from: number, to: number, len: number, type: OscillatorType, vol: number) {
    const c = this.ctx!
    const t = c.currentTime
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + len)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(this.out!)
    o.start(t)
    o.stop(t + len)
  }

  private thump(vol: number, freq: number) {
    const c = this.ctx!
    const t = c.currentTime
    const o = c.createOscillator()
    const g = c.createGain()
    o.frequency.setValueAtTime(freq * 2, t)
    o.frequency.exponentialRampToValueAtTime(freq / 2, t + 0.25)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(g).connect(this.out!)
    o.start(t)
    o.stop(t + 0.3)
  }

  private burst(freq: number, len: number, vol: number) {
    const c = this.ctx!
    const t = c.currentTime
    const src = c.createBufferSource()
    src.buffer = this.noise!
    const f = c.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = freq
    const g = c.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(f).connect(g).connect(this.out!)
    src.start(t)
    src.stop(t + len)
  }
}
