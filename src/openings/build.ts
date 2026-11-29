import { Chess } from 'chess.js'
import { positionKey } from './key.ts'

/** Mapa compacto: `positions` leva a chave da posição ao índice em `names`. */
export interface OpeningsData {
  names: [eco: string, name: string][]
  positions: Record<string, number>
}

/**
 * Monta o mapa de posições a partir dos arquivos TSV do Lichess (colunas eco, name, pgn).
 * Toda posição no caminho de uma abertura nomeada conta como teoria. O nome de uma posição é o da
 * abertura que termina nela; uma posição que só está no meio de uma linha leva o nome da última
 * posição nomeada antes dela nesse caminho (ou o da própria linha, se nenhuma anterior tiver nome).
 */
export function buildOpenings(tsvs: string[]): OpeningsData {
  const names: [string, string][] = []
  const nameIndex = new Map<string, number>()
  const indexOf = (eco: string, name: string) => {
    const id = `${eco}\t${name}`
    let index = nameIndex.get(id)
    if (index === undefined) {
      index = names.length
      names.push([eco, name])
      nameIndex.set(id, index)
    }
    return index
  }

  const lines: { index: number; keys: string[] }[] = []
  const exact = new Map<string, number>()
  for (const tsv of tsvs) {
    for (const row of tsv.trim().split('\n').slice(1)) {
      const [eco, name, pgn] = row.split('\t')
      if (!eco || !name || !pgn) throw new Error(`linha inválida na base de aberturas: ${row}`)
      const chess = new Chess()
      chess.loadPgn(pgn)
      const keys = chess.history({ verbose: true }).map((move) => positionKey(move.after))
      const index = indexOf(eco, name)
      const last = keys[keys.length - 1]
      if (last !== undefined && !exact.has(last)) exact.set(last, index)
      lines.push({ index, keys })
    }
  }

  const positions = new Map<string, number>()
  for (const line of lines) {
    let current: number | undefined
    for (const key of line.keys) {
      const own = exact.get(key)
      if (own !== undefined) current = own
      if (!positions.has(key)) positions.set(key, own ?? current ?? line.index)
    }
  }

  return { names, positions: Object.fromEntries(positions) }
}
