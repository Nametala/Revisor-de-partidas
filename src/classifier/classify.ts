import { classificationConfig, type ClassificationConfig } from '../config/classification.config'
import type { PositionEval } from '../engine/types'
import type { Opening, OpeningBook } from '../openings/book'
import { isBrilliant } from './brilliant'
import { isGreat } from './great'
import { winProbability, type Color } from './winProbability'

/** Categorias que o classificador de perda produz (livro, ótimo e brilhante entram nos T7 e T8). */
export type LossCategory = 'melhor' | 'otimo' | 'bom' | 'imprecisao' | 'erro' | 'capivarada'

/** Ordem de precedência (FR-010): livro, brilhante, excelente, melhor, ótimo, bom, imprecisão, erro, capivarada. */
export type Category = 'livro' | 'brilhante' | 'excelente' | LossCategory

export interface PlayedMove {
  color: Color
  /** lance em notação UCI (ex.: e2e4, e7e8q) */
  uci: string
  /** posição (FEN) depois do lance; necessária para reconhecer o livro */
  fenAfter?: string
  /** posição (FEN) antes do lance; necessária para reconhecer o brilhante */
  fenBefore?: string
  /** o lance captura uma peça */
  capture?: boolean
}

export interface Classification {
  category: Category
  /** perda de chance de vitória do lance, de 0 a 1; null quando não há avaliação (lance de livro sem análise) */
  loss: number | null
  /** chance de vitória de quem jogou antes do melhor lance */
  best: number | null
  /** chance de vitória de quem jogou depois do lance jogado */
  played: number | null
  /** abertura, quando o lance é de livro */
  opening?: Opening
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
  config: ClassificationConfig = classificationConfig,
  /** perda do lance anterior (do adversário), quando conhecida */
  previousLoss?: number | null,
): Classification | null {
  if (!before || !after || before.terminal || before.lines.length === 0) return null

  const best = winProbability(before.lines[0].score, move.color, config)
  const playedLine = before.lines.find((line) => line.move === move.uci)
  // se o lance jogado é uma das linhas avaliadas, vale a nota dessa linha (mesma busca, mesma profundidade)
  const played = playedLine ? winProbability(playedLine.score, move.color, config) : chanceOf(after, move.color, config)
  if (played === null) return null

  const loss = Math.max(0, best - played)
  const isBest = before.lines[0].move === move.uci
  const category: Category = isBrilliant(move, before, loss, played, config)
    ? 'brilhante'
    : isGreat(move, before, isBest, previousLoss, config)
      ? 'excelente'
      : categoryFor(loss, isBest, config)
  return { category, loss, best, played }
}

function withBook(
  base: Classification | null,
  move: PlayedMove,
  book: OpeningBook | undefined,
): Classification | null {
  const opening = book && move.fenAfter ? book.lookup(move.fenAfter) : undefined
  if (!opening) return base
  return { category: 'livro', loss: base?.loss ?? null, best: base?.best ?? null, played: base?.played ?? null, opening }
}

function categoryFor(loss: number, isBest: boolean, config: ClassificationConfig): LossCategory {
  const limits = config.maxLoss
  if (isBest) return 'melhor'
  if (loss <= limits.otimo) return 'otimo'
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
  book?: OpeningBook,
): (Classification | null)[] {
  const results: (Classification | null)[] = []
  moves.forEach((move, i) => {
    const previousLoss = i > 0 ? (results[i - 1]?.loss ?? null) : null
    results.push(withBook(classifyMove(move, evals[i], evals[i + 1], config, previousLoss), move, book))
  })
  return results
}
