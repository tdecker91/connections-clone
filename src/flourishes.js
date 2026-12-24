// Small one-off decorations. Each cleans up after itself and nothing runs in between.
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const rand = (min, max) => min + Math.random() * (max - min)

function play(el, keyframes, options) {
  el.setAttribute('aria-hidden', 'true')
  document.body.append(el)
  const remove = () => el.remove()
  el.animate(keyframes, { fill: 'both', ...options }).finished.then(remove, remove)
  setTimeout(remove, options.duration + 500) // background tabs can hold animations back
}

// Tosses confetti up from along the width of an element.
export function confetti(el, color, count) {
  if (reducedMotion() || document.hidden) return
  const box = el.getBoundingClientRect()
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('i')
    piece.className = `confetti ${color}`
    const along = (i + Math.random()) / count
    piece.style.left = `${box.left + box.width * along}px`
    piece.style.top = `${box.top + box.height / 2}px`

    const seconds = rand(0.9, 1.4)
    const vx = (along - 0.5) * 260 + rand(-50, 50)
    const vy = rand(-430, -230)
    const spin = rand(-540, 540)
    // Sample the arc under gravity so the browser can run it off the main thread.
    const steps = 14
    play(piece, Array.from({ length: steps + 1 }, (_, step) => {
      const t = (step / steps) * seconds
      return {
        transform: `translate(${vx * t}px, ${vy * t + 450 * t * t}px) rotate(${spin * t}deg)`,
        opacity: Math.min(1, (1 - step / steps) * 3),
      }
    }), { duration: seconds * 1000 })
  }
}

// The heart splits down a jagged crack and the halves drop away.
export function breakHeart(heart) {
  if (reducedMotion() || document.hidden) return
  const box = heart.getBoundingClientRect()
  for (const side of ['left', 'right']) {
    const half = heart.cloneNode(true)
    half.setAttribute('class', `heart heart-half ${side}`)
    Object.assign(half.style, { left: `${box.left}px`, top: `${box.top}px` })
    const out = side === 'left' ? -1 : 1
    play(half, [
      { transform: 'scale(1.25)', opacity: 1 },
      { transform: `translate(${out * 4}px, -5px) rotate(${out * 10}deg) scale(1.25)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${out * 17}px, 42px) rotate(${out * 70}deg)`, opacity: 0 },
    ], { duration: 850, easing: 'ease-in' })
  }
}
