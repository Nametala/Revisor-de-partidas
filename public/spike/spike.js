import { Chess } from './chess.js'

const out = document.getElementById('out')
const log = (s) => { out.textContent += '\n' + s }
const result = { env: {}, api: {}, runs: [] }
window.__spike = result

function uciRun(worker, fen, depth) {
  return new Promise((resolve) => {
    const t0 = performance.now()
    let lastDepth = 0, score = null, nodes = 0
    const onMsg = (e) => {
      const line = typeof e.data === 'string' ? e.data : ''
      if (line.startsWith('info') && line.includes(' multipv 1 ')) {
        const d = line.match(/ depth (\d+)/); if (d) lastDepth = +d[1]
        const s = line.match(/score (cp|mate) (-?\d+)/); if (s) score = s[1] + ' ' + s[2]
        const n = line.match(/ nodes (\d+)/); if (n) nodes = +n[1]
      }
      if (line.startsWith('bestmove')) {
        worker.removeEventListener('message', onMsg)
        resolve({ ms: performance.now() - t0, depth: lastDepth, score, nodes })
      }
    }
    worker.addEventListener('message', onMsg)
    worker.postMessage('position fen ' + fen)
    worker.postMessage('go depth ' + depth)
  })
}

function waitFor(worker, token) {
  return new Promise((resolve) => {
    const h = (e) => { if (typeof e.data === 'string' && e.data.includes(token)) { worker.removeEventListener('message', h); resolve() } }
    worker.addEventListener('message', h)
  })
}

async function runEngine(name, file, threads, fens, depths) {
  const worker = new Worker('../engine/' + file)
  const t0 = performance.now()
  worker.postMessage('uci'); await waitFor(worker, 'uciok')
  worker.postMessage('setoption name MultiPV value 2')
  if (threads > 1) worker.postMessage('setoption name Threads value ' + threads)
  worker.postMessage('isready'); await waitFor(worker, 'readyok')
  const loadMs = performance.now() - t0
  for (const depth of depths) {
    const per = []
    const t1 = performance.now()
    for (const fen of fens) per.push(await uciRun(worker, fen, depth))
    const total = performance.now() - t1
    const sorted = per.map(p => p.ms).sort((a, b) => a - b)
    const r = { engine: name, threads, depth, positions: fens.length, loadMs: Math.round(loadMs), totalMs: Math.round(total),
      avgMs: Math.round(total / fens.length), medianMs: Math.round(sorted[sorted.length >> 1]), maxMs: Math.round(sorted[sorted.length - 1]),
      firstEval: per[0].score, sampleEvals: per.slice(0, 5).map(p => p.score) }
    result.runs.push(r)
    log(JSON.stringify(r))
  }
  worker.terminate()
}

async function main() {
  const user = document.getElementById('user').value.trim().toLowerCase()
  result.env = { crossOriginIsolated: self.crossOriginIsolated, cores: navigator.hardwareConcurrency, ua: navigator.userAgent, memory: navigator.deviceMemory }
  log(JSON.stringify(result.env))
  const t0 = performance.now()
  const arch = await (await fetch(`https://api.chess.com/pub/player/${user}/games/archives`)).json()
  const month = arch.archives[arch.archives.length - 1]
  const games = (await (await fetch(month)).json()).games
  result.api = { archivesMs: Math.round(performance.now() - t0), months: arch.archives.length, gamesInLastMonth: games.length }
  log(JSON.stringify(result.api))
  const blitz = games.filter(g => g.time_class === 'blitz' && g.rules === 'chess')
  const pool = blitz.length ? blitz : games.filter(g => g.rules === 'chess')
  const game = pool[pool.length - 1]
  const chess = new Chess(); chess.loadPgn(game.pgn)
  const moves = chess.history({ verbose: true })
  const replay = new Chess(); const fens = [replay.fen()]
  for (const m of moves) { replay.move(m.san); fens.push(replay.fen()) }
  result.game = { url: game.url, timeClass: game.time_class, plies: moves.length, hasAccuracies: !!game.accuracies }
  log(JSON.stringify(result.game))
  const depths = [12, 14, 16]
  const mt = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) >> 1))
  await runEngine('lite-single', 'stockfish-19-lite-single.js', 1, fens, depths)
  if (self.crossOriginIsolated && document.getElementById('multi').checked) await runEngine('lite-multi', 'stockfish-19-lite.js', mt, fens, depths)
  result.done = true
  log('FIM')
  const st = document.getElementById('status'); st.textContent = 'TERMINOU. Tire um print desta página inteira.'; st.style.color = '#6fdc6f'
}

document.getElementById('run').addEventListener('click', () => { document.getElementById('status').textContent = 'Rodando... não feche a aba'; return main().catch(e => { result.error = String(e); log('ERRO ' + e); document.getElementById('status').textContent = 'ERRO: ' + e }) })
