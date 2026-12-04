import type { CustomSlideData, DeckEdits, DeckSlide } from './deckLayout'
import {
  DEFAULT_CONFIG,
  MASS_SECTIONS,
  type EucharisticPrayer,
  type ExtraSection,
  type ExtraSectionKind,
  type PresentationConfig,
  type SlideOverrides,
} from './massOrder'

export const PRESENTATION_FILE_FORMAT = 'slide-generator/presentation'
export const PRESENTATION_FILE_VERSION = 1

export interface PresentationFile {
  format: typeof PRESENTATION_FILE_FORMAT
  version: typeof PRESENTATION_FILE_VERSION
  title: string
  exportedAt: string
  config: PresentationConfig
  edits: DeckEdits | null
  order: string[]
  slides: DeckSlide[]
}

export interface RecentPresentation extends PresentationFile {
  id: string
  createdAt: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function parseOverrides(value: unknown): SlideOverrides {
  if (!isRecord(value)) return {}

  const overrides: SlideOverrides = {}
  Object.entries(value).forEach(([key, lines]) => {
    if (Array.isArray(lines) && lines.every((line) => typeof line === 'string')) {
      overrides[key] = lines
    }
  })
  return overrides
}

const EXTRA_SECTION_KINDS: ExtraSectionKind[] = ['cover', 'song', 'psalm', 'reading', 'break']

function parseExtraSections(value: unknown): ExtraSection[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item): ExtraSection | null => {
      if (!isRecord(item)) return null
      const key = asString(item.key).trim()
      const kind = item.kind
      if (!key || !EXTRA_SECTION_KINDS.includes(kind as ExtraSectionKind)) return null

      const section: ExtraSection = {
        key,
        kind: kind as ExtraSectionKind,
        label: asString(item.label).trim() || 'Slide',
      }
      if (typeof item.songId === 'string' && item.songId) section.songId = item.songId
      if (typeof item.text === 'string') section.text = item.text
      if (typeof item.psalmNumber === 'string') section.psalmNumber = item.psalmNumber
      if (typeof item.psalmRefrain === 'string') section.psalmRefrain = item.psalmRefrain
      return section
    })
    .filter((section): section is ExtraSection => section !== null)
}

function parseSectionLabels(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {}
  const labels: Record<string, string> = {}
  Object.entries(value).forEach(([key, label]) => {
    if (typeof label === 'string' && label.trim()) labels[key] = label
  })
  return labels
}

function parseCustomSlide(value: unknown): CustomSlideData | undefined {
  if (!isRecord(value)) return undefined
  const kind = value.kind === 'blank' ? 'blank' : 'text'
  return {
    kind,
    title: asString(value.title),
    lines: asStringArray(value.lines),
  }
}

function parseSlide(value: unknown): DeckSlide | null {
  if (!isRecord(value)) return null

  const id = asString(value.id).trim()
  const sectionKey = asString(value.sectionKey).trim()
  const sourceSlideIndex = Number(value.sourceSlideIndex)
  if (!id || !sectionKey || !Number.isFinite(sourceSlideIndex)) return null

  const custom = parseCustomSlide(value.custom)
  return {
    id,
    sourceSlideIndex: Math.trunc(sourceSlideIndex),
    sectionKey,
    sectionLabel: asString(value.sectionLabel, sectionKey),
    overrides: parseOverrides(value.overrides),
    ...(custom ? { custom } : {}),
  }
}

function parseConfig(value: unknown): PresentationConfig {
  const source = isRecord(value) ? value : {}
  const config = { ...DEFAULT_CONFIG }

  ;(Object.keys(DEFAULT_CONFIG) as Array<keyof PresentationConfig>).forEach((key) => {
    if (key === 'eucharisticPrayer') return
    const next = source[key]
    if (typeof next === 'string') config[key] = next
  })

  const prayer = asString(source.eucharisticPrayer, DEFAULT_CONFIG.eucharisticPrayer)
  if (['I', 'II', 'III', 'IV', 'V'].includes(prayer)) {
    config.eucharisticPrayer = prayer as EucharisticPrayer
  }

  return config
}

function parseEdits(value: unknown, slides: DeckSlide[]): DeckEdits | null {
  if (!isRecord(value)) return null

  const order = asStringArray(value.order)
  const custom = Array.isArray(value.custom)
    ? value.custom.map(parseSlide).filter((slide): slide is DeckSlide => Boolean(slide?.custom))
    : slides.filter((slide) => Boolean(slide.custom))

  return {
    order: order.length > 0 ? order : slides.map((slide) => slide.id),
    removed: asStringArray(value.removed),
    removedSections: asStringArray(value.removedSections),
    custom,
    extraSections: parseExtraSections(value.extraSections),
    sectionLabels: parseSectionLabels(value.sectionLabels),
    sectionOrder:
      asStringArray(value.sectionOrder).length > 0
        ? asStringArray(value.sectionOrder)
        : MASS_SECTIONS.map((section) => section.key),
  }
}

export function createPresentationFile(
  deck: DeckSlide[],
  config: PresentationConfig,
  edits: DeckEdits | null,
): PresentationFile {
  const title = config.coverTitle.trim() || 'Apresentação litúrgica'
  return {
    format: PRESENTATION_FILE_FORMAT,
    version: PRESENTATION_FILE_VERSION,
    title,
    exportedAt: new Date().toISOString(),
    config,
    edits,
    order: deck.map((slide) => slide.id),
    slides: deck,
  }
}

export function parsePresentationFile(value: unknown): PresentationFile {
  if (!isRecord(value)) {
    throw new Error('O arquivo deve conter um objeto JSON de apresentação.')
  }

  if (value.format !== undefined && value.format !== PRESENTATION_FILE_FORMAT) {
    throw new Error('Este não é um arquivo de apresentação do Slide Generator.')
  }

  const rawSlides = Array.isArray(value.slides)
    ? value.slides
    : Array.isArray(value.deck)
      ? value.deck
      : null

  if (!rawSlides) {
    throw new Error('O arquivo não contém a lista de slides.')
  }

  const slides = rawSlides
    .map(parseSlide)
    .filter((slide): slide is DeckSlide => Boolean(slide))

  if (slides.length === 0) {
    throw new Error('Nenhum slide válido foi encontrado no arquivo.')
  }

  const byId = new Map(slides.map((slide) => [slide.id, slide]))
  const order = asStringArray(value.order)
  const orderedSlides =
    order.length > 0
      ? order
          .map((id) => byId.get(id))
          .filter((slide): slide is DeckSlide => Boolean(slide))
          .concat(slides.filter((slide) => !order.includes(slide.id)))
      : slides

  const config = parseConfig(value.config)
  const edits = parseEdits(value.edits, orderedSlides)
  const title = asString(value.title, config.coverTitle).trim() || 'Apresentação litúrgica'

  return {
    format: PRESENTATION_FILE_FORMAT,
    version: PRESENTATION_FILE_VERSION,
    title,
    exportedAt: asString(value.exportedAt, new Date().toISOString()),
    config,
    edits,
    order: orderedSlides.map((slide) => slide.id),
    slides: orderedSlides,
  }
}
