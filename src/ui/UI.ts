import type { Game, Hud, Result } from '../game/Game'
import { loadBest } from '../game/Storage'

const BASE = import.meta.env.BASE_URL

/** Title screen, HUD, pause and game-over cards: plain DOM over the canvas. */
export class UI {
  private title = el('div', 'screen title', `
    <img class="badge" src="${BASE}assets/ui/logo.webp" alt="Peak Alpine Rush" />
    <p class="tagline">One mountain. Endless runs. Unlimited tricks.</p>
    <p class="best"></p>
    <button class="btn play">Ride</button>
    <p class="hint">Swipe or ←/→ to change lane · ↑ jump · ↓ tuck<br />In the air: flip with ↑/↓, spin by changing lane</p>`)
  private hud = el('div', 'hud', `
    <div class="score"><b class="total">0</b><span class="dist"></span></div>
    <div class="mult"><b></b><i><u></u></i></div>
    <div class="chips"><span class="chip shield">Shield</span><span class="chip boost">Boost</span></div>
    <div class="kmh"></div>
    <div class="buttons"><button class="icon snd" aria-label="Sound"></button><button class="icon pause" aria-label="Pause">❚❚</button></div>`)
  private toast = el('div', 'toast', '')
  private pauseCard = el('div', 'screen card pause', `
    <h2>Paused</h2>
    <button class="btn resume">Resume</button>
    <button class="btn alt snd">Sound</button>
    <button class="btn alt quit">Menu</button>`)
  private over = el('div', 'screen card over', `
    <h2>Wipeout!</h2>
    <p class="record">New best!</p>
    <p class="final"><b></b><span>points</span></p>
    <p class="stats"></p>
    <button class="btn again">Ride again</button>
    <button class="btn alt quit">Menu</button>`)
  private q = (r: HTMLElement, s: string) => r.querySelector(s) as HTMLElement
  private last = ''

  constructor(game: Game) {
    const on = (root: HTMLElement, sel: string, f: () => void) => root.querySelectorAll(sel).forEach((b) => b.addEventListener('click', f))
    on(this.title, '.play', () => game.start())
    on(this.hud, '.pause', () => game.pause(true))
    on(this.pauseCard, '.resume', () => game.pause(false))
    on(this.pauseCard, '.quit', () => (game.pause(false), game.toTitle()))
    on(this.over, '.again', () => (game.toTitle(), game.start()))
    on(this.over, '.quit', () => game.toTitle())
    const snd = () => (this.sound(game.toggleSound()), undefined)
    on(this.hud, '.snd', snd)
    on(this.pauseCard, '.snd', snd)
    this.sound(game.soundOn)
    game.onHud = (h) => this.update(h)
    game.onToast = (t) => this.pop(t)
    game.onOver = (r) => this.showResult(r)
  }

  private sound(on: boolean) {
    this.hud.querySelector('.snd')!.textContent = on ? '🔊' : '🔇'
    this.pauseCard.querySelector('.snd')!.textContent = on ? 'Sound: on' : 'Sound: off'
  }

  private pop(text: string) {
    this.toast.textContent = text
    this.toast.classList.remove('go')
    void this.toast.offsetWidth // restart the animation
    this.toast.classList.add('go')
  }

  private showResult(r: Result) {
    this.q(this.over, '.final b').textContent = r.score.toLocaleString()
    this.q(this.over, '.stats').textContent = `${r.distance.toLocaleString()} m · best ${r.best.score.toLocaleString()}`
    this.q(this.over, '.record').hidden = !r.record
  }

  private update(h: Hud) {
    // only touch the DOM when something shown has changed
    const key = `${h.state}|${h.total}|${h.kmh}|${h.multiplier}|${Math.round(h.combo * 20)}|${h.shield}|${h.boost}|${h.overT > 1}`
    if (key === this.last) return
    this.last = key
    const playing = h.state === 'run' || h.state === 'paused' || h.state === 'over'
    this.title.hidden = h.state !== 'title'
    this.hud.hidden = !playing
    this.pauseCard.hidden = h.state !== 'paused'
    this.over.hidden = !(h.state === 'over' && h.overT > 1)
    if (h.state === 'title') this.q(this.title, '.best').textContent = loadBest().score ? `Best ${loadBest().score.toLocaleString()}` : ''
    this.q(this.hud, '.total').textContent = h.total.toLocaleString()
    this.q(this.hud, '.dist').textContent = `${Math.floor(h.distance)} m`
    this.q(this.hud, '.kmh').textContent = `${h.kmh} km/h`
    const mult = this.q(this.hud, '.mult')
    mult.hidden = h.multiplier < 2
    this.q(mult, 'b').textContent = `×${h.multiplier}`
    this.q(mult, 'u').style.width = `${h.combo * 100}%`
    this.q(this.hud, '.shield').hidden = !h.shield
    this.q(this.hud, '.boost').hidden = !h.boost
  }
}

function el(tag: string, cls: string, html: string) {
  const e = document.createElement(tag)
  e.className = cls
  e.innerHTML = html
  e.hidden = true
  document.querySelector('#app')!.append(e)
  return e
}
