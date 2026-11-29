import type { RawGame } from '../types'

/*
 * Formato copiado de respostas reais da API pública do chess.com (usuário Arn982, 2026-11-29),
 * com PGN reduzido. Os jogos "daily", "chess960" e "sem pgn" são variações sintéticas de um jogo real,
 * porque o usuário de teste não tem partidas desses tipos.
 */
const arn = (rating: number, result: string) => ({ username: 'Arn982', rating, result })

export const bulletAbandoned: RawGame = {
  url: 'https://www.chess.com/game/live/187569616126',
  pgn: '[Event "Live Chess"]\n[Site "Chess.com"]\n[White "Arn982"]\n[Black "ajaldape"]\n[Result "0-1"]\n[TimeControl "60"]\n\n1. e4 1... c5 2. Bc4 2... e6 0-1\n',
  time_control: '60',
  end_time: 1795113418,
  rated: true,
  time_class: 'bullet',
  rules: 'chess',
  white: arn(1010, 'abandoned'),
  black: { username: 'ajaldape', rating: 1048, result: 'win' },
}

export const blitzResigned: RawGame = {
  url: 'https://www.chess.com/game/live/188217867188',
  pgn: '[Event "Live Chess"]\n[Site "Chess.com"]\n[White "Arn982"]\n[Black "Jaackiechann"]\n[Result "0-1"]\n[TimeControl "180"]\n\n1. e4 1... e5 2. f4 2... d6 3. Bc4 3... Nf6 0-1\n',
  time_control: '180',
  end_time: 1795873066,
  rated: true,
  time_class: 'blitz',
  rules: 'chess',
  white: arn(1143, 'resigned'),
  black: { username: 'Jaackiechann', rating: 1172, result: 'win' },
}

export const rapidDraw: RawGame = {
  url: 'https://www.chess.com/game/live/187115208346',
  pgn: '[Event "Live Chess"]\n[Site "Chess.com"]\n[White "Arn982"]\n[Black "diegorbg"]\n[Result "1/2-1/2"]\n[TimeControl "600"]\n\n1. e4 1... c5 2. Nf3 2... e6 3. d4 3... Nc6 4. d5 1/2-1/2\n',
  time_control: '600',
  end_time: 1794999999,
  rated: true,
  time_class: 'rapid',
  rules: 'chess',
  white: arn(1404, 'agreed'),
  black: { username: 'diegorbg', rating: 420, result: 'agreed' },
}

export const dailyGame: RawGame = {
  ...blitzResigned,
  url: 'https://www.chess.com/game/daily/900000001',
  time_control: '1/86400',
  time_class: 'daily',
}

export const chess960Game: RawGame = {
  ...blitzResigned,
  url: 'https://www.chess.com/game/live/900000002',
  rules: 'chess960',
}

export const noPgnGame: RawGame = {
  ...blitzResigned,
  url: 'https://www.chess.com/game/live/900000003',
  pgn: undefined,
}

/** jogo em que o usuário joga de pretas, com o nome do chess.com em outra caixa */
export const asBlack: RawGame = {
  ...blitzResigned,
  url: 'https://www.chess.com/game/live/900000004',
  white: { username: 'Jaackiechann', rating: 1172, result: 'win' },
  black: arn(1143, 'timeout'),
}

/** gera n partidas distintas, com end_time decrescente a partir de `start` */
export function makeGames(n: number, start: number, prefix: string): RawGame[] {
  return Array.from({ length: n }, (_, i) => ({
    ...blitzResigned,
    url: `https://www.chess.com/game/live/${prefix}${i}`,
    end_time: start - i,
  }))
}
