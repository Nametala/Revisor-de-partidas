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
  evalBar: {
    label: 'Avaliação',
    calculating: 'Avaliação: calculando',
    calculatingShort: '...',
    result: { white: '1-0', black: '0-1', draw: '1/2' },
  },
  categories: {
    brilhante: 'Brilhante',
    excelente: 'Excelente',
    livro: 'Livro',
    melhor: 'Melhor',
    otimo: 'Ótimo',
    bom: 'Bom',
    imprecisao: 'Imprecisão',
    erro: 'Erro',
    capivarada: 'Capivarada',
  },
  analysis: {
    start: 'Analisar partida',
    resume: 'Continuar análise',
    cancel: 'Cancelar',
    progress: (done: number, total: number) => `Analisando posição ${done} de ${total}`,
    done: 'Análise concluída',
    cancelled: 'Análise interrompida. O que já foi calculado fica guardado.',
    modeLabel: 'Modo',
    modes: { rapido: 'Rápido', profundo: 'Profundo' },
    errors: {
      load: 'Não foi possível iniciar o motor de análise.',
      crash: 'O motor de análise parou de funcionar.',
      timeout: 'O motor demorou demais em uma posição.',
      unknown: 'A análise falhou. Tente de novo.',
    },
    evalNow: 'Avaliação',
    moveCategory: 'Lance',
    opening: 'Abertura',
    lossLabel: (loss: number) => `perda de ${(loss * 100).toFixed(1)}% de chance`,
    mate: (n: number) => `Mate em ${Math.abs(n)}`,
  },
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
