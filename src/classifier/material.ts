import { Chess } from 'chess.js'
import type { Color } from './winProbability'

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } as const

/** Saldo de material (peão 1, cavalo e bispo 3, torre 5, dama 9) do ponto de vista da cor dada. */
export function materialBalance(chess: Chess, color: Color): number {
  let total = 0
  for (const row of chess.board()) {
    for (const square of row) {
      if (square) total += (square.color === color ? 1 : -1) * VALUE[square.type]
    }
  }
  return total
}

/**
 * Material entregue por quem joga ao seguir a linha principal: o maior déficit de saldo, em relação
 * ao saldo antes do lance, nas posições logo depois de cada resposta do adversário. Assim uma troca
 * (captura e recaptura) dá 0 e uma peça entregue que depois rende outra captura ainda conta.
 * A última resposta do adversário é ignorada se for captura, porque a linha pode ter sido cortada
 * antes da recaptura. Devolve null se não sobra nenhuma posição para medir ou se um lance é ilegal.
 */
export function sacrificedMaterial(fenBefore: string, color: Color, pv: string[]): number | null {
  const chess = new Chess(fenBefore)
  const before = materialBalance(chess, color)
  let worst: number | null = null
  for (let i = 0; i < pv.length; i++) {
    const uci = pv[i]!
    let captured: boolean
    try {
      const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      captured = move.captured !== undefined
    } catch {
      return null
    }
    const opponentReplied = i % 2 === 1
    const cutMidExchange = i === pv.length - 1 && captured
    if (opponentReplied && !cutMidExchange) {
      const deficit = before - materialBalance(chess, color)
      worst = worst === null ? deficit : Math.max(worst, deficit)
    }
  }
  return worst
}
