import { useRef } from 'react'
import { BrandLogo } from './BrandLogo'
import { SlideCanvas } from './SlideCanvas'
import { ThemeToggle } from './ThemeToggle'
import { deckSlideModel } from '../lib/deckLayout'
import type { RecentPresentation } from '../lib/presentationFile'
import type { PresentationModel } from '../types/slide'

interface RecentScreenProps {
  items: RecentPresentation[]
  presentation: PresentationModel
  onNew: () => void
  onOpen: (item: RecentPresentation) => void
  onDelete: (id: string) => void
  onImport: (file: File) => void
  onOpenLibrary: () => void
  importing?: boolean
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function RecentScreen({
  items,
  presentation,
  onNew,
  onOpen,
  onDelete,
  onImport,
  onOpenLibrary,
  importing = false,
}: RecentScreenProps) {
  const importRef = useRef<HTMLInputElement>(null)

  return (
    <div className="library-screen">
      <header className="app-header">
        <div className="brand">
          <BrandLogo />
          <h1>Slide Generator</h1>
        </div>

        <div className="header-actions">
          <button type="button" className="header-nav-link" onClick={onOpenLibrary}>
            Biblioteca
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="library-content">
        <div className="library-intro recent-header">
          <h2>Apresentações recentes</h2>
          <div className="recent-header-actions">
            <button type="button" className="recent-new-button" onClick={onNew}>
              <svg
                className="recent-button-icon"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Nova apresentação
            </button>
            <button
              type="button"
              className="recent-import-button"
              onClick={() => importRef.current?.click()}
              disabled={importing}
            >
              <svg
                className="recent-button-icon"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3v12" />
                <path d="m7 10 5 5 5-5" />
                <path d="M5 21h14" />
              </svg>
              {importing ? 'Importando…' : 'Importar apresentação'}
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) onImport(file)
              }}
            />
          </div>
        </div>

        <div className="recent-gallery">
          {items.length === 0 && (
            <div className="recent-empty" role="status">
              <svg
                className="recent-empty-icon"
                viewBox="0 0 64 64"
                width="76"
                height="76"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="8" y="9" width="48" height="32" rx="4" />
                <path d="M25 54h14M32 41v13" />
                <path d="M19 20h26M19 27h16" />
              </svg>
              <p>Nenhuma apresentação ainda</p>
            </div>
          )}

          {items.map((item) => {
            const cover =
              item.slides.length > 0 ? deckSlideModel(presentation, item.slides[0]) : null

            return (
              <article key={item.id} className="recent-tile">
                <button
                  type="button"
                  className="recent-tile-open"
                  onClick={() => onOpen(item)}
                  aria-label={`Abrir ${item.title}`}
                >
                  <div className="recent-tile-cover">
                    {cover ? (
                      <SlideCanvas slide={cover} slideWidthEmu={presentation.widthEmu} />
                    ) : (
                      <span className="recent-tile-no-cover">Sem capa</span>
                    )}
                  </div>
                  <div className="recent-tile-info">
                    <span className="recent-tile-title">{item.title}</span>
                    <span className="recent-tile-meta">
                      {item.slides.length} slides · atualizada em {formatDate(item.exportedAt)}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  className="recent-tile-delete"
                  onClick={() => onDelete(item.id)}
                  aria-label={`Remover ${item.title}`}
                  title="Remover apresentação"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="15"
                    height="15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v5M14 11v5" />
                  </svg>
                </button>
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}
