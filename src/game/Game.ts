import { Sim, type Ev } from './Sim'
import { Sound } from './Sound'
import { loadSound, saveRun, saveSound } from './Storage'
import { tracks } from './Tracks'
import type { Action, Input } from './Input'
import { SkierPreview } from '../world/SkierPreview'
import { Resort } from '../world/Resort'
import type { Assets } from '../world/Props'

export type State = 'title' | 'preview' | 'help' | 'run' | 'paused' | 'over'

const NAME = { spin: '360', backflip: 'Backflip', frontflip: 'Frontflip' }
/** Fixed tick keeps collision and takeoff timing independent of render speed. */
const step = 1 / 120

export class Game {
  readonly world: Resort
  private assets: Assets
  preview?: SkierPreview
  readonly sound = new Sound()
  sim = new Sim()
  state: State = 'title'
  result?: ReturnType<typeof saveRun>
  onHud = () => {}
  onToast = (_text: string) => {}
  overT = 0
  track = 0
  private seed: number
  private last = 0
  private elapsed = 0
  tricks = 0
  private grindStart = 0

  constructor(canvas: HTMLCanvasElement, input: Input, assets: Assets, seed: number) {
    this.seed = seed
    this.assets = assets
    this.world = new Resort(canvas, assets)
    this.sound.setOn(loadSound())
    input.onAction = (a) => this.act(a)
    input.onHidden = () => this.pause(true)
    this.world.renderer.setAnimationLoop((time) => this.frame(time))
  }

  showPreview(stage: HTMLElement) {
    this.preview ??= new SkierPreview(this.assets, stage)
    this.preview.select(0)
    this.state = 'preview'
    this.onHud()
  }

  select(delta: number) {
    this.track = (this.track + delta + tracks.length) % tracks.length
    this.sim = new Sim(1, this.track)
    this.sound.play('click')
    this.onHud()
  }

  start() {
    if (this.state === 'run' || this.state === 'paused') return
    this.sound.unlock()
    this.sim = new Sim(this.seed || 1 + Math.floor(Math.random() * 1e9), this.track)
    this.world.reset()
    this.result = undefined
    this.tricks = this.overT = this.elapsed = this.grindStart = 0
    this.last = 0
    this.state = 'run'
    this.sound.play('click')
    this.onHud()
  }

  toTitle() {
    this.sim = new Sim(1, this.track)
    this.world.reset()
    this.state = 'title'
    this.onHud()
  }

  pause(on: boolean) {
    if (on && this.state === 'run') {
      this.state = 'paused'
      this.sound.carving(0, false)
    } else if (!on && this.state === 'paused') {
      this.state = 'run'
      this.last = 0
    }
    this.onHud()
  }

  toggleSound() {
    this.sound.unlock()
    this.sound.setOn(!this.sound.on)
    saveSound(this.sound.on)
    this.sound.play('click')
    this.onHud()
  }

  act(a: Action) {
    if (this.state === 'preview') {
      if (a === 'pause') this.toTitle()
      else if (a === 'left' || a === 'right') {
        this.preview!.select(this.preview!.index + (a === 'left' ? -1 : 1))
        this.onHud()
      }
      return
    }
    if (this.state === 'help') {
      if (a === 'pause') this.toTitle()
      return
    }
    if (this.state === 'title') {
      if (a === 'left' || a === 'right') this.select(a === 'left' ? -1 : 1)
      if (a === 'jump') this.start()
      return
    }
    if (this.state === 'over') {
      if (this.overT > 0.85 && a === 'jump') this.start()
      return
    }
    if (a === 'pause') return this.pause(this.state === 'run')
    if (this.state === 'paused') return
    const before = this.sim.skier.state
    this.sim.act(a)
    if (before !== 'air' && this.sim.skier.state === 'air') this.sound.play('jump')
  }

  private frame(now: number) {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0
    this.last = now
    if (this.state === 'preview') return this.preview!.draw(this.world.renderer, dt)
    const sim = this.sim
    if (this.state === 'run') {
      this.elapsed += dt
      while (this.elapsed >= step && !sim.over) {
        sim.update(step)
        this.elapsed -= step
      }
      for (const e of sim.events) this.event(e)
      sim.events.length = 0
      this.sound.carving(sim.over ? 0 : sim.speed, sim.skier.state === 'grind')
    }
    if (this.state === 'over') this.overT = Math.min(1, this.overT + dt)
    this.world.draw(sim, this.state === 'paused' ? 0 : dt, this.state === 'title' || this.state === 'help', this.overT)
    this.onHud()
  }

  private event(e: Ev) {
    switch (e.t) {
      case 'launch':
        this.sound.play('jump')
        this.onToast('↑  Backflip')
        break
      case 'grind':
        this.grindStart = this.sim.grinded
        this.onToast('Rail grind')
        break
      case 'land':
        this.world.burst()
        if (e.quality === 'stumble') {
          this.sound.play('stumble')
          this.onToast('Stumble!')
        } else if (e.tricks.length) {
          this.tricks += e.tricks.length
          this.grindStart = this.sim.grinded
          this.sound.play('trick')
          this.onToast(e.tricks.map((t) => NAME[t]).join(' + ') + '  +' + e.points)
        } else if (this.sim.grinded - this.grindStart > 2 && !e.rail) {
          this.onToast(Math.round(this.sim.grinded - this.grindStart) + ' m grind')
          this.grindStart = this.sim.grinded
        } else this.sound.play('land')
        break
      case 'crash':
        this.sound.play('crash')
        this.world.burst()
        this.state = 'over'
        this.result = saveRun(this.sim.total, Math.floor(this.sim.z))
        break
      case 'coin':
        this.sound.play('coin')
        break
      case 'boost':
      case 'shield':
      case 'shieldBreak':
        this.sound.play(e.t)
        this.onToast(e.t === 'boost' ? 'Speed boost' : e.t === 'shield' ? 'Shield' : 'Shield save')
        break
    }
  }
}
