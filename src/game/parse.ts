import { Chess } from 'chess.js'

export interface ParsedMove {
  san: string
  from: string
  to: string
  /** quem jogou: 'w' ou 'b' */
  color: 'w' | 'b'
  /** peça da promoção em minúscula (q, r, b, n), quando houver */
  promotion?: string
  /** o lance captura uma peça (inclui en passant) */
  capture: boolean
  /** posição (FEN) depois do lance */
  fen: string
}

export interface ParsedGame {
  startFen: string
  moves: ParsedMove[]
  /** fens[i] é a posição depois de i lances; fens[0] é a posição inicial */
  fens: string[]
}

export class PgnError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PgnError'
  }
}

export function parseGame(pgn: string): ParsedGame {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch (error) {
    throw new PgnError(error instanceof Error ? error.message : 'PGN inválido')
  }
  const history = chess.history({ verbose: true })
  const startFen = history.length > 0 ? history[0].before : chess.fen()
  const moves: ParsedMove[] = history.map((m) => ({
    san: m.san,
    from: m.from,
    to: m.to,
    color: m.color,
    promotion: m.promotion,
    capture: m.captured !== undefined,
    fen: m.after,
  }))
  return { startFen, moves, fens: [startFen, ...moves.map((m) => m.fen)] }
}
