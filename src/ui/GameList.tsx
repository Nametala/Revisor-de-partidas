import type { Game } from '../chesscom'
import { outcomeLabel, strings, timeClassLabel, unsupportedLabel } from '../strings.pt-BR'

export interface GameListProps {
  games: Game[]
  loading: boolean
  done: boolean
  onSelect: (game: Game) => void
  onLoadMore: () => void
}

function formatDate(endTime: number): string {
  return new Date(endTime * 1000).toLocaleDateString('pt-BR')
}

export function GameList({ games, loading, done, onSelect, onLoadMore }: GameListProps) {
  if (games.length === 0 && !loading) {
    return <p>{strings.noGames}</p>
  }
  return (
    <section className="game-list">
      <h2>{strings.gamesTitle}</h2>
      <ul>
        {games.map((game) => (
          <li key={game.id}>
            <button type="button" disabled={!game.supported} onClick={() => onSelect(game)}>
              <span className="game-date">{formatDate(game.endTime)}</span>
              <span className="game-opponent">
                {strings.vs} {game.opponent.username} ({game.opponent.rating})
              </span>
              <span className="game-color">{game.userColor === 'white' ? strings.white : strings.black}</span>
              <span className="game-outcome">{outcomeLabel[game.outcome]}</span>
              <span className="game-mode">{timeClassLabel[game.timeClass] ?? game.timeClass}</span>
              {!game.supported && game.unsupportedReason && (
                <span className="game-unsupported">{unsupportedLabel[game.unsupportedReason]}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {!done && (
        <button type="button" onClick={onLoadMore} disabled={loading}>
          {loading ? strings.loading : strings.loadMore}
        </button>
      )}
    </section>
  )
}
