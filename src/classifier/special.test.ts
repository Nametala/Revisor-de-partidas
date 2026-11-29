import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { classificationConfig } from '../config/classification.config'
import type { EvalLine, PositionEval, Score } from '../engine/types'
import { classifyGame, classifyMove, type PlayedMove } from './classify'
import { sacrificedMaterial } from './material'

const cp = (value: number): Score => ({ type: 'cp', value })
const line = (move: string, score: Score, pv: string[] = [move]): EvalLine => ({ move, score, pv })
const pos = (...lines: EvalLine[]): PositionEval => ({ fen: 'x', depth: 12, lines })
const quietAfter = pos(line('x', cp(0)))

function fenAfter(moves: string): string {
  const chess = new Chess()
  for (const san of moves.split(' ')) chess.move(san)
  return chess.fen()
}

// Posição de Légal: depois de 1.e4 e5 2.Nf3 d6 3.Bc4 Bg4 4.Nc3 g6, brancas jogam 5.Nxe5 (dama de graça, mate em 3)
const LEGAL = fenAfter('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6')
const LEGAL_PV = ['f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5']

describe('sacrificedMaterial', () => {
  it('sacrifício de dama com mate (Légal): déficit máximo de 8 (dama contra um peão)', () => {
    expect(sacrificedMaterial(LEGAL, 'w', LEGAL_PV)).toBe(8)
  })
  it('troca igual não é sacrifício', () => {
    const fen = fenAfter('e4 e5 Nf3 Nc6 Bb5 a6') // Bxc6 dxc6 Nxe5 ...
    expect(sacrificedMaterial(fen, 'w', ['b5c6', 'd7c6', 'd2d3'])).toBe(0)
  })
  it('linha só de capturas não permite concluir', () => {
    expect(sacrificedMaterial(LEGAL, 'w', ['f3e5', 'g4d1'])).toBeNull()
  })
  it('linha com lance ilegal devolve null', () => {
    expect(sacrificedMaterial(LEGAL, 'w', ['a1a8'])).toBeNull()
  })
})

describe('brilhante', () => {
  const legalMove: PlayedMove = { color: 'w', uci: 'f3e5', fenBefore: LEGAL, capture: true }
  const legalBefore = pos(line('f3e5', { type: 'mate', value: 3 }, LEGAL_PV), line('d2d4', cp(60)))

  it('sacrifício de dama que leva a mate é brilhante, mesmo com o mate já visto antes do lance', () => {
    expect(classifyMove(legalMove, legalBefore, quietAfter)).toMatchObject({ category: 'brilhante', loss: 0 })
  })

  it('não vale se a melhor alternativa já estava ganhando', () => {
    const before = pos(line('f3e5', { type: 'mate', value: 3 }, LEGAL_PV), line('d2d4', cp(900)))
    expect(classifyMove(legalMove, before, quietAfter)!.category).not.toBe('brilhante')
  })

  it('não vale sem sacrifício de material', () => {
    const before = pos(line('f3e5', cp(150), ['f3e5']), line('d2d4', cp(60)))
    expect(classifyMove({ ...legalMove, uci: 'f3e5' }, before, quietAfter)!.category).not.toBe('brilhante')
  })

  it('não vale se o lance perde mais que o limite ou deixa quem joga pior', () => {
    // joga d2d4 (segunda linha) quando o sacrifício com mate era o melhor: perda de 0,44
    const before = pos(line('f3e5', { type: 'mate', value: 3 }, LEGAL_PV), line('d2d4', cp(60), ['d2d4', 'g4d1', 'c4f7', 'e8e7']))
    expect(classifyMove({ ...legalMove, uci: 'd2d4', capture: false }, before, quietAfter)!.category).not.toBe('brilhante')

    const losing = pos(line('f3e5', cp(-300), LEGAL_PV), line('d2d4', cp(-310)))
    expect(classifyMove(legalMove, losing, quietAfter)!.category).not.toBe('brilhante') // 0,25 de chance
  })

  it('sem a posição antes do lance ou fora das duas linhas, nunca é brilhante', () => {
    expect(classifyMove({ ...legalMove, fenBefore: undefined }, legalBefore, quietAfter)!.category).not.toBe('brilhante')
    expect(classifyMove({ ...legalMove, uci: 'a2a3' }, legalBefore, quietAfter)!.category).not.toBe('brilhante')
  })

  it('só uma linha: não há alternativa, então não é brilhante', () => {
    const before = pos(line('f3e5', { type: 'mate', value: 3 }, LEGAL_PV))
    expect(classifyMove(legalMove, before, quietAfter)!.category).toBe('melhor')
  })

  it('partida real (chess.com: 19...Nxh2 é brilhante): cavalo por peão na linha guardada, alternativa ainda não decisiva', () => {
    const fenBefore = '1r4k1/p1p3bp/2p1p1p1/3pP1B1/3P2n1/1PP2r2/P6P/RN3RK1 b - - 1 19'
    const before = pos(
      line('g4h2', cp(-377), ['g4h2', 'f1f2', 'f3g3', 'g1h2', 'g3g5', 'b3b4', 'g5f5', 'f2f5']),
      line('f3d3', cp(-365), ['f3d3', 'b3b4', 'g7h6', 'g5h6', 'g4h6', 'f1f6', 'd3d1', 'g1f2']),
    )
    const move: PlayedMove = { color: 'b', uci: 'g4h2', fenBefore, capture: true }
    expect(classifyMove(move, before, quietAfter)).toMatchObject({ category: 'brilhante' })
  })
})

