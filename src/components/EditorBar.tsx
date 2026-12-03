import { SectionFields } from './SectionFields'
import type { MassSection, PresentationConfig } from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

interface EditorBarProps {
  config: PresentationConfig
  section: MassSection | null
  songs: SongOption[]
  onChange: (key: keyof PresentationConfig, value: string) => void
  onOpenForm: () => void
  onOpenUpload: () => void
}

export function EditorBar({
  config,
  section,
  songs,
  onChange,
  onOpenForm,
  onOpenUpload,
}: EditorBarProps) {
  return (
    <aside className="editor-bar">
      <div className="editor-header">
        <div>
          <h2>Editar slide</h2>
          <p>{section?.label ?? 'Sem campos'}</p>
        </div>
      </div>

      <div className="editor-current">
        {section ? (
          <SectionFields section={section} config={config} songs={songs} onChange={onChange} />
        ) : (
          <p className="editor-note">Este slide não possui campos editáveis.</p>
        )}
      </div>

      <div className="editor-footer">
        <button type="button" onClick={onOpenForm}>
          Abrir formulário completo
        </button>
        <button type="button" onClick={onOpenUpload}>
          Enviar música (JSON)
        </button>
      </div>
    </aside>
  )
}
