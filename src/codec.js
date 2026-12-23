// The ?game= link format. DO NOT CHANGE IT: people have links bookmarked.
//
// base64url of, for each of the 4 categories: [len][title] then 4 x [len][word],
// where len is a single byte counting UTF-8 bytes. Categories are identified by
// position only, in SLOT_COLORS order. That order is not the difficulty order.
export const SLOT_COLORS = ['yellow', 'blue', 'green', 'purple']

// Slots from easiest to hardest, for display.
export const DIFFICULTY_ORDER = [0, 2, 1, 3]

const MAX_BYTES = 255

export function encodeGameData({ categories }) {
  const encoder = new TextEncoder()
  const bytes = []
  for (const { title, words } of categories) {
    for (const text of [title, ...words]) {
      const encoded = encoder.encode(text)
      if (encoded.length > MAX_BYTES) throw new RangeError(`Too long: ${text}`)
      bytes.push(encoded.length, ...encoded)
    }
  }
  const binary = bytes.map(b => String.fromCharCode(b)).join('')
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Throws if the link is damaged or cut short.
export function decodeGameData(b64url) {
  const binary = atob(b64url.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
  const decoder = new TextDecoder()
  let offset = 0

  const readText = () => {
    const end = offset + 1 + bytes[offset]
    if (!(end <= bytes.length)) throw new RangeError('Game link is incomplete')
    const text = decoder.decode(bytes.subarray(offset + 1, end))
    offset = end
    return text
  }

  const categories = SLOT_COLORS.map(color => ({
    color,
    title: readText(),
    words: [readText(), readText(), readText(), readText()],
  }))
  return { categories }
}
