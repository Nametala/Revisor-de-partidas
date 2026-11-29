import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { buildOpenings, type OpeningsData } from './build'
import { createBook } from './book'
import generated from './openings.generated.json'
import { positionKey } from './key'
import a from '../../data/openings/a.tsv?raw'
import b from '../../data/openings/b.tsv?raw'
import c from '../../data/openings/c.tsv?raw'
import d from '../../data/openings/d.tsv?raw'
import e from '../../data/openings/e.tsv?raw'

const book = createBook(generated as unknown as OpeningsData)

/** Joga os lances (SAN) e devolve a abertura reconhecida depois de cada um. */
function walk(moves: string) {
  const chess = new Chess()
  return moves.split(' ').map((san) => {
    chess.move(san)
    return book.lookup(chess.fen())
  })
}

describe('positionKey', () => {
  it('ignora en passant e contadores de lances', () => {
    const a = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'
    const b = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 12 30'
    expect(positionKey(a)).toBe(positionKey(b))
  })
  it('distingue de quem é a vez e os direitos de roque', () => {
    const base = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR'
    expect(positionKey(`${base} b KQkq - 0 1`)).not.toBe(positionKey(`${base} w KQkq - 0 1`))
    expect(positionKey(`${base} b KQkq - 0 1`)).not.toBe(positionKey(`${base} b Kkq - 0 1`))
  })
})

describe('buildOpenings', () => {
  const tsv = [
    'eco\tname\tpgn',
    'B00\tKing\'s Pawn\t1. e4',
    'C50\tItalian Game\t1. e4 e5 2. Nf3 Nc6 3. Bc4',
    'C50\tItalian Game: Giuoco Piano\t1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5',
  ].join('\n')

  it('cada posição do caminho de uma linha nomeada entra, com o nome da última posição nomeada', () => {
    const data = buildOpenings([tsv])
    const lookup = createBook(data).lookup
    const chess = new Chess()
    const seen = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'].map((san) => {
      chess.move(san)
      return lookup(chess.fen())?.name
    })
    expect(seen).toEqual([
      "King's Pawn", // fim de uma linha nomeada
      "King's Pawn", // 1...e5 não tem nome próprio: herda o anterior
      "King's Pawn",
      "King's Pawn",
      'Italian Game',
      'Italian Game: Giuoco Piano',
    ])
  })

  it('posição fora das linhas não entra', () => {
    const lookup = createBook(buildOpenings([tsv])).lookup
    const chess = new Chess()
    chess.move('d4')
    expect(lookup(chess.fen())).toBeUndefined()
  })

  it('rejeita linha malformada', () => {
    expect(() => buildOpenings(['eco\tname\tpgn\nA00\tSó nome'])).toThrow()
  })
})

describe('base real do Lichess', () => {
  it('o arquivo gerado está em dia com os TSV em data/openings', () => {
    expect(buildOpenings([a, b, c, d, e])).toEqual(generated)
  })

  it('os primeiros lances de uma abertura conhecida são livro (AC-003)', () => {
    const result = walk('e4 e5 Nf3 Nc6 Bc4 Bc5')
    expect(result.every((opening) => opening !== undefined)).toBe(true)
    expect(result[4]).toMatchObject({ eco: 'C50', name: 'Italian Game' })
    expect(result[5]).toMatchObject({ name: 'Italian Game: Giuoco Piano' })
  })

  it('transposição: a mesma posição por ordens de lances diferentes dá a mesma abertura', () => {
    const a = walk('d4 Nf6 c4 e6')
    const b = walk('c4 e6 d4 Nf6')
    expect(a[3]).toBeDefined()
    expect(b[3]).toEqual(a[3])
  })

  it('sair da teoria: lances de um gambito sem sequência conhecida ficam fora', () => {
    const result = walk('h4 a5 Rh3 Ra6')
    expect(result[0]).toBeDefined()
    expect(result[2]).toBeUndefined()
    expect(result[3]).toBeUndefined()
  })

  it('posição de final de partida não é livro', () => {
    expect(book.lookup('8/8/8/4k3/8/8/4K3/4R3 w - - 0 1')).toBeUndefined()
  })
})
