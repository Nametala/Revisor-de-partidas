import { useRef, useState, type FormEvent } from 'react'
import { ChessComError, createClient, type ChessComClient, type Game, type GameFeed } from './chesscom'
import { strings } from './strings.pt-BR'
import { GameList } from './ui/GameList'
import { GameView } from './ui/GameView'

export interface AppProps {
  client?: ChessComClient
}

function errorMessage(error: unknown): string {
  if (error instanceof ChessComError) {
    if (error.kind === 'network' && error.offline) return strings.errors.offline
    return strings.errors[error.kind]
  }
  return strings.errors.unknown
}

export default function App({ client }: AppProps) {
  const clientRef = useRef<ChessComClient>(client ?? createClient())
  const feed = useRef<GameFeed | null>(null)
  const [username, setUsername] = useState('')
  const [games, setGames] = useState<Game[]>([])
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)
  const [selected, setSelected] = useState<Game | null>(null)

  async function loadNext(reset: boolean) {
    if (!feed.current) return
    setLoading(true)
    setError(null)
    try {
      const page = await feed.current.next()
      setGames((current) => (reset ? page.games : current.concat(page.games)))
      setDone(page.done)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (username.trim() === '') return
    feed.current = clientRef.current.createFeed(username)
    setGames([])
    setDone(false)
    setSearched(true)
    setSelected(null)
    void loadNext(true)
  }

  return (
    <main>
      <h1>{strings.appTitle}</h1>
      {selected ? (
        <GameView game={selected} onBack={() => setSelected(null)} />
      ) : (
        <>
          <form onSubmit={onSubmit}>
            <label>
              {strings.usernameLabel}
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={strings.usernamePlaceholder}
                autoCapitalize="none"
                autoCorrect="off"
              />
            </label>
            <button type="submit" disabled={loading}>
              {strings.searchButton}
            </button>
          </form>
          {error && (
            <p role="alert">
              {error}{' '}
              <button type="button" onClick={() => void loadNext(games.length === 0)}>
                {strings.retry}
              </button>
            </p>
          )}
          {searched && !error && (
            <GameList
              games={games}
              loading={loading}
              done={done}
              onSelect={setSelected}
              onLoadMore={() => void loadNext(false)}
            />
          )}
        </>
      )}
    </main>
  )
}
