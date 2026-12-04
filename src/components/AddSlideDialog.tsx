import { useEffect, useRef, useState } from 'react'
import { SearchableSongSelect } from './SearchableSongSelect'
import { EXTRA_SECTION_LABELS, type ExtraSectionKind } from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

interface AddSlideDialogProps {
  songs: SongOption[]
  onAdd: (kind: ExtraSectionKind, songId?: string) => void
  onClose: () => void
}

const SLIDE_TYPES: Array<{ kind: ExtraSectionKind; description: string }> = [
  {
    kind: 'cover',
    description: 'Adicione uma capa com título personalizado.',
  },
  {
    kind: 'song',
    description: 'Escolha uma música da biblioteca para inserir neste ponto.',
  },
  {
    kind: 'psalm',
    description: 'Adicione um salmo responsorial com número e refrão.',
  },
  {
    kind: 'reading',
    description: 'Adicione uma leitura com o texto que será exibido.',
  },
  {
    kind: 'break',
    description: 'Adicione um slide de transição entre as partes.',
  },
]

export function AddSlideDialog({ songs, onAdd, onClose }: AddSlideDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const [kind, setKind] = useState<ExtraSectionKind | null>(null)
  const [songId, setSongId] = useState('')

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    dialogRef.current?.focus()
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="add-slide-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="add-slide-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-slide-title"
        tabIndex={-1}
      >
        <div className="add-slide-header">
          <div>
            <h2 id="add-slide-title">
              {kind === null ? 'Adicionar slide' : `Adicionar ${EXTRA_SECTION_LABELS[kind].toLowerCase()}`}
            </h2>
            <p>
              {kind === null
                ? 'Escolha o tipo de slide que será inserido neste ponto.'
                : 'Preencha as informações e confirme para adicionar.'}
            </p>
          </div>
          <button
            type="button"
            className="add-slide-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            ×
          </button>
        </div>

        {kind === null ? (
          <div className="add-slide-types">
            {SLIDE_TYPES.map((type) => (
              <button
                key={type.kind}
                type="button"
                className="add-slide-type"
                onClick={() => {
                  if (type.kind === 'song') {
                    setKind('song')
                    return
                  }
                  onAdd(type.kind)
                }}
              >
                <span className="add-slide-type-name">{EXTRA_SECTION_LABELS[type.kind]}</span>
                <span className="add-slide-type-description">{type.description}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="add-slide-form">
            <label className="editor-field">
              <span>Música</span>
              <SearchableSongSelect value={songId} songs={songs} onChange={setSongId} />
            </label>
            <div className="add-slide-form-actions">
              <button
                type="button"
                className="add-slide-back"
                onClick={() => {
                  setKind(null)
                  setSongId('')
                }}
              >
                ← Voltar
              </button>
              <button
                type="button"
                className="add-slide-confirm"
                disabled={!songId}
                onClick={() => onAdd('song', songId)}
              >
                Adicionar música
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
