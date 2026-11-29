// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../App'
import { ChessComError, normalizeGame, type ChessComClient, type Game } from '../chesscom'
import { blitzResigned, bulletAbandoned, dailyGame, noPgnGame } from '../chesscom/__fixtures__/games'
import { strings } from '../strings.pt-BR'
import { GameList } from './GameList'
import { GameView } from './GameView'

// o tabuleiro real depende de layout do navegador; aqui só interessa a posição recebida
vi.mock('./Board', () => ({
  Board: ({ fen, orientation }: { fen: string; orientation: string }) => (
    <div data-testid="board" data-fen={fen} data-orientation={orientation} />
  ),
}))

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
const game = (raw = blitzResigned): Game => normalizeGame(raw, 'arn982')
const fen = () => screen.getByTestId('board').getAttribute('data-fen')

describe('GameList', () => {
  it('mostra os dados de cada partida e bloqueia as não suportadas', async () => {
    const onSelect = vi.fn()
    const games = [game(), game(dailyGame), game(noPgnGame)]
    render(<GameList games={games} loading={false} done={false} onSelect={onSelect} onLoadMore={() => {}} />)
    const buttons = screen.getAllByRole('button').filter((b) => b.closest('li'))
    expect(buttons[0]).toHaveTextContent('Jaackiechann (1172)')
    expect(buttons[0]).toHaveTextContent('Brancas')
    expect(buttons[0]).toHaveTextContent('Derrota')
    expect(buttons[0]).toHaveTextContent('Blitz')
    expect(buttons[1]).toBeDisabled()
    expect(buttons[1]).toHaveTextContent('Modo de jogo não suportado')
    expect(buttons[2]).toBeDisabled()
    await userEvent.click(buttons[0])
    expect(onSelect).toHaveBeenCalledWith(games[0])
    await userEvent.click(buttons[1])
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('oferece carregar mais enquanto houver partidas', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(
      <GameList games={[game()]} loading={false} done={false} onSelect={() => {}} onLoadMore={onLoadMore} />,
    )
    await userEvent.click(screen.getByRole('button', { name: strings.loadMore }))
    expect(onLoadMore).toHaveBeenCalled()
    rerender(<GameList games={[game()]} loading={false} done={true} onSelect={() => {}} onLoadMore={onLoadMore} />)
    expect(screen.queryByRole('button', { name: strings.loadMore })).toBeNull()
  })
})

describe('GameView', () => {
  it('abre na posição inicial, com o usuário embaixo e os nomes com rating', () => {
    render(<GameView game={game()} onBack={() => {}} />)
    expect(fen()).toBe(START)
    expect(screen.getByTestId('board')).toHaveAttribute('data-orientation', 'white')
    expect(screen.getByTestId('player-bottom')).toHaveTextContent('Arn982 (1143)')
    expect(screen.getByTestId('player-top')).toHaveTextContent('Jaackiechann (1172)')
  })

  it('organiza a tela: barra ao lado do tabuleiro, nomes acima e abaixo, painel depois do tabuleiro', () => {
    render(<GameView game={game()} onBack={() => {}} />)
    const slot = screen.getByTestId('eval-slot')
    const board = screen.getByTestId('board')
    const row = slot.parentElement as HTMLElement
    expect(row).toContainElement(board)
    expect(slot.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const stage = row.parentElement as HTMLElement
    expect(stage.firstElementChild).toBe(screen.getByTestId('player-top'))
    expect(stage.lastElementChild).toBe(screen.getByTestId('player-bottom'))
    const panel = screen.getByRole('group', { name: 'Navegação' }).parentElement as HTMLElement
    expect(stage.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('inverte o tabuleiro quando o usuário joga de pretas', () => {
    const asBlack = normalizeGame(
      { ...blitzResigned, white: blitzResigned.black, black: blitzResigned.white },
      'arn982',
    )
    render(<GameView game={asBlack} onBack={() => {}} />)
    expect(screen.getByTestId('board')).toHaveAttribute('data-orientation', 'black')
    expect(screen.getByTestId('player-bottom')).toHaveTextContent('Arn982')
  })

  it('navega pelos botões e pelo teclado, respeitando início e fim', async () => {
    render(<GameView game={game()} onBack={() => {}} />)
    const next = screen.getByRole('button', { name: strings.nav.next })
    const prev = screen.getByRole('button', { name: strings.nav.previous })
    expect(prev).toBeDisabled()
    await userEvent.click(next)
    expect(fen()).toBe(AFTER_E4)
    await userEvent.keyboard('{ArrowLeft}')
    expect(fen()).toBe(START)
    await userEvent.keyboard('{End}')
    expect(next).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Nf6' })).toHaveAttribute('aria-current', 'true')
    await userEvent.keyboard('{Home}')
    expect(fen()).toBe(START)
  })

  it('clicar num lance da lista mostra a posição depois dele', async () => {
    render(<GameView game={game()} onBack={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'e4' }))
    expect(fen()).toBe(AFTER_E4)
  })

  it('mostra erro em português quando o PGN é inválido', () => {
    const bad = { ...game(), pgn: '1. e4 e5 2. Qh8 *' }
    render(<GameView game={bad} onBack={() => {}} />)
    expect(screen.getByRole('alert')).toHaveTextContent(strings.invalidPgn)
  })
})

function fakeClient(pages: Array<{ games: Game[]; done: boolean } | Error>): ChessComClient {
  let i = 0
  return {
    createFeed: () => ({
      next: async () => {
        const page = pages[Math.min(i++, pages.length - 1)]
        if (page instanceof Error) throw page
        return page
      },
    }),
  }
}

describe('App', () => {
  it('busca o usuário, lista as partidas e abre uma no tabuleiro sem nenhuma etapa manual', async () => {
    const games = [game(), game(bulletAbandoned)]
    render(<App client={fakeClient([{ games, done: true }])} />)
    await userEvent.type(screen.getByLabelText(strings.usernameLabel), 'Arn982')
    await userEvent.click(screen.getByRole('button', { name: strings.searchButton }))
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(2)
    await userEvent.click(within0(items[0]))
    expect(fen()).toBe(START)
    await userEvent.click(screen.getByRole('button', { name: strings.back }))
    expect(await screen.findAllByRole('listitem')).toHaveLength(2)
  })

  it('mostra mensagem específica para usuário inexistente e permite tentar de novo', async () => {
    const client = fakeClient([
      new ChessComError('not_found', 'x'),
      { games: [game()], done: true },
    ])
    render(<App client={client} />)
    await userEvent.type(screen.getByLabelText(strings.usernameLabel), 'ninguem')
    await userEvent.click(screen.getByRole('button', { name: strings.searchButton }))
    expect(await screen.findByRole('alert')).toHaveTextContent(strings.errors.not_found)
    await userEvent.click(screen.getByRole('button', { name: strings.retry }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
  })

  it('diferencia falta de internet de falha de rede', async () => {
    render(<App client={fakeClient([new ChessComError('network', 'x', true)])} />)
    await userEvent.type(screen.getByLabelText(strings.usernameLabel), 'arn982')
    await userEvent.click(screen.getByRole('button', { name: strings.searchButton }))
    expect(await screen.findByRole('alert')).toHaveTextContent(strings.errors.offline)
  })
})

function within0(item: HTMLElement): HTMLElement {
  return item.querySelector('button') as HTMLElement
}
