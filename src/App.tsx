import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrandLogo } from './components/BrandLogo'
import { EditableTitle } from './components/EditableTitle'
import { EditorBar } from './components/EditorBar'
import { FormScreen } from './components/FormScreen'
import { LibraryScreen } from './components/LibraryScreen'
import { SlideCanvas } from './components/SlideCanvas'
import { ThemeToggle } from './components/ThemeToggle'
import { UploadScreen } from './components/UploadScreen'
import {
  buildDeck,
  deckSlideModel,
  editsFromDeck,
  type DeckEdits,
  type DeckSlide,
} from './lib/deckLayout'
import { downloadBlob, downloadJson, safeFileName } from './lib/download'
import {
  DEFAULT_CONFIG,
  EXTRA_SECTION_LABELS,
  generateDeck,
  generateExtraSectionSlides,
  MASS_SECTIONS,
  type ExtraSection,
  type ExtraSectionKind,
  type PresentationConfig,
} from './lib/massOrder'
import { loadPresentation } from './lib/pptx'
import {
  createPresentationFile,
  parsePresentationFile,
  type RecentPresentation,
} from './lib/presentationFile'
import { exportPresentationPdf, exportPresentationPptx } from './lib/exportPresentation'
import {
  deleteRecentPresentation,
  loadRecentPresentations,
  saveRecentPresentation,
} from './lib/recentPresentations'
import {
  createSongLibraryExport,
  createUploadedSong,
  findSongById,
  loadBuiltinSongs,
  loadUploadedSongs,
  parseSongLibraryImport,
  saveUploadedSongs,
  type SongJson,
  type SongOption,
} from './lib/songLibrary'
import { RecentScreen } from './components/RecentScreen'
import type { PresentationModel } from './types/slide'
import './App.css'

type Screen = 'form' | 'viewer' | 'upload' | 'library' | 'recent'

const DEFAULT_SECTION_ORDER = MASS_SECTIONS.map((section) => section.key)

function orderBySections(deck: DeckSlide[], sectionOrder: string[]): string[] {
  const bySection = new Map<string, DeckSlide[]>()
  deck.forEach((slide) => {
    const list = bySection.get(slide.sectionKey) ?? []
    list.push(slide)
    bySection.set(slide.sectionKey, list)
  })

  const ordered: string[] = []
  const seen = new Set<string>()

  sectionOrder.forEach((key) => {
    ;(bySection.get(key) ?? []).forEach((slide) => {
      ordered.push(slide.id)
      seen.add(slide.id)
    })
  })

  deck.forEach((slide) => {
    if (seen.has(slide.id)) return
    ordered.push(slide.id)
    seen.add(slide.id)
  })

  return ordered
}

