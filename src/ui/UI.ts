import type { Game, Hud } from '../game/Game'

const BASE = import.meta.env.BASE_URL

/** Title screen, HUD and pause card, as plain DOM over the canvas. */
export class UI {
  private title = el('div', 'title', `
    <img class="badge" src="${BASE}assets/ui/logo.webp" alt="Peak Alpine Rush" />
    <p class="tagline">One mountain. Endless runs. Unlimited tricks.</p>
    <button class="play">Ride</button>
    <p class="hint">Swipe or ←/→ to change lane</p>`)
  private hud = el('div', 'hud', `<b class="dist">0</b><span>m</span><i class="kmh"></i>`)
  private pause = el('div', 'pause', `<h2>Paused</h2><p>Tap or press any key to carry on</p>`)
  private dist = this.hud.querySelector('.dist')!
  private kmh = this.hud.querySelector('.kmh')!

  constructor(game: Game) {
    this.title.querySelector('.play')!.addEventListener('click', () => game.start())
    game.onHud = (h) => this.update(h)
  }

  private update(h: Hud) {
    this.title.hidden = h.state !== 'title'
    this.hud.hidden = h.state === 'title'
    this.pause.hidden = h.state !== 'paused'
    this.dist.textContent = String(Math.floor(h.distance))
    this.kmh.textContent = `${Math.round(h.speed * 3.6)} km/h`
  }
}

function el(tag: string, cls: string, html: string) {
  const e = document.createElement(tag)
  e.className = cls
  e.innerHTML = html
  document.querySelector('#app')!.append(e)
  return e
}
