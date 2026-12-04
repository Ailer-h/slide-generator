import type { PresentationModel, SlideModel, SlideTextShape } from '../types/slide'
import {
  applyOverrides,
  MASS_SECTIONS,
  type ExtraSection,
  type GeneratedSlide,
} from './massOrder'

export type CustomSlideKind = 'text' | 'blank'

export interface CustomSlideData {
  kind: CustomSlideKind
  title: string
  lines: string[]
}

export interface DeckSlide extends GeneratedSlide {
  custom?: CustomSlideData
}

export interface DeckEdits {
  /** IDs na ordem em que devem aparecer. */
  order: string[]
  /** IDs de slides do template removidos pelo usuário. */
  removed: string[]
  /** Partes da missa removidas inteiras. */
  removedSections: string[]
  /** Slides criados manualmente. */
  custom: DeckSlide[]
  /** Partes avulsas adicionadas pelo formulário. */
  extraSections: ExtraSection[]
  /** Títulos personalizados das partes da missa. */
  sectionLabels: Record<string, string>
  /** Ordem dos cards das partes da missa no formulário. */
  sectionOrder: string[]
}

export function customSlideLabel(data: CustomSlideData): string {
  if (data.kind === 'blank') return 'Slide em branco'
  return data.title.trim() || 'Slide de texto'
}

/** Monta o modelo visível de um slide do deck a partir do template. */
export function deckSlideModel(
  presentation: PresentationModel,
  slide: DeckSlide,
): SlideModel | null {
  if (slide.custom) return createCustomSlideModel(presentation, slide.custom)
  const source = presentation.slides[slide.sourceSlideIndex]
  return source ? applyOverrides(source, slide.overrides) : null
}

/**
 * Aplica as edições manuais sobre o deck gerado. Slides novos gerados por uma
 * mudança no formulário são inseridos perto dos slides vizinhos de origem.
 */
export function buildDeck(generated: GeneratedSlide[], edits: DeckEdits | null): DeckSlide[] {
  if (!edits) return generated

  const byId = new Map<string, DeckSlide>()
  generated.forEach((slide) => byId.set(slide.id, slide))
  edits.custom.forEach((slide) => byId.set(slide.id, slide))

  const removed = new Set(edits.removed)
  const removedSections = new Set(edits.removedSections)
  const ordered: DeckSlide[] = []
  const used = new Set<string>()

  for (const id of edits.order) {
    const slide = byId.get(id)
    if (!slide || removed.has(id) || removedSections.has(slide.sectionKey) || used.has(id)) continue
    ordered.push(slide)
    used.add(id)
  }

  generated.forEach((slide, generatedIndex) => {
    if (removedSections.has(slide.sectionKey)) return
    if (used.has(slide.id) || removed.has(slide.id) || edits.order.includes(slide.id)) return

    let insertAt = 0
    for (let index = generatedIndex - 1; index >= 0; index -= 1) {
      const previousIndex = ordered.findIndex((item) => item.id === generated[index].id)
      if (previousIndex !== -1) {
        insertAt = previousIndex + 1
        break
      }
    }

    ordered.splice(insertAt, 0, slide)
    used.add(slide.id)
  })

  edits.custom.forEach((slide) => {
    if (used.has(slide.id)) return
    ordered.push(slide)
    used.add(slide.id)
  })

  return ordered
}

export function editsFromDeck(deck: DeckSlide[]): DeckEdits {
  const sectionOrder = MASS_SECTIONS.map((section) => section.key)
  deck.forEach((slide) => {
    if (!sectionOrder.includes(slide.sectionKey)) sectionOrder.push(slide.sectionKey)
  })

  return {
    order: deck.map((slide) => slide.id),
    removed: [],
    removedSections: [],
    custom: deck.filter((slide): slide is DeckSlide => Boolean(slide.custom)),
    extraSections: [],
    sectionLabels: {},
    sectionOrder,
  }
}

export function createCustomSlideId(): string {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

const TITLE_COLOR = '#F2B705'
const TEXT_COLOR = '#FFFFFF'

function paragraph(text: string, fontSizePt: number, bold: boolean, align: 'left' | 'center') {
  return {
    runs: [
      {
        text,
        fontSizePt,
        bold,
        italic: false,
        color: bold ? TITLE_COLOR : TEXT_COLOR,
        fontFamily: 'Calibri',
      },
    ],
    alignment: align,
    level: 0,
    marginLeftEmu: 0,
    lineSpacing: 1.25,
  }
}

export function createCustomSlideModel(
  presentation: PresentationModel,
  data: CustomSlideData,
): SlideModel {
  if (data.kind === 'blank') {
    return {
      index: -1,
      partName: 'custom-blank',
      layoutName: 'custom',
      title: 'Slide em branco',
      background: '#000000',
      shapes: [],
    }
  }

  const width = presentation.widthEmu
  const height = presentation.heightEmu
  const marginX = Math.round(width * 0.08)
  const contentWidth = width - marginX * 2
  const lines = data.lines.filter((line) => line.trim().length > 0)

  const titleShape: SlideTextShape = {
    id: 'custom-title',
    source: 'slide',
    kind: 'text',
    x: marginX,
    y: Math.round(height * 0.18),
    width: contentWidth,
    height: Math.round(height * 0.16),
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    anchor: 'middle',
    paragraphs: [paragraph(data.title, 40, true, 'center')],
  }

  const bodyShape: SlideTextShape = {
    id: 'custom-body',
    source: 'slide',
    kind: 'text',
    x: marginX,
    y: Math.round(height * 0.38),
    width: contentWidth,
    height: Math.round(height * 0.5),
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    anchor: 'top',
    paragraphs: lines.map((line) => paragraph(line, 28, false, 'center')),
  }

  return {
    index: -1,
    partName: 'custom-text',
    layoutName: 'custom',
    title: data.title || 'Slide de texto',
    background: '#000000',
    shapes: lines.length > 0 ? [titleShape, bodyShape] : [titleShape],
  }
}
