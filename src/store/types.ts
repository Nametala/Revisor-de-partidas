import type { PositionEval } from '../engine/types'
import type { AnalysisMode } from '../config/classification.config'

export interface AnalysisRecord {
  gameId: string
  mode: AnalysisMode
  engineKey: string
  total: number
  completed: number
  updatedAt: number
}

/** Armazenamento de avaliações. Só a posição (4 primeiros campos do FEN) importa para a chave. */
export interface Store {
  getPosition(engineKey: string, fen: string): Promise<PositionEval | undefined>
  putPosition(engineKey: string, evaluation: PositionEval): Promise<void>
  getAnalysis(gameId: string, mode: AnalysisMode, engineKey: string): Promise<AnalysisRecord | undefined>
  putAnalysis(record: AnalysisRecord): Promise<void>
}

export function positionKey(engineKey: string, fen: string): string {
  return `${engineKey}|${fen.split(' ').slice(0, 4).join(' ')}`
}

export function analysisKey(gameId: string, mode: AnalysisMode, engineKey: string): string {
  return `${gameId}|${mode}|${engineKey}`
}
