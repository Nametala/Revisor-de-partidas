import { classificationConfig, type ClassificationConfig } from '../config/classification.config'
import type { Score } from '../engine/types'

export type Color = 'w' | 'b'

/** Chance de vitória das brancas (0 a 1) para uma nota na perspectiva das brancas. Mate vale 1 ou 0. */
export function whiteWinProbability(score: Score, config: ClassificationConfig = classificationConfig): number {
  if (score.type === 'mate') return score.value > 0 ? 1 : 0
  return 1 / (1 + Math.exp(-config.winProbabilityK * score.value))
}

/** Chance de vitória de quem tem a cor dada. */
export function winProbability(score: Score, color: Color, config: ClassificationConfig = classificationConfig): number {
  const white = whiteWinProbability(score, config)
  return color === 'w' ? white : 1 - white
}
