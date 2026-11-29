import type { ReactNode } from 'react'
import type { Category } from '../classifier'
import { categoryColor } from './categories'

/** Desenho de cada categoria dentro de um círculo de 20x20. Ícones próprios, sem material de terceiros. */
const glyph: Record<Category, ReactNode> = {
  // losango com brilho
  brilhante: <path d="M10 3.5 12 8l4.5 2-4.5 2-2 4.5L8 12l-4.5-2L8 8z" />,
  // estrela de cinco pontas
  excelente: <path d="m10 3.8 1.8 4 4.2.4-3.2 2.8 1 4.2L10 13l-3.8 2.2 1-4.2L4 8.2l4.2-.4z" />,
  // alvo
  melhor: (
    <>
      <circle cx="10" cy="10" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="10" cy="10" r="2" />
    </>
  ),
  // seta para cima
  otimo: <path d="M10 4 15 10h-3.2v5.5H8.2V10H5z" />,
  // marca de verificação
  bom: <path d="m5 10.4 1.6-1.6 2.3 2.3 4.6-4.6L15.1 8.1 8.9 14.3z" />,
  // livro aberto
  livro: <path d="M3.8 5.4C6 4.6 8 4.8 10 6c2-1.2 4-1.4 6.2-.6v8.6c-2.2-.8-4.2-.6-6.2.6-2-1.2-4-1.4-6.2-.6zM10 6.2v8.4" />,
  // losango pequeno vazado com traço
  imprecisao: <path d="M5 10h10M10 5v2.6M10 12.4V15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />,
  // X
  erro: <path d="m5.4 5.4 9.2 9.2M14.6 5.4l-9.2 9.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  // triângulo de alerta
  capivarada: <path d="M10 3.8 16.4 15H3.6zM10 8v3.4M10 13v.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />,
}

export interface CategoryIconProps {
  category: Category
  size?: number
}

/** Decorativo: o nome da categoria vai em texto ao lado ou em `title` do elemento que o contém. */
export function CategoryIcon({ category, size = 18 }: CategoryIconProps) {
  const color = categoryColor[category]
  return (
    <svg
      className="category-icon"
      data-category={category}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10" cy="10" r="9.2" fill={color} stroke="rgba(0,0,0,.35)" strokeWidth="0.8" />
      <g fill="#1b1612" color="#1b1612">
        {glyph[category]}
      </g>
    </svg>
  )
}
