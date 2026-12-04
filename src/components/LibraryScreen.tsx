import { useMemo, useRef, useState } from 'react'
import { BrandLogo } from './BrandLogo'
import { ThemeToggle } from './ThemeToggle'
import { SONG_CATEGORIES, normalizeText, type SongOption } from '../lib/songLibrary'

interface LibraryScreenProps {
  songs: SongOption[]
  onBack: () => void
  onOpenUpload: () => void
  onOpenRecent: () => void
  onExportLibrary: () => void
  onImportLibrary: (file: File) => void
  importing?: boolean
}

export function LibraryScreen({
  songs,
  onBack,
  onOpenUpload,
  onOpenRecent,
  onExportLibrary,
  onImportLibrary,
  importing = false,
}: LibraryScreenProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [openIds, setOpenIds] = useState<string[]>([])
  const importRef = useRef<HTMLInputElement>(null)

  const uploadedCount = songs.filter((song) => song.uploaded).length

  const categories = useMemo(
    () => SONG_CATEGORIES.filter((option) => songs.some((song) => song.category === option)),
    [songs],
  )

  const filteredSongs = useMemo(() => {
    const term = normalizeText(query.trim())
    return songs.filter((song) => {
      if (category !== 'all' && song.category !== category) return false
      if (!term) return true

      const lyrics = song.song.slides.flatMap((slide) => slide.linhas).join(' ')
      return normalizeText(`${song.label} ${song.category} ${lyrics}`).includes(term)
    })
  }, [category, query, songs])

  const toggleSong = (id: string) => {
    setOpenIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  return (
    <div className="library-screen">
      <header className="app-header">
        <div className="brand">
          <BrandLogo onClick={onOpenRecent} />
          <h1>Slide Generator</h1>
        </div>

        <div className="header-actions">
          <ThemeToggle />
        </div>
      </header>

      <div className="library-content">
        <div className="library-intro library-intro-row">
          <h2>Músicas disponíveis</h2>
          <button type="button" className="toolbar-button" onClick={onBack}>
            Voltar
          </button>
        </div>

        <div className="library-toolbar">
          <input
            className="library-search"
            type="search"
            value={query}
            placeholder="Pesquisar por título, categoria ou trecho da letra…"
            onChange={(event) => setQuery(event.target.value)}
          />
          <select
            className="library-filter"
            value={category}
            aria-label="Filtrar por categoria"
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">Todas as categorias</option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <button type="button" className="toolbar-button" onClick={onExportLibrary}>
            Exportar biblioteca
          </button>
          <button
            type="button"
            className="toolbar-button"
            onClick={() => importRef.current?.click()}
            disabled={importing}
          >
            {importing ? 'Importando…' : 'Importar biblioteca'}
          </button>
          <button type="button" className="toolbar-button" onClick={onOpenUpload}>
            Enviar música
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) onImportLibrary(file)
            }}
          />
        </div>

        <div className="library-summary">
          <span>
            {filteredSongs.length} de {songs.length} músicas
          </span>
          {uploadedCount > 0 && <span>{uploadedCount} salva(s) neste navegador</span>}
        </div>

        {filteredSongs.length === 0 ? (
          <p className="library-empty">
            Nenhuma música encontrada. Ajuste a busca ou o filtro de categoria.
          </p>
        ) : (
          <div className="library-grid">
            {filteredSongs.map((song) => {
              const open = openIds.includes(song.id)
              const refrainCount = song.song.slides.filter((slide) => slide.refrao).length

              return (
                <article key={song.id} className={`library-card ${open ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="library-song-header"
                    aria-expanded={open}
                    onClick={() => toggleSong(song.id)}
                  >
                    <span className="library-song-info">
                      <span className="library-song-title">{song.label}</span>
                      <span className="library-song-meta">
                        <span className={`library-song-tag ${song.uploaded ? 'is-uploaded' : ''}`}>
                          {song.uploaded ? 'Personalizada · enviada' : song.category}
                        </span>
                        <span>{song.song.slides.length} slides</span>
                        {refrainCount > 0 && (
                          <span>
                            {refrainCount} {refrainCount === 1 ? 'refrão' : 'refrões'}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="library-song-chevron" aria-hidden="true">
                      {open ? '−' : '+'}
                    </span>
                  </button>

                  {open && (
                    <div className="library-song-body">
                      {song.song.slides.map((slide, index) => (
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
                  )}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
