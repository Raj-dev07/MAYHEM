import { clamp } from './atlas'
import { get, set } from 'idb-keyval'
export type Settings = {
  quality: number
  shadow: boolean
  adaptive: boolean
  sensitivity: number
  sound: boolean
  stats: boolean
  left: boolean
  manual: boolean
  touch: boolean
  radio: boolean
}
export const read = (key: string) => get(key).catch(() => undefined)
export const write = (key: string, value: unknown) =>
  set(key, value)
    .then(() => true)
    .catch(() => false)
export class Input {
  keys = new Set<string>()
  touch = new Map<number, string>()
  stick = -1
  look = -1
  x = 0
  y = 0
  lx = 0
  ly = 0
  dx = 0
  dy = 0
  lastPad = new Set<string>()
  constructor(
    public options: Settings,
    public command: (key: string) => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        if (e.code !== 'Escape') return
      }
      if (!e.repeat) this.command(e.code)
      this.keys.add(e.code)
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault()
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.reset())
    document.addEventListener('pointerdown', (e) => {
      const el = e.target as HTMLElement
      if (el.id === 'world') {
        this.look = e.pointerId
        this.lx = e.clientX
        this.ly = e.clientY
      }
      const button = el.closest<HTMLElement>('[data-key]')
      if (button) {
        const key = button.dataset.key!
        this.touch.set(e.pointerId, key)
        button.setPointerCapture(e.pointerId)
        if (key === 'stick') {
          this.stick = e.pointerId
          this.move(e)
        } else this.command(key)
      }
    })
    document.addEventListener('pointermove', (e) => this.move(e))
    for (const name of ['pointerup', 'pointercancel'])
      document.addEventListener(name, (ev) => {
        const id = (ev as PointerEvent).pointerId
        if (this.look === id) this.look = -1
        if (this.stick === id) {
          this.stick = -1
          this.x = this.y = 0
          this.knob()
        }
        this.touch.delete(id)
      })
  }
  reset() {
    this.keys.clear()
    this.touch.clear()
    this.x = this.y = this.dx = this.dy = 0
    this.stick = this.look = -1
    this.knob()
  }
  knob() {
    const el = document.querySelector<HTMLElement>('#stick b')
    if (el) el.style.transform = 'translate(' + this.x * 76 + '%,' + -this.y * 76 + '%)'
  }
  move(e: PointerEvent) {
    if (this.look === e.pointerId) {
      this.dx += (e.clientX - this.lx) * this.options.sensitivity * 0.005
      this.dy += (e.clientY - this.ly) * this.options.sensitivity * 0.004
      this.lx = e.clientX
      this.ly = e.clientY
    }
    if (this.stick === e.pointerId) {
      const r = document.getElementById('stick')?.getBoundingClientRect()
      if (!r) return
      this.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1)
      this.y = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1)
      this.knob()
    }
  }
  pad() {
    const p = navigator.getGamepads?.()[0]
    const state = new Set<string>()
    if (p) {
      const axis = (i: number) => (Math.abs(p.axes[i]) > 0.15 ? p.axes[i] : 0)
      if (this.stick < 0) {
        this.x = axis(0)
        this.y = -axis(1)
      }
      this.dx += axis(2) * 0.052
      this.dy += axis(3) * 0.042
      ;[
        'Space',
        'KeyC',
        'KeyE',
        'KeyV',
        'ShiftLeft',
        'KeyH',
        'KeyS',
        'KeyW',
        'KeyM',
        'Escape',
        'KeyG',
        'KeyR',
        'KeyQ',
        'KeyZ',
        'KeyJ',
        'KeyK',
      ].forEach((k, i) => {
        if (p.buttons[i]?.pressed) {
          state.add(k)
          if (!this.lastPad.has(k)) this.command(k)
        }
      })
    } else if (this.lastPad.size && this.stick < 0) this.x = this.y = 0
    this.lastPad = state
  }
  on(k: string) {
    return this.keys.has(k) || [...this.touch.values()].includes(k) || this.lastPad.has(k)
  }
  get forward() {
    return clamp(
      this.y +
        Number(this.on('KeyW') || this.on('ArrowUp')) -
        Number(this.on('KeyS') || this.on('ArrowDown')),
      -1,
      1,
    )
  }
  get right() {
    return clamp(
      this.x +
        Number(this.on('KeyD') || this.on('ArrowRight')) -
        Number(this.on('KeyA') || this.on('ArrowLeft')),
      -1,
      1,
    )
  }
}
