import { DIFFICULTY_ORDER } from './codec.js'
import { breakHeart, confetti } from './flourishes.js'
import { clearToast, showToast } from './toast.js'

const MAX_MISTAKES = 4
const EMOJI = { yellow: '🟨', green: '🟩', blue: '🟦', purple: '🟪' }
const WIN_MESSAGES = ['Flawless!', 'Nicely done!', 'Got there!', 'Close call!']
const HEART = '<svg class="heart" viewBox="0 0 24 24"><path d="M12 21C5 15.5 2 12 2 8a5.5 5.5 0 0 1 10-3.2A5.5 5.5 0 0 1 22 8c0 4-3 7.5-10 13z"/></svg>'

const template = `
  <div class="page game">
    <header class="masthead">
      <h1><span class="mark" aria-hidden="true"><i class="yellow"></i><i class="green"></i><i class="blue"></i><i class="purple"></i></span>Connections</h1>
      <nav>
        <button type="button" id="restart-game" class="link-button">Restart</button>
        <button type="button" id="back-to-setup" class="link-button">New game</button>
      </nav>
    </header>
    <main>
      <p class="tagline">Which four belong together?</p>
      <div id="board" class="board"></div>
      <div id="controls">
        <p class="mistakes">
          <span aria-hidden="true">Lives</span>
          <span id="mistakes-label" class="visually-hidden"></span>
          <span class="hearts" aria-hidden="true">${HEART.repeat(MAX_MISTAKES)}</span>
        </p>
        <div class="actions">
          <button type="button" id="shuffle" class="pill">Shuffle</button>
          <button type="button" id="deselect" class="pill" disabled>Deselect all</button>
          <button type="button" id="submit-guess" class="pill primary" disabled>Submit</button>
        </div>
      </div>
      <section id="results" class="results" tabindex="-1" hidden>
        <h2 id="results-title"></h2>
        <div id="guess-grid" class="guess-grid"></div>
        <div class="actions">
          <button type="button" id="share-results" class="pill primary">Share results</button>
          <button type="button" id="play-again" class="pill">Play again</button>
        </div>
      </section>
      <p class="share-puzzle"><button type="button" id="share-link" class="link-button">Share this puzzle</button></p>
    </main>
  </div>
`

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

// Resolves when the animation ends. The timer covers background tabs, where
// browsers can hold animations indefinitely.
function animate(el, keyframes, options) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve()
  const animation = el.animate(keyframes, { easing: 'ease-in-out', fill: 'backwards', ...options })
  const total = options.duration + (options.delay ?? 0)
  return Promise.race([animation.finished.catch(() => {}), wait(total + 100)])
}

// Applies a DOM change, then slides the tiles from where they were to where they are.
// With `tumble` they also lift and tilt on the way, landing one after another.
function slide(tiles, change, tumble = false) {
  const before = tiles.map(t => t.el.getBoundingClientRect())
  change()
  return Promise.all(tiles.map(({ el }, i) => {
    const after = el.getBoundingClientRect()
    const dx = before[i].left - after.left
    const dy = before[i].top - after.top
    if (!dx && !dy) return
    const lift = { transform: `translate(${dx / 2}px, ${dy / 2 - 14}px) rotate(${dx > 0 ? -5 : 5}deg) scale(.92)` }
    return animate(el,
      [{ transform: `translate(${dx}px, ${dy}px)` }, ...(tumble ? [lift] : []), { transform: 'none' }],
      { duration: 420, delay: tumble ? i * 12 : 0 })
  }))
}

function shuffled(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// Picks one tile per category word. Works by text, not by origin, so when the
// same word is in two categories either copy of it counts.
function matchTiles(tiles, category) {
  const pool = [...tiles]
  return category.words.flatMap(word => {
    const i = pool.findIndex(t => t.word === word)
    return i < 0 ? [] : pool.splice(i, 1)
  })
}

// Shrinks the text of a tile until it fits, breaking inside words only as a last resort.
function fitText(el) {
  const label = el.firstElementChild
  label.style.fontSize = ''
  label.style.overflowWrap = ''
  let size = parseFloat(getComputedStyle(label).fontSize)
  const overflows = () => label.scrollWidth > label.clientWidth + 1 || label.offsetHeight > el.clientHeight - 6
  while (overflows() && size > 9) label.style.fontSize = `${--size}px`
  if (overflows()) label.style.overflowWrap = 'anywhere'
}

async function share(text, url, copiedMessage) {
  // Phones get the native share sheet; elsewhere copying is what people expect.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share(text ? { text: `${text}\n${url}` } : { url })
      return
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(text ? `${text}\n${url}` : url)
    showToast(copiedMessage)
  } catch {
    showToast("Couldn't copy. Copy the link from the address bar instead.", { duration: 4000 })
  }
}

