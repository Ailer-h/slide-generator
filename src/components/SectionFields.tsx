import { SearchableSongSelect } from './SearchableSongSelect'
import {
  type EucharisticPrayer,
  type MassSection,
  type PresentationConfig,
  type SongFieldKey,
} from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

const EUCHARISTIC_PRAYERS: EucharisticPrayer[] = ['I', 'II', 'III', 'IV', 'V']

interface SectionFieldsProps {
  section: MassSection | null
  config: PresentationConfig
  songs: SongOption[]
  onChange: (key: keyof PresentationConfig, value: string) => void
}

export function SectionFields({ section, config, songs, onChange }: SectionFieldsProps) {
  if (!section) return null

  if (section.kind === 'break') {
    return <p className="editor-note">Este slide é apenas de transição.</p>
  }

  if (section.kind === 'song' && section.songFieldKey) {
    const songKey = section.songFieldKey as SongFieldKey
    return (
      <label className="editor-field">
        <span>Música</span>
        <SearchableSongSelect
          value={config[songKey]}
          songs={songs}
          onChange={(value) => onChange(songKey, value)}
        />
      </label>
    )
  }

  if (section.kind === 'psalm') {
    return (
      <>
        <label className="editor-field">
          <span>Número do salmo</span>
          <input
            type="text"
            value={config.psalmNumber}
            onChange={(event) => onChange('psalmNumber', event.target.value)}
            placeholder="Ex.: 79 (80)"
          />
        </label>
        <label className="editor-field">
          <span>Refrão</span>
          <textarea
            rows={3}
            value={config.psalmRefrain}
            onChange={(event) => onChange('psalmRefrain', event.target.value)}
          />
        </label>
      </>
    )
  }

  if (section.kind === 'eucharisticPrayer') {
    return (
      <label className="editor-field">
        <span>Oração</span>
        <select
          value={config.eucharisticPrayer}
          onChange={(event) => onChange('eucharisticPrayer', event.target.value)}
        >
          {EUCHARISTIC_PRAYERS.map((prayer) => (
            <option key={prayer} value={prayer}>
              {prayer}
            </option>
          ))}
        </select>
      </label>
    )
  }

  if (section.kind === 'cover') {
    return (
      <label className="editor-field">
        <span>Título da capa</span>
        <input
          type="text"
          value={config.coverTitle}
          onChange={(event) => onChange('coverTitle', event.target.value)}
        />
      </label>
    )
  }

  if (section.fieldKey) {
    const fieldKey = section.fieldKey
    return (
      <label className="editor-field">
        <span>{section.key === 'preces' ? 'Resposta das preces' : 'Texto'}</span>
        <textarea
          rows={4}
          value={String(config[fieldKey])}
          onChange={(event) => onChange(fieldKey, event.target.value)}
        />
        {section.hint && <small>{section.hint}</small>}
      </label>
    )
  }

  return null
}
