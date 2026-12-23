let hideTimer

// One toast at a time, drawn over everything and always inside the viewport.
export function showToast(message, { duration = 2000 } = {}) {
  const region = document.querySelector('#toast-region')
  clearTimeout(hideTimer)

  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.textContent = message
  region.replaceChildren(toast)

  // Sit just above the board, close to where the player is looking but off the tiles.
  const board = document.querySelector('#board')
  const top = board ? board.getBoundingClientRect().top - 60 : 16
  region.style.top = `${Math.min(Math.max(top, 12), window.innerHeight / 2)}px`

  hideTimer = setTimeout(() => {
    toast.classList.add('leaving')
    hideTimer = setTimeout(() => toast.remove(), 250)
  }, duration)
}

export function clearToast() {
  clearTimeout(hideTimer)
  document.querySelector('#toast-region').replaceChildren()
}
