import type { Category } from '../classifier'
import type { ParsedMove } from '../game/parse'
import { strings } from '../strings.pt-BR'
import { CategoryIcon } from './CategoryIcon'

export interface MoveListProps {
  moves: ParsedMove[]
  /** categoria de cada lance, na mesma ordem; vazia ou curta enquanto não há análise */
  categories: (Category | undefined)[]
  ply: number
  onSelect: (ply: number) => void
}

export function MoveList({ moves, categories, ply, onSelect }: MoveListProps) {
  const pairs: { number: number; white?: number; black?: number }[] = []
  moves.forEach((m, i) => {
    const index = i + 1
    const last = pairs[pairs.length - 1]
    if (m.color === 'w') pairs.push({ number: pairs.length + 1, white: index })
    else if (last && last.black === undefined && last.white === index - 1) last.black = index
    else pairs.push({ number: pairs.length + 1, black: index })
  })

  return (
    <ol className="move-list">
      {pairs.map((pair) => (
        <li key={pair.number}>
          <span className="move-number">{pair.number}.</span>
          {[pair.white, pair.black].map((index, slot) => {
            if (index === undefined) return <span key={slot} />
            const category = categories[index - 1]
            return (
              <button
                key={slot}
                type="button"
                aria-current={index === ply ? 'true' : undefined}
                title={category ? strings.categories[category] : undefined}
                onClick={() => onSelect(index)}
              >
                <span>{moves[index - 1].san}</span>
                {category && <CategoryIcon category={category} size={16} />}
              </button>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
