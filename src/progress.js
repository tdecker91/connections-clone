// Remembers an unfinished (or finished) game, separately for each puzzle link.
//
// Stored as { order, guesses, selected }, all holding tile ids: 0-15, numbered
// in link order. Everything else (solved groups, mistakes) follows from the guesses.
const keyFor = game => `connections-progress:${game}`

const isTileList = list =>
  Array.isArray(list) && new Set(list).size === list.length &&
  list.every(id => Number.isInteger(id) && id >= 0 && id < 16)

export function parseProgress(json) {
  try {
    const { order, guesses, selected } = JSON.parse(json)
    const valid = isTileList(order) && order.length === 16 &&
      Array.isArray(guesses) && guesses.every(g => isTileList(g) && g.length === 4) &&
      isTileList(selected) && selected.length <= 4
    return valid ? { order, guesses, selected } : null
  } catch {
    return null
  }
}

// Storage can be blocked or full. The game still works, it just won't be remembered.
export function loadProgress(game) {
  try {
    return parseProgress(localStorage.getItem(keyFor(game)))
  } catch {
    return null
  }
}

export function saveProgress(game, progress) {
  try {
    localStorage.setItem(keyFor(game), JSON.stringify(progress))
  } catch { /* not remembered */ }
}

export function clearProgress(game) {
  try {
    localStorage.removeItem(keyFor(game))
  } catch { /* nothing to clear */ }
}