describe('excelente (lance único)', () => {
  const unique = pos(line('e2e4', cp(200)), line('d2d4', cp(-100)))

  it('leva o jogo para o seu lado: salvar uma posição ruim também conta', () => {
    const saving = pos(line('e2e4', cp(0)), line('d2d4', cp(-200)))
    expect(classifyMove({ color: 'w', uci: 'e2e4' }, saving, quietAfter)!.category).toBe('excelente')
  })

  it('posição já perdida: o lance único que continua perdendo não é excelente', () => {
    const lost = pos(line('e2e4', cp(-300)), line('d2d4', cp(-700)))
    expect(classifyMove({ color: 'w', uci: 'e2e4' }, lost, quietAfter)!.category).toBe('melhor')
  })

  it('posição ganha em que o segundo lance também ganha: não era o único com esse efeito', () => {
    const winning = pos(line('e2e4', cp(400)), line('d2d4', cp(120)))
    expect(classifyMove({ color: 'w', uci: 'e2e4' }, winning, quietAfter)!.category).toBe('melhor')
  })

  it('lance forçado (um só lance legal) não conta', () => {
    const fenBefore = 'k7/8/8/8/8/8/6q1/7K w - - 0 1' // só Kxg2 é legal
    const before = pos(line('h1g2', cp(0)), line('h1h2', cp(-900)))
    expect(classifyMove({ color: 'w', uci: 'h1g2', fenBefore, capture: true }, before, quietAfter)!.category).toBe('melhor')
  })

  it('o lance do motor com a segunda linha muito pior é excelente', () => {
    expect(classifyMove({ color: 'w', uci: 'e2e4' }, unique, quietAfter)!.category).toBe('excelente')
  })

  it('segunda linha próxima: é só melhor (partida real, 15...fxe5, diferença de 0,04)', () => {
    const before = pos(
      line('f6e5', cp(-187), ['f6e5', 'd4e5', 'g4e3', 'f3e3', 'f5f4', 'b1d2', 'f4e3', 'e1e3']),
      line('g4e3', cp(-140), ['g4e3', 'e1e3', 'f6e5']),
    )
    const move: PlayedMove = {
      color: 'b',
      uci: 'f6e5',
      capture: true,
      fenBefore: '1r3rk1/p1p1p1bp/2p2pp1/3pPq2/3P1Pn1/1PP1BQ2/P5PP/RN2R1K1 b - - 0 15',
    }
    expect(classifyMove(move, before, quietAfter)!.category).toBe('melhor')
  })

  it('capturar a peça que o adversário acabou de entregar não é excelente', () => {
    const move: PlayedMove = { color: 'w', uci: 'e2e4', capture: true }
    expect(classifyMove(move, unique, quietAfter, classificationConfig, 0.25)!.category).toBe('melhor')
    // sem erro do adversário, a mesma captura continua excelente
    expect(classifyMove(move, unique, quietAfter, classificationConfig, 0.02)!.category).toBe('excelente')
  })

  it('lance único que não é captura continua excelente depois de um erro do adversário', () => {
    const move: PlayedMove = { color: 'w', uci: 'e2e4', capture: false }
    expect(classifyMove(move, unique, quietAfter, classificationConfig, 0.25)!.category).toBe('excelente')
  })

  it('o lance jogado precisa ser o do motor; só um lance legal não conta', () => {
    expect(classifyMove({ color: 'w', uci: 'd2d4' }, unique, quietAfter)!.category).not.toBe('excelente')
    const forced = pos(line('e2e4', cp(200)))
    expect(classifyMove({ color: 'w', uci: 'e2e4' }, forced, quietAfter)!.category).toBe('melhor')
  })

  it('excelente-segunda-linha (partida real, 26...Be3+) fica em bom: o motor lite não vê lance único', () => {
    const before = pos(line('f8a8', cp(-395)), line('h6e3', cp(-351)))
    expect(classifyMove({ color: 'b', uci: 'h6e3' }, before, quietAfter)!.category).toBe('bom')
  })
})

