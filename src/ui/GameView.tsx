import { useEffect, useMemo, useState } from 'react'
import type { Game } from '../chesscom'
import { stepPly } from '../game/nav'
import { parseGame } from '../game/parse'
import { strings } from '../strings.pt-BR'
import { useAnalysis, type AnalysisServices } from '../analysis/useAnalysis'
import { analysisConfig, type AnalysisMode } from '../config/classification.config'
import { classifyGame, toUci } from '../classifier'
import { loadBook, type OpeningBook } from '../openings/book'
import { Board } from './Board'
import { EvalBar } from './EvalBar'

export interface GameViewProps {
  game: Game
  onBack: () => void
  /** serviços de análise; os testes injetam versões simuladas */
  analysisServices?: AnalysisServices
}

export function GameView({ game, onBack, analysisServices }: GameViewProps) {
  const parsed = useMemo(() => {
    try {
      return game.pgn ? parseGame(game.pgn) : null
    } catch {
      return null
    }
  }, [game.pgn])
  const total = parsed?.moves.length ?? 0
  const [book, setBook] = useState<OpeningBook | undefined>()
  useEffect(() => {
    let alive = true
    loadBook().then(
      (loaded) => alive && setBook(loaded),
      () => undefined, // sem livro a classificação por perda continua funcionando
    )
    return () => {
      alive = false
    }
  }, [])
  const [chosenMode, setChosenMode] = useState<AnalysisMode>(analysisConfig.defaultMode)
  const analysis = useAnalysis(game.id, parsed?.fens ?? null, chosenMode, analysisServices)
  const [ply, setPly] = useState(0)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowLeft') setPly((p) => stepPly(p, -1, total))
      else if (event.key === 'ArrowRight') setPly((p) => stepPly(p, 1, total))
      else if (event.key === 'Home') setPly(0)
      else if (event.key === 'End') setPly(total)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  if (!parsed) {
    return (
      <section>
        <button type="button" onClick={onBack}>
          {strings.back}
        </button>
        <p role="alert">{strings.invalidPgn}</p>
      </section>
    )
  }

  const move = ply > 0 ? parsed.moves[ply - 1] : undefined
  const bottom = game.userColor
  const showBar = analysis.status === 'running' || analysis.evals.length > 0
  const classifications = classifyGame(
    parsed.moves.map((m, i) => ({
      color: m.color,
      uci: toUci(m),
      fenAfter: m.fen,
      fenBefore: parsed.fens[i],
      capture: m.capture,
    })),
    analysis.evals,
    undefined,
    book,
  )
  const current = ply > 0 ? classifications[ply - 1] : null
  const top = bottom === 'white' ? 'black' : 'white'
  const label = (color: 'white' | 'black') => `${game[color].username} (${game[color].rating})`

  const pairs: { number: number; white?: number; black?: number }[] = []
  parsed.moves.forEach((m, i) => {
    const index = i + 1
    if (m.color === 'w') pairs.push({ number: pairs.length + 1, white: index })
    else if (pairs.length > 0 && pairs[pairs.length - 1].black === undefined && pairs[pairs.length - 1].white === index - 1)
      pairs[pairs.length - 1].black = index
    else pairs.push({ number: pairs.length + 1, black: index })
  })

  return (
    <section className="game-view">
      <div className="game-grid">
        <div className="game-left">
          <button type="button" onClick={onBack}>
            {strings.back}
          </button>
        </div>
        <div className="stage">
          <div className="player player-top" data-testid="player-top">
            {label(top)}
          </div>
          <div className="board-row">
            <div className="eval-slot" data-testid="eval-slot">
              {showBar && <EvalBar evaluation={analysis.evals[ply]} orientation={bottom} />}
            </div>
            <div className="board-frame">
              <Board
                fen={parsed.fens[ply]}
                orientation={bottom}
                lastMove={move ? [move.from, move.to] : undefined}
              />
            </div>
          </div>
          <div className="player player-bottom" data-testid="player-bottom">
            {label(bottom)}
          </div>
        </div>
        <div className="side-panel">
          <div className="nav-buttons" role="group" aria-label="Navegação">
            <button type="button" onClick={() => setPly(0)} disabled={ply === 0}>
              {strings.nav.start}
            </button>
            <button type="button" onClick={() => setPly((p) => stepPly(p, -1, total))} disabled={ply === 0}>
              {strings.nav.previous}
            </button>
            <button type="button" onClick={() => setPly((p) => stepPly(p, 1, total))} disabled={ply === total}>
              {strings.nav.next}
            </button>
            <button type="button" onClick={() => setPly(total)} disabled={ply === total}>
              {strings.nav.end}
            </button>
          </div>
          <div className="analysis-box">
            {analysis.status === 'running' ? (
              <>
                <p role="status">{strings.analysis.progress(analysis.evals.length, analysis.total)}</p>
                <button type="button" onClick={analysis.cancel}>
                  {strings.analysis.cancel}
                </button>
              </>
            ) : (
              <>
                <label>
                  {strings.analysis.modeLabel}
                  <select value={chosenMode} onChange={(e) => setChosenMode(e.target.value as AnalysisMode)}>
                    {(Object.keys(strings.analysis.modes) as AnalysisMode[]).map((m) => (
                      <option key={m} value={m}>
                        {strings.analysis.modes[m]}
                      </option>
                    ))}
                  </select>
                </label>
                {analysis.status === 'done' ? (
                  <p role="status">{strings.analysis.done}</p>
                ) : (
                  <button type="button" onClick={analysis.start}>
                    {analysis.evals.length > 0 ? strings.analysis.resume : strings.analysis.start}
                  </button>
                )}
                {analysis.status === 'cancelled' && <p role="status">{strings.analysis.cancelled}</p>}
                {analysis.status === 'error' && (
                  <p role="alert">{strings.analysis.errors[analysis.failure ?? 'unknown']}</p>
                )}
              </>
            )}
            {current && (
              <p data-testid="move-category">
                {strings.analysis.moveCategory}: {strings.categories[current.category]}
                {current.loss !== null && ` (${strings.analysis.lossLabel(current.loss)})`}
              </p>
            )}
            {current?.opening && (
              <p data-testid="opening-name">
                {strings.analysis.opening}: {current.opening.name} ({current.opening.eco})
              </p>
            )}
          </div>
          <h2>{strings.moveListTitle}</h2>
          <ol className="move-list">
            {pairs.map((pair) => (
              <li key={pair.number}>
                <span className="move-number">{pair.number}.</span>
                {[pair.white, pair.black].map((index, slot) =>
                  index === undefined ? (
                    <span key={slot} />
                  ) : (
                    <button
                      key={slot}
                      type="button"
                      aria-current={index === ply ? 'true' : undefined}
                      onClick={() => setPly(index)}
                    >
                      {parsed.moves[index - 1].san}
                    </button>
                  ),
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
