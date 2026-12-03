import { useEffect, useMemo, useRef, useState } from 'react'
import { findSongById, type SongOption } from '../lib/songLibrary'

interface SearchableSongSelectProps {
  value: string
  songs: SongOption[]
  onChange: (songId: string) => void
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function SearchableSongSelect({ value, songs, onChange }: SearchableSongSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selected = findSongById(songs, value)

  const options = useMemo(() => {
    const term = normalize(query.trim())
    if (!term) return songs
    return songs.filter((song) => normalize(`${song.label} ${song.category}`).includes(term))
  }, [query, songs])

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [open])

  return (
    <div className="song-select" ref={containerRef}>
      <button
        type="button"
        className="song-select-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((current) => !current)}
      >
        <span className={selected ? '' : 'song-select-placeholder'}>
          {selected ? selected.label : 'Selecionar música'}
        </span>
        <span aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className="song-select-popover">
          <input
            ref={searchRef}
            className="song-select-search"
            type="text"
            value={query}
            placeholder="Pesquisar música…"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setOpen(false)
              } else if (event.key === 'Enter' && options.length > 0) {
                onChange(options[0].id)
                setOpen(false)
              }
            }}
          />

          <div className="song-select-options" role="listbox">
            {options.length === 0 ? (
              <p className="song-select-empty">Nenhuma música encontrada.</p>
            ) : (
              options.map((song) => (
                <button
                  type="button"
                  key={song.id}
                  role="option"
                  aria-selected={song.id === value}
                  className={`song-option ${song.id === value ? 'is-selected' : ''}`}
                  onClick={() => {
                    onChange(song.id)
                    setOpen(false)
                    setQuery('')
                  }}
                >
                  <span className="song-option-label">{song.label}</span>
                  <span className="song-option-category">
                    {song.uploaded ? 'Enviada' : song.category}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
