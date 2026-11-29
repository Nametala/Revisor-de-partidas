import type { ClassificationConfig } from '../config/classification.config'
import type { PositionEval } from '../engine/types'
import { sacrificedMaterial } from './material'
import { winProbability, type Color } from './winProbability'

/**
 * Brilhante: lance entre os melhores que entrega material (segundo a linha principal guardada para
 * ele), sem que a melhor alternativa já estivesse ganhando e sem deixar quem joga em posição pior.
 * Só existe linha principal para os dois lances avaliados pelo motor, então lance fora deles nunca é brilhante.
 */
export function isBrilliant(
  move: { color: Color; uci: string; fenBefore?: string },
  before: PositionEval,
  loss: number,
  playedChance: number,
  config: ClassificationConfig,
): boolean {
  const rule = config.brilliant
  if (loss > rule.maxLoss || playedChance < rule.minChanceAfter || !move.fenBefore) return false
  const playedLine = before.lines.find((line) => line.move === move.uci)
  const alternative = before.lines.find((line) => line.move !== move.uci)
  if (!playedLine || !alternative) return false
  if (winProbability(alternative.score, move.color, config) >= rule.maxAlternativeChance) return false
  const sacrificed = sacrificedMaterial(move.fenBefore, move.color, playedLine.pv)
  return sacrificed !== null && sacrificed >= rule.minSacrifice
}
