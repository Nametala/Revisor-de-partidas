import type { PositionEval } from '../engine/types'
import type { AnalysisMode } from '../config/classification.config'
import { analysisKey, positionKey, type AnalysisRecord, type Store } from './types'

export class MemoryStore implements Store {
  private positions = new Map<string, PositionEval>()
  private analyses = new Map<string, AnalysisRecord>()

  async getPosition(engineKey: string, fen: string) {
    return this.positions.get(positionKey(engineKey, fen))
  }
  async putPosition(engineKey: string, evaluation: PositionEval) {
    this.positions.set(positionKey(engineKey, evaluation.fen), evaluation)
  }
  async getAnalysis(gameId: string, mode: AnalysisMode, engineKey: string) {
    return this.analyses.get(analysisKey(gameId, mode, engineKey))
  }
  async putAnalysis(record: AnalysisRecord) {
    this.analyses.set(analysisKey(record.gameId, record.mode, record.engineKey), record)
  }
}
