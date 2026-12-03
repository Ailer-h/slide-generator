import { useCallback, useEffect, useMemo, useState } from 'react'
import { EditorBar } from './components/EditorBar'
import { FormScreen } from './components/FormScreen'
import { SlideCanvas } from './components/SlideCanvas'
import { ThemeToggle } from './components/ThemeToggle'
import { UploadScreen } from './components/UploadScreen'
import {
  applyOverrides,
  DEFAULT_CONFIG,
  generateDeck,
  MASS_SECTIONS,
  type PresentationConfig,
} from './lib/massOrder'
import { loadPresentation } from './lib/pptx'
import {
  createUploadedSong,
  loadBuiltinSongs,
  type SongJson,
  type SongOption,
} from './lib/songLibrary'
import type { PresentationModel } from './types/slide'
import './App.css'

type Screen = 'form' | 'viewer' | 'upload'

function App() {
  const [presentation, setPresentation] = useState<PresentationModel | null>(null)
  const [builtinSongs, setBuiltinSongs] = useState<SongOption[]>([])
  const [uploadedSongs, setUploadedSongs] = useState<SongOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [config, setConfig] = useState<PresentationConfig>(DEFAULT_CONFIG)
  const [screen, setScreen] = useState<Screen>('form')
  const [returnScreen, setReturnScreen] = useState<Screen>('form')
  const [generatedOnce, setGeneratedOnce] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([loadPresentation(), loadBuiltinSongs()])
      .then(([data, songs]) => {
        if (active) {
          setPresentation(data)
          setBuiltinSongs(songs)
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Falha ao carregar o template ou as músicas.')
        }
      })
    return () => {
      active = false
    }
  }, [])

  const songs = useMemo(() => [...builtinSongs, ...uploadedSongs], [builtinSongs, uploadedSongs])

  const deck = useMemo(
    () => (presentation && songs.length > 0 ? generateDeck(config, presentation, songs) : []),
    [config, presentation, songs],
  )

  const goTo = useCallback(
    (index: number) => {
      setSelectedIndex(Math.min(Math.max(index, 0), deck.length - 1))
    },
    [deck.length],
  )

  useEffect(() => {
    if (screen !== 'viewer') return

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return

      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault()
        goTo(selectedIndex + 1)
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        goTo(selectedIndex - 1)
      } else if (event.key === 'Home') {
        goTo(0)
      } else if (event.key === 'End') {
        goTo(deck.length - 1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [deck.length, goTo, screen, selectedIndex])

  useEffect(() => {
    if (screen !== 'viewer') return
    const activeThumb = document.querySelector(`[data-slide-index="${selectedIndex}"]`)
    activeThumb?.scrollIntoView({ block: 'nearest' })
  }, [screen, selectedIndex])

  const updateConfig = useCallback(
    (key: keyof PresentationConfig, value: string) => {
      const next = { ...config, [key]: value } as PresentationConfig
      if (presentation) {
        const maxIndex = Math.max(0, generateDeck(next, presentation, songs).length - 1)
        setSelectedIndex((index) => Math.min(index, maxIndex))
      }
      setConfig(next)
    },
    [config, presentation, songs],
  )

  const generate = useCallback(() => {
    setSelectedIndex(0)
    setGeneratedOnce(true)
    setScreen('viewer')
  }, [])

  const openForm = useCallback(() => setScreen('form'), [])

  const openUpload = useCallback(() => {
    setReturnScreen(screen)
    setScreen('upload')
  }, [screen])

  const closeUpload = useCallback(() => setScreen(returnScreen), [returnScreen])

  const addSong = useCallback((song: SongJson) => {
    setUploadedSongs((previous) => [...previous, createUploadedSong(song)])
  }, [])

  const currentGenerated = deck[selectedIndex] ?? null

  const currentSlide = useMemo(() => {
    if (!presentation || !currentGenerated) return null
    const source = presentation.slides[currentGenerated.sourceSlideIndex]
    return source ? applyOverrides(source, currentGenerated.overrides) : null
  }, [currentGenerated, presentation])

  const currentSection = useMemo(
    () => MASS_SECTIONS.find((section) => section.key === currentGenerated?.sectionKey) ?? null,
    [currentGenerated?.sectionKey],
  )

  if (error) {
    return (
      <div className="status-screen">
        <h1>Não foi possível abrir o template</h1>
        <p>{error}</p>
      </div>
    )
  }

  if (!presentation || builtinSongs.length === 0) {
    return (
      <div className="status-screen">
        <div className="loading-spinner" />
        <p>Carregando apresentação…</p>
      </div>
    )
  }

  if (screen === 'upload') {
    return <UploadScreen onAdd={addSong} onBack={closeUpload} />
  }

  if (screen === 'form') {
    return (
      <FormScreen
        config={config}
        songs={songs}
        slideCount={deck.length}
        onChange={updateConfig}
        onGenerate={generate}
        onOpenUpload={openUpload}
        onBack={generatedOnce ? () => setScreen('viewer') : undefined}
      />
    )
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark">SG</span>
          <div>
            <h1>Slide Generator</h1>
            <p>Apresentação gerada do template</p>
          </div>
        </div>

        <div className="header-info">
          <span className="template-badge">Template fixo</span>
          <span className="slide-count-badge">{deck.length} slides gerados</span>
        </div>

        <div className="header-actions">
          <button type="button" onClick={openForm}>
            Editar formulário
          </button>
          <button type="button" disabled title="Disponível na próxima etapa">
            Exportar
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="workspace">
        <aside className="slide-sidebar">
          <div className="sidebar-heading">
            <span>Slides</span>
            <span className="sidebar-hint">Use ↑ ↓ para navegar</span>
          </div>
          <div className="slide-list">
            {deck.map((item, index) => {
              const source = presentation.slides[item.sourceSlideIndex]
              const slide = source ? applyOverrides(source, item.overrides) : null
              return (
                <button
                  type="button"
                  key={item.id}
                  data-slide-index={index}
                  className={`slide-thumb ${index === selectedIndex ? 'is-active' : ''}`}
                  onClick={() => setSelectedIndex(index)}
                  aria-label={`Slide ${index + 1}: ${item.sectionLabel}`}
                  aria-current={index === selectedIndex ? 'true' : undefined}
                >
                  <span className="thumb-number">{index + 1}</span>
                  {slide && <SlideCanvas slide={slide} slideWidthEmu={presentation.widthEmu} />}
                  <span className="thumb-title">{item.sectionLabel}</span>
                </button>
              )
            })}
          </div>
        </aside>

        <main className="viewer">
          <div className="viewer-toolbar">
            <div>
              <span className="viewer-label">
                Slide {selectedIndex + 1} de {deck.length}
              </span>
              <h2>{currentGenerated?.sectionLabel ?? 'Apresentação'}</h2>
            </div>
            <div className="viewer-layout-info">{currentSlide?.title}</div>
          </div>

          <div className="viewer-stage">
            <button
              type="button"
              className="nav-button nav-previous"
              onClick={() => goTo(selectedIndex - 1)}
              disabled={selectedIndex === 0}
              aria-label="Slide anterior"
            >
              ‹
            </button>

            <div className="viewer-slide">
              {currentSlide && (
                <SlideCanvas slide={currentSlide} slideWidthEmu={presentation.widthEmu} />
              )}
            </div>

            <button
              type="button"
              className="nav-button nav-next"
              onClick={() => goTo(selectedIndex + 1)}
              disabled={selectedIndex === deck.length - 1}
              aria-label="Próximo slide"
            >
              ›
            </button>
          </div>

          <div className="viewer-footer">
            <span>Template: Slide 29_11.pptx</span>
            <span>Os campos do slide atual aparecem à direita.</span>
          </div>
        </main>

        <EditorBar
          config={config}
          section={currentSection}
          songs={songs}
          onChange={updateConfig}
          onOpenForm={openForm}
          onOpenUpload={openUpload}
        />
      </div>
    </div>
  )
}

export default App
