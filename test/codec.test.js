import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decodeGameData, encodeGameData } from '../src/codec.js'

// Links produced by the original version of the site. These must work forever.
const legacy = JSON.parse(readFileSync(new URL('./legacy-links.json', import.meta.url)))

for (const [name, { encoded, categories }] of Object.entries(legacy)) {
  test(`legacy link "${name}" still opens`, () => {
    const decoded = decodeGameData(encoded).categories
    assert.deepEqual(decoded.map(({ title, words }) => ({ title, words })), categories)
    assert.deepEqual(decoded.map(c => c.color), ['yellow', 'blue', 'green', 'purple'])
  })
  test(`"${name}" still encodes to the identical link`, () => {
    assert.equal(encodeGameData({ categories }), encoded)
  })
}

test('a truncated link is rejected', () => {
  assert.throws(() => decodeGameData(legacy.example.encoded.slice(0, 60)))
  assert.throws(() => decodeGameData(''))
})

test('text too long for the format is rejected instead of corrupting the link', () => {
  const categories = structuredClone(legacy.example.categories)
  categories[0].title = 'x'.repeat(256)
  assert.throws(() => encodeGameData({ categories }), RangeError)
})
