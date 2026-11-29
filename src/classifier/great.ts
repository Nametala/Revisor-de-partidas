import type { ClassificationConfig } from '../config/classification.config'
import type { PositionEval } from '../engine/types'
import { winProbability } from './winProbability'

/**
 * Excelente: o lance do motor é o único bom. A segunda melhor linha fica pelo menos `great.minGap`
 * abaixo em chance de vitória. Não vale para posição com um só lance legal (seria "forçado") nem para
 * capturar uma peça que o adversário acabou de entregar com um erro.
 */
export function isGreat(
  move: { color: 'w' | 'b'; capture?: boolean },
  before: PositionEval,
  isBest: boolean,
  previousLoss: number | null | undefined,
  config: ClassificationConfig,
): boolean {
  if (!isBest || before.lines.length < 2) return false
  const gap =
    winProbability(before.lines[0].score, move.color, config) - winProbability(before.lines[1].score, move.color, config)
  if (gap < config.great.minGap) return false
  const opponentErred = previousLoss !== null && previousLoss !== undefined && previousLoss > config.great.opponentMistakeLoss
  return !(move.capture && opponentErred)
}
