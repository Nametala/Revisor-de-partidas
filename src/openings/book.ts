import { positionKey } from './key'
import type { OpeningsData } from './build'

export interface Opening {
  eco: string
  name: string
}

export interface OpeningBook {
  /** abertura a que a posição pertence, ou undefined se estiver fora da teoria */
  lookup(fen: string): Opening | undefined
}

export function createBook(data: OpeningsData): OpeningBook {
  return {
    lookup(fen) {
      const index = data.positions[positionKey(fen)]
      if (index === undefined) return undefined
      const [eco, name] = data.names[index]
      return { eco, name }
    },
  }
}

let cached: Promise<OpeningBook> | null = null

/** Carrega a base sob demanda (arquivo separado, fora do pacote principal). */
export function loadBook(): Promise<OpeningBook> {
  cached ??= import('./openings.generated.json').then((module) => createBook(module.default as unknown as OpeningsData))
  return cached
}
