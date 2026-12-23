import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseProgress } from '../src/progress.js'

const order = Array.from({ length: 16 }, (_, i) => 15 - i)

test('valid progress is restored', () => {
  const progress = { order, guesses: [[0, 1, 2, 3], [4, 5, 6, 8]], selected: [9] }
  assert.deepEqual(parseProgress(JSON.stringify(progress)), progress)
})

test('missing or damaged progress is ignored', () => {
  for (const bad of [null, '', '{', '{}', 'null',
    JSON.stringify({ order: order.slice(1), guesses: [], selected: [] }),
    JSON.stringify({ order, guesses: [[0, 0, 1, 2]], selected: [] }),
    JSON.stringify({ order, guesses: [], selected: [16] }),
  ]) assert.equal(parseProgress(bad), null)
})
