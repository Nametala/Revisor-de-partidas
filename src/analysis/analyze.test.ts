import { describe, expect, it, vi } from 'vitest'
import { analysisConfig, engineKey } from '../config/classification.config'
import { EngineError, type Engine } from '../engine/types'
import { MemoryStore } from '../store'
import { analyzeGame, loadPartial, terminalEval } from './analyze'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'
const AFTER_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2'
// mate do pastor: brancas deram mate
const MATE = 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4'
// afogamento: pretas sem lances, sem xeque
const STALEMATE = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'

function engine(): Engine & { evaluate: ReturnType<typeof vi.fn> } {
  return {
    evaluate: vi.fn(async (fen: string) => [{ move: 'e2e4', score: { type: 'cp' as const, value: fen.length }, pv: ['e2e4'] }]),
    stop: vi.fn(),
    dispose: vi.fn(),
  }
}

describe('terminalEval', () => {
  it('reconhece xeque-mate e afogamento e ignora posição normal', () => {
    expect(terminalEval(MATE)).toMatchObject({ terminal: 'white', lines: [] })
    expect(terminalEval(STALEMATE)).toMatchObject({ terminal: 'draw' })
    expect(terminalEval(START)).toBeNull()
  })
})

describe('analyzeGame', () => {
  const fens = [START, AFTER_E4, AFTER_E5]

  it('avalia todas as posições em ordem e reporta o progresso', async () => {
    const e = engine()
    const store = new MemoryStore()
    const progress: number[] = []
    const out = await analyzeGame({
      gameId: 'g1', fens, mode: 'rapido', engine: e, store,
      onProgress: (c) => progress.push(c),
    })
    expect(out.map((o) => o.fen)).toEqual(fens)
    expect(progress).toEqual([1, 2, 3])
    expect(e.evaluate).toHaveBeenCalledTimes(3)
    expect(e.evaluate).toHaveBeenCalledWith(START, analysisConfig.modes.rapido.depth)
    const record = await store.getAnalysis('g1', 'rapido', engineKey('rapido'))
    expect(record).toMatchObject({ total: 3, completed: 3 })
  })

  it('retoma: posições já guardadas não voltam ao motor', async () => {
    const store = new MemoryStore()
    const first = engine()
    first.evaluate.mockImplementationOnce(async () => [{ move: 'e2e4', score: { type: 'cp', value: 1 }, pv: ['e2e4'] }])
    first.evaluate.mockImplementationOnce(async () => {
      throw new EngineError('crash', 'caiu')
    })
    await expect(analyzeGame({ gameId: 'g1', fens, mode: 'rapido', engine: first, store })).rejects.toMatchObject({ kind: 'crash' })
    expect((await loadPartial(fens, 'rapido', store))).toHaveLength(1)

    const second = engine()
    const out = await analyzeGame({ gameId: 'g1', fens, mode: 'rapido', engine: second, store })
    expect(out).toHaveLength(3)
    expect(second.evaluate).toHaveBeenCalledTimes(2)
    expect(second.evaluate).not.toHaveBeenCalledWith(START, expect.anything())
  })

  it('reaproveita posições iguais entre partidas (transposição)', async () => {
    const store = new MemoryStore()
    await analyzeGame({ gameId: 'a', fens, mode: 'rapido', engine: engine(), store })
    const other = engine()
    await analyzeGame({ gameId: 'b', fens, mode: 'rapido', engine: other, store })
    expect(other.evaluate).not.toHaveBeenCalled()
  })

  it('separa modos: profundo não usa as avaliações do rápido', async () => {
    const store = new MemoryStore()
    await analyzeGame({ gameId: 'a', fens, mode: 'rapido', engine: engine(), store })
    const deep = engine()
    await analyzeGame({ gameId: 'a', fens, mode: 'profundo', engine: deep, store })
    expect(deep.evaluate).toHaveBeenCalledTimes(3)
    expect(deep.evaluate).toHaveBeenCalledWith(START, analysisConfig.modes.profundo.depth)
  })

  it('posição terminal não chama o motor', async () => {
    const e = engine()
    const out = await analyzeGame({ gameId: 'g', fens: [START, MATE], mode: 'rapido', engine: e, store: new MemoryStore() })
    expect(e.evaluate).toHaveBeenCalledTimes(1)
    expect(out[1]).toMatchObject({ terminal: 'white', depth: 0 })
  })

  it('cancelar manda o motor parar e interrompe com aborted, guardando o que já existe', async () => {
    const store = new MemoryStore()
    const ctrl = new AbortController()
    const e = engine()
    e.evaluate.mockImplementation(async (fen: string) => {
      if (fen === AFTER_E4) {
        ctrl.abort()
        throw new EngineError('aborted', 'x')
      }
      return [{ move: 'e2e4', score: { type: 'cp', value: 0 }, pv: ['e2e4'] }]
    })
    await expect(analyzeGame({ gameId: 'g', fens, mode: 'rapido', engine: e, store, signal: ctrl.signal })).rejects.toMatchObject({ kind: 'aborted' })
    expect(e.stop).toHaveBeenCalled()
    expect(await loadPartial(fens, 'rapido', store)).toHaveLength(1)
  })

  it('já cancelado antes de começar não toca no motor', async () => {
    const ctrl = new AbortController()
    ctrl.abort()
    const e = engine()
    await expect(analyzeGame({ gameId: 'g', fens, mode: 'rapido', engine: e, store: new MemoryStore(), signal: ctrl.signal })).rejects.toMatchObject({ kind: 'aborted' })
    expect(e.evaluate).not.toHaveBeenCalled()
  })
})
