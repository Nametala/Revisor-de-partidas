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
  /** limites máximos de perda; acima do último é capivarada */
  maxLoss: { bom: number; imprecisao: number; erro: number }
  /** excelente: o lance único que leva o jogo para o lado de quem joga (vantagem ou salvar) */
  great: {
    /** diferença mínima de chance de vitória entre a primeira e a segunda linha */
    minGap: number
    /** perda do lance anterior do adversário a partir da qual capturar não conta como excelente */
    opponentMistakeLoss: number
    /** chance mínima depois do lance; a segunda linha precisa ficar abaixo dela (nenhum outro lance tinha esse efeito) */
    minChanceAfter: number
  }
  brilliant: {
    /** perda máxima do lance (precisa ser um dos melhores) */
    maxLoss: number
    /** material mínimo entregue (peão 1, cavalo e bispo 3, torre 5, dama 9) ao fim da linha principal */
    minSacrifice: number
    /** o brilhante não vale se a melhor alternativa já tem chance igual ou maior que esta (já estava ganho) */
    maxAlternativeChance: number
    /** chance mínima de quem jogou depois do lance (sacrifício de quem já está perdido não é brilhante) */
    minChanceAfter: number
  }
}

export const classificationConfig: ClassificationConfig = {
  /** coeficiente da curva de chance de vitória: 1 / (1 + exp(-k * centipawns)) */
  winProbabilityK: 0.00368208,
  /** limites máximos de perda de cada categoria; acima do último é capivarada */
  maxLoss: {
    bom: 0.05,
    imprecisao: 0.1,
    erro: 0.2,
  },
  great: {
    minGap: 0.1,
    opponentMistakeLoss: 0.1,
    minChanceAfter: 0.5,
  },
  brilliant: {
    maxLoss: 0.02,
    minSacrifice: 2,
    maxAlternativeChance: 0.9,
    minChanceAfter: 0.5,
  },
}
