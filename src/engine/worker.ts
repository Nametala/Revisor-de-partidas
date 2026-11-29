import type { EngineTransport } from './types'

/** Canal real: o motor roda num Web Worker, nunca na thread da interface. */
export function createWorkerTransport(scriptUrl: string): EngineTransport {
  const worker = new Worker(scriptUrl)
  return {
    send: (command) => worker.postMessage(command),
    onMessage: (listener) =>
      worker.addEventListener('message', (e: MessageEvent) => {
        if (typeof e.data === 'string') listener(e.data)
      }),
    onError: (listener) => {
      worker.addEventListener('error', (e: ErrorEvent) => listener(e.message || 'Falha no motor.'))
      worker.addEventListener('messageerror', () => listener('Falha de comunicação com o motor.'))
    },
    terminate: () => worker.terminate(),
  }
}
