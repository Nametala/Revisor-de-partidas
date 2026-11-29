/** Nota de uma linha, sempre do ponto de vista das brancas. */
export type Score =
  /** centipawns; positivo favorece as brancas */
  | { type: 'cp'; value: number }
  /** mate forçado; positivo: brancas dão mate em `value` lances; negativo: pretas dão mate em `-value` */
  | { type: 'mate'; value: number }

export interface EvalLine {
  /** primeiro lance da linha, em notação UCI (ex.: e2e4) */
  move: string
  score: Score
  /** linha principal em UCI, começando por `move` */
  pv: string[]
}

export interface PositionEval {
  fen: string
  /** profundidade pedida ao motor (0 para posição terminal) */
  depth: number
  /** de 1 a 2 linhas, da melhor para a segunda melhor; vazio em posição terminal */
  lines: EvalLine[]
  /** preenchido quando não há lance legal: quem venceu, ou empate (afogamento) */
  terminal?: 'white' | 'black' | 'draw'
}

export type EngineErrorKind = 'load' | 'crash' | 'timeout' | 'aborted'

export class EngineError extends Error {
  readonly kind: EngineErrorKind
  constructor(kind: EngineErrorKind, message: string) {
    super(message)
    this.name = 'EngineError'
    this.kind = kind
  }
}

/** O que a análise precisa de um motor. */
export interface Engine {
  evaluate(fen: string, depth: number): Promise<EvalLine[]>
  /** interrompe a busca em andamento; a chamada de `evaluate` pendente falha com kind 'aborted' */
  stop(): void
  dispose(): void
}

/** Canal de texto com o motor (Web Worker na prática; simulado nos testes). */
export interface EngineTransport {
  send(command: string): void
  onMessage(listener: (line: string) => void): void
  onError(listener: (message: string) => void): void
  terminate(): void
}
