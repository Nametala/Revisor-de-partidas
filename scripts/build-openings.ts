// Gera src/openings/openings.generated.json a partir de data/openings/*.tsv (base do Lichess, CC0).
// Uso: npm run openings
import { readFileSync, writeFileSync } from 'node:fs'
import { buildOpenings } from '../src/openings/build.ts'

const files = ['a', 'b', 'c', 'd', 'e'].map((letter) => readFileSync(`data/openings/${letter}.tsv`, 'utf8'))
const data = buildOpenings(files)
writeFileSync('src/openings/openings.generated.json', JSON.stringify(data))
console.log(`${Object.keys(data.positions).length} posições, ${data.names.length} nomes`)