describe('precedência', () => {
  it('livro vence brilhante, e brilhante vence excelente', () => {
    const before = pos(line('f3e5', { type: 'mate', value: 3 }, LEGAL_PV), line('d2d4', cp(-100)))
    const move: PlayedMove = { color: 'w', uci: 'f3e5', fenBefore: LEGAL, fenAfter: 'F', capture: true }
    // a posição seria excelente (lance único) e também brilhante: vale brilhante
    expect(classifyMove(move, before, quietAfter)!.category).toBe('brilhante')
    const book = { lookup: () => ({ eco: 'C00', name: 'Teste' }) }
    expect(classifyGame([move], [before, quietAfter], undefined, book)[0]!.category).toBe('livro')
  })

  it('classifyGame passa a perda do lance anterior para o excelente', () => {
    const e1 = pos(line('e2e4', cp(0)), line('d2d4', cp(-5)))
    const e2 = pos(line('e7e5', cp(-300)), line('d7d5', cp(300))) // brancas erraram: pretas ganham
    const e3 = quietAfter
    const moves: PlayedMove[] = [
      { color: 'w', uci: 'a2a3' }, // erro do branco
      { color: 'b', uci: 'e7e5', capture: true }, // captura depois do erro: melhor, não excelente
    ]
    const result = classifyGame(moves, [e1, e2, e3])
    expect(result[0]!.loss).toBeGreaterThan(0.1)
    expect(result[1]!.category).toBe('melhor')
  })
})

describe('brilhante: falsos positivos da partida real 188217219294 (o chess.com marcou só 19...Nxh2)', () => {
  const real = (fenBefore: string, color: 'w' | 'b', first: string, firstPv: string, firstScore: number, second: string, secondPv: string, secondScore: number) => {
    const before = pos(
      line(first, cp(firstScore), firstPv.split(' ')),
      line(second, cp(secondScore), secondPv.split(' ')),
    )
    return { before, move: { color, uci: first, fenBefore, capture: false } as PlayedMove }
  }

  it('6.Bb5: a troca de bispos na linha principal não é sacrifício', () => {
    const { before, move } = real(
      'r2qk1nr/ppp1ppbp/2n3p1/3pPb2/3P4/2P2N2/PP3PPP/RNBQKB1R w KQkq - 1 6',
      'w', 'f1b5', 'f1b5 d8d7 b1d2 a7a6 b5a4 b7b5 a4c2 f5c2 d1c2 c6d8', 115,
      'b1d2', 'b1d2 f7f6 f1b5 f5d7 d2b3 c6e5 d4e5 d7b5 f3d4 b5d7 e5e6', 119,
    )
    expect(classifyMove(move, before, quietAfter)!.category).not.toBe('brilhante')
  })

  it('10.O-O: trocas de peão e de torre na linha principal não são sacrifício', () => {
    const { before, move } = real(
      'r3k2r/p1pqp1bp/2p2ppn/3pPb2/3P1P1N/2P5/PP4PP/RNBQK2R w KQkq - 1 10',
      'w', 'e1g1', 'e1g1 c6c5 b1d2 c5d4 c3d4 f6e5 f4e5 e8g8 d2b3 f5g4 d1e1 f8f1 e1f1', 42,
      'b1d2', 'b1d2 c6c5 h4f5 h6f5 d2f3 c5d4 c3d4 a8c8 e1g1 e8g8 g2g4 f5h6 h2h3 h6f7 c1e3 c8b8', 39,
    )
    expect(classifyMove(move, before, quietAfter)!.category).not.toBe('brilhante')
  })

  it('17...Rxf3: o bispo entregue em h6 é recapturado na mesma casa', () => {
    const { before, move } = real(
      '1r3rk1/p1p1p1bp/2p3p1/3pP3/3P2n1/1PP1BP2/P6P/RN2R1K1 b - - 0 17',
      'b', 'f8f3', 'f8f3 e3d2 g7h6 b3b4 b8f8 d2h6 g4h6', -382,
      'g4e3', 'g4e3 e1e3 g7h6 e3d3 f8f5 g1g2 b8f8 b3b4 h6f4 b1d2 f4d2 d3d2 f5f3 d2c2', -125,
    )
    expect(classifyMove({ ...move, capture: true }, before, quietAfter)!.category).not.toBe('brilhante')
  })

  it('30...Bf2+: a troca de bispo por torre e a recaptura não são sacrifício', () => {
    const { before, move } = real(
      '6k1/2p5/2p1p1p1/2BpP2p/3P2nN/1PP1b1K1/7r/5R2 b - - 3 30',
      'b', 'e3f2', 'e3f2 f1f2 h2f2 h4g6 g8f7 g6e7 f2c2 g3h4 g4f2 h4h5 c2c3', -415,
      'h2f2', 'h2f2 f1f2 e3f2 g3h3 f2h4 h3h4 g8f7 c5b4 g4f2 b4a5 f2e4 c3c4 c6c5 c4d5', -364,
    )
    expect(classifyMove(move, before, quietAfter)!.category).not.toBe('brilhante')
  })
})
