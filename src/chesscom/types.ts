export type TimeClass = 'bullet' | 'blitz' | 'rapid' | 'daily'

export interface RawPlayer {
  username: string
  rating: number
  result: string
}

/** Formato de uma partida no arquivo mensal da API pública do chess.com (só os campos usados). */
export interface RawGame {
  url: string
  pgn?: string
  time_control: string
  end_time: number
  rated: boolean
  time_class: string
  rules: string
  white: RawPlayer
  black: RawPlayer
}

export type Color = 'white' | 'black'
export type Outcome = 'win' | 'loss' | 'draw'

export type UnsupportedReason = 'modo' | 'variante' | 'pgn'

export interface PlayerInfo {
  username: string
  rating: number
}

export interface Game {
  /** url da partida no chess.com, usada como id */
  id: string
  pgn: string | null
  timeClass: string
  rules: string
  timeControl: string
  /** segundos desde 1970 */
  endTime: number
  white: PlayerInfo
  black: PlayerInfo
  /** cor do usuário pesquisado */
  userColor: Color
  /** resultado do ponto de vista do usuário pesquisado */
  outcome: Outcome
  opponent: PlayerInfo
  supported: boolean
  unsupportedReason?: UnsupportedReason
}

export type ChessComErrorKind = 'not_found' | 'rate_limited' | 'network' | 'server' | 'bad_response'

export class ChessComError extends Error {
  readonly kind: ChessComErrorKind
  /** só para kind 'network': true quando o navegador informa que está sem conexão */
  readonly offline: boolean

  constructor(kind: ChessComErrorKind, message: string, offline = false) {
    super(message)
    this.name = 'ChessComError'
    this.kind = kind
    this.offline = offline
  }
}
