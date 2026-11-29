import { describe, expect, it } from 'vitest'
import { clampPly, stepPly } from './nav'
import { parseGame, PgnError } from './parse'
import { blitzResigned } from '../chesscom/__fixtures__/games'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('parseGame', () => {
  it('lê os lances do PGN do chess.com e gera uma posição por lance', () => {
    const game = parseGame(blitzResigned.pgn!)
    expect(game.moves.slice(0, 3).map((m) => m.san)).toEqual(['e4', 'e5', 'f4'])
    expect(game.moves).toHaveLength(6)
    expect(game.fens).toHaveLength(7)
    expect(game.fens[0]).toBe(START)
    expect(game.fens[1]).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')
    expect(game.moves[0]).toMatchObject({ from: 'e2', to: 'e4', color: 'w' })
    expect(game.moves[1].color).toBe('b')
  })

  it('aceita comentários de relógio do chess.com', () => {
    const pgn = '[Event "x"]\n\n1. e4 {[%clk 0:00:59.9]} 1... e5 {[%clk 0:00:57.7]} 2. Nf3 {[%clk 0:00:59.8]} *\n'
    expect(parseGame(pgn).moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3'])
  })

  it('trata roque, en passant e promoção', () => {
    const pgn =
      '1. e4 a6 2. e5 d5 3. exd6 Nf6 4. Nf3 Nc6 5. Be2 Qxd6 6. O-O Bd7 7. d4 b5 8. Nc3 O-O-O *'
    const game = parseGame(pgn)
    expect(game.moves).toHaveLength(16)
    expect(game.moves[4].san).toBe('exd6')
    expect(game.moves[10].san).toBe('O-O')
    expect(game.moves[15].san).toBe('O-O-O')
    const promo = parseGame('[SetUp "1"]\n[FEN "8/P6k/8/8/8/8/8/K7 w - - 0 1"]\n\n1. a8=Q *')
    expect(promo.moves[0].san).toBe('a8=Q')
    expect(promo.startFen).toBe('8/P6k/8/8/8/8/8/K7 w - - 0 1')
  })

  it('PGN sem lances devolve só a posição inicial', () => {
    const game = parseGame('[Event "x"]\n\n*')
    expect(game.moves).toHaveLength(0)
    expect(game.fens).toEqual([START])
  })

  it('lance ilegal vira PgnError', () => {
    expect(() => parseGame('1. e4 e5 2. Qh8 *')).toThrow(PgnError)
  })
})

describe('navegação', () => {
  it('limita ao início e ao fim', () => {
    expect(clampPly(-3, 10)).toBe(0)
    expect(clampPly(14, 10)).toBe(10)
    expect(stepPly(0, -1, 10)).toBe(0)
    expect(stepPly(10, 1, 10)).toBe(10)
    expect(stepPly(4, 1, 10)).toBe(5)
    expect(stepPly(4, -1, 10)).toBe(3)
  })
})
