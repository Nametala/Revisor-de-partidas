import type { AnalysisMode } from '../config/classification.config'
import { strings } from '../strings.pt-BR'

export interface ModeSelectorProps {
  mode: AnalysisMode
  onChange: (mode: AnalysisMode) => void
}

export function ModeSelector({ mode, onChange }: ModeSelectorProps) {
  return (
    <label>
      {strings.analysis.modeLabel}
      <select value={mode} onChange={(e) => onChange(e.target.value as AnalysisMode)}>
        {(Object.keys(strings.analysis.modes) as AnalysisMode[]).map((m) => (
          <option key={m} value={m}>
            {strings.analysis.modes[m]}
          </option>
        ))}
      </select>
    </label>
  )
}
