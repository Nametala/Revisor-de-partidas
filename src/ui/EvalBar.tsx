import { whiteWinProbability } from '../classifier/winProbability'
import type { PositionEval } from '../engine/types'
import { strings } from '../strings.pt-BR'

export interface EvalBarView {
  /** fração da barra ocupada pelas brancas, de 0 a 1; null enquanto calcula */
  white: number | null
  /** texto exibido na barra; null enquanto calcula */
  text: string | null
  /** lado em vantagem (null em posição igual ou enquanto calcula) */
  leader: 'white' | 'black' | null
}

const MIN_SHARE = 0.02

/** Converte a avaliação de uma posição no que a barra mostra. Sem avaliação: "calculando". */
export function evalBarView(evaluation: PositionEval | undefined): EvalBarView {
  if (!evaluation) return { white: null, text: null, leader: null }
  if (evaluation.terminal) {
    const t = evaluation.terminal
    return {
      white: t === 'white' ? 1 : t === 'black' ? 0 : 0.5,
      text: strings.evalBar.result[t],
      leader: t === 'draw' ? null : t,
    }
  }
  const line = evaluation.lines[0]
  if (!line) return { white: null, text: null, leader: null }
  const score = line.score
  if (score.type === 'mate') {
    const white = score.value > 0
    return { white: white ? 1 : 0, text: `M${Math.abs(score.value)}`, leader: white ? 'white' : 'black' }
  }
  const share = whiteWinProbability(score)
  const pawns = score.value / 100
  const text = (pawns > 0 ? '+' : '') + pawns.toFixed(2)
  return { white: share, text, leader: score.value > 0 ? 'white' : score.value < 0 ? 'black' : null }
}

export interface EvalBarProps {
  evaluation: PositionEval | undefined
  /** cor de quem está embaixo no tabuleiro; as brancas ficam desse lado da barra quando é 'white' */
  orientation: 'white' | 'black'
}

export function EvalBar({ evaluation, orientation }: EvalBarProps) {
  const view = evalBarView(evaluation)
  const calculating = view.white === null
  // a parte das brancas cresce a partir do lado em que as brancas estão no tabuleiro
  const whiteAtBottom = orientation === 'white'
  const whiteShare = view.white === null ? 0.5 : Math.min(1 - MIN_SHARE, Math.max(MIN_SHARE, view.white))
  const label = calculating ? strings.evalBar.calculating : `${strings.evalBar.label}: ${view.text}`
  const textAtBottom = view.leader === null ? whiteAtBottom : (view.leader === 'white') === whiteAtBottom

  return (
    <div
      className={`eval-bar${calculating ? ' is-calculating' : ''}`}
      role="img"
      aria-label={label}
      data-testid="eval-bar"
      data-white-share={view.white === null ? '' : String(view.white)}
      data-white-side={whiteAtBottom ? 'bottom' : 'top'}
    >
      <div className="eval-black" style={{ flexBasis: `${(1 - whiteShare) * 100}%` }} />
      <div className="eval-white" style={{ flexBasis: `${whiteShare * 100}%` }} />
      <span
        className={`eval-text ${textAtBottom ? 'at-bottom' : 'at-top'} ${view.leader === 'white' ? 'on-white' : view.leader === 'black' ? 'on-black' : ''}`}
        data-testid="eval-bar-text"
      >
        {calculating ? strings.evalBar.calculatingShort : view.text}
      </span>
    </div>
  )
}
