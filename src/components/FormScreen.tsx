import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { AddSlideDialog } from './AddSlideDialog'
import { BrandLogo } from './BrandLogo'
import { EditableTitle } from './EditableTitle'
import { SectionFields } from './SectionFields'
import { ThemeToggle } from './ThemeToggle'
import {
  MASS_SECTIONS,
  type ExtraSection,
  type ExtraSectionKind,
  type MassSection,
  type PresentationConfig,
  type SectionKind,
} from '../lib/massOrder'
import type { SongOption } from '../lib/songLibrary'

interface FormSectionItem {
  key: string
  label: string
  kind: SectionKind
  section: MassSection
  extra: ExtraSection | null
}

interface FormScreenProps {
  config: PresentationConfig
  songs: SongOption[]
  deckEdited: boolean
  sectionOrder: string[]
  removedSections: string[]
  extraSections: ExtraSection[]
  sectionLabels: Record<string, string>
  slideCount: number
  onChange: (key: keyof PresentationConfig, value: string) => void
  onMoveSection: (sectionKey: string, delta: number) => void
  onReorderSection: (fromKey: string, toKey: string) => void
  onRemoveSection: (sectionKey: string) => void
  onRestoreSection: (sectionKey: string) => void
  onRenameSection: (sectionKey: string, label: string) => void
  onUpdateExtraSection: (sectionKey: string, patch: Partial<ExtraSection>) => void
  onRemoveExtraSection: (sectionKey: string) => void
  onAddSection: (kind: ExtraSectionKind, beforeKey: string | null, songId?: string) => void
  onResetDeck: () => void
  onGenerate: () => void
  onOpenUpload: () => void
  onOpenLibrary: () => void
  onOpenRecent: () => void
  onBack?: () => void
}

