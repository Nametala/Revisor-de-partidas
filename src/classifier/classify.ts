import { classificationConfig, type ClassificationConfig } from '../config/classification.config'
import type { PositionEval } from '../engine/types'
import { winProbability, type Color } from './winProbability'

/** Categorias que o classificador de perda produz (livro, ótimo e brilhante entram nos T7 e T8). */
export type LossCategory = 'melhor' | 'excelente' | 'bom' | 'imprecisao' | 'erro' | 'capivarada'

export interface PlayedMove {
  color: Color
  /** lance em notação UCI (ex.: e2e4, e7e8q) */
  uci: string
}

export interface Classification {
  category: LossCategory
  /** perda de chance de vitória do lance, de 0 a 1 */
  loss: number
  /** chance de vitória de quem jogou antes do melhor lance */
  best: number
  /** chance de vitória de quem jogou depois do lance jogado */
  played: number
}

export function toUci(move: { from: string; to: string; promotion?: string }): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

/** Chance de vitória de quem joga, no fim do lance, para um resultado de partida já decidido. */
function terminalChance(terminal: 'white' | 'black' | 'draw', color: Color): number {
  if (terminal === 'draw') return 0.5
  return (terminal === 'white') === (color === 'w') ? 1 : 0
}

function chanceOf(evaluation: PositionEval, color: Color, config: ClassificationConfig): number | null {
  if (evaluation.terminal) return terminalChance(evaluation.terminal, color)
  const line = evaluation.lines[0]
  return line ? winProbability(line.score, color, config) : null
}

/**
 * Classifica um lance. `before` é a avaliação da posição antes do lance e `after` a da posição depois.
 * Devolve null quando falta avaliação utilizável (análise parcial).
 */
export function classifyMove(
  move: PlayedMove,
  before: PositionEval | undefined,
  after: PositionEval | undefined,
  config = classificationConfig,
): Classification | null {
  if (!before || !after || before.terminal || before.lines.length === 0) return null

  const best = winProbability(before.lines[0].score, move.color, config)
  const playedLine = before.lines.find((line) => line.move === move.uci)
  // se o lance jogado é uma das linhas avaliadas, vale a nota dessa linha (mesma busca, mesma profundidade)
  const played = playedLine ? winProbability(playedLine.score, move.color, config) : chanceOf(after, move.color, config)
  if (played === null) return null

  const loss = Math.max(0, best - played)
  const isBest = before.lines[0].move === move.uci
  return { category: categoryFor(loss, isBest, config), loss, best, played }
}

function categoryFor(loss: number, isBest: boolean, config: ClassificationConfig): LossCategory {
  const limits = config.maxLoss
  if (isBest) return 'melhor'
  if (loss <= limits.excelente) return 'excelente'
  if (loss <= limits.bom) return 'bom'
  if (loss <= limits.imprecisao) return 'imprecisao'
  if (loss <= limits.erro) return 'erro'
  return 'capivarada'
}

/**
 * Classifica a partida inteira. `evals[i]` é a avaliação da posição depois de i lances.
 * A posição do resultado i-ésimo é `evals[i]`, então o lance i (a partir de 0) usa evals[i] e evals[i + 1].
 */
export function classifyGame(
  moves: PlayedMove[],
  evals: (PositionEval | undefined)[],
  config = classificationConfig,
): (Classification | null)[] {
  return moves.map((move, i) => classifyMove(move, evals[i], evals[i + 1], config))
}
