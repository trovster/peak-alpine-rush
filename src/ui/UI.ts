import { motions } from '../world/SkierPreview'
import type { Game } from '../game/Game'
import { loadBest } from '../game/Storage'
import { tracks } from '../game/Tracks'
import { badgeBack, shareScore } from './Share'

const paths = {
  speaker: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 10 5 5m0-5-5 5"/>',
  full: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  exit: '<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
  pause: '<path stroke-width="5" d="M8 5v14M16 5v14"/>',
  left: '<path stroke-width="3.3" d="m14 5-7 7 7 7"/>',
  right: '<path stroke-width="3.3" d="m10 5 7 7-7 7"/>',
  play: '<path fill="currentColor" d="M6 4q0-2 2-1l12 8q1 1 0 2L8 21q-2 1-2-1Z"/>',
  retry: '<path d="M5 10a7.5 7.5 0 1 1 1.4 7M4 5v6h6"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2z"/>',
  turn: '<path d="M4 9a8.5 8.5 0 1 1 1 8M3 4v6h6"/>',
  gamepad:
    '<path d="M9 6h6c4 0 5 1 6 6l1 5c.2 3-2.4 3.3-4 2l-3-3H9l-3 3c-1.6 1.3-4.2 1-4-2l1-5c1-5 2-6 6-6Z"/><path d="M6 11h4m-2-2v4m7-1h.1m2.9-2h.1"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 1 1-10 0ZM7 6H3q0 7 6 7m8-7h4q0 7-6 7m-3 1v5m-4 1h8"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8"/>',
}
const icon = (name: keyof typeof paths) => `<svg aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`
const primary = (label: string, name: string, retry = false) =>
  `<button class="primary ${name}">${icon(retry ? 'retry' : 'play')}<span>${label}</span></button>`
const menu = '<button class="link menu">Main menu</button>'
const base = import.meta.env.BASE_URL

export class UI {
  private last = ''
  private q = (sel: string) => document.querySelector<HTMLElement>(sel)!
  private best = loadBest().score

