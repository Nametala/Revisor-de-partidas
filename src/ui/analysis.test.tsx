// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AnalysisServices } from '../analysis/useAnalysis'
import { normalizeGame } from '../chesscom'
import { blitzResigned } from '../chesscom/__fixtures__/games'
import { EngineError, type Engine } from '../engine/types'
import { MemoryStore } from '../store'
import { strings } from '../strings.pt-BR'
import { GameView } from './GameView'

vi.mock('./Board', () => ({ Board: () => <div data-testid="board" /> }))

const game = normalizeGame(blitzResigned, 'arn982')

function services(engine: Partial<Engine> = {}, store = new MemoryStore()) {
  const release = vi.fn()
  const dispose = vi.fn()
  const s: AnalysisServices = {
    createEngine: async () => ({
      evaluate: async () => [{ move: 'e2e4', score: { type: 'cp', value: 25 }, pv: ['e2e4'] }],
      stop: () => {},
      dispose,
      ...engine,
    }),
    store,
    keepAwake: () => release,
  }
  return { s, release, dispose, store }
}

describe('análise na tela', () => {
  it('analisa a partida, mostra a avaliação do lance e libera motor e tela', async () => {
    const { s, release, dispose } = services()
    render(<GameView game={game} onBack={() => {}} analysisServices={s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    await waitFor(() => expect(screen.getByText(strings.analysis.done)).toBeInTheDocument())
    expect(screen.getByTestId('eval-bar-text')).toHaveTextContent('+0.25')
    expect(release).toHaveBeenCalled()
    expect(dispose).toHaveBeenCalled()
  })

  it('cancelar interrompe e permite continuar', async () => {
    let reject: (e: Error) => void = () => {}
    const { s } = services({
      evaluate: () => new Promise((_res, rej) => (reject = rej)),
      stop: () => reject(new EngineError('aborted', 'x')),
    })
    render(<GameView game={game} onBack={() => {}} analysisServices={s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    await userEvent.click(await screen.findByRole('button', { name: strings.analysis.cancel }))
    await waitFor(() => expect(screen.getByText(strings.analysis.cancelled)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: strings.analysis.start })).toBeInTheDocument()
  })

  it('mostra mensagem quando o motor falha ao carregar', async () => {
    const s: AnalysisServices = {
      createEngine: async () => {
        throw new EngineError('load', 'x')
      },
      store: new MemoryStore(),
      keepAwake: () => () => {},
    }
    render(<GameView game={game} onBack={() => {}} analysisServices={s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    expect(await screen.findByRole('alert')).toHaveTextContent(strings.analysis.errors.load)
  })

  it('ao reabrir a partida já analisada, mostra concluída sem rodar o motor', async () => {
    const first = services()
    const { unmount } = render(<GameView game={game} onBack={() => {}} analysisServices={first.s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    await waitFor(() => expect(screen.getByText(strings.analysis.done)).toBeInTheDocument())
    unmount()

    const createEngine = vi.fn()
    render(<GameView game={game} onBack={() => {}} analysisServices={{ ...first.s, createEngine }} />)
    await waitFor(() => expect(screen.getByText(strings.analysis.done)).toBeInTheDocument())
    expect(createEngine).not.toHaveBeenCalled()
  })

  it('trocar o modo mostra o estado daquele modo e permite analisar de novo', async () => {
    const { s } = services()
    render(<GameView game={game} onBack={() => {}} analysisServices={s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    await waitFor(() => expect(screen.getByText(strings.analysis.done)).toBeInTheDocument())
    await userEvent.selectOptions(screen.getByLabelText(strings.analysis.modeLabel), 'profundo')
    expect(await screen.findByRole('button', { name: strings.analysis.start })).toBeInTheDocument()
    expect(screen.queryByText(strings.analysis.done)).toBeNull()
  })

  it('mostra a barra de avaliação e a categoria do lance depois da análise', async () => {
    const { s } = services()
    render(<GameView game={game} onBack={() => {}} analysisServices={s} />)
    expect(screen.queryByTestId('eval-bar')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    await waitFor(() => expect(screen.getByText(strings.analysis.done)).toBeInTheDocument())
    expect(screen.getByTestId('eval-bar-text')).toHaveTextContent('+0.25')
    expect(screen.queryByTestId('move-category')).toBeNull() // posição inicial, sem lance jogado
    await userEvent.click(screen.getByRole('button', { name: strings.nav.next }))
    expect(screen.getByTestId('move-category')).toHaveTextContent(strings.analysis.moveCategory)
  })

  it('durante a análise, posição ainda não avaliada mostra calculando', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((res) => (release = res))
    let calls = 0
    const { s } = services({
      evaluate: async () => {
        calls += 1
        if (calls > 1) await gate
        return [{ move: 'e2e4', score: { type: 'cp', value: 25 }, pv: ['e2e4'] }]
      },
    })
    render(<GameView game={game} onBack={() => {}} analysisServices={s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.analysis.start }))
    await waitFor(() => expect(screen.getByTestId('eval-bar-text')).toHaveTextContent('+0.25'))
    await userEvent.click(screen.getByRole('button', { name: strings.nav.next }))
    expect(screen.getByRole('img')).toHaveAccessibleName('Avaliação: calculando')
    release()
    await waitFor(() => expect(screen.getByText(strings.analysis.done)).toBeInTheDocument())
    expect(screen.getByRole('img')).toHaveAccessibleName('Avaliação: +0.25')
  })

  it('mostra livro e o nome da abertura nos primeiros lances, antes de qualquer análise', async () => {
    render(<GameView game={game} onBack={() => {}} analysisServices={services().s} />)
    await userEvent.click(screen.getByRole('button', { name: strings.nav.next }))
    await waitFor(() => expect(screen.getByTestId('move-category')).toHaveTextContent(strings.categories.livro))
    expect(screen.getByTestId('opening-name')).toHaveTextContent(strings.analysis.opening)
    expect(screen.getByTestId('move-category')).not.toHaveTextContent('perda')
  })
})
