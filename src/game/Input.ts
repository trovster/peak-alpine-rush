export type Action = 'left' | 'right' | 'jump' | 'tuck' | 'pause'

const KEYS: Record<string, Action> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  Enter: 'jump',
  ArrowDown: 'tuck',
  KeyS: 'tuck',
  KeyP: 'pause',
  Escape: 'pause',
}

/** Pixels a finger must travel to count as a swipe; less than TAP is a tap. */
const SWIPE = 30
const TAP = 10

/** Keyboard, swipe and tap controls, reported as one-off actions. */
export class Input {
  onAction: (a: Action) => void = () => {}
  onHidden = () => {}
  private touches = new Map<number, { x: number; y: number; moved: boolean }>()

  constructor(el: HTMLElement) {
    el.style.touchAction = 'none' // browser gestures must not steal swipes
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId)
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false })
    })
    el.addEventListener('pointermove', (e) => {
      const t = this.touches.get(e.pointerId)
      if (!t || t.moved) return
      const dx = e.clientX - t.x
      const dy = e.clientY - t.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return
      this.onAction(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'tuck')
      // One gesture is one action. A second upward swipe triggers the flip.
      t.moved = true
    })
    el.addEventListener('pointerup', (e) => {
      const t = this.touches.get(e.pointerId)
      this.touches.delete(e.pointerId)
      if (t && !t.moved && Math.hypot(e.clientX - t.x, e.clientY - t.y) < TAP)
        this.onAction(e.clientX < innerWidth / 2 ? 'left' : 'right')
    })
    el.addEventListener('pointercancel', (e) => this.touches.delete(e.pointerId))
    el.addEventListener('lostpointercapture', (e) => this.touches.delete(e.pointerId))
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code]
      if (!a || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return
      e.preventDefault()
      this.onAction(a)
    })
    addEventListener('blur', () => this.touches.clear())
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return
      this.touches.clear()
      this.onHidden()
    })
  }
}
