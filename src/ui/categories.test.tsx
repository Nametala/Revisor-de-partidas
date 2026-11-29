// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Category } from '../classifier'
import { normalizeGame } from '../chesscom'
import { blitzResigned } from '../chesscom/__fixtures__/games'
import { MemoryStore } from '../store'
import { strings } from '../strings.pt-BR'
import { Board } from './Board'
import { categoryColor } from './categories'
import { CategoryIcon } from './CategoryIcon'
import { GameView } from './GameView'
import { MoveList } from './MoveList'

const all = Object.keys(strings.categories) as Category[]

describe('ícones de categoria', () => {
  it('cada categoria tem cor e desenho próprios', () => {
    const colors = new Set(all.map((c) => categoryColor[c]))
    expect(colors.size).toBe(all.length)
    const shapes = new Set(
      all.map((c) => {
        const { container } = render(<CategoryIcon category={c} />)
        return container.querySelector('g')!.innerHTML
      }),
    )
    expect(shapes.size).toBe(all.length)
  })

  it('o ícone é decorativo (escondido de leitores de tela)', () => {
    const { container } = render(<CategoryIcon category="bom" />)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('lista de lances com categorias', () => {
  const moves = [
    { color: 'w', san: 'e4' },
    { color: 'b', san: 'e5' },
  ] as never

  it('mostra o ícone de cada lance classificado e deixa o nome do botão só com o lance', () => {
    render(<MoveList moves={moves} categories={['livro', 'erro']} ply={0} onSelect={() => {}} />)
    const e4 = screen.getByRole('button', { name: 'e4' })
    expect(e4).toHaveAttribute('title', strings.categories.livro)
    expect(e4.querySelector('[data-category="livro"]')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'e5' }).querySelector('[data-category="erro"]')).not.toBeNull()
  })

  it('sem categoria (ainda sem análise) não mostra ícone', () => {
    const { container } = render(<MoveList moves={moves} categories={[]} ply={0} onSelect={() => {}} />)
    expect(container.querySelector('.category-icon')).toBeNull()
  })
})

describe('marcador no tabuleiro', () => {
  it('fica no canto superior direito da casa de destino, na orientação das brancas', () => {
    render(<Board fen="8/8/8/8/8/8/8/8 w - - 0 1" orientation="white" badge={{ square: 'a8', category: 'brilhante' }} />)
    const badge = screen.getByTestId('board-badge')
    expect(badge.style.left).toBe('12.5%')
    expect(badge.style.top).toBe('0%')
    expect(badge).toHaveAttribute('title', strings.categories.brilhante)
  })

  it('espelha a posição quando o tabuleiro está virado para as pretas', () => {
    render(<Board fen="8/8/8/8/8/8/8/8 w - - 0 1" orientation="black" badge={{ square: 'h1', category: 'erro' }} />)
    const badge = screen.getByTestId('board-badge')
    expect(badge.style.left).toBe('12.5%')
    expect(badge.style.top).toBe('0%')
  })

  it('sem lance, sem marcador', () => {
    render(<Board fen="8/8/8/8/8/8/8/8 w - - 0 1" orientation="white" />)
    expect(screen.queryByTestId('board-badge')).toBeNull()
  })
})

describe('tela da partida', () => {
  it('mostra o ícone na lista e no tabuleiro quando o lance selecionado é classificado', async () => {
    const game = normalizeGame(blitzResigned, 'arn982')
    render(
      <GameView
        game={game}
        onBack={() => {}}
        analysisServices={{
          createEngine: async () => ({ evaluate: async () => [], stop: () => {}, dispose: () => {} }),
          store: new MemoryStore(),
          keepAwake: () => () => {},
        }}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: strings.nav.next }))
    await waitFor(() => expect(screen.getByTestId('board-badge')).toBeInTheDocument())
    expect(screen.getByTestId('move-category').querySelector('.category-icon')).not.toBeNull()
    expect(document.querySelector('.move-list .category-icon')).not.toBeNull()
  })

  it('o modo rápido vem marcado', () => {
    const game = normalizeGame(blitzResigned, 'arn982')
    render(<GameView game={game} onBack={() => {}} />)
    expect(screen.getByRole('combobox', { name: strings.analysis.modeLabel })).toHaveValue('rapido')
  })
})
