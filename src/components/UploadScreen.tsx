import { useRef, useState } from 'react'
import { BrandLogo } from './BrandLogo'
import { ThemeToggle } from './ThemeToggle'
import { parseSongJson, type SongJson } from '../lib/songLibrary'

interface UploadScreenProps {
  onAdd: (song: SongJson) => void
  onBack: () => void
  onOpenRecent: () => void
  onOpenLibrary: () => void
}

export function UploadScreen({ onAdd, onBack, onOpenRecent, onOpenLibrary }: UploadScreenProps) {
  const [raw, setRaw] = useState('')
  const [fileName, setFileName] = useState('')
  const [dragging, setDragging] = useState(false)
  const [added, setAdded] = useState(false)
  const [parsed, setParsed] = useState<SongJson | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const updateRaw = (value: string) => {
    setRaw(value)
    setAdded(false)

    if (!value.trim()) {
      setParsed(null)
      setError(null)
      return
    }

    try {
      setParsed(parseSongJson(JSON.parse(value)))
      setError(null)
    } catch (cause) {
      setParsed(null)
      setError(cause instanceof Error ? cause.message : 'JSON inválido.')
    }
  }

  const readFile = async (file: File) => {
    setFileName(file.name)
    updateRaw(await file.text())
  }

  const addSong = () => {
    if (!parsed) return
    onAdd(parsed)
    setAdded(true)
    setRaw('')
    setFileName('')
    setParsed(null)
    setError(null)
  }

  return (
    <div className="upload-screen">
      <header className="app-header">
        <div className="brand">
          <BrandLogo onClick={onOpenRecent} />
          <h1>Slide Generator</h1>
        </div>
        <div className="header-actions">
          <button type="button" className="header-nav-link" onClick={onOpenLibrary}>
            Biblioteca
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="upload-content">
        <div className="upload-intro upload-intro-row">
          <h2>Adicione uma música ao sistema</h2>
          <button type="button" className="toolbar-button" onClick={onBack}>
            Voltar
          </button>
        </div>

        <div className="upload-grid">
          <section className="upload-card">
            <h3>Arquivo JSON</h3>

            <div
              className={`drop-zone ${dragging ? 'is-dragging' : ''}`}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                const file = event.dataTransfer.files[0]
                if (file) void readFile(file)
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void readFile(file)
                }}
              />
              <button type="button" onClick={() => fileRef.current?.click()}>
                Escolher arquivo
              </button>
              <p>{fileName || 'Ou arraste o arquivo aqui'}</p>
            </div>

            <label className="editor-field">
              <span>Ou cole o JSON</span>
              <textarea
                className="upload-json-input"
                rows={12}
                spellCheck={false}
                value={raw}
                placeholder={`{\n    "titulo": "Titulo da música",\n    "slides": [\n        { "linhas": ["Linha um", "Linha dois"], "refrao": false }\n    ]\n}`}
                onChange={(event) => {
                  setFileName('')
                  updateRaw(event.target.value)
                }}
              />
            </label>

            {error && <p className="upload-error">{error}</p>}
            {added && (
              <p className="upload-success">Música adicionada. Selecione-a em qualquer campo de música.</p>
            )}

            <div className="upload-actions">
              <button type="button" className="generate-button" disabled={!parsed} onClick={addSong}>
                Adicionar à biblioteca
              </button>
            </div>
          </section>

          <section className="upload-card upload-preview">
            <h3>Prévia</h3>
            {parsed ? (
              <>
                <p className="upload-preview-title">{parsed.titulo}</p>
                <p className="upload-preview-count">{parsed.slides.length} slides</p>
                <div className="upload-slide-list">
                  {parsed.slides.map((slide, index) => (
                    <div key={index} className="upload-slide">
                      <span className="upload-slide-number">{index + 1}</span>
                      <div>
                        {slide.refrao && <span className="upload-refrao-badge">Refrão</span>}
                        {slide.linhas.map((line, lineIndex) => (
                          <p key={lineIndex}>{line}</p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="editor-note">Envie ou cole um JSON válido para ver a prévia.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
