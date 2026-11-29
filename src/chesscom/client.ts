import { normalizeGame } from './normalize'
import { ChessComError, type Game, type RawGame } from './types'

const BASE = 'https://api.chess.com/pub/player'
export const PAGE_SIZE = 20

export interface ClientOptions {
  fetchFn?: typeof fetch
  /** espera entre tentativas; injetável para os testes */
  wait?: (ms: number) => Promise<void>
  maxRetries?: number
  /** espera quando o 429 não informa Retry-After */
  defaultRetryMs?: number
  isOnline?: () => boolean
}

export interface GameFeed {
  /** devolve as próximas 20 partidas (mais recentes primeiro); done=true quando não há mais */
  next(): Promise<{ games: Game[]; done: boolean }>
}

export interface ChessComClient {
  createFeed(username: string): GameFeed
}

function defaultWait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function createClient(options: ClientOptions = {}): ChessComClient {
  const fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args))
  const wait = options.wait ?? defaultWait
  const maxRetries = options.maxRetries ?? 3
  const defaultRetryMs = options.defaultRetryMs ?? 2000
  const isOnline = options.isOnline ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  // Fila única: toda chamada espera a anterior terminar (P-08).
  let queue: Promise<unknown> = Promise.resolve()
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task)
    queue = run.catch(() => undefined)
    return run
  }

  // Cache em memória, só para meses já encerrados (o mês atual ainda recebe partidas).
  const monthCache = new Map<string, RawGame[]>()

  async function getJson(url: string): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      let response: Response
      try {
        response = await fetchFn(url)
      } catch {
        throw new ChessComError(
          'network',
          'Não foi possível falar com o chess.com. Verifique a conexão e tente de novo.',
          !isOnline(),
        )
      }
      if (response.status === 404) {
        throw new ChessComError('not_found', 'Usuário não encontrado no chess.com.')
      }
      if (response.status === 429) {
        if (attempt >= maxRetries) {
          throw new ChessComError('rate_limited', 'O chess.com pediu para esperar. Tente de novo em instantes.')
        }
        const header = Number(response.headers.get('Retry-After'))
        await wait(Number.isFinite(header) && header > 0 ? header * 1000 : defaultRetryMs)
        continue
      }
      if (!response.ok) {
        throw new ChessComError('server', `O chess.com respondeu com erro ${response.status}.`)
      }
      try {
        return await response.json()
      } catch {
        throw new ChessComError('bad_response', 'Resposta inesperada do chess.com.')
      }
    }
  }

  function createFeed(rawUsername: string): GameFeed {
    const username = rawUsername.trim().toLowerCase()
    const base = `${BASE}/${encodeURIComponent(username)}/games`
    let archives: string[] | null = null
    let nextMonth = -1
    let buffer: Game[] = []

    async function loadArchives(): Promise<string[]> {
      const data = (await serial(() => getJson(`${base}/archives`))) as { archives?: unknown }
      if (!data || !Array.isArray(data.archives)) {
        throw new ChessComError('bad_response', 'Resposta inesperada do chess.com.')
      }
      return data.archives as string[]
    }

    async function loadMonth(url: string, isLatest: boolean): Promise<RawGame[]> {
      const cached = monthCache.get(url)
      if (cached) return cached
      const data = (await serial(() => getJson(url))) as { games?: unknown }
      if (!data || !Array.isArray(data.games)) {
        throw new ChessComError('bad_response', 'Resposta inesperada do chess.com.')
      }
      const games = data.games as RawGame[]
      if (!isLatest) monthCache.set(url, games)
      return games
    }

    return {
      async next() {
        if (archives === null) {
          archives = await loadArchives()
          nextMonth = archives.length - 1
        }
        while (buffer.length < PAGE_SIZE && nextMonth >= 0) {
          const isLatest = nextMonth === archives.length - 1
          const raw = await loadMonth(archives[nextMonth], isLatest)
          nextMonth--
          const games = raw
            .map((g) => normalizeGame(g, username))
            .sort((a, b) => b.endTime - a.endTime)
          buffer = buffer.concat(games)
        }
        const games = buffer.slice(0, PAGE_SIZE)
        buffer = buffer.slice(PAGE_SIZE)
        return { games, done: buffer.length === 0 && nextMonth < 0 }
      },
    }
  }

  return { createFeed }
}
