/*
 * Configuração única do motor e da classificação (P-04).
 * Nenhum limite numérico fica espalhado pelo código. Os limites de classificação entram no T6.
 */

export type AnalysisMode = 'rapido' | 'profundo'

export const analysisConfig = {
  engine: {
    /** nome e arquivo do motor; mudar qualquer campo invalida as análises guardadas */
    name: 'stockfish-19-lite-single',
    /** caminho do script do motor (a pasta public/engine é publicada como /engine) */
    scriptUrl: '/engine/stockfish-19-lite-single.js',
    /** número de linhas por posição (melhor e segundo melhor lance) */
    multiPv: 2,
    /** tempo máximo para o motor carregar */
    loadTimeoutMs: 20_000,
    /** tempo máximo por posição */
    positionTimeoutMs: 60_000,
  },
  /** profundidades iniciais confirmadas pelo Arthur após o spike T1 (TD-009); revisáveis na calibração */
  modes: {
    rapido: { depth: 12 },
    profundo: { depth: 16 },
  } satisfies Record<AnalysisMode, { depth: number }>,
  defaultMode: 'rapido' as AnalysisMode,
} as const

/** Chave que identifica uma avaliação guardada: muda se o motor, as linhas ou a profundidade mudarem. */
export function engineKey(mode: AnalysisMode, config = analysisConfig): string {
  return `${config.engine.name}:mpv${config.engine.multiPv}:d${config.modes[mode].depth}`
}