  constructor(game: Game) {
    this.q('#app').insertAdjacentHTML(
      'beforeend',
      `
      <section id="home" aria-label="Peak Alpine Rush">
        <button class="badge" aria-label="Spin the Peak Alpine Rush badge">
          <svg viewBox="0 0 500 455" aria-hidden="true">
            <path fill="#fff5e0" stroke="#fff5e0" stroke-width="13" stroke-linejoin="round"
            d="${badgeBack}"/>
          </svg>
          <img src="${base}assets/ui/logo.webp" alt="Peak Alpine Rush" draggable="false">
        </button>
        <div class="options">
          <div class="track">
            <button class="prev" aria-label="Previous run">${icon('left')}</button>
            <div aria-live="polite"><b></b><small><i></i><span></span></small></div>
            <button class="next" aria-label="Next run">${icon('right')}</button>
          </div>
          ${primary('Start run', 'start')}
          <div class="home-links">
            <button class="link inspect">${icon('person')}Skier preview</button>
            <button class="link how">${icon('gamepad')}How to play</button>
          </div>
        </div>
      </section>
      <section id="viewer" hidden aria-label="Skier preview">
        <aside>
          <img src="${base}assets/ui/logo-ticket.webp" alt="Peak Alpine Rush">
          <h2>Skier preview</h2>
          <div class="motions" aria-label="Motions">${motions.map(([name], index) => `<button data-motion="${index}" aria-pressed="false">${name}</button>`).join('')}</div>
          <button class="link menu">${icon('left')}Main menu</button>
        </aside>
        <div class="studio">
          <div class="view-tools">
            <button class="round menu" aria-label="Return to main menu">${icon('left')}</button>
            <button class="reset-view" title="Reset camera">${icon('turn')}Reset</button>
            <button class="rear-view">Rear</button>
            <button data-view="orbit" aria-pressed="false">Orbit</button>
            <button data-view="wire" aria-pressed="false">Wire</button>
            <button data-view="rig" aria-pressed="false">Rig</button>
          </div>
          <div class="stage" aria-label="Drag to rotate the skier. Scroll or pinch to zoom."></div>
          <div class="guide">Drag to rotate <i></i> Scroll or pinch to zoom</div>
        </div>
      </section>
      <div id="top">
        <button class="best share" title="Share your top score">${icon('trophy')}<span>Best</span><b>0</b>${icon('share')}</button>
        <button class="round sound" aria-label="Mute sound"></button>
        <button class="round full" aria-label="Full screen">${icon('full')}</button>
        <button class="round pause" aria-label="Pause">${icon('pause')}</button>
      </div>
      <div id="hud" hidden>
        <div class="score"><small></small><strong>0</strong><b>0 m</b></div>
        <div class="combo"><b></b><i></i></div>
        <div class="items"><span class="shield">+ Shield</span><span class="boost">Boost</span></div>
        <div class="speed"><b></b> km/h</div>
        <div class="keys"><kbd>←</kbd><kbd>→</kbd> Carve <kbd>↑</kbd> Jump <kbd>↓</kbd> Tuck <kbd>↑ ↑</kbd> Backflip</div>
        <div class="toast" role="status"></div>
      </div>
      <section id="overlay" hidden>
        <div class="ticket" role="dialog" aria-modal="true">
          <div id="help" hidden>
            <button class="round close" aria-label="Close instructions">${icon('close')}</button>
            <h2>How to play</h2>
            <p>Swipe or use the arrow keys. Tap either side to change lanes.</p>
            <dl>
              <dt>← →</dt><dd><b>Carve</b> around trees and lift towers. Change lanes in the air for a 360.</dd>
              <dt>↑</dt><dd><b>Jump</b> over rocks, fences and snowmen. Ramps launch you automatically.</dd>
              <dt>↑ ↑</dt><dd><b>Backflip</b> by jumping again in the air. Land cleanly to build a combo.</dd>
              <dt>↓</dt><dd><b>Tuck</b> under banners. In the air, do a frontflip.</dd>
              <dt>Rail</dt><dd><b>Grind</b> by lining up with the rail. Jump off to add a trick.</dd>
            </dl>
            <p>Collect stars for points, lightning for speed and a shield to survive one hit.</p>
            ${primary('Start run', 'start')}
          </div>
          <div id="paused" hidden>
            <small></small><h2>Paused</h2>
            ${primary('Resume', 'resume')}
            <button class="link menu">End run</button>
          </div>
          <div id="over" hidden>
            <small></small><h2>Wipeout!</h2>
            <strong></strong>
            <p class="record"></p><p class="stats"></p>
            ${primary('Ride again', 'start', true)}
            <button class="link share">${icon('share')}Share score</button>${menu}
          </div>
        </div>
      </section>`,
    )
    const on = (sel: string, cb: () => void) =>
      document.querySelectorAll<HTMLButtonElement>(sel).forEach(
        (b) =>
          (b.onclick = () => {
            b.blur()
            cb()
          }),
      )
    on('.badge', () => {
      const badge = this.q('.badge')
      if (badge.getAnimations().some((a) => a.id === 'spin')) return
      badge.animate(
        [{ transform: 'perspective(1000px) rotateY(0deg)' }, { transform: 'perspective(1000px) rotateY(360deg)' }],
        { duration: 850, easing: 'cubic-bezier(.34,.02,.25,1)', id: 'spin' },
      )
    })
    on('.inspect', () => game.showPreview(this.q('.stage')))
    on('.reset-view', () => game.preview!.view())
    on('.rear-view', () => game.preview!.view(true))
    document.querySelectorAll<HTMLButtonElement>('[data-motion]').forEach((button, index) => {
      button.onclick = () => {
        game.preview!.select(index)
        this.update(game)
      }
    })
    document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
      button.onclick = () =>
        (button.ariaPressed = String(game.preview!.toggle(button.dataset.view as 'orbit' | 'wire' | 'rig')))
    })
    on('.prev', () => game.select(-1))
    on('.next', () => game.select(1))
    on('.how', () => {
      game.state = 'help'
      game.onHud()
    })
    on('.close,.menu', () => game.toTitle())
    on('.start', () => game.start())
    on('.sound', () => game.toggleSound())
    on('.best', () => {
      const { score, distance } = loadBest()
      shareScore('Top score', score, `Furthest ${distance.toLocaleString()} m`)
    })
    on('#over .share', () =>
      shareScore(tracks[game.track].name, game.sim.total, `${Math.floor(game.sim.z).toLocaleString()} m · ${game.tricks} tricks`),
    )
    on('.pause', () => game.pause(true))
    on('.resume', () => game.pause(false))
    on('.full', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()))
    document.addEventListener('fullscreenchange', () => {
      this.q('.full').innerHTML = icon(document.fullscreenElement ? 'exit' : 'full')
      this.q('.full').ariaLabel = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
    })
    game.onHud = () => this.update(game)
    game.onToast = (message) => {
      const toast = this.q('.toast')
      toast.textContent = message
      toast.getAnimations().forEach((a) => a.cancel())
      toast.animate(
        [
          { opacity: 1, transform: 'translateY(18px) scale(.85)' },
          { opacity: 1, offset: 0.18 },
          { opacity: 1, offset: 0.78 },
          { opacity: 0, transform: 'translateY(-12px)' },
        ],
        950,
      )
    }
    this.update(game)
  }

  private update(game: Game) {
    const { sim: s, state, overT, sound, track } = game
    const dist = Math.floor(s.z),
      speed = Math.round(s.speed * 3.6),
      combo = Math.ceil(s.score.combo * 25)
    const showResult = state === 'over' && overT > 0.85
    const key = [
      state,
      game.preview?.index,
      track,
      s.total,
      dist,
      speed,
      combo,
      s.score.multiplier,
      s.shield,
      s.boostT > 0,
      sound.on,
      showResult,
    ].join('/')
    if (key === this.last) return
    this.last = key
    const q = this.q
    const home = state === 'title'
    q('#home').hidden = !home
    const preview = state === 'preview'
    q('#viewer').hidden = !preview
    q('#game').classList.toggle('viewing', preview)
    if (preview)
      document
        .querySelectorAll<HTMLButtonElement>('[data-motion]')
        .forEach((b, i) => (b.ariaPressed = String(game.preview!.index === i)))
    q('#top').hidden = !home && state !== 'run'
    q('.best').hidden = !home
    q('.full').hidden = !home || !document.fullscreenEnabled
    q('.pause').hidden = home
    q('#hud').hidden = state !== 'run'
    q('#overlay').hidden = !(state === 'paused' || state === 'help' || showResult)
    q('#help').hidden = state !== 'help'
    q('#paused').hidden = state !== 'paused'
    q('#over').hidden = !showResult
    if (q('.sound').dataset.on !== String(sound.on)) {
      q('.sound').dataset.on = String(sound.on)
      q('.sound').innerHTML = icon(sound.on ? 'speaker' : 'muted')
      q('.sound').ariaLabel = sound.on ? 'Mute sound' : 'Enable sound'
    }
    const run = tracks[track]
    if (state !== 'run' && state !== 'paused')
      q('.toast')
        .getAnimations()
        .forEach((a) => a.cancel())
    if (home) {
      q('.track b').textContent = run.name
      q('.track span').textContent = run.level
      q('.track i').className = 'level' + track
      q('.best b').textContent = this.best.toLocaleString()
      q('.best').toggleAttribute('disabled', !this.best)
    } else if (state === 'paused') q('#paused small').textContent = run.name
    else if (showResult) {
      this.best = game.result!.best.score
      q('#over small').textContent = run.name
      q('#over strong').textContent = s.total.toLocaleString()
      q('.record').textContent = game.result!.record ? 'New best!' : 'Best ' + this.best.toLocaleString()
      q('#over .share').toggleAttribute('disabled', !s.total)
      q('.stats').textContent = dist + ' m  ·  ' + game.tricks + ' tricks  ·  ' + Math.floor(s.grinded) + ' m grind'
    } else if (state === 'run') {
      q('.score small').textContent = run.name
      q('.score strong').textContent = s.total.toLocaleString()
      q('.score b').textContent = dist + ' m'
      q('.speed b').textContent = String(speed)
      q('.combo').hidden = s.score.multiplier === 1
      q('.combo b').textContent = '×' + s.score.multiplier
      q('.combo i').style.width = combo + '%'
      q('.shield').hidden = !s.shield
      q('.boost').hidden = !s.boostT
    }
  }
}
