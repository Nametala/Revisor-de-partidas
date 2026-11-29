import type { Color, Game, Outcome, RawGame, UnsupportedReason } from './types'

const SUPPORTED_TIME_CLASSES = new Set(['bullet', 'blitz', 'rapid'])
const WIN = 'win'
const DRAW_RESULTS = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
])

export function outcomeOf(result: string): Outcome {
  if (result === WIN) return 'win'
  if (DRAW_RESULTS.has(result)) return 'draw'
  return 'loss'
}

export function unsupportedReason(raw: RawGame): UnsupportedReason | undefined {
  if (raw.rules !== 'chess') return 'variante'
  if (!SUPPORTED_TIME_CLASSES.has(raw.time_class)) return 'modo'
  if (!raw.pgn || raw.pgn.trim() === '') return 'pgn'
  return undefined
}

export function normalizeGame(raw: RawGame, username: string): Game {
  const user = username.trim().toLowerCase()
  const userColor: Color = raw.white.username.toLowerCase() === user ? 'white' : 'black'
  const me = raw[userColor]
  const other = raw[userColor === 'white' ? 'black' : 'white']
  const reason = unsupportedReason(raw)
  return {
    id: raw.url,
    pgn: raw.pgn && raw.pgn.trim() !== '' ? raw.pgn : null,
    timeClass: raw.time_class,
    rules: raw.rules,
    timeControl: raw.time_control,
    endTime: raw.end_time,
    white: { username: raw.white.username, rating: raw.white.rating },
    black: { username: raw.black.username, rating: raw.black.rating },
    userColor,
    outcome: outcomeOf(me.result),
    opponent: { username: other.username, rating: other.rating },
    supported: reason === undefined,
    ...(reason ? { unsupportedReason: reason } : {}),
  }
}
