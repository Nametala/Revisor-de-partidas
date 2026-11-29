import { describe, expect, it } from 'vitest'
import { createClient, ChessComError, normalizeGame } from './index'
import {
  asBlack,
  blitzResigned,
  bulletAbandoned,
  chess960Game,
  dailyGame,
  makeGames,
  noPgnGame,
  rapidDraw,
} from './__fixtures__/games'

const API = 'https://api.chess.com/pub/player/arn982/games'

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })
}

/** servidor falso: mapa de url para respostas; registra ordem e concorrência */
function fakeServer(routes: Record<string, () => Response | Promise<Response>>) {
  const calls: string[] = []
  let inFlight = 0
  let maxInFlight = 0
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    inFlight++
    maxInFlight = Math.max(maxInFlight, inFlight)
    await new Promise((r) => setTimeout(r, 1))
    try {
      const route = routes[url]
      if (!route) return json({}, 404)
      return await route()
    } finally {
      inFlight--
    }
  }) as typeof fetch
  return { fetchFn, calls, maxInFlight: () => maxInFlight }
}

const noWait = async () => {}

describe('lista de partidas', () => {
  it('devolve as 20 mais recentes já normalizadas, mais recente primeiro', async () => {
    const games = makeGames(25, 1_700_000_100, 'a')
    const server = fakeServer({
      [`${API}/archives`]: () => json({ archives: [`${API}/2026/10`, `${API}/2026/11`] }),
      [`${API}/2026/11`]: () => json({ games: [...games].reverse() }),
    })
    const feed = createClient({ fetchFn: server.fetchFn, wait: noWait }).createFeed('Arn982')
    const page = await feed.next()
    expect(page.games).toHaveLength(20)
    expect(page.done).toBe(false)
    expect(page.games[0].endTime).toBeGreaterThan(page.games[19].endTime)
    expect(page.games[0]).toMatchObject({
      timeClass: 'blitz',
      userColor: 'white',
      outcome: 'loss',
      opponent: { username: 'Jaackiechann', rating: 1172 },
      white: { username: 'Arn982', rating: 1143 },
      supported: true,
    })
    // só o mês mais recente foi buscado até aqui
    expect(server.calls).toEqual([`${API}/archives`, `${API}/2026/11`])
  })

  it('carrega as 20 seguintes atravessando para o mês anterior', async () => {
    const nov = makeGames(25, 1_700_000_100, 'n')
    const oct = makeGames(30, 1_600_000_100, 'o')
    const server = fakeServer({
      [`${API}/archives`]: () => json({ archives: [`${API}/2026/10`, `${API}/2026/11`] }),
      [`${API}/2026/11`]: () => json({ games: nov }),
      [`${API}/2026/10`]: () => json({ games: oct }),
    })
    const feed = createClient({ fetchFn: server.fetchFn, wait: noWait }).createFeed('arn982')
    const p1 = await feed.next()
    const p2 = await feed.next()
    expect(p1.games).toHaveLength(20)
    expect(p2.games).toHaveLength(20)
    expect(p2.games.slice(0, 5).every((g) => g.id.includes('/n'))).toBe(true)
    expect(p2.games[5].id).toContain('/o')
    const ids = new Set([...p1.games, ...p2.games].map((g) => g.id))
    expect(ids.size).toBe(40)
    const p3 = await feed.next()
    expect(p3.games).toHaveLength(15)
    expect(p3.done).toBe(true)
  })

  it('usuário sem partidas devolve lista vazia e done', async () => {
    const server = fakeServer({ [`${API}/archives`]: () => json({ archives: [] }) })
    const feed = createClient({ fetchFn: server.fetchFn, wait: noWait }).createFeed('arn982')
    expect(await feed.next()).toEqual({ games: [], done: true })
  })

  it('normaliza o nome digitado em maiúsculas e com espaços', async () => {
    const server = fakeServer({ [`${API}/archives`]: () => json({ archives: [] }) })
    const feed = createClient({ fetchFn: server.fetchFn, wait: noWait }).createFeed('  ArN982 ')
    await feed.next()
    expect(server.calls[0]).toBe(`${API}/archives`)
  })
})

