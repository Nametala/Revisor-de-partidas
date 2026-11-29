import { describe, expect, it } from 'vitest'
import { classificationConfig } from '../config/classification.config'
import type { EvalLine, PositionEval, Score } from '../engine/types'
import { parseGame } from '../game/parse'
import { classifyGame, classifyMove, toUci, type PlayedMove } from './classify'
import type { OpeningBook } from '../openings/book'
import { whiteWinProbability, winProbability } from './winProbability'

const cp = (value: number): Score => ({ type: 'cp', value })
const mate = (value: number): Score => ({ type: 'mate', value })
const line = (move: string, score: Score): EvalLine => ({ move, score, pv: [move] })
const pos = (...lines: EvalLine[]): PositionEval => ({ fen: 'x', depth: 12, lines })
const white = (uci: string): PlayedMove => ({ color: 'w', uci })
const black = (uci: string): PlayedMove => ({ color: 'b', uci })

describe('chance de vitória', () => {
  it('posição igual vale 50% e a curva é simétrica', () => {
    expect(whiteWinProbability(cp(0))).toBeCloseTo(0.5, 10)
    expect(whiteWinProbability(cp(200)) + whiteWinProbability(cp(-200))).toBeCloseTo(1, 10)
  })
  it('usa o coeficiente da configuração (100 cp, cerca de 59%)', () => {
    expect(whiteWinProbability(cp(100))).toBeCloseTo(1 / (1 + Math.exp(-0.368208)), 10)
    expect(whiteWinProbability(cp(100), { ...classificationConfig, winProbabilityK: 0 })).toBe(0.5)
  })
  it('mate vale 100% ou 0%', () => {
    expect(whiteWinProbability(mate(3))).toBe(1)
    expect(whiteWinProbability(mate(-2))).toBe(0)
    expect(winProbability(mate(3), 'b')).toBe(0)
  })
  it('a perspectiva das pretas inverte', () => {
    expect(winProbability(cp(300), 'b')).toBeCloseTo(1 - whiteWinProbability(cp(300)), 10)
  })
})

describe('toUci', () => {
  it('junta origem, destino e promoção', () => {
    expect(toUci({ from: 'e2', to: 'e4' })).toBe('e2e4')
    expect(toUci({ from: 'e7', to: 'e8', promotion: 'q' })).toBe('e7e8q')
  })
  it('a promoção vem do parser', () => {
    const game = parseGame('[FEN "8/4P2k/8/8/8/8/8/K7 w - - 0 1"]\n[SetUp "1"]\n\n1. e8=Q Kg7 *')
    expect(toUci(game.moves[0])).toBe('e7e8q')
  })
})

describe('classifyMove', () => {
  it('lance igual ao primeiro do motor é melhor, com perda zero', () => {
    const before = pos(line('e2e4', cp(30)), line('d2d4', cp(20)))
    const after = pos(line('e7e5', cp(-30)))
    expect(classifyMove(white('e2e4'), before, after)).toMatchObject({ category: 'melhor', loss: 0 })
  })

  it('segundo lance do motor usa a nota da própria linha: perda pequena é excelente', () => {
    const before = pos(line('e2e4', cp(30)), line('d2d4', cp(20)))
    const after = pos(line('d7d5', cp(500))) // ignorada, pois o lance jogado é uma das linhas
    const result = classifyMove(white('d2d4'), before, after)!
    expect(result.category).toBe('excelente')
    expect(result.loss).toBeCloseTo(whiteWinProbability(cp(30)) - whiteWinProbability(cp(20)), 10)
  })

  it('dama entregue de graça é capivarada (AC-002)', () => {
    const before = pos(line('g1f3', cp(30)), line('e2e4', cp(25)))
    const after = pos(line('d8h4', cp(-950))) // brancas ficaram sem a dama
    expect(classifyMove(white('d1h5'), before, after)).toMatchObject({ category: 'capivarada' })
  })

  it('percorre bom, imprecisão, erro e capivarada conforme a perda', () => {
    const before = pos(line('e2e4', cp(0)), line('d2d4', cp(-5)))
    const category = (after: number) => classifyMove(white('a2a3'), before, pos(line('x', cp(after))))!.category
    expect(category(-10)).toBe('excelente') // perda de 0,0092
    expect(category(-44)).toBe('bom') // perda de cerca de 0,04
    expect(category(-76)).toBe('imprecisao') // cerca de 0,07
    expect(category(-168)).toBe('erro') // cerca de 0,15
    expect(category(-377)).toBe('capivarada') // cerca de 0,30
  })

  it('o limite é "menor ou igual": perda exatamente no limite fica na categoria mais branda', () => {
    const config = { ...classificationConfig, maxLoss: { excelente: 0.25, bom: 0.5, imprecisao: 0.75, erro: 1 } }
    const before = pos(line('e2e4', cp(0)))
    const after = pos(line('x', cp(0)))
    // sem perda e com lance fora das linhas: excelente
    expect(classifyMove(white('a2a3'), before, after, config)!.category).toBe('excelente')
    // perda 0,25 exata (50% para 25%): precisa cair em excelente
    const exact = { ...config, winProbabilityK: Math.log(3) / 100 }
    const result = classifyMove(white('a2a3'), before, pos(line('x', cp(-100))), exact)!
    expect(result.loss).toBeCloseTo(0.25, 10)
    expect(result.category).toBe('excelente')
  })

  it('ganho inesperado não gera perda negativa', () => {
    const before = pos(line('e2e4', cp(50)))
    const result = classifyMove(white('a2a3'), before, pos(line('x', cp(400))))!
    expect(result.loss).toBe(0)
    expect(result.category).toBe('excelente')
  })

  it('pretas: usa a perspectiva de quem jogou', () => {
    const before = pos(line('e7e5', cp(-50)), line('c7c5', cp(-40)))
    // pretas jogam algo ruim e as brancas passam a +400
    expect(classifyMove(black('a7a6'), before, pos(line('x', cp(400))))!.category).toBe('capivarada')
    // pretas jogam a melhor
    expect(classifyMove(black('e7e5'), before, pos(line('x', cp(50))))!.category).toBe('melhor')
  })

  it('deixar escapar um mate é capivarada', () => {
    const before = pos(line('d1h5', mate(3)), line('a2a3', cp(300)))
    const result = classifyMove(white('b2b3'), before, pos(line('x', cp(300))))!
    expect(result.category).toBe('capivarada')
    expect(result.loss).toBeCloseTo(1 - whiteWinProbability(cp(300)), 10)
  })

  it('dar mate usa o resultado da partida', () => {
    const before = pos(line('d1h5', mate(1)))
    const after: PositionEval = { fen: 'x', depth: 0, lines: [], terminal: 'white' }
    expect(classifyMove(white('d1h5'), before, after)!.category).toBe('melhor')
    expect(classifyMove(white('a2a3'), before, after)!.played).toBe(1)
  })

  it('lance único (só uma linha) que é o do motor é melhor', () => {
    const before = pos(line('a1a2', cp(-900)))
    expect(classifyMove(white('a1a2'), before, pos(line('x', cp(900))))!.category).toBe('melhor')
  })

  it('devolve null quando falta avaliação', () => {
    const e = pos(line('e2e4', cp(0)))
    expect(classifyMove(white('e2e4'), undefined, e)).toBeNull()
    expect(classifyMove(white('e2e4'), e, undefined)).toBeNull()
    expect(classifyMove(white('e2e4'), pos(), e)).toBeNull()
  })
})

