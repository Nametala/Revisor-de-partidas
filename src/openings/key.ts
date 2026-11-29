/**
 * Chave de uma posição para o livro: peças, vez e roques. Ignora en passant e contadores de lances,
 * então a mesma posição alcançada por ordens de lances diferentes (transposição) dá a mesma chave.
 */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 3).join(' ')
}
