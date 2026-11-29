// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PositionEval, Score } from '../engine/types'
import { EvalBar, evalBarView } from './EvalBar'

const ev = (score: Score): PositionEval => ({
  fen: 'x', depth: 12, lines: [{ move: 'e2e4', score, pv: ['e2e4'] }],
})

describe('evalBarView', () => {
  it('sem avaliação mostra calculando', () => {
    expect(evalBarView(undefined)).toEqual({ white: null, text: null, leader: null })
  })
  it('vantagem das brancas e das pretas', () => {
    expect(evalBarView(ev({ type: 'cp', value: 34 }))).toMatchObject({ text: '+0.34', leader: 'white' })
    expect(evalBarView(ev({ type: 'cp', value: -120 }))).toMatchObject({ text: '-1.20', leader: 'black' })
    expect(evalBarView(ev({ type: 'cp', value: 0 }))).toMatchObject({ text: '0.00', leader: null, white: 0.5 })
  })
  it('mate em 3 enche a barra do lado que dá mate (AC-004)', () => {
    expect(evalBarView(ev({ type: 'mate', value: 3 }))).toEqual({ white: 1, text: 'M3', leader: 'white' })
    expect(evalBarView(ev({ type: 'mate', value: -3 }))).toEqual({ white: 0, text: 'M3', leader: 'black' })
  })
  it('posição terminal mostra o resultado', () => {
    const terminal = (t: 'white' | 'black' | 'draw'): PositionEval => ({ fen: 'x', depth: 0, lines: [], terminal: t })
    expect(evalBarView(terminal('white'))).toMatchObject({ white: 1, text: '1-0' })
    expect(evalBarView(terminal('black'))).toMatchObject({ white: 0, text: '0-1' })
    expect(evalBarView(terminal('draw'))).toMatchObject({ white: 0.5, text: '1/2', leader: null })
  })
})

describe('EvalBar', () => {
  it('mostra "calculando" enquanto a posição não foi avaliada (AC-006)', () => {
    render(<EvalBar evaluation={undefined} orientation="white" />)
    expect(screen.getByRole('img')).toHaveAccessibleName('Avaliação: calculando')
    expect(screen.getByTestId('eval-bar')).toHaveClass('is-calculating')
  })
  it('mostra o valor e a proporção quando avaliada', () => {
    render(<EvalBar evaluation={ev({ type: 'cp', value: 34 })} orientation="white" />)
    expect(screen.getByRole('img')).toHaveAccessibleName('Avaliação: +0.34')
    expect(screen.getByTestId('eval-bar-text')).toHaveTextContent('+0.34')
    expect(Number(screen.getByTestId('eval-bar').getAttribute('data-white-share'))).toBeGreaterThan(0.5)
  })
  it('mate: barra toda a favor de quem dá mate, com o texto M3', () => {
    render(<EvalBar evaluation={ev({ type: 'mate', value: -3 })} orientation="white" />)
    expect(screen.getByTestId('eval-bar').getAttribute('data-white-share')).toBe('0')
    expect(screen.getByTestId('eval-bar-text')).toHaveTextContent('M3')
  })
  it('o lado das brancas segue a orientação do tabuleiro', () => {
    const { rerender } = render(<EvalBar evaluation={ev({ type: 'cp', value: 50 })} orientation="white" />)
    expect(screen.getByTestId('eval-bar')).toHaveAttribute('data-white-side', 'bottom')
    rerender(<EvalBar evaluation={ev({ type: 'cp', value: 50 })} orientation="black" />)
    expect(screen.getByTestId('eval-bar')).toHaveAttribute('data-white-side', 'top')
  })
})
