import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { IdbStore } from './idb'
import { MemoryStore } from './memory'
import type { Store } from './types'
import type { PositionEval } from '../engine/types'

const FEN_A = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'
const FEN_A_OTHER_CLOCKS = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 7 30'
const ev = (fen: string): PositionEval => ({
  fen, depth: 12, lines: [{ move: 'e7e5', score: { type: 'cp', value: -20 }, pv: ['e7e5'] }],
})

function contract(name: string, make: () => Store) {
  describe(name, () => {
    it('guarda e lê posição; contadores de lance não mudam a chave', async () => {
      const s = make()
      expect(await s.getPosition('k', FEN_A)).toBeUndefined()
      await s.putPosition('k', ev(FEN_A))
      expect(await s.getPosition('k', FEN_A_OTHER_CLOCKS)).toEqual(ev(FEN_A))
    })
    it('separa por chave do motor', async () => {
      const s = make()
      await s.putPosition('k1', ev(FEN_A))
      expect(await s.getPosition('k2', FEN_A)).toBeUndefined()
    })
    it('guarda e lê o registro da análise', async () => {
      const s = make()
      const record = { gameId: 'g', mode: 'rapido' as const, engineKey: 'k', total: 10, completed: 4, updatedAt: 1 }
      await s.putAnalysis(record)
      expect(await s.getAnalysis('g', 'rapido', 'k')).toEqual(record)
      expect(await s.getAnalysis('g', 'profundo', 'k')).toBeUndefined()
    })
  })
}

contract('MemoryStore', () => new MemoryStore())
contract('IdbStore', () => new IdbStore(new IDBFactory()))

describe('IdbStore persistência', () => {
  it('os dados sobrevivem a uma nova conexão no mesmo banco', async () => {
    const factory = new IDBFactory()
    await new IdbStore(factory).putPosition('k', ev(FEN_A))
    expect(await new IdbStore(factory).getPosition('k', FEN_A)).toEqual(ev(FEN_A))
  })
})
