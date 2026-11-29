interface WakeLockSentinelLike {
  release(): Promise<void>
}

/**
 * Pede à tela para não apagar durante a análise. Falha em silêncio quando o navegador
 * não suporta ou nega. Pede de novo se a aba voltar a ficar visível (o sistema solta o bloqueio ao ocultar).
 * Devolve a função que libera.
 */
export function keepAwake(): () => void {
  let sentinel: WakeLockSentinelLike | null = null
  let active = true

  const request = async () => {
    try {
      const wakeLock = (navigator as unknown as { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } })
        .wakeLock
      if (!wakeLock || !active) return
      sentinel = await wakeLock.request('screen')
    } catch {
      sentinel = null
    }
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible' && active) void request()
  }

  void request()
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    active = false
    document.removeEventListener('visibilitychange', onVisible)
    void sentinel?.release().catch(() => undefined)
    sentinel = null
  }
}
