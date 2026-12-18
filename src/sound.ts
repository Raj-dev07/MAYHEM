import { clamp } from './atlas'
export class AudioBus {
  ctx?: AudioContext
  master!: GainNode
  engine!: OscillatorNode
  volume!: GainNode
  noise!: GainNode
  filter!: BiquadFilterNode
  lastBeat = 0
  step = 0
  lastThunder = 0
  start() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = (this.ctx = new AudioContext())
    this.master = c.createGain()
    this.master.gain.value = 0
    this.master.connect(c.destination)
    this.engine = c.createOscillator()
    this.engine.type = 'triangle'
    this.volume = c.createGain()
    this.engine.connect(this.volume).connect(this.master)
    this.engine.start()
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      a = buf.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = buf
    src.loop = true
    this.noise = c.createGain()
    this.filter = c.createBiquadFilter()
    src.connect(this.filter).connect(this.noise).connect(this.master)
    src.start()
  }
  tone(
    freq: number,
    duration = 0.18,
    volume = 0.09,
    end = freq,
    pan = 0,
    type: OscillatorType = 'sine',
  ) {
    const c = this.ctx
    if (!c) return
    const o = c.createOscillator(),
      v = c.createGain(),
      p = c.createStereoPanner()
    p.pan.value = clamp(pan, -1, 1)
    o.type = type
    o.frequency.value = freq
    o.frequency.exponentialRampToValueAtTime(end, c.currentTime + duration)
    v.gain.setValueAtTime(volume, c.currentTime)
    v.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration)
    o.connect(v).connect(p).connect(this.master)
    o.start()
    o.stop(c.currentTime + duration)
  }
  update(
    on: boolean,
    rpm: number,
    speed: number,
    wet: boolean,
    sea: boolean,
    step: boolean,
    radio: boolean,
    siren: number | null,
    storm: boolean,
  ) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime
    this.master.gain.setTargetAtTime(on ? 0.7 : 0, t, 0.035)
    this.engine.frequency.setTargetAtTime(30 + rpm / 48, t, 0.05)
    this.volume.gain.setTargetAtTime(rpm ? 0.1 : 0, t, 0.1)
    this.filter.frequency.value = wet ? 3600 : 640
    this.noise.gain.setTargetAtTime(
      0.024 + speed * 0.002 + (wet ? 0.094 : 0) + (sea ? 0.1 + 0.06 * Math.sin(t) : 0),
      t,
      0.13,
    )
    if (step && t > this.step) {
      this.tone(sea ? 177 : 95, 0.115, 0.128, 36)
      this.step = t + (speed > 5 ? 0.214 : 0.369)
    }
    if (storm && t - this.lastThunder > 13) {
      this.tone(72, 2.8, 0.34, 19, 0, 'sawtooth')
      this.lastThunder = t
    }
    if (t * 4 >= this.lastBeat) {
      this.lastBeat = Math.floor(t * 4) + 1
      const b = this.lastBeat % 16
      if (siren !== null && b % 2 === 0) this.tone(545, 0.51, 0.063, 935, siren)
      if (!wet && b === 0 && Math.random() > 0.61)
        this.tone(1480, 0.25, 0.028, 2350, Math.random() * 2 - 1)
      if (radio) {
        const note = [55, 82.41, 73.42, 65.41][Math.floor(this.lastBeat / 16) % 4]
        this.tone(
          note * (b % 4 === 0 ? 1 : [4, 6, 8, 9, 12][b % 5]),
          0.34,
          0.065,
          undefined,
          0.4 * Math.sin(b),
          'triangle',
        )
        if (b % 4 === 0) this.tone(100, 0.21, 0.16, 35)
      }
    }
  }
}
