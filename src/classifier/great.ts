import { Chess } from 'chess.js'
import type { ClassificationConfig } from '../config/classification.config'
import type { PositionEval } from '../engine/types'
import { winProbability } from './winProbability'

/**
 * Excelente: o lance único que leva o jogo para o lado de quem joga. É o lance do motor, deixa a chance
 * de vitória em pelo menos `great.minChanceAfter` (vantagem, ou salvar uma posição ruim) e a segunda
 * melhor linha fica abaixo disso e pelo menos `great.minGap` atrás, então nenhum outro lance tinha esse
 * efeito. Lance forçado (um só lance legal) não conta, nem capturar a peça que o adversário acabou de
 * entregar com um erro.
 */
export function isGreat(
  move: { color: 'w' | 'b'; capture?: boolean; fenBefore?: string },
  before: PositionEval,
  isBest: boolean,
  previousLoss: number | null | undefined,
  config: ClassificationConfig,
): boolean {
  if (!isBest || before.lines.length < 2) return false
  if (move.fenBefore && new Chess(move.fenBefore).moves().length <= 1) return false
  const best = winProbability(before.lines[0].score, move.color, config)
  const second = winProbability(before.lines[1].score, move.color, config)
  if (best < config.great.minChanceAfter || second >= config.great.minChanceAfter) return false
  if (best - second < config.great.minGap) return false
  const opponentErred = previousLoss !== null && previousLoss !== undefined && previousLoss > config.great.opponentMistakeLoss
  return !(move.capture && opponentErred)
}
