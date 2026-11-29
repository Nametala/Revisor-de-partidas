import { describe, expect, it } from 'vitest'
import { EngineError, type EngineTransport } from './types'
import { UciEngine, parseInfo, toWhitePerspective } from './uci'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const BLACK_TO_MOVE = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

describe('parseInfo', () => {
  it('lê nota em centipawns e linha principal', () => {
    const info = parseInfo('info depth 12 seldepth 18 multipv 2 score cp -35 nodes 1000 nps 5000 pv d2d4 d7d5 c2c4')
    expect(info).toEqual({
      depth: 12,
      multipv: 2,
      score: { type: 'cp', value: -35 },
      pv: ['d2d4', 'd7d5', 'c2c4'],
      bound: false,
    })
  })
  it('lê mate', () => {
    expect(parseInfo('info depth 5 multipv 1 score mate 3 pv h5f7')?.score).toEqual({ type: 'mate', value: 3 })
  })
  it('marca linhas parciais', () => {
    expect(parseInfo('info depth 5 multipv 1 score cp 10 lowerbound pv e2e4')?.bound).toBe(true)
  })
  it('ignora linhas sem nota ou sem pv', () => {
    expect(parseInfo('info string NNUE evaluation')).toBeNull()
    expect(parseInfo('info depth 3 currmove e2e4')).toBeNull()
    expect(parseInfo('bestmove e2e4')).toBeNull()
  })
})

describe('toWhitePerspective', () => {
  it('mantém quando as brancas jogam e inverte quando as pretas jogam', () => {
    expect(toWhitePerspective({ type: 'cp', value: 30 }, START)).toEqual({ type: 'cp', value: 30 })
    expect(toWhitePerspective({ type: 'cp', value: 30 }, BLACK_TO_MOVE)).toEqual({ type: 'cp', value: -30 })
    expect(toWhitePerspective({ type: 'mate', value: 2 }, BLACK_TO_MOVE)).toEqual({ type: 'mate', value: -2 })
  })
})

type Script = (command: string, emit: (line: string) => void) => void

function fakeTransport(script: Script) {
  let onLine: (l: string) => void = () => {}
  let onErr: (m: string) => void = () => {}
  const sent: string[] = []
  const transport: EngineTransport = {
    send: (c) => {
      sent.push(c)
      queueMicrotask(() => script(c, (l) => onLine(l)))
    },
    onMessage: (l) => (onLine = l),
    onError: (l) => (onErr = l),
    terminate: () => sent.push('terminate'),
  }
  return { transport, sent, crash: (m: string) => onErr(m) }
}

const options = { multiPv: 2, loadTimeoutMs: 200, positionTimeoutMs: 200 }

const basic: Script = (c, emit) => {
  if (c === 'uci') emit('uciok')
  else if (c === 'isready') emit('readyok')
  else if (c.startsWith('go')) {
    emit('info depth 1 multipv 1 score cp 5 pv e2e4')
    emit('info depth 12 multipv 1 score cp 40 pv e2e4 e7e5')
    emit('info depth 12 multipv 2 score cp 20 pv d2d4 d7d5')
    emit('info depth 12 multipv 1 score cp 60 lowerbound pv e2e4')
    emit('bestmove e2e4')
  }
}

describe('UciEngine', () => {
  it('inicia com MultiPV e devolve as duas melhores linhas na perspectiva das brancas', async () => {
    const { transport, sent } = fakeTransport(basic)
    const engine = await UciEngine.start(transport, options)
    expect(sent).toContain('setoption name MultiPV value 2')
    const lines = await engine.evaluate(BLACK_TO_MOVE, 12)
    expect(sent).toContain(`position fen ${BLACK_TO_MOVE}`)
    expect(sent).toContain('go depth 12')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toEqual({ move: 'e2e4', score: { type: 'cp', value: -40 }, pv: ['e2e4', 'e7e5'] })
    expect(lines[1].move).toBe('d2d4')
  })

  it('falha com kind load quando o motor não responde', async () => {
    const { transport, sent } = fakeTransport(() => {})
    await expect(UciEngine.start(transport, options)).rejects.toMatchObject({ kind: 'load' })
    expect(sent).toContain('terminate')
  })

  it('falha com kind timeout e manda parar quando a posição demora', async () => {
    const { transport, sent } = fakeTransport((c, emit) => {
      if (c === 'uci') emit('uciok')
      if (c === 'isready') emit('readyok')
    })
    const engine = await UciEngine.start(transport, options)
    await expect(engine.evaluate(START, 12)).rejects.toMatchObject({ kind: 'timeout' })
    expect(sent).toContain('stop')
  })

  it('falha com kind crash quando o worker dá erro durante a busca', async () => {
    const f = fakeTransport((c, emit) => {
      if (c === 'uci') emit('uciok')
      if (c === 'isready') emit('readyok')
    })
    const engine = await UciEngine.start(f.transport, options)
    const pending = engine.evaluate(START, 12)
    await new Promise((r) => setTimeout(r, 5))
    f.crash('boom')
    await expect(pending).rejects.toMatchObject({ kind: 'crash' })
    await expect(engine.evaluate(START, 12)).rejects.toBeInstanceOf(EngineError)
  })

  it('stop interrompe a busca e rejeita com aborted', async () => {
    let finish: () => void = () => {}
    const { transport, sent } = fakeTransport((c, emit) => {
      if (c === 'uci') emit('uciok')
      else if (c === 'isready') emit('readyok')
      else if (c === 'stop') finish()
      else if (c.startsWith('go')) finish = () => emit('bestmove e2e4')
    })
    const engine = await UciEngine.start(transport, { ...options, positionTimeoutMs: 2000 })
    const pending = engine.evaluate(START, 12)
    await new Promise((r) => setTimeout(r, 5))
    engine.stop()
    await expect(pending).rejects.toMatchObject({ kind: 'aborted' })
    expect(sent).toContain('stop')
  })

  it('executa buscas em sequência, sem sobrepor', async () => {
    const { transport, sent } = fakeTransport(basic)
    const engine = await UciEngine.start(transport, options)
    await Promise.all([engine.evaluate(START, 12), engine.evaluate(BLACK_TO_MOVE, 12)])
    const goIndexes = sent.map((c, i) => (c.startsWith('go') ? i : -1)).filter((i) => i >= 0)
    const positions = sent.filter((c) => c.startsWith('position'))
    expect(goIndexes).toHaveLength(2)
    expect(positions).toEqual([`position fen ${START}`, `position fen ${BLACK_TO_MOVE}`])
    expect(sent.indexOf(`position fen ${BLACK_TO_MOVE}`)).toBeGreaterThan(goIndexes[0])
  })
})
