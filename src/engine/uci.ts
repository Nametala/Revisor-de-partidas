import { EngineError, type Engine, type EngineTransport, type EvalLine, type Score } from './types'

export interface InfoLine {
  depth: number
  multipv: number
  /** do ponto de vista de quem joga na posição */
  score: Score
  pv: string[]
  /** linha parcial (lowerbound ou upperbound): não serve como resultado */
  bound: boolean
}

/** Lê uma linha `info` do protocolo UCI. Devolve null quando não traz nota e linha principal. */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith('info ')) return null
  const t = line.split(/\s+/)
  const at = (name: string) => t.indexOf(name)

  const s = at('score')
  const p = at('pv')
  if (s < 0 || p < 0) return null
  const kind = t[s + 1]
  const value = Number(t[s + 2])
  if ((kind !== 'cp' && kind !== 'mate') || !Number.isFinite(value)) return null

  const d = at('depth')
  const m = at('multipv')
  return {
    depth: d >= 0 ? Number(t[d + 1]) : 0,
    multipv: m >= 0 ? Number(t[m + 1]) : 1,
    score: { type: kind, value },
    pv: t.slice(p + 1),
    bound: t.includes('lowerbound') || t.includes('upperbound'),
  }
}

/** Converte a nota de quem joga para o ponto de vista das brancas. */
export function toWhitePerspective(score: Score, fen: string): Score {
  const blackToMove = fen.split(' ')[1] === 'b'
  return blackToMove ? { type: score.type, value: -score.value } : score
}

export interface UciOptions {
  multiPv: number
  loadTimeoutMs: number
  positionTimeoutMs: number
}

type Waiter = {
  match: (line: string) => boolean
  resolve: () => void
}

export class UciEngine implements Engine {
  private transport: EngineTransport
  private options: UciOptions
  private lineListeners = new Set<(line: string) => void>()
  private failure: EngineError | null = null
  private failListeners = new Set<(e: EngineError) => void>()
  private searching = false
  private aborted = false
  private queue: Promise<unknown> = Promise.resolve()

  private constructor(transport: EngineTransport, options: UciOptions) {
    this.transport = transport
    this.options = options
    transport.onMessage((line) => {
      for (const l of [...this.lineListeners]) l(line)
    })
    transport.onError((message) => this.fail(new EngineError('crash', message)))
  }

  static async start(transport: EngineTransport, options: UciOptions): Promise<UciEngine> {
    const engine = new UciEngine(transport, options)
    try {
      await engine.waitFor(
        () => transport.send('uci'),
        { match: (l) => l === 'uciok', resolve: () => {} },
        options.loadTimeoutMs,
        'load',
      )
      transport.send(`setoption name MultiPV value ${options.multiPv}`)
      await engine.waitFor(
        () => transport.send('isready'),
        { match: (l) => l === 'readyok', resolve: () => {} },
        options.loadTimeoutMs,
        'load',
      )
    } catch (error) {
      transport.terminate()
      throw error instanceof EngineError ? new EngineError('load', error.message) : error
    }
    return engine
  }

  private fail(error: EngineError) {
    if (this.failure) return
    this.failure = error
    for (const l of [...this.failListeners]) l(error)
  }

  private waitFor(begin: () => void, waiter: Waiter, timeoutMs: number, timeoutKind: 'load' | 'timeout'): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer)
        this.lineListeners.delete(onLine)
        this.failListeners.delete(onFail)
      }
      const onLine = (line: string) => {
        if (waiter.match(line)) {
          cleanup()
          resolve()
        }
      }
      const onFail = (e: EngineError) => {
        cleanup()
        reject(e)
      }
      const timer = setTimeout(() => {
        cleanup()
        reject(new EngineError(timeoutKind, 'O motor não respondeu a tempo.'))
      }, timeoutMs)
      if (this.failure) {
        cleanup()
        reject(this.failure)
        return
      }
      this.lineListeners.add(onLine)
      this.failListeners.add(onFail)
      begin()
    })
  }

  evaluate(fen: string, depth: number): Promise<EvalLine[]> {
    const run = this.queue.then(() => this.search(fen, depth))
    this.queue = run.catch(() => undefined)
    return run
  }

  private async search(fen: string, depth: number): Promise<EvalLine[]> {
    if (this.failure) throw this.failure
    this.aborted = false
    this.searching = true
    const best = new Map<number, InfoLine>()
    const collect = (line: string) => {
      const info = parseInfo(line)
      if (!info || info.bound) return
      const previous = best.get(info.multipv)
      if (!previous || info.depth >= previous.depth) best.set(info.multipv, info)
    }
    this.lineListeners.add(collect)
    try {
      await this.waitFor(
        () => {
          this.transport.send(`position fen ${fen}`)
          this.transport.send(`go depth ${depth}`)
        },
        { match: (l) => l.startsWith('bestmove'), resolve: () => {} },
        this.options.positionTimeoutMs,
        'timeout',
      )
    } catch (error) {
      if (error instanceof EngineError && error.kind === 'timeout') this.transport.send('stop')
      throw error
    } finally {
      this.lineListeners.delete(collect)
      this.searching = false
    }
    if (this.aborted) throw new EngineError('aborted', 'Análise interrompida.')
    return [...best.values()]
      .sort((a, b) => a.multipv - b.multipv)
      .filter((info) => info.pv.length > 0)
      .map((info) => ({
        move: info.pv[0],
        score: toWhitePerspective(info.score, fen),
        pv: info.pv,
      }))
  }

  stop(): void {
    if (this.searching) {
      this.aborted = true
      this.transport.send('stop')
    }
  }

  dispose(): void {
    this.transport.terminate()
  }
}
