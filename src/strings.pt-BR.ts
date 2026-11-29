// Todos os textos da interface ficam neste arquivo (P-07).
import type { Outcome, UnsupportedReason } from './chesscom'

export const strings = {
  appTitle: 'Revisor de partidas',
  usernameLabel: 'Usuário do chess.com',
  usernamePlaceholder: 'ex.: arn982',
  searchButton: 'Buscar partidas',
  loading: 'Carregando...',
  loadMore: 'Carregar mais 20',
  noGames: 'Nenhuma partida encontrada para este usuário.',
  gamesTitle: 'Partidas recentes',
  back: 'Voltar à lista',
  white: 'Brancas',
  black: 'Pretas',
  playingAs: 'Jogando de',
  vs: 'contra',
  open: 'Abrir',
  nav: {
    start: 'Início',
    previous: 'Anterior',
    next: 'Próximo',
    end: 'Fim',
  },
  moveListTitle: 'Lances',
  startPosition: 'Posição inicial',
  invalidPgn: 'Não foi possível ler os lances desta partida.',
  errors: {
    not_found: 'Usuário não encontrado no chess.com.',
    rate_limited: 'O chess.com pediu para esperar. Tente de novo em instantes.',
    network: 'Não foi possível falar com o chess.com. Verifique a conexão e tente de novo.',
    offline: 'Você está sem conexão com a internet.',
    server: 'O chess.com está com problemas agora. Tente de novo mais tarde.',
    bad_response: 'O chess.com respondeu algo inesperado. Tente de novo.',
    unknown: 'Algo deu errado. Tente de novo.',
  },
  retry: 'Tentar de novo',
} as const

export const outcomeLabel: Record<Outcome, string> = {
  win: 'Vitória',
  loss: 'Derrota',
  draw: 'Empate',
}

export const timeClassLabel: Record<string, string> = {
  bullet: 'Bullet',
  blitz: 'Blitz',
  rapid: 'Rápida',
  daily: 'Diária',
}

export const unsupportedLabel: Record<UnsupportedReason, string> = {
  modo: 'Modo de jogo não suportado',
  variante: 'Variante não suportada',
  pgn: 'Partida sem lances disponíveis',
}
