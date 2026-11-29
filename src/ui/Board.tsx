import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { Key } from '@lichess-org/chessground/types'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import { useEffect, useRef } from 'react'
import type { Category } from '../classifier'
import { strings } from '../strings.pt-BR'
import { CategoryIcon } from './CategoryIcon'

export interface BoardProps {
  fen: string
  orientation: 'white' | 'black'
  lastMove?: [string, string]
  /** categoria do último lance, desenhada no canto da casa de destino */
  badge?: { square: string; category: Category }
}

/** Posição do canto superior direito da casa, em porcentagem do tabuleiro, respeitando a orientação. */
function badgeStyle(square: string, orientation: 'white' | 'black') {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const col = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  return { left: `${(col + 1) * 12.5}%`, top: `${row * 12.5}%` }
}

/** Tabuleiro só para visualização. Toda a lógica de xadrez fica fora deste componente. */
export function Board({ fen, orientation, lastMove, badge }: BoardProps) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)

  useEffect(() => {
    if (!host.current) return
    api.current = Chessground(host.current, {
      viewOnly: true,
      coordinates: true,
      animation: { enabled: true, duration: 150 },
      fen,
      orientation,
      lastMove: lastMove as Key[] | undefined,
    })
    return () => {
      api.current?.destroy()
      api.current = null
    }
    // o tabuleiro é criado uma vez; as props mudam por api.set no efeito abaixo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    api.current?.set({ fen, orientation, lastMove: lastMove as Key[] | undefined })
  }, [fen, orientation, lastMove])

  return (
    <div className="board-wrap">
      <div className="board" ref={host} data-testid="board" />
      {badge && (
        <span
          className="board-badge"
          data-testid="board-badge"
          title={strings.categories[badge.category]}
          style={badgeStyle(badge.square, orientation)}
        >
          <CategoryIcon category={badge.category} size={24} />
        </span>
      )}
    </div>
  )
}
