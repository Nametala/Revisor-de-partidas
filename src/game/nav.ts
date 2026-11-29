/** Navegação entre posições: ply 0 é a posição inicial, ply N é depois do lance N. */
export function clampPly(ply: number, total: number): number {
  return Math.max(0, Math.min(total, ply))
}

export function stepPly(ply: number, delta: number, total: number): number {
  return clampPly(ply + delta, total)
}
