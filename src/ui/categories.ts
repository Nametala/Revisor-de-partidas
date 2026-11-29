import type { Category } from '../classifier'

/** Cor de cada categoria. A forma do ícone também muda por categoria, então a cor não é o único sinal. */
export const categoryColor: Record<Category, string> = {
  brilhante: '#3fd0c9',
  excelente: '#9ccc3c',
  melhor: '#6fae4a',
  otimo: '#8fd19a',
  bom: '#9aa69c',
  livro: '#c49a6c',
  imprecisao: '#e3c04a',
  erro: '#e08a3c',
  capivarada: '#d4483b',
}
