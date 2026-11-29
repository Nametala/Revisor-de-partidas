import { Chess } from 'chess.js'
import { analysisConfig, engineKey, type AnalysisMode } from '../config/classification.config'
import { EngineError, type Engine, type PositionEval } from '../engine/types'
import type { Store } from '../store/types'

export interface AnalyzeParams {
  gameId: string
  /** posições da partida, da inicial à final */
  fens: string[]
  mode: AnalysisMode
  engine: Engine
  store: Store
  config?: typeof analysisConfig
  /** chamado a cada posição pronta (inclusive as já guardadas) */
  onProgress?: (completed: number, total: number, evaluation: PositionEval) => void
  signal?: AbortSignal
}

/** Posição sem lance legal: o resultado é conhecido sem consultar o motor. */
export function terminalEval(fen: string): PositionEval | null {
  const chess = new Chess(fen)
  if (chess.moves().length > 0) return null
  const terminal = chess.isCheckmate() ? (chess.turn() === 'w' ? 'black' : 'white') : 'draw'
  return { fen, depth: 0, lines: [], terminal }
}

/**
 * Avalia as posições em sequência. Posições já guardadas são puladas (retomada).
 * Cada avaliação é gravada na hora, então interromper e voltar perde no máximo uma posição.
 */
export async function analyzeGame(params: AnalyzeParams): Promise<PositionEval[]> {
  const { gameId, fens, mode, engine, store, onProgress, signal } = params
  const config = params.config ?? analysisConfig
  const key = engineKey(mode, config)
  const depth = config.modes[mode].depth
  const results: PositionEval[] = []

  const abort = () => engine.stop()
  signal?.addEventListener('abort', abort)
  try {
    for (let i = 0; i < fens.length; i++) {
      if (signal?.aborted) throw new EngineError('aborted', 'Análise interrompida.')
      const fen = fens[i]
      let evaluation: PositionEval | undefined | null = await store.getPosition(key, fen)
      if (!evaluation) {
        evaluation = terminalEval(fen)
        if (!evaluation) {
          const lines = await engine.evaluate(fen, depth)
          evaluation = { fen, depth, lines }
        }
        await store.putPosition(key, evaluation)
      }
      results.push(evaluation)
      await store.putAnalysis({
        gameId,
        mode,
        engineKey: key,
        total: fens.length,
        completed: results.length,
        updatedAt: Date.now(),
      })
      onProgress?.(results.length, fens.length, evaluation)
    }
  } finally {
    signal?.removeEventListener('abort', abort)
  }
  return results
}

/** Lê o que já foi guardado, na ordem da partida, parando na primeira posição ausente. */
export async function loadPartial(
  fens: string[],
  mode: AnalysisMode,
  store: Store,
  config = analysisConfig,
): Promise<PositionEval[]> {
  const key = engineKey(mode, config)
  const out: PositionEval[] = []
  for (const fen of fens) {
    const found = await store.getPosition(key, fen)
    if (!found) break
    out.push(found)
  }
  return out
}
