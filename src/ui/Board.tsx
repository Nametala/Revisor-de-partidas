import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { Key } from '@lichess-org/chessground/types'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import { useEffect, useRef } from 'react'

export interface BoardProps {
  fen: string
  orientation: 'white' | 'black'
  lastMove?: [string, string]
}

/** Tabuleiro só para visualização. Toda a lógica de xadrez fica fora deste componente. */
export function Board({ fen, orientation, lastMove }: BoardProps) {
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

  return <div className="board" ref={host} data-testid="board" />
}