export function FormScreen({
  config,
  songs,
  deckEdited,
  sectionOrder,
  removedSections,
  extraSections,
  sectionLabels,
  slideCount,
  onChange,
  onMoveSection,
  onReorderSection,
  onRemoveSection,
  onRestoreSection,
  onRenameSection,
  onUpdateExtraSection,
  onRemoveExtraSection,
  onAddSection,
  onResetDeck,
  onGenerate,
  onOpenUpload,
  onOpenLibrary,
  onOpenRecent,
  onBack,
}: FormScreenProps) {
  const [dragSection, setDragSection] = useState<string | null>(null)
  const [dropSection, setDropSection] = useState<string | null>(null)
  const [activeGap, setActiveGap] = useState<number | null>(null)
  const [pickerGap, setPickerGap] = useState<number | null>(null)
  const [editingTitle, setEditingTitle] = useState<string | null>(null)
  const [titleDraft, setTitleDraft] = useState('')
  const gapTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (gapTimer.current !== null) window.clearTimeout(gapTimer.current)
    },
    [],
  )

  const orderedSections = useMemo<FormSectionItem[]>(() => {
    const sectionsByKey = new Map(MASS_SECTIONS.map((section) => [section.key, section]))
    const extrasByKey = new Map(extraSections.map((section) => [section.key, section]))
    const keys: string[] = []
    const seen = new Set<string>()

    const pushKey = (key: string) => {
      if (seen.has(key)) return
      if (!sectionsByKey.has(key) && !extrasByKey.has(key)) return
      keys.push(key)
      seen.add(key)
    }

    sectionOrder.forEach(pushKey)
    MASS_SECTIONS.forEach((section) => pushKey(section.key))
    extraSections.forEach((section) => pushKey(section.key))

    return keys.map((key) => {
      const base = sectionsByKey.get(key)
      const extra = extrasByKey.get(key) ?? null

      if (base) {
        const label = sectionLabels[key]?.trim() || base.label
        return {
          key,
          label,
          kind: base.kind,
          section: label === base.label ? base : { ...base, label },
          extra: null,
        }
      }

      const label = extra?.label || 'Slide'
      return {
        key,
        label,
        kind: (extra?.kind ?? 'break') as SectionKind,
        section: { key, label, kind: (extra?.kind ?? 'break') as SectionKind },
        extra,
      }
    })
  }, [extraSections, sectionLabels, sectionOrder])

  const clearGapTimer = () => {
    if (gapTimer.current !== null) {
      window.clearTimeout(gapTimer.current)
      gapTimer.current = null
    }
  }

  const scheduleGap = (gapIndex: number) => {
    clearGapTimer()
    gapTimer.current = window.setTimeout(() => {
      gapTimer.current = null
      setActiveGap(gapIndex)
    }, 200)
  }

  const leaveGap = (gapIndex: number) => {
    clearGapTimer()
    setActiveGap((current) => (current === gapIndex ? null : current))
  }

  const handlePickSection = (kind: ExtraSectionKind, songId?: string) => {
    if (pickerGap === null) return
    const beforeKey = orderedSections[pickerGap]?.key ?? null
    onAddSection(kind, beforeKey, songId)
    setPickerGap(null)
    setActiveGap(null)
  }

  const startEditingTitle = (item: FormSectionItem) => {
    setEditingTitle(item.key)
    setTitleDraft(item.label)
  }

  const commitTitle = () => {
    if (!editingTitle) return
    const value = titleDraft.trim()
    if (value) onRenameSection(editingTitle, value)
    setEditingTitle(null)
  }

  const renderGap = (gapIndex: number) => (
    <div
      key={`gap-${gapIndex}`}
      className={`form-gap ${activeGap === gapIndex ? 'is-active' : ''}`}
      onMouseEnter={() => scheduleGap(gapIndex)}
      onMouseLeave={() => leaveGap(gapIndex)}
    >
      {activeGap === gapIndex && (
        <button
          type="button"
          className="form-gap-add"
          onClick={() => setPickerGap(gapIndex)}
          aria-label="Adicionar slide neste ponto"
          title="Adicionar slide"
        >
          +
        </button>
      )}
    </div>
  )

  return (
    <div className="form-screen">
      <header className="app-header">
        <div className="brand">
          <BrandLogo onClick={onOpenRecent} />
          <EditableTitle
            value={config.coverTitle}
            onChange={(value) => onChange('coverTitle', value)}
          />
        </div>
        <div className="header-actions">
          <button type="button" className="header-nav-link" onClick={onOpenLibrary}>
            Biblioteca
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="form-content">
        <div className="form-intro form-intro-row">
          <h2>Monte a celebração</h2>
          <div className="form-intro-actions">
            <button type="button" className="form-link-button" onClick={onOpenUpload}>
              Enviar música
            </button>
            {onBack && (
              <button type="button" className="form-link-button" onClick={onBack}>
                Voltar ao visualizador
              </button>
            )}
          </div>
        </div>

        <div className="form-sections">
          {orderedSections.map((item, index) => {
            const isExtra = Boolean(item.extra)
            const isDragging = dragSection === item.key
            const isDropTarget =
              dragSection !== null && dropSection === item.key && dragSection !== item.key
            const isRemoved = !isExtra && removedSections.includes(item.key)

            return (
              <Fragment key={item.key}>
                {renderGap(index)}
                <section
                  className={`form-section ${item.kind === 'break' ? 'is-break' : ''} ${isExtra ? 'is-extra' : ''} ${isDragging ? 'is-dragging' : ''} ${isDropTarget ? 'is-drop-target' : ''} ${isRemoved ? 'is-removed' : ''}`}
                  onDragOver={(event) => {
                    if (dragSection === null) return
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'move'
                    setDropSection(item.key)
                  }}
                  onDragLeave={() =>
                    setDropSection((current) => (current === item.key ? null : current))
                  }
                  onDrop={(event) => {
                    event.preventDefault()
                    if (dragSection === null) return
                    const from = dragSection
                    setDragSection(null)
                    setDropSection(null)
                    onReorderSection(from, item.key)
                  }}
                >
                  <div className="form-section-header">
                    <span
                      className="form-section-drag"
                      draggable
                      onDragStart={(event) => {
                        setDragSection(item.key)
                        event.dataTransfer.effectAllowed = 'move'
                        event.dataTransfer.setData('text/plain', item.key)
                      }}
                      onDragEnd={() => {
                        setDragSection(null)
                        setDropSection(null)
                      }}
                      title="Arraste para mudar a ordem das partes"
                      aria-label="Arraste para mudar a ordem das partes"
                    >
                      ⠿
                    </span>
                    <span className="form-section-number">{String(index + 1).padStart(2, '0')}</span>
                    <h3>
                      {editingTitle === item.key ? (
                        <input
                          className="form-section-title-input"
                          value={titleDraft}
                          autoFocus
                          onChange={(event) => setTitleDraft(event.target.value)}
                          onBlur={commitTitle}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              commitTitle()
                            } else if (event.key === 'Escape') {
                              event.preventDefault()
                              setEditingTitle(null)
                            }
                          }}
                          aria-label="Título do slide"
                        />
                      ) : (
                        <button
                          type="button"
                          className="form-section-title"
                          onClick={() => startEditingTitle(item)}
                          title="Clique para trocar o título"
                        >
                          {item.label}
                          {isExtra && <span className="form-section-extra-tag">Adicionado</span>}
                        </button>
                      )}
                    </h3>
                    <div className="form-section-order">
                      <button
                        type="button"
                        onClick={() => onMoveSection(item.key, -1)}
                        disabled={index === 0}
                        aria-label="Mover parte para cima"
                        title="Mover parte para cima"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveSection(item.key, 1)}
                        disabled={index === orderedSections.length - 1}
                        aria-label="Mover parte para baixo"
                        title="Mover parte para baixo"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={`form-section-remove ${isRemoved ? 'is-restore' : 'is-icon'}`}
                        onClick={() => {
                          if (isExtra) {
                            onRemoveExtraSection(item.key)
                          } else if (isRemoved) {
                            onRestoreSection(item.key)
                          } else {
                            onRemoveSection(item.key)
                          }
                        }}
                        aria-pressed={isRemoved}
                        aria-label={
                          isExtra
                            ? 'Excluir este slide adicionado'
                            : isRemoved
                              ? 'Incluir novamente os slides desta parte'
                              : 'Remover os slides desta parte'
                        }
                        title={
                          isExtra
                            ? 'Excluir este slide adicionado'
                            : isRemoved
                              ? 'Incluir novamente os slides desta parte'
                              : 'Remover os slides desta parte'
                        }
                      >
                        {isRemoved ? (
                          'Restaurar'
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            width="13"
                            height="13"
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
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="form-section-body">
                    {isRemoved ? (
                      <p className="form-section-removed-note">
                        Esta parte não será incluída nos slides gerados.{' '}
                        <button
                          type="button"
                          className="form-section-restore-link"
                          onClick={() => onRestoreSection(item.key)}
                        >
                          Restaurar parte
                        </button>
                      </p>
                    ) : (
                      <SectionFields
                        section={item.section}
                        extra={item.extra}
                        config={config}
                        songs={songs}
                        onChange={onChange}
                        onExtraChange={(patch) => onUpdateExtraSection(item.key, patch)}
                      />
                    )}
                  </div>
                </section>
              </Fragment>
            )
          })}
          {renderGap(orderedSections.length)}
        </div>
      </div>

      <footer className="form-footer">
        <span>{slideCount} slides serão gerados na ordem acima.</span>
        <div className="form-footer-actions">
          <button
            type="button"
            className="form-secondary-button"
            onClick={onResetDeck}
            disabled={!deckEdited}
          >
            ↺ Restaurar original
          </button>
          <button type="button" className="generate-button" onClick={onGenerate}>
            Gerar slides <span aria-hidden="true">→</span>
          </button>
        </div>
      </footer>

      {pickerGap !== null && (
        <AddSlideDialog
          songs={songs}
          onAdd={handlePickSection}
          onClose={() => {
            setPickerGap(null)
            setActiveGap(null)
          }}
        />
      )}
    </div>
  )
}
