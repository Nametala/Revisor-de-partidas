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

/*
 * Classificação dos lances. Hipóteses iniciais da spec (D-001), a calibrar no T13.
 * Perda é medida em chance de vitória (0 a 1) em relação ao melhor lance do motor; o teste é "menor ou igual".
 */
export interface ClassificationConfig {
  winProbabilityK: number
  maxLoss: { excelente: number; bom: number; imprecisao: number; erro: number }
}

export const classificationConfig: ClassificationConfig = {
  /** coeficiente da curva de chance de vitória: 1 / (1 + exp(-k * centipawns)) */
  winProbabilityK: 0.00368208,
  /** limites máximos de perda de cada categoria; acima do último é capivarada */
  maxLoss: {
    excelente: 0.02,
    bom: 0.05,
    imprecisao: 0.1,
    erro: 0.2,
  },
}
