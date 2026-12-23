import '@fontsource-variable/nunito/wght.css'
import './style.css'
import { decodeGameData, encodeGameData } from './codec.js'
import { startGame } from './game.js'
import { clearProgress, loadProgress, saveProgress } from './progress.js'
import { startSetup } from './setup.js'
import { clearToast, showToast } from './toast.js'

const root = document.querySelector('#app')
const homeUrl = import.meta.env.BASE_URL
let leavePage = () => {}

function openPage(start) {
  leavePage()
  clearToast()
  window.scrollTo(0, 0)
  leavePage = start() ?? (() => {})
}

function openSetup() {
  openPage(() => startSetup(root, {
    onCreate(data) {
      history.pushState({}, '', `${homeUrl}?game=${encodeGameData(data)}`)
      route()
    },
  }))
}

function openGame(data, encoded) {
  openPage(() => startGame(root, data, {
    progress: loadProgress(encoded),
    onProgress: progress => saveProgress(encoded, progress),
    onNewGame() {
      history.pushState({}, '', homeUrl)
      route()
    },
    onRestart() {
      clearProgress(encoded)
      openGame(data, encoded)
    },
  }))
}

function route() {
  const encoded = new URLSearchParams(location.search).get('game')
  if (encoded === null) return openSetup()

  let data
  try {
    data = decodeGameData(encoded)
  } catch {
    history.replaceState({}, '', homeUrl)
    openSetup()
    showToast('That game link looks incomplete. Try copying it again.', { duration: 5000 })
    return
  }
  openGame(data, encoded)
}

window.addEventListener('popstate', route)
route()
