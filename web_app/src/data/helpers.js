// Turns an error into a short message staff can understand
export function toUserMessage(error) {
  const message = error?.message || 'Something went wrong.'
  // What Chrome, Safari and Firefox say when there is no connection
  if (/failed to fetch|load failed|networkerror|network request failed/i.test(message)) {
    return "Can't reach the database. Check the internet connection and try again."
  }
  return message
}

// Supabase returns errors instead of throwing them. This throws, so try/catch works.
export async function run(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

// Makes % and _ count as normal letters in an ilike search
export const escapeLike = (value) => value.replace(/[\\%_]/g, (c) => '\\' + c)

export const sameText = (a, b) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase()

// The plate numbers ready to save: no spaces around them, no empty boxes, no repeats
export const cleanPlateNumbers = (numbers) => [...new Set(numbers.map((n) => n.trim()).filter(Boolean))]

export const sameSet = (a, b) => {
  const left = new Set(a)
  const right = new Set(b)
  return left.size === right.size && [...left].every((item) => right.has(item))
}

export function platesLabel(numbers) {
  if (numbers.length === 0) return 'No plate yet'
  return (numbers.length === 1 ? 'Plate ' : 'Plates ') + numbers.join(', ')
}
