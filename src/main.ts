import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow/latin-900.css'
import './style.css'
import { tracks } from './game/Tracks'
import { Game } from './game/Game'
import { Input } from './game/Input'
import { UI } from './ui/UI'
import { loadModels } from './world/Props'

// iOS home-screen apps under the translucent status bar can lay out one status bar short of the screen, leaving a strip at the
// bottom, and report it inconsistently. A full-screen app is the size of the screen, so when the window is full width, size the
// game from the screen (--app-h) instead of the viewport, as page content: iOS doesn't paint position: fixed in that strip.
if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  const root = document.documentElement
  root.classList.add('standalone')
  const fit = () => {
    const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height), w = root.clientWidth
    root.style.setProperty('--app-h', w === short ? `${long}px` : w === long ? `${short}px` : '100%')
  }
  new ResizeObserver(fit).observe(root)
  addEventListener('load', fit)
}

async function boot() {
  const canvas = document.createElement('canvas')
  canvas.id = 'game'
  canvas.setAttribute('aria-label', 'Peak Alpine Rush ski slope')
  document.querySelector('#app')!.append(canvas)
  const params = new URLSearchParams(location.search)
  const game = new Game(canvas, new Input(canvas), await loadModels(), Number(params.get('seed')) || 0)
  new UI(game)
  game.select(Math.max(0, Math.min(tracks.length - 1, Math.trunc(Number(params.get('track')) || 1) - 1)))
  if (import.meta.env.DEV) Object.assign(window, { game })
  const splash = document.getElementById('splash')!
  await document.fonts.ready
  requestAnimationFrame(() => {
    document.getElementById('splash-fill')!.style.width = '100%'
    splash.style.opacity = '0'
    splash.style.pointerEvents = 'none'
    setTimeout(() => splash.remove(), 350)
    if (params.has('auto')) game.start()
  })
}

boot().catch((error) => {
  console.error(error)
  const splash = document.getElementById('splash')!
  splash.innerHTML =
    '<div><h2>Unable to load the resort</h2><p>Check your connection and enable WebGL 2.</p><button class="primary">Try again</button></div>'
  splash.querySelector('button')!.onclick = () => location.reload()
})

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
