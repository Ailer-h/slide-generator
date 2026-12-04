import type { CustomSlideData } from '../lib/deckLayout'
import { SectionFields } from './SectionFields'
import type { MassSection, PresentationConfig } from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

interface EditorBarProps {
  config: PresentationConfig
  section: MassSection | null
  customSlide: CustomSlideData | null
  songs: SongOption[]
  onChange: (key: keyof PresentationConfig, value: string) => void
  onOpenForm: () => void
  onOpenUpload: () => void
  onOpenLibrary: () => void
}

function CustomSummary({ customSlide }: { customSlide: CustomSlideData }) {
  if (customSlide.kind === 'blank') {
    return <p className="editor-note">Slide sem texto. Use-o como transição ou pausa.</p>
  }

  return (
    <dl className="editor-summary">
      <div>
        <dt>Título</dt>
        <dd>{customSlide.title || '—'}</dd>
      </div>
      <div>
        <dt>Texto</dt>
        <dd>{customSlide.lines.join('\n') || '—'}</dd>
      </div>
    </dl>
  )
}

export function EditorBar({
  config,
  section,
  customSlide,
  songs,
  onChange,
  onOpenForm,
  onOpenUpload,
  onOpenLibrary,
}: EditorBarProps) {
  const subtitle = customSlide
    ? customSlide.kind === 'blank'
      ? 'Slide em branco'
      : 'Slide de texto'
    : (section?.label ?? 'Sem campos')

  return (
    <aside className="editor-bar">
      <div className="editor-header">
        <div>
          <h2>Campos do slide</h2>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="editor-current">
        {customSlide ? (
          <CustomSummary customSlide={customSlide} />
        ) : (
          <SectionFields section={section} config={config} songs={songs} onChange={onChange} />
        )}
      </div>

      <div className="editor-footer">
        <p className="editor-hint">
          Edite os campos aqui mesmo. A ordem das partes da missa é alterada no formulário.
        </p>
        <button type="button" onClick={onOpenForm}>
          Mudar ordem no formulário
        </button>
        <button type="button" onClick={onOpenLibrary}>
          Ver biblioteca de músicas
        </button>
        <button type="button" onClick={onOpenUpload}>
          Enviar música (JSON)
        </button>
      </div>
    </aside>
  )
}
