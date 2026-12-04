import { SearchableSongSelect } from './SearchableSongSelect'
import {
  type EucharisticPrayer,
  type ExtraSection,
  type MassSection,
  type PresentationConfig,
  type SongFieldKey,
} from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

const EUCHARISTIC_PRAYERS: EucharisticPrayer[] = ['I', 'II', 'III', 'IV', 'V']

interface SectionFieldsProps {
  section: MassSection | null
  extra?: ExtraSection | null
  config: PresentationConfig
  songs: SongOption[]
  onChange: (key: keyof PresentationConfig, value: string) => void
  onExtraChange?: (patch: Partial<ExtraSection>) => void
}

export function SectionFields({
  section,
  extra,
  config,
  songs,
  onChange,
  onExtraChange,
}: SectionFieldsProps) {
  if (!section) return null

  if (extra) {
    if (extra.kind === 'cover') {
      return (
        <label className="editor-field">
          <span>Título da capa</span>
          <input
            type="text"
            value={extra.text ?? ''}
            onChange={(event) => onExtraChange?.({ text: event.target.value })}
            placeholder="Ex.: 12º Domingo do Advento"
          />
        </label>
      )
    }

    if (extra.kind === 'break') {
      return <p className="editor-note">Este slide é apenas de transição.</p>
    }

    if (extra.kind === 'song') {
      return (
        <label className="editor-field">
          <span>Música</span>
          <SearchableSongSelect
            value={extra.songId ?? ''}
            songs={songs}
            onChange={(value) => onExtraChange?.({ songId: value })}
          />
        </label>
      )
    }

    if (extra.kind === 'psalm') {
      return (
        <>
          <label className="editor-field">
            <span>Número do salmo</span>
            <input
              type="text"
              value={extra.psalmNumber ?? ''}
              onChange={(event) => onExtraChange?.({ psalmNumber: event.target.value })}
              placeholder="Ex.: 79 (80)"
            />
          </label>
          <label className="editor-field">
            <span>Refrão</span>
            <textarea
              rows={3}
              value={extra.psalmRefrain ?? ''}
              onChange={(event) => onExtraChange?.({ psalmRefrain: event.target.value })}
            />
          </label>
        </>
      )
    }

    return (
      <label className="editor-field editor-field-wide">
        <span>Texto da leitura</span>
        <textarea
          rows={4}
          value={extra.text ?? ''}
          onChange={(event) => onExtraChange?.({ text: event.target.value })}
          placeholder="Ex.: Isaías 63, 16-17.19; 64, 2-7"
        />
        <small>Para trocar o título do slide, clique no nome do card acima.</small>
      </label>
    )
  }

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
    const label =
      section.key === 'preces'
        ? 'Resposta das preces'
        : section.kind === 'reading'
          ? 'Texto da leitura'
          : 'Texto'
    return (
      <label className="editor-field">
        <span>{label}</span>
        <textarea
          rows={4}
          value={String(config[fieldKey])}
          onChange={(event) => onChange(fieldKey, event.target.value)}
        />
        {section.hint && <small>{section.hint}</small>}
        {section.kind === 'reading' && (
          <small>Para trocar o título do slide, clique no nome do card acima.</small>
        )}
      </label>
    )
  }

  return null
}