describe('partidas não suportadas (FR-003)', () => {
  it('marca daily, chess960 e partida sem PGN; aceita bullet, blitz e rapid', () => {
    expect(normalizeGame(dailyGame, 'arn982')).toMatchObject({ supported: false, unsupportedReason: 'modo' })
    expect(normalizeGame(chess960Game, 'arn982')).toMatchObject({ supported: false, unsupportedReason: 'variante' })
    expect(normalizeGame(noPgnGame, 'arn982')).toMatchObject({ supported: false, unsupportedReason: 'pgn', pgn: null })
    for (const g of [bulletAbandoned, blitzResigned, rapidDraw]) {
      expect(normalizeGame(g, 'arn982').supported).toBe(true)
    }
  })

  it('descobre cor, adversário e resultado do ponto de vista do usuário', () => {
    expect(normalizeGame(asBlack, 'ARN982')).toMatchObject({
      userColor: 'black',
      outcome: 'loss',
      opponent: { username: 'Jaackiechann', rating: 1172 },
    })
    expect(normalizeGame(rapidDraw, 'arn982').outcome).toBe('draw')
    const won = { ...blitzResigned, white: { ...blitzResigned.white, result: 'win' } }
    expect(normalizeGame(won, 'arn982').outcome).toBe('win')
  })
})

describe('erros', () => {
  it('404 vira not_found', async () => {
    const server = fakeServer({})
    const feed = createClient({ fetchFn: server.fetchFn, wait: noWait }).createFeed('arn982')
    await expect(feed.next()).rejects.toMatchObject({ name: 'ChessComError', kind: 'not_found' })
  })

  it('429 espera o Retry-After e tenta de novo', async () => {
    let n = 0
    const waits: number[] = []
    const server = fakeServer({
      [`${API}/archives`]: () => (++n < 3 ? json({}, 429, { 'Retry-After': '3' }) : json({ archives: [] })),
    })
    const feed = createClient({
      fetchFn: server.fetchFn,
      wait: async (ms) => void waits.push(ms),
    }).createFeed('arn982')
    expect(await feed.next()).toEqual({ games: [], done: true })
    expect(waits).toEqual([3000, 3000])
  })

  it('429 persistente vira rate_limited depois das tentativas', async () => {
    const server = fakeServer({ [`${API}/archives`]: () => json({}, 429) })
    const feed = createClient({ fetchFn: server.fetchFn, wait: noWait, maxRetries: 2 }).createFeed('arn982')
    await expect(feed.next()).rejects.toMatchObject({ kind: 'rate_limited' })
    expect(server.calls).toHaveLength(3)
  })

  it('falha de rede ou CORS vira network, informando se está offline', async () => {
    const failing = (async () => {
      throw new TypeError('Failed to fetch')
    }) as typeof fetch
    const online = createClient({ fetchFn: failing, isOnline: () => true }).createFeed('arn982')
    await expect(online.next()).rejects.toMatchObject({ kind: 'network', offline: false })
    const offline = createClient({ fetchFn: failing, isOnline: () => false }).createFeed('arn982')
    await expect(offline.next()).rejects.toMatchObject({ kind: 'network', offline: true })
  })

  it('erro 500 e resposta fora do formato têm erros próprios', async () => {
    const s500 = fakeServer({ [`${API}/archives`]: () => json({}, 500) })
    await expect(createClient({ fetchFn: s500.fetchFn }).createFeed('arn982').next()).rejects.toMatchObject({
      kind: 'server',
    })
    const bad = fakeServer({ [`${API}/archives`]: () => json({ coisa: 1 }) })
    await expect(createClient({ fetchFn: bad.fetchFn }).createFeed('arn982').next()).rejects.toBeInstanceOf(
      ChessComError,
    )
  })
})

describe('requisições em série e cache (P-08)', () => {
  it('nunca faz duas chamadas ao mesmo tempo, mesmo com dois feeds em paralelo', async () => {
    const server = fakeServer({
      [`${API}/archives`]: () => json({ archives: [`${API}/2026/11`] }),
      [`${API}/2026/11`]: () => json({ games: makeGames(3, 1_700_000_000, 'p') }),
    })
    const client = createClient({ fetchFn: server.fetchFn, wait: noWait })
    await Promise.all([client.createFeed('arn982').next(), client.createFeed('arn982').next()])
    expect(server.maxInFlight()).toBe(1)
  })

  it('meses encerrados ficam em cache; o mês mais recente é buscado de novo', async () => {
    const server = fakeServer({
      [`${API}/archives`]: () => json({ archives: [`${API}/2026/10`, `${API}/2026/11`] }),
      [`${API}/2026/11`]: () => json({ games: makeGames(2, 1_700_000_100, 'n') }),
      [`${API}/2026/10`]: () => json({ games: makeGames(2, 1_600_000_100, 'o') }),
    })
    const client = createClient({ fetchFn: server.fetchFn, wait: noWait })
    await client.createFeed('arn982').next()
    await client.createFeed('arn982').next()
    expect(server.calls.filter((u) => u.endsWith('/2026/10'))).toHaveLength(1)
    expect(server.calls.filter((u) => u.endsWith('/2026/11'))).toHaveLength(2)
  })
})
