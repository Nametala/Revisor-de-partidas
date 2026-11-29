import type { PositionEval } from '../engine/types'
import type { AnalysisMode } from '../config/classification.config'
import { analysisKey, positionKey, type AnalysisRecord, type Store } from './types'

const DB_NAME = 'revisor'
const DB_VERSION = 1

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function openDb(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('positions')) db.createObjectStore('positions')
      if (!db.objectStoreNames.contains('analyses')) db.createObjectStore('analyses')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export class IdbStore implements Store {
  private db: Promise<IDBDatabase>

  constructor(factory: IDBFactory = indexedDB) {
    this.db = openDb(factory)
  }

  private async store(name: 'positions' | 'analyses', mode: IDBTransactionMode) {
    return (await this.db).transaction(name, mode).objectStore(name)
  }

  async getPosition(engineKey: string, fen: string) {
    const s = await this.store('positions', 'readonly')
    return (await request(s.get(positionKey(engineKey, fen)))) as PositionEval | undefined
  }
  async putPosition(engineKey: string, evaluation: PositionEval) {
    const s = await this.store('positions', 'readwrite')
    await request(s.put(evaluation, positionKey(engineKey, evaluation.fen)))
  }
  async getAnalysis(gameId: string, mode: AnalysisMode, engineKey: string) {
    const s = await this.store('analyses', 'readonly')
    return (await request(s.get(analysisKey(gameId, mode, engineKey)))) as AnalysisRecord | undefined
  }
  async putAnalysis(record: AnalysisRecord) {
    const s = await this.store('analyses', 'readwrite')
    await request(s.put(record, analysisKey(record.gameId, record.mode, record.engineKey)))
  }
}

/** Usa IndexedDB quando existe; senão, memória (a análise funciona, só não persiste). */
export function createStore(): Store | null {
  return typeof indexedDB === 'undefined' ? null : new IdbStore()
}
