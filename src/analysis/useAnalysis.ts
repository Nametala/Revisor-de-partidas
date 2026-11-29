import { useCallback, useEffect, useRef, useState } from 'react'
import { analysisConfig, engineKey, type AnalysisMode } from '../config/classification.config'
import { createEngine } from '../engine'
import { EngineError, type Engine, type PositionEval } from '../engine/types'
import { MemoryStore, createStore, type Store } from '../store'
import { analyzeGame, loadPartial } from './analyze'
import { keepAwake } from './wakeLock'

export interface AnalysisServices {
  createEngine: () => Promise<Engine>
  store: Store
  keepAwake: () => () => void
}

let defaultServices: AnalysisServices | null = null
export function getDefaultServices(): AnalysisServices {
  defaultServices ??= {
    createEngine: () => createEngine(),
    store: createStore() ?? new MemoryStore(),
    keepAwake,
  }
  return defaultServices
}

export type AnalysisStatus = 'idle' | 'running' | 'done' | 'cancelled' | 'error'
export type AnalysisFailure = 'load' | 'crash' | 'timeout' | 'unknown'

export interface UseAnalysis {
  status: AnalysisStatus
  failure: AnalysisFailure | null
  /** posições avaliadas até agora, na ordem da partida */
  evals: PositionEval[]
  total: number
  mode: AnalysisMode
  start: (mode?: AnalysisMode) => void
  cancel: () => void
}

/** Roda a análise de uma partida; retoma do que já está guardado. Um motor por execução. */
export function useAnalysis(
  gameId: string,
  fens: string[] | null,
  services: AnalysisServices = getDefaultServices(),
): UseAnalysis {
  const [status, setStatus] = useState<AnalysisStatus>('idle')
  const [failure, setFailure] = useState<AnalysisFailure | null>(null)
  const [evals, setEvals] = useState<PositionEval[]>([])
  const [mode, setMode] = useState<AnalysisMode>(analysisConfig.defaultMode)
  const controller = useRef<AbortController | null>(null)
  const servicesRef = useRef(services)
  servicesRef.current = services
  const total = fens?.length ?? 0

  // carrega o que já existe guardado ao abrir a partida
  useEffect(() => {
    let alive = true
    setEvals([])
    setStatus('idle')
    setFailure(null)
    if (!fens) return
    void (async () => {
      const found = await loadPartial(fens, mode, servicesRef.current.store)
      if (!alive || found.length === 0) return
      setEvals(found)
      if (found.length === fens.length) setStatus('done')
    })().catch(() => undefined)
    return () => {
      alive = false
      controller.current?.abort()
    }
    // gameId identifica a partida; fens deriva dela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId])

  const start = useCallback(
    (nextMode?: AnalysisMode) => {
      if (!fens || controller.current) return
      const chosen = nextMode ?? mode
      const ctrl = new AbortController()
      controller.current = ctrl
      setMode(chosen)
      setStatus('running')
      setFailure(null)
      const { createEngine: make, store, keepAwake: awake } = servicesRef.current
      const release = awake()
      let engine: Engine | null = null
      void (async () => {
        try {
          setEvals([])
          engine = await make()
          if (ctrl.signal.aborted) throw new EngineError('aborted', 'Análise interrompida.')
          const all = await analyzeGame({
            gameId,
            fens,
            mode: chosen,
            engine,
            store,
            signal: ctrl.signal,
            onProgress: (_c, _t, evaluation) => {
              if (!ctrl.signal.aborted) setEvals((current) => [...current, evaluation])
            },
          })
          setEvals(all)
          setStatus('done')
        } catch (error) {
          if (error instanceof EngineError && error.kind === 'aborted') setStatus('cancelled')
          else {
            setFailure(error instanceof EngineError && error.kind !== 'aborted' ? error.kind : 'unknown')
            setStatus('error')
          }
        } finally {
          engine?.dispose()
          release()
          controller.current = null
        }
      })()
    },
    [fens, gameId, mode],
  )

  const cancel = useCallback(() => controller.current?.abort(), [])

  return { status, failure, evals, total, mode, start, cancel }
}

export { engineKey }