export function startGame(root, { categories }, { progress, onProgress, onNewGame, onRestart }) {
  root.innerHTML = template
  const $ = selector => root.querySelector(selector)
  const board = $('#board')
  const url = location.href

  const allTiles = categories
    .flatMap(category => category.words.map(word => ({ word, color: category.color })))
    .map((tile, id) => ({ ...tile, id }))
  let tiles = progress ? progress.order.map(id => allTiles[id]) : shuffled(allTiles)
  let selected = []
  let unsolved = DIFFICULTY_ORDER.map(slot => categories[slot])
  let mistakes = 0
  let busy = false
  let alive = true // false once the player has left, so pending animations stop
  const guesses = [] // each one is the four tiles, in the order picked

  for (const tile of tiles) {
    tile.el = document.createElement('button')
    tile.el.type = 'button'
    tile.el.className = 'tile'
    tile.el.setAttribute('aria-pressed', 'false')
    const label = document.createElement('span')
    label.textContent = tile.word
    tile.el.append(label)
    tile.el.addEventListener('click', () => toggle(tile))
    board.append(tile.el)
  }

  if (progress) restore()

  const fitAll = () => tiles.forEach(t => fitText(t.el))
  fitAll()
  document.fonts?.ready.then(() => alive && fitAll())
  window.addEventListener('resize', fitAll)

  const save = () => onProgress({
    // Solved tiles are no longer in `tiles`, so put them first to keep all 16.
    order: [...allTiles.filter(t => !tiles.includes(t)), ...tiles].map(t => t.id),
    guesses: guesses.map(guess => guess.map(t => t.id)),
    selected: selected.map(t => t.id),
  })

  // Replays the saved guesses without animation.
  function restore() {
    for (const ids of progress.guesses) {
      const guess = ids.map(id => allTiles[id])
      guesses.push(guess)
      const solved = unsolved.find(category => matchTiles(guess, category).length === 4)
      if (solved) placeBar(solved, guess)
      else mistakes++
    }
    if (mistakes >= MAX_MISTAKES) {
      while (unsolved.length) placeBar(unsolved[0], matchTiles(tiles, unsolved[0]))
      showResults('Here are the answers')
    } else if (!unsolved.length) {
      showResults('You found all four groups!')
    } else {
      setSelected(tiles.filter(t => progress.selected.includes(t.id)))
    }
  }

  function setSelected(next) {
    selected = next
    for (const t of tiles) t.el.setAttribute('aria-pressed', String(selected.includes(t)))
    updateControls()
  }

  function updateControls() {
    $('#submit-guess').disabled = busy || selected.length !== 4
    $('#deselect').disabled = busy || selected.length === 0
    $('#shuffle').disabled = busy
    const left = MAX_MISTAKES - mistakes
    $('#mistakes-label').textContent = `${left} ${left === 1 ? 'mistake' : 'mistakes'} remaining`
    root.querySelectorAll('.heart').forEach((heart, i) => heart.classList.toggle('used', i >= left))
    $('.hearts').classList.toggle('last', left === 1)
  }

  function toggle(tile) {
    if (busy) return
    if (selected.includes(tile)) setSelected(selected.filter(t => t !== tile))
    else if (selected.length < 4) setSelected([...selected, tile])
    save()
  }

  async function submit() {
    if (busy || selected.length !== 4) return

    const wordsOf = guess => guess.map(t => t.word).sort().join('\0')
    if (guesses.some(guess => wordsOf(guess) === wordsOf(selected))) {
      showToast('Already guessed!')
      return
    }
    clearToast() // the last guess's message no longer applies
    guesses.push(selected)
    save() // before animating, so refreshing now can't undo the guess

    busy = true
    updateControls()
    // Read in board order so the hop travels across the grid.
    const guess = tiles.filter(t => selected.includes(t))
    await Promise.all(guess.map((t, i) => animate(t.el, [
      { transform: 'none' }, { transform: 'translateY(-10px)' }, { transform: 'none' },
    ], { duration: 300, delay: i * 90 })))
    if (!alive) return

    const matches = unsolved.map(category => matchTiles(guess, category).length)
    const solved = unsolved[matches.indexOf(4)]
    if (solved) await onCorrect(solved, guess)
    else await onWrong(guess, matches.includes(3))
    if (!alive) return

    busy = false
    updateControls()
  }

  async function onCorrect(category, guess) {
    await solve(category, guess, true)
    if (!alive || unsolved.length) return
    board.querySelectorAll('.solved').forEach((bar, i) => {
      confetti(bar, bar.dataset.color, 14)
      animate(bar, [{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }],
        { duration: 420, delay: i * 100 })
    })
    showToast(WIN_MESSAGES[mistakes], { duration: 2500 })
    showResults('You found all four groups!')
  }

  async function onWrong(guess, oneAway) {
    breakHeart(root.querySelectorAll('.heart')[MAX_MISTAKES - 1 - mistakes])
    mistakes++
    const lost = mistakes === MAX_MISTAKES
    if (!lost) showToast(oneAway ? 'One away…' : 'Not quite!', { duration: oneAway ? 3500 : 2000 })
    updateControls()
    await Promise.all(guess.map(t => animate(t.el, [0, -7, 7, -6, 6, -3, 3, 0].map(
      x => ({ transform: `translateX(${x}px)` })), { duration: 450 })))
    if (!alive || !lost) return // the guess stays selected so one word can be swapped

    showToast('Out of guesses!', { duration: 2500 })
    setSelected([])
    await wait(900)
    while (alive && unsolved.length) {
      await solve(unsolved[0], matchTiles(tiles, unsolved[0]))
      await wait(350)
    }
    if (alive) showResults('Here are the answers')
  }

  // Slides the four tiles into the top free row, then merges them into a coloured bar.
  async function solve(category, group, earned = false) {
    const rest = tiles.filter(t => !group.includes(t))
    await slide(tiles, () => {
      tiles = [...group, ...rest]
      board.append(...tiles.map(t => t.el))
    })
    if (!alive) return

    // Rush together, then pop out as one bar.
    const boardBox = board.getBoundingClientRect()
    await Promise.all(group.map(({ el }) => {
      const box = el.getBoundingClientRect()
      const toMiddle = boardBox.left + boardBox.width / 2 - (box.left + box.width / 2)
      return animate(el, [
        { transform: 'none' },
        { transform: `translateX(${toMiddle * -0.05}px)`, offset: 0.4 },
        { transform: `translateX(${toMiddle * 0.5}px)` },
      ], { duration: 240, easing: 'ease-in' })
    }))
    if (!alive) return

    const bar = placeBar(category, group)
    bar.classList.add('fresh')
    if (earned) confetti(bar, category.color, 16)
    await animate(bar, [
      { transform: 'scaleX(.6)' }, { transform: 'scale(1.03, 1.08)', offset: 0.5 }, { transform: 'none' },
    ], { duration: 420 })
  }

  // Swaps a group's tiles for its coloured bar, below any earlier bars.
  function placeBar(category, group) {
    const bar = document.createElement('div')
    bar.className = `solved ${category.color}`
    bar.dataset.color = category.color
    bar.setAttribute('role', 'status')
    const title = document.createElement('h2')
    title.textContent = category.title
    const words = document.createElement('p')
    words.textContent = category.words.join(', ')
    bar.append(title, words)

    board.insertBefore(bar, board.querySelector('.tile'))
    group.forEach(t => t.el.remove())
    tiles = tiles.filter(t => !group.includes(t))
    unsolved = unsolved.filter(c => c !== category)
    setSelected([])
    return bar
  }

  const guessRows = () => guesses.map(guess => guess.map(t => EMOJI[t.color]).join(''))

  function showResults(title) {
    $('#controls').hidden = true
    $('#results').hidden = false
    $('#results-title').textContent = title
    $('#guess-grid').replaceChildren(...guesses.map(guess => {
      const row = document.createElement('div')
      row.append(...guess.map(({ color }) => {
        const cell = document.createElement('i')
        cell.className = color
        return cell
      }))
      return row
    }))
    $('#results').focus({ preventScroll: true })
    animate($('#results'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 400 })
  }

  $('#submit-guess').addEventListener('click', submit)
  $('#deselect').addEventListener('click', () => {
    setSelected([])
    save()
  })
  $('#shuffle').addEventListener('click', () => {
    slide(tiles, () => {
      tiles = shuffled(tiles)
      board.append(...tiles.map(t => t.el))
    }, true)
    save()
  })
  $('#restart-game').addEventListener('click', onRestart)
  $('#play-again').addEventListener('click', onRestart)
  $('#back-to-setup').addEventListener('click', onNewGame)
  $('#share-link').addEventListener('click', () => share('', url, 'Link copied!'))
  $('#share-results').addEventListener('click', () =>
    share(['Connections', ...guessRows()].join('\n'), url, 'Results copied!'))
  updateControls()

  if (!progress) {
    save() // so a refresh keeps this layout and skips the deal
    tiles.forEach((t, i) => animate(t.el, [
      { opacity: 0, transform: 'translateY(24px) scale(.8)' },
      { opacity: 1, transform: 'translateY(-3px) scale(1.02)', offset: 0.7 },
      { opacity: 1, transform: 'none' },
    ], { duration: 300, delay: i * 18 }))
  }

  return () => {
    alive = false
    window.removeEventListener('resize', fitAll)
  }
}
