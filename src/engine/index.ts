import { analysisConfig } from '../config/classification.config'
import { createWorkerTransport } from './worker'
import { UciEngine } from './uci'
import type { Engine } from './types'

export { EngineError } from './types'
export type { Engine, EngineTransport, EvalLine, PositionEval, Score } from './types'
export { UciEngine, parseInfo, toWhitePerspective } from './uci'

/** Cria o motor real a partir da configuração. */
export function createEngine(config = analysisConfig): Promise<Engine> {
  return UciEngine.start(createWorkerTransport(config.engine.scriptUrl), {
    multiPv: config.engine.multiPv,
    loadTimeoutMs: config.engine.loadTimeoutMs,
    positionTimeoutMs: config.engine.positionTimeoutMs,
  })
}