function App() {
  const [presentation, setPresentation] = useState<PresentationModel | null>(null)
  const [builtinSongs, setBuiltinSongs] = useState<SongOption[]>([])
  const [uploadedSongs, setUploadedSongs] = useState<SongOption[]>(() => loadUploadedSongs())
  const [error, setError] = useState<string | null>(null)
  const [config, setConfig] = useState<PresentationConfig>(DEFAULT_CONFIG)
  const [screen, setScreen] = useState<Screen>('recent')
  const [libraryReturnScreen, setLibraryReturnScreen] = useState<Screen>('form')
  const [uploadReturnScreen, setUploadReturnScreen] = useState<Screen>('form')
  const [generatedOnce, setGeneratedOnce] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [edits, setEdits] = useState<DeckEdits | null>(null)
  const [recentPresentations, setRecentPresentations] = useState<RecentPresentation[]>(() =>
    loadRecentPresentations(),
  )
  const [activeRecentId, setActiveRecentId] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState<'pptx' | 'pdf' | null>(null)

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

  useEffect(() => {
    saveUploadedSongs(uploadedSongs)
  }, [uploadedSongs])

  const generatedDeck = useMemo(() => {
    if (!presentation || songs.length === 0) return []
    const base = generateDeck(config, presentation, songs, edits?.sectionLabels)
    const extraSlides = (edits?.extraSections ?? []).flatMap((section) =>
      generateExtraSectionSlides(section, presentation, songs),
    )
    return [...base, ...extraSlides]
  }, [config, edits?.extraSections, edits?.sectionLabels, presentation, songs])

  const deck = useMemo(() => buildDeck(generatedDeck, edits), [edits, generatedDeck])
  const sectionOrder = edits?.sectionOrder ?? DEFAULT_SECTION_ORDER

  const goTo = useCallback(
    (index: number) => {
      if (deck.length === 0) return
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
        const base = generateDeck(next, presentation, songs, edits?.sectionLabels)
        const extraSlides = (edits?.extraSections ?? []).flatMap((section) =>
          generateExtraSectionSlides(section, presentation, songs),
        )
        const maxIndex = Math.max(0, buildDeck([...base, ...extraSlides], edits).length - 1)
        setSelectedIndex((index) => Math.min(index, maxIndex))
      }
      setConfig(next)
    },
    [config, edits, presentation, songs],
  )

  const openForm = useCallback(() => setScreen('form'), [])

  const openUpload = useCallback(() => {
    setUploadReturnScreen(screen)
    setScreen('upload')
  }, [screen])

  const closeUpload = useCallback(() => setScreen(uploadReturnScreen), [uploadReturnScreen])

  const openLibrary = useCallback(() => {
    setLibraryReturnScreen(screen)
    setScreen('library')
  }, [screen])

  const closeLibrary = useCallback(() => setScreen(libraryReturnScreen), [libraryReturnScreen])

  const openRecent = useCallback(() => setScreen('recent'), [])

  const addSong = useCallback((song: SongJson) => {
    setUploadedSongs((previous) => [...previous, createUploadedSong(song)])
  }, [])

  const importSongs = useCallback((songsToAdd: SongJson[]) => {
    setUploadedSongs((previous) => [
      ...previous,
      ...songsToAdd.map((song) => createUploadedSong(song)),
    ])
  }, [])

  const importSongsFromFile = useCallback(
    async (file: File) => {
      try {
        const songsToAdd = parseSongLibraryImport(JSON.parse(await file.text()))
        importSongs(songsToAdd)
        window.alert(`${songsToAdd.length} música(s) importada(s) para a biblioteca.`)
      } catch (cause) {
        window.alert(cause instanceof Error ? cause.message : 'Falha ao importar biblioteca.')
      }
    },
    [importSongs],
  )

  const exportSongLibrary = useCallback(() => {
    downloadJson(createSongLibraryExport(songs), `biblioteca-musicas-${safeFileName(new Date().toISOString().slice(0, 10))}.json`)
  }, [songs])

  const createCurrentPresentationFile = useCallback(
    () => createPresentationFile(deck, config, edits),
    [config, deck, edits],
  )

  const rememberCurrentPresentation = useCallback(
    (mode: 'new' | 'update') => {
      const file = createCurrentPresentationFile()
      const item = saveRecentPresentation(file, mode === 'update' ? activeRecentId : null)
      setActiveRecentId(item.id)
      setRecentPresentations(loadRecentPresentations())
      return file
    },
    [activeRecentId, createCurrentPresentationFile],
  )

  const generate = useCallback(() => {
    // Se a apresentação já foi aberta ou gerada antes, "Gerar slides" atualiza
    // o mesmo slot em vez de criar uma nova entrada nos recentes.
    rememberCurrentPresentation(activeRecentId ? 'update' : 'new')
    setSelectedIndex(0)
    setGeneratedOnce(true)
    setScreen('viewer')
  }, [activeRecentId, rememberCurrentPresentation])

  const exportPresentationJson = useCallback(() => {
    const file = rememberCurrentPresentation('update')
    downloadJson(file, `${safeFileName(file.title)}.json`)
  }, [rememberCurrentPresentation])

  const exportPresentationAsPptx = useCallback(async () => {
    if (!presentation) return
    try {
      setExporting('pptx')
      const file = rememberCurrentPresentation('update')
      const blob = await exportPresentationPptx(presentation, deck)
      downloadBlob(blob, `${safeFileName(file.title)}.pptx`)
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Falha ao exportar PPTX.')
    } finally {
      setExporting(null)
    }
  }, [deck, presentation, rememberCurrentPresentation])

  const exportPresentationAsPdf = useCallback(async () => {
    if (!presentation) return
    try {
      setExporting('pdf')
      const file = rememberCurrentPresentation('update')
      const blob = await exportPresentationPdf(presentation, deck)
      downloadBlob(blob, `${safeFileName(file.title)}.pdf`)
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Falha ao exportar PDF.')
    } finally {
      setExporting(null)
    }
  }, [deck, presentation, rememberCurrentPresentation])

  const importPresentationFile = useCallback(async (file: File) => {
    try {
      setImporting(true)
      const parsed = parsePresentationFile(JSON.parse(await file.text()))
      setConfig(parsed.config)
      setEdits(parsed.edits)
      setSelectedIndex(0)
      setGeneratedOnce(true)
      setScreen('viewer')
      const item = saveRecentPresentation(parsed)
      setActiveRecentId(item.id)
      setRecentPresentations(loadRecentPresentations())
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Falha ao importar apresentação.')
    } finally {
      setImporting(false)
    }
  }, [])

  const openRecentPresentation = useCallback((item: RecentPresentation) => {
    setConfig(item.config)
    setEdits(item.edits)
    setSelectedIndex(0)
    setGeneratedOnce(true)
    setActiveRecentId(item.id)
    setScreen('viewer')
  }, [])

  const removeRecentPresentation = useCallback(
    (id: string) => {
      if (activeRecentId === id) setActiveRecentId(null)
      setRecentPresentations(deleteRecentPresentation(id))
    },
    [activeRecentId],
  )

  const startNewPresentation = useCallback(() => {
    setConfig(DEFAULT_CONFIG)
    setEdits(null)
    setSelectedIndex(0)
    setGeneratedOnce(false)
    setActiveRecentId(null)
    setScreen('form')
  }, [])

  const removeSection = useCallback(
    (sectionKey: string) => {
      const removedCount = deck.filter((slide) => slide.sectionKey === sectionKey).length
      if (removedCount === 0) return

      setEdits((previous) => {
        const current = previous ?? editsFromDeck(deck)
        if (current.removedSections.includes(sectionKey)) return current
        return { ...current, removedSections: [...current.removedSections, sectionKey] }
      })

      setSelectedIndex((index) => {
        const removedBefore = deck
          .slice(0, index)
          .filter((slide) => slide.sectionKey === sectionKey).length
        const remaining = deck.length - removedCount
        return Math.min(index - removedBefore, Math.max(0, remaining - 1))
      })
    },
    [deck],
  )

  const restoreSection = useCallback(
    (sectionKey: string) => {
      setEdits((previous) => {
        if (!previous) return previous
        if (!previous.removedSections.includes(sectionKey)) return previous
        return {
          ...previous,
          removedSections: previous.removedSections.filter((key) => key !== sectionKey),
        }
      })
    },
    [],
  )

  const rebuildEdits = useCallback(
    (next: DeckEdits): DeckEdits => {
      if (!presentation) return next
      const base = generateDeck(config, presentation, songs, next.sectionLabels)
      const extraSlides = next.extraSections.flatMap((section) =>
        generateExtraSectionSlides(section, presentation, songs),
      )
      const nextDeck = buildDeck([...base, ...extraSlides], next)
      return { ...next, order: orderBySections(nextDeck, next.sectionOrder) }
    },
    [config, presentation, songs],
  )

  const addExtraSection = useCallback(
    (kind: ExtraSectionKind, beforeKey: string | null, songId?: string) => {
      if (!presentation) return
      const current = edits ?? editsFromDeck(deck)
      const song = kind === 'song' ? findSongById(songs, songId ?? '') : null
      const extra: ExtraSection = {
        key: `extra-section-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind,
        label: song?.label ?? EXTRA_SECTION_LABELS[kind],
        ...(songId ? { songId } : {}),
        ...(kind === 'cover' ? { text: config.coverTitle } : {}),
      }

      const sectionOrder = [...current.sectionOrder]
      const insertAt = beforeKey ? sectionOrder.indexOf(beforeKey) : -1
      if (insertAt === -1) {
        sectionOrder.push(extra.key)
      } else {
        sectionOrder.splice(insertAt, 0, extra.key)
      }

      setEdits(
        rebuildEdits({
          ...current,
          extraSections: [...current.extraSections, extra],
          sectionOrder,
        }),
      )
    },
    [config.coverTitle, deck, edits, presentation, rebuildEdits, songs],
  )

  const updateExtraSection = useCallback(
    (sectionKey: string, patch: Partial<ExtraSection>) => {
      const current = edits ?? editsFromDeck(deck)
      const extraSections = current.extraSections.map((section) =>
        section.key === sectionKey ? { ...section, ...patch } : section,
      )
      setEdits(rebuildEdits({ ...current, extraSections }))
    },
    [deck, edits, rebuildEdits],
  )

  const removeExtraSection = useCallback(
    (sectionKey: string) => {
      const current = edits ?? editsFromDeck(deck)
      setEdits(
        rebuildEdits({
          ...current,
          extraSections: current.extraSections.filter((section) => section.key !== sectionKey),
          sectionOrder: current.sectionOrder.filter((key) => key !== sectionKey),
        }),
      )
    },
    [deck, edits, rebuildEdits],
  )

  const renameSection = useCallback(
    (sectionKey: string, label: string) => {
      const value = label.trim()
      if (!value) return
      const current = edits ?? editsFromDeck(deck)
      const isExtra = current.extraSections.some((section) => section.key === sectionKey)

      setEdits(
        rebuildEdits(
          isExtra
            ? {
                ...current,
                extraSections: current.extraSections.map((section) =>
                  section.key === sectionKey ? { ...section, label: value } : section,
                ),
              }
            : {
                ...current,
                sectionLabels: { ...current.sectionLabels, [sectionKey]: value },
              },
        ),
      )
    },
    [deck, edits, rebuildEdits],
  )

  const currentGenerated = deck[selectedIndex] ?? null

  const currentSlide = useMemo(() => {
    if (!presentation || !currentGenerated) return null
    return deckSlideModel(presentation, currentGenerated)
  }, [currentGenerated, presentation])

  const currentSection = useMemo(
    () => MASS_SECTIONS.find((section) => section.key === currentGenerated?.sectionKey) ?? null,
    [currentGenerated?.sectionKey],
  )

  const applySectionOrder = useCallback(
    (nextSectionOrder: string[]) => {
      const nextOrder = orderBySections(deck, nextSectionOrder)
      const activeId = deck[selectedIndex]?.id

      setEdits((previous) => {
        const current = previous ?? editsFromDeck(deck)
        return { ...current, sectionOrder: nextSectionOrder, order: nextOrder }
      })

      if (activeId) {
        const nextIndex = nextOrder.indexOf(activeId)
        if (nextIndex !== -1) setSelectedIndex(nextIndex)
      }
    },
    [deck, selectedIndex],
  )

  const moveSection = useCallback(
    (sectionKey: string, delta: number) => {
      const currentOrder = edits?.sectionOrder ?? DEFAULT_SECTION_ORDER
      const index = currentOrder.indexOf(sectionKey)
      const target = index + delta
      if (index < 0 || target < 0 || target >= currentOrder.length) return

      const next = [...currentOrder]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      applySectionOrder(next)
    },
    [applySectionOrder, edits?.sectionOrder],
  )

  const reorderSection = useCallback(
    (fromKey: string, toKey: string) => {
      const currentOrder = edits?.sectionOrder ?? DEFAULT_SECTION_ORDER
      const from = currentOrder.indexOf(fromKey)
      const to = currentOrder.indexOf(toKey)
      if (from < 0 || to < 0 || from === to) return

      const next = [...currentOrder]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      applySectionOrder(next)
    },
    [applySectionOrder, edits?.sectionOrder],
  )

  const resetDeck = () => {
    if (!edits) return
    const confirmed = window.confirm(
      'Restaurar a ordem original e reativar todas as partes removidas?',
    )
    if (!confirmed) return
    setEdits(null)
    setSelectedIndex(0)
  }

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
    return (
      <UploadScreen
        onAdd={addSong}
        onBack={closeUpload}
        onOpenRecent={openRecent}
        onOpenLibrary={openLibrary}
      />
    )
  }

  if (screen === 'library') {
    return (
      <LibraryScreen
        songs={songs}
        onBack={closeLibrary}
        onOpenUpload={openUpload}
        onOpenRecent={openRecent}
        onExportLibrary={exportSongLibrary}
        onImportLibrary={importSongsFromFile}
      />
    )
  }

  if (screen === 'recent') {
    return (
      <RecentScreen
        items={recentPresentations}
        presentation={presentation}
        onNew={startNewPresentation}
        onOpen={openRecentPresentation}
        onDelete={removeRecentPresentation}
        onImport={importPresentationFile}
        onOpenLibrary={openLibrary}
        importing={importing}
      />
    )
  }

  if (screen === 'form') {
    return (
      <FormScreen
        config={config}
        songs={songs}
        deckEdited={edits !== null}
        sectionOrder={sectionOrder}
        removedSections={edits?.removedSections ?? []}
        extraSections={edits?.extraSections ?? []}
        sectionLabels={edits?.sectionLabels ?? {}}
        slideCount={deck.length}
        onChange={updateConfig}
        onMoveSection={moveSection}
        onReorderSection={reorderSection}
        onRemoveSection={removeSection}
        onRestoreSection={restoreSection}
        onRenameSection={renameSection}
        onUpdateExtraSection={updateExtraSection}
        onRemoveExtraSection={removeExtraSection}
        onAddSection={addExtraSection}
        onResetDeck={resetDeck}
        onGenerate={generate}
        onOpenUpload={openUpload}
        onOpenLibrary={openLibrary}
        onOpenRecent={openRecent}
        onBack={generatedOnce ? () => setScreen('viewer') : undefined}
      />
    )
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <BrandLogo onClick={openRecent} />
          <EditableTitle
            value={config.coverTitle}
            onChange={(value) => updateConfig('coverTitle', value)}
          />
        </div>

        <div className="header-actions">
          <button type="button" className="header-nav-link" onClick={openLibrary}>
            Biblioteca
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="workspace">
        <aside className="slide-sidebar">
          <div className="sidebar-heading">
            <span>Slides</span>
            <span className="sidebar-hint">Clique para navegar</span>
          </div>
          <div className="slide-list">
            {deck.map((item, index) => {
              const slide = deckSlideModel(presentation, item)

              return (
                <div key={item.id} data-slide-index={index} className="slide-thumb-wrap">
                  <button
                    type="button"
                    className={`slide-thumb ${index === selectedIndex ? 'is-active' : ''}`}
                    onClick={() => setSelectedIndex(index)}
                    aria-label={`Slide ${index + 1}: ${item.sectionLabel}`}
                    aria-current={index === selectedIndex ? 'true' : undefined}
                  >
                    <span className="thumb-number">{index + 1}</span>
                    {slide && <SlideCanvas slide={slide} slideWidthEmu={presentation.widthEmu} />}
                    <span className="thumb-title">{item.sectionLabel}</span>
                  </button>
                </div>
              )
            })}
          </div>
        </aside>

        <main className="viewer">
          <div className="viewer-toolbar">
            <div>
              <span className="viewer-label">
                {deck.length === 0 ? 'Nenhum slide' : `Slide ${selectedIndex + 1} de ${deck.length}`}
              </span>
              <h2>{currentGenerated?.sectionLabel ?? 'Apresentação'}</h2>
            </div>
            <div className="viewer-toolbar-actions">
              {edits && <span className="viewer-edit-badge">Ordem personalizada</span>}
              <div className="viewer-layout-info">{currentSlide?.title}</div>
              <details className="export-menu">
                <summary>{exporting ? 'Exportando…' : 'Exportar'}</summary>
                <div className="export-menu-list">
                  <button
                    type="button"
                    onClick={exportPresentationAsPptx}
                    disabled={exporting !== null}
                  >
                    PPTX editável
                  </button>
                  <button
                    type="button"
                    onClick={exportPresentationAsPdf}
                    disabled={exporting !== null}
                  >
                    PDF
                  </button>
                  <button type="button" onClick={exportPresentationJson}>
                    JSON com a ordem
                  </button>
                </div>
              </details>
            </div>
          </div>

          <div className="viewer-stage">
            <button
              type="button"
              className="nav-button nav-previous"
              onClick={() => goTo(selectedIndex - 1)}
              disabled={selectedIndex === 0}
              aria-label="Slide anterior"
            >
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 5 7 12l8 7" />
              </svg>
            </button>

            <div className="viewer-slide">
              {currentSlide ? (
                <SlideCanvas slide={currentSlide} slideWidthEmu={presentation.widthEmu} />
              ) : (
                <div className="viewer-empty">
                  <p>Nenhum slide nesta apresentação.</p>
                  <span>Volte ao formulário para ajustar a celebração.</span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="nav-button nav-next"
              onClick={() => goTo(selectedIndex + 1)}
              disabled={deck.length === 0 || selectedIndex >= deck.length - 1}
              aria-label="Próximo slide"
            >
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 5l8 7-8 7" />
              </svg>
            </button>
          </div>

          <div className="viewer-footer">
            <span>Template: Slide 29_11.pptx</span>
          </div>
        </main>

        <EditorBar
          config={config}
          section={currentSection}
          customSlide={currentGenerated?.custom ?? null}
          songs={songs}
          onChange={updateConfig}
          onOpenForm={openForm}
          onOpenUpload={openUpload}
          onOpenLibrary={openLibrary}
        />
      </div>
    </div>
  )
}

export default App