describe('classifyGame', () => {
  it('cada lance recebe exatamente uma categoria e análise parcial dá null no resto (AC-001)', () => {
    const game = parseGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *')
    const moves = game.moves.map((m) => ({ color: m.color, uci: toUci(m) }))
    // avaliações para as 7 posições; cada lance joga a linha 1, 2 ou nenhuma
    const evals: PositionEval[] = game.fens.map((_, i) =>
      pos(line(i % 2 === 0 ? 'zzzz' : 'yyyy', cp(i * 5)), line('wwww', cp(i * 5 - 3))),
    )
    const all = classifyGame(moves, evals)
    expect(all).toHaveLength(6)
    for (const c of all) expect(['melhor', 'excelente', 'bom', 'imprecisao', 'erro', 'capivarada']).toContain(c!.category)

    const partial = classifyGame(moves, evals.slice(0, 3))
    expect(partial.map((c) => c !== null)).toEqual([true, true, false, false, false, false])
  })

  it('usa evals[i] antes do lance i e evals[i + 1] depois', () => {
    const moves = [white('e2e4'), black('e7e5')]
    const evals = [
      pos(line('e2e4', cp(30))),
      pos(line('e7e5', cp(-30))),
      pos(line('g1f3', cp(30))),
    ]
    expect(classifyGame(moves, evals).map((c) => c!.category)).toEqual(['melhor', 'melhor'])
  })
})

describe('livro (FR-009, FR-010)', () => {
  const opening = { eco: 'C50', name: 'Italian Game' }
  const bookOf = (...fens: string[]): OpeningBook => ({
    lookup: (fen) => (fens.includes(fen) ? opening : undefined),
  })

  it('lance cuja posição está no livro é livro, mesmo se a avaliação for péssima', () => {
    const before = pos(line('e2e4', cp(30)))
    const after = pos(line('x', cp(900))) // brancas perderam a dama, mas é teoria
    const moves = [{ ...white('a2a3'), fenAfter: 'F1' }]
    const [result] = classifyGame(moves, [before, after], undefined, bookOf('F1'))
    expect(result).toMatchObject({ category: 'livro', opening })
    expect(result!.loss).not.toBeNull()
  })

  it('livro não precisa de avaliação: sem análise o lance já é livro, com perda nula', () => {
    const moves = [{ ...white('e2e4'), fenAfter: 'F1' }, { ...black('e7e5'), fenAfter: 'F2' }]
    const result = classifyGame(moves, [], undefined, bookOf('F1'))
    expect(result[0]).toMatchObject({ category: 'livro', loss: null, best: null, played: null })
    expect(result[1]).toBeNull() // fora do livro e sem avaliação
  })

  it('fora do livro, vale a classificação por perda', () => {
    const before = pos(line('e2e4', cp(30)))
    const moves = [{ ...white('e2e4'), fenAfter: 'F9' }]
    const [result] = classifyGame(moves, [before, pos(line('x', cp(-30)))], undefined, bookOf('F1'))
    expect(result!.category).toBe('melhor')
    expect(result!.opening).toBeUndefined()
  })

  it('sem livro carregado, ninguém é livro', () => {
    const moves = [{ ...white('e2e4'), fenAfter: 'F1' }]
    expect(classifyGame(moves, [])[0]).toBeNull()
  })
})
