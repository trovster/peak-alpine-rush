import './style.css'
import { Game } from './game/Game'
import { Input } from './game/Input'
import { UI } from './ui/UI'

const canvas = document.createElement('canvas')
canvas.id = 'game'
document.querySelector('#app')!.append(canvas)

const params = new URLSearchParams(location.search)
const game = new Game(canvas, new Input(canvas), Number(params.get('seed')) || 0)
new UI(game)

// Loading screen (inline in index.html): its bar creeps along while loading; fill it and fade out once the first frames are up.
const splash = document.getElementById('splash')
const fill = document.getElementById('splash-fill')
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (fill) Object.assign(fill.style, { transition: 'width 0.2s ease-out', width: '100%' })
  setTimeout(() => {
    splash?.style.setProperty('opacity', '0')
    setTimeout(() => splash?.remove(), 350)
  }, 250)
}))

// Dev shortcuts: ?auto skips the title screen; ?seed=42 repeats a course.
if (params.has('auto')) (game.start(), game.snapCamera())

// Dev only: lets test scripts inspect and steer the game.
if (import.meta.env.DEV) Object.assign(window, { game })

// Offline: sw.js (emitted by the build) precaches the whole game. Needs https or localhost.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
