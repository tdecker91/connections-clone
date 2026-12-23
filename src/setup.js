import { DIFFICULTY_ORDER, SLOT_COLORS } from './codec.js'
import { showToast } from './toast.js'

const DRAFT_KEY = 'connections-draft'
const LEVELS = { yellow: 'easiest', green: 'easy', blue: 'hard', purple: 'trickiest' }

// Listed by slot, like the link format.
const EXAMPLE = [
  ['Colors', 'Red', 'Blue', 'Green', 'Yellow'],
  ['Animals', 'Cat', 'Dog', 'Bird', 'Fish'],
  ['Fruits', 'Apple', 'Orange', 'Banana', 'Grape'],
  ['Sports', 'Soccer', 'Tennis', 'Baseball', 'Basketball'],
]

const SYMBOLS = {
  Shapes: '★ ☆ ● ○ ■ □ ▲ △ ▼ ◆ ◇ ♥ ♦ ♣ ♠ ✓ ✗ ☀ ☾ ☂',
  Arrows: '← → ↑ ↓ ↔ ↕ ↗ ↘ ↻ ⇒',
  Math: '+ − × ÷ = ≠ ≈ ± < > ≤ ≥ √ ∞ π Σ Δ Ω ° % ½ ¼ ¾ ² ³',
  Text: '& @ # § © ® ™ $ € £ ¥ ¢ ¿ ¡ … — é ñ ü ç ♪ ♫ ♯ ♭',
  Emoji: '😀 😂 😍 😎 😭 😡 👍 👋 ❤️ 🔥 ⭐ 🎉 🐶 🐱 🐻 🐟 🍎 🍌 🍕 ☕ ⚽ 🏀 🎵 🎬 🚗 ✈️ 🏠 🌙 🌈 👑',
}

// 80 characters can never exceed the link format's 255 bytes per entry.
const field = (id, className, placeholder, label) =>
  `<input type="text" id="${id}" class="${className}" placeholder="${placeholder}" aria-label="${label}" maxlength="80" autocomplete="off" />`

const card = slot => {
  const color = SLOT_COLORS[slot]
  const name = color[0].toUpperCase() + color.slice(1)
  const id = `category-${slot + 1}`
  return `
    <section class="category-card ${color}">
      <div class="card-head">
        <h2>${name} <span>${LEVELS[color]}</span></h2>
        <button type="button" class="symbols-toggle" aria-expanded="false">★ Symbols</button>
      </div>
      ${field(`${id}-title`, 'title-input', 'What connects them?', `${name} category title`)}
      <div class="words">
        ${[1, 2, 3, 4].map(n => field(`${id}-word-${n}`, 'word-input', `Word ${n}`, `${name} word ${n}`)).join('')}
      </div>
    </section>`
}

const template = `
  <div class="page setup">
    <header class="masthead">
      <h1><span class="mark" aria-hidden="true"><i class="yellow"></i><i class="green"></i><i class="blue"></i><i class="purple"></i></span>Connections</h1>
      <nav>
        <button type="button" id="load-example" class="link-button">Example</button>
        <button type="button" id="clear-form" class="link-button">Clear</button>
      </nav>
    </header>
    <main>
      <p class="tagline">Make your own puzzle: four groups of four words, then share the link.</p>
      <form id="setup-form" novalidate>
        ${DIFFICULTY_ORDER.map(card).join('')}
        <button type="submit" id="start-game" class="pill primary">Create puzzle</button>
      </form>
    </main>
  </div>
`

function createSymbolPicker() {
  const picker = document.createElement('div')
  picker.className = 'symbol-picker'
  for (const [name, symbols] of Object.entries(SYMBOLS)) {
    const row = document.createElement('div')
    row.setAttribute('role', 'group')
    row.setAttribute('aria-label', name)
    row.append(...symbols.split(' ').map(symbol => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = symbol
      return button
    }))
    picker.append(row)
  }
  return picker
}

export function startSetup(root, { onCreate }) {
  root.innerHTML = template
  const $ = selector => root.querySelector(selector)
  const form = $('#setup-form')

  // [title, word 1..4] inputs for each slot
  const slots = SLOT_COLORS.map((_, i) =>
    ['title', 'word-1', 'word-2', 'word-3', 'word-4'].map(part => $(`#category-${i + 1}-${part}`)))
  const inputs = slots.flat()

  const isEmpty = () => inputs.every(input => !input.value.trim())
  const fill = values => {
    slots.forEach((slot, i) => slot.forEach((input, j) => {
      input.value = values[i]?.[j] ?? ''
      input.classList.remove('missing')
    }))
    saveDraft()
  }

  // Storage can be blocked (private browsing); the builder works without it.
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(slots.map(slot => slot.map(input => input.value))))
    } catch { /* no draft */ }
  }
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY))
    if (Array.isArray(draft)) fill(draft)
  } catch { /* no draft */ }

  form.addEventListener('input', e => {
    e.target.classList.remove('missing')
    saveDraft()
  })

  $('#load-example').addEventListener('click', () => {
    if (isEmpty() || confirm('Replace what you have with the example?')) fill(EXAMPLE)
  })
  $('#clear-form').addEventListener('click', () => {
    if (isEmpty() || confirm('Clear all the words and titles?')) fill([])
  })

  const picker = createSymbolPicker()
  let target = null // the input that symbols go into
  form.addEventListener('focusin', e => {
    if (e.target.matches('input')) target = e.target
  })

  form.addEventListener('click', e => {
    const toggle = e.target.closest('.symbols-toggle')
    if (!toggle) return
    const section = toggle.closest('.category-card')
    const opening = picker.parentElement !== section
    form.querySelectorAll('.symbols-toggle').forEach(b => b.setAttribute('aria-expanded', 'false'))
    if (!opening) return picker.remove()
    section.append(picker)
    toggle.setAttribute('aria-expanded', 'true')
    if (!section.contains(target)) {
      const own = [...section.querySelectorAll('.word-input')]
      target = own.find(input => !input.value) ?? own[0]
    }
    markTarget()
  })
  form.addEventListener('focusin', markTarget)

  // Shows where a symbol will land even when the field has lost focus.
  function markTarget() {
    inputs.forEach(input => input.classList.toggle('target', input === target && picker.parentElement?.contains(input)))
  }

  // Keep the caret (and the phone keyboard) where it is while picking.
  picker.addEventListener('pointerdown', e => e.pointerType === 'mouse' && e.preventDefault())
  picker.addEventListener('mousedown', e => e.preventDefault())
  picker.addEventListener('click', e => {
    const symbol = e.target.closest('button')?.textContent
    if (!symbol) return
    if (!picker.parentElement.contains(target)) target = picker.parentElement.querySelector('.word-input')
    const { selectionStart: start, selectionEnd: end, value, maxLength } = target
    if (value.length - (end - start) + symbol.length > maxLength) return showToast("That's as long as it can be")
    target.setRangeText(symbol, start, end, 'end')
    target.dispatchEvent(new Event('input', { bubbles: true }))
    markTarget()
  })

  form.addEventListener('submit', e => {
    e.preventDefault()
    const missing = [...form.querySelectorAll('input')].filter(input => !input.value.trim())
    inputs.forEach(input => input.classList.toggle('missing', missing.includes(input)))
    if (missing.length) {
      missing[0].focus()
      showToast(missing.length === 1 ? 'One more box to fill in' : `${missing.length} boxes still to fill in`, { duration: 3000 })
      return
    }
    onCreate({
      categories: slots.map(slot => {
        const [title, ...words] = slot.map(input => input.value.trim())
        return { title, words }
      }),
    })
  })
}
