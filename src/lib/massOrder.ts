import type { PresentationModel, SlideModel, SlideTextRun } from '../types/slide'
import { findSongById, type SongOption } from './songLibrary'

export type EucharisticPrayer = 'I' | 'II' | 'III' | 'IV' | 'V'

export type SongFieldKey =
  | 'openingSong'
  | 'penitentialSong'
  | 'alleluiaSong'
  | 'offertorySong'
  | 'sanctusSong'
  | 'lambOfGodSong'
  | 'communionSong'
  | 'thanksgivingSong'
  | 'finalSong'

export interface PresentationConfig {
  coverTitle: string
  openingSong: string
  penitentialSong: string
  firstReading: string
  psalmNumber: string
  psalmRefrain: string
  secondReading: string
  alleluiaSong: string
  gospel: string
  precesResponse: string
  offertorySong: string
  sanctusSong: string
  eucharisticPrayer: EucharisticPrayer
  lambOfGodSong: string
  communionSong: string
  thanksgivingSong: string
  finalSong: string
}

export type SectionKind =
  | 'cover'
  | 'break'
  | 'song'
  | 'reading'
  | 'psalm'
  | 'preces'
  | 'eucharisticPrayer'

export interface MassSection {
  key: string
  label: string
  kind: SectionKind
  fieldKey?: keyof PresentationConfig
  songFieldKey?: SongFieldKey
  slideIndex?: number
  optional?: boolean
  hint?: string
}

export type SlideOverrides = Record<string, string[]>

export interface GeneratedSlide {
  id: string
  sourceSlideIndex: number
  sectionKey: string
  sectionLabel: string
  overrides: SlideOverrides
}

export const DEFAULT_CONFIG: PresentationConfig = {
  coverTitle: '1º Domingo do Advento',
  openingSong: 'abertura-1',
  penitentialSong: 'penitencial-1',
  firstReading: 'Isaías 63, 16-17.19; 64, 2-7',
  psalmNumber: '79 (80)',
  psalmRefrain: 'Iluminai a vossa face sobre nós, convertei-nos para que sejamos salvos!',
  secondReading: '1 Coríntios 1, 3-9',
  alleluiaSong: 'aleluia-1',
  gospel: 'Marcos 13, 33-37',
  precesResponse: 'Vinde, Senhor, com vossa graça e vossa bênção!',
  offertorySong: 'ofertorio-pao',
  sanctusSong: 'santo-1',
  eucharisticPrayer: 'III',
  lambOfGodSong: 'cordeiro-1',
  communionSong: 'comunhao-1',
  thanksgivingSong: 'acao-gracas-1',
  finalSong: 'final-1',
}

export const MASS_SECTIONS: MassSection[] = [
  { key: 'cover', label: 'Capa', kind: 'cover', fieldKey: 'coverTitle' },
  { key: 'break-1', label: 'Break', kind: 'break' },
  { key: 'openingSong', label: 'Canto de abertura', kind: 'song', songFieldKey: 'openingSong' },
  { key: 'break-2', label: 'Break', kind: 'break' },
  { key: 'penitentialSong', label: 'Ato penitencial', kind: 'song', songFieldKey: 'penitentialSong' },
  { key: 'break-3', label: 'Break', kind: 'break' },
  {
    key: 'firstReading',
    label: 'Primeira leitura',
    kind: 'reading',
    fieldKey: 'firstReading',
    slideIndex: 20,
  },
  { key: 'psalm', label: 'Salmo', kind: 'psalm' },
  {
    key: 'secondReading',
    label: 'Segunda leitura',
    kind: 'reading',
    fieldKey: 'secondReading',
    slideIndex: 22,
    optional: true,
    hint: 'Deixe em branco para não gerar este slide.',
  },
  { key: 'break-4', label: 'Break', kind: 'break' },
  { key: 'alleluiaSong', label: 'Aclamação do Evangelho', kind: 'song', songFieldKey: 'alleluiaSong' },
  { key: 'gospel', label: 'Evangelho', kind: 'reading', fieldKey: 'gospel', slideIndex: 27 },
  { key: 'break-5', label: 'Break', kind: 'break' },
  {
    key: 'preces',
    label: 'Preces da Assembleia',
    kind: 'preces',
    fieldKey: 'precesResponse',
    slideIndex: 29,
  },
  { key: 'break-6', label: 'Break', kind: 'break' },
  { key: 'offertorySong', label: 'Ofertório', kind: 'song', songFieldKey: 'offertorySong' },
  { key: 'break-7', label: 'Break', kind: 'break' },
  { key: 'sanctusSong', label: 'Santo', kind: 'song', songFieldKey: 'sanctusSong' },
  { key: 'break-8', label: 'Break', kind: 'break' },
  {
    key: 'eucharisticPrayer',
    label: 'Oração eucarística',
    kind: 'eucharisticPrayer',
    fieldKey: 'eucharisticPrayer',
  },
  { key: 'break-9', label: 'Break', kind: 'break' },
  { key: 'lambOfGodSong', label: 'Cordeiro de Deus', kind: 'song', songFieldKey: 'lambOfGodSong' },
  { key: 'break-10', label: 'Break', kind: 'break' },
  { key: 'communionSong', label: 'Comunhão', kind: 'song', songFieldKey: 'communionSong' },
  { key: 'break-11', label: 'Break', kind: 'break' },
  {
    key: 'thanksgivingSong',
    label: 'Ação de graças',
    kind: 'song',
    songFieldKey: 'thanksgivingSong',
  },
  { key: 'break-12', label: 'Break', kind: 'break' },
  { key: 'finalSong', label: 'Canto final', kind: 'song', songFieldKey: 'finalSong' },
]

const SONG_BASE_SLIDES: Record<SongFieldKey, { normal: number; chorus: number }> = {
  openingSong: { normal: 3, chorus: 5 },
  penitentialSong: { normal: 13, chorus: 5 },
  alleluiaSong: { normal: 24, chorus: 5 },
  offertorySong: { normal: 31, chorus: 34 },
  sanctusSong: { normal: 40, chorus: 5 },
  lambOfGodSong: { normal: 58, chorus: 5 },
  communionSong: { normal: 62, chorus: 63 },
  thanksgivingSong: { normal: 71, chorus: 73 },
  finalSong: { normal: 78, chorus: 5 },
}

const EUCHARISTIC_PRAYER_III_SLIDES = [44, 46, 48, 50, 52, 54, 56]

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function shapeText(shape: SlideModel['shapes'][number]): string {
  if (shape.kind !== 'text') return ''
  return shape.paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function findSongShapeIds(slide: SlideModel, sectionLabel: string) {
  const textShapes = slide.shapes.filter((shape) => shape.kind === 'text')
  const expectedTitle = normalizeText(sectionLabel)
  const title = textShapes.find((shape) => normalizeText(shapeText(shape)) === expectedTitle)
  const refrain = textShapes.find((shape) => shapeText(shape).toUpperCase() === 'REFRÃO')
  const content =
    textShapes.find((shape) => shape !== title && shape !== refrain && shape.source === 'slide') ??
    textShapes.find((shape) => shape !== title && shape !== refrain)

  return { titleId: title?.id, contentId: content?.id }
}

function overridesForSlide(
  presentation: PresentationModel,
  slideNumber: number,
  texts: string[][],
): SlideOverrides {
  const slide = presentation.slides[slideNumber - 1]
  if (!slide) return {}

  const editableShapes = slide.shapes.filter(
    (shape) => shape.source === 'slide' && shape.kind === 'text',
  )
  const overrides: SlideOverrides = {}
  texts.forEach((lines, index) => {
    const shape = editableShapes[index]
    if (shape) overrides[shape.id] = lines
  })
  return overrides
}

export function generateDeck(
  config: PresentationConfig,
  presentation: PresentationModel,
  songs: SongOption[],
): GeneratedSlide[] {
  const deck: GeneratedSlide[] = []

  const addSlide = (
    section: MassSection,
    sourceSlideIndex: number,
    overrides: SlideOverrides = {},
    suffix = '',
  ) => {
    deck.push({
      id: `${section.key}-${deck.length}${suffix}`,
      sourceSlideIndex,
      sectionKey: section.key,
      sectionLabel: section.label,
      overrides,
    })
  }

  for (const section of MASS_SECTIONS) {
    switch (section.kind) {
      case 'cover':
        addSlide(section, 0, overridesForSlide(presentation, 1, [[config.coverTitle]]))
        break

      case 'break':
        addSlide(section, 1)
        break

      case 'song': {
        const songKey = section.songFieldKey as SongFieldKey
        const song =
          findSongById(songs, config[songKey]) ??
          findSongById(songs, DEFAULT_CONFIG[songKey]) ??
          songs[0]
        if (!song) break

        const bases = SONG_BASE_SLIDES[songKey]
        song.song.slides.forEach((songSlide, index) => {
          const slideNumber = songSlide.refrao ? bases.chorus : bases.normal
          const baseSlide = presentation.slides[slideNumber - 1]
          const ids = baseSlide
            ? findSongShapeIds(baseSlide, section.label)
            : { titleId: undefined, contentId: undefined }
          const overrides: SlideOverrides = {}

          if (ids.titleId) overrides[ids.titleId] = [section.label.toLocaleUpperCase('pt-BR')]
          if (ids.contentId) overrides[ids.contentId] = songSlide.linhas

          addSlide(section, slideNumber - 1, overrides, `-${index}`)
        })
        break
      }

      case 'reading': {
        const fieldKey = section.fieldKey as keyof PresentationConfig
        const value = String(config[fieldKey]).trim()
        if (section.optional && !value) break
        const slideNumber = section.slideIndex ?? 1
        addSlide(section, slideNumber - 1, overridesForSlide(presentation, slideNumber, [[value]]))
        break
      }

      case 'psalm':
        addSlide(
          section,
          20,
          overridesForSlide(presentation, 21, [
            [`Salmo ${config.psalmNumber}`.trim()],
            [config.psalmRefrain],
          ]),
        )
        break

      case 'preces':
        addSlide(
          section,
          28,
          overridesForSlide(presentation, 29, [[config.precesResponse]]),
        )
        break

      case 'eucharisticPrayer':
        if (config.eucharisticPrayer === 'III') {
          EUCHARISTIC_PRAYER_III_SLIDES.forEach((slideNumber, index) => {
            addSlide(section, slideNumber - 1, {}, `-${index}`)
          })
        } else {
          addSlide(
            section,
            43,
            overridesForSlide(presentation, 44, [
              [`ORAÇÃO EUCARÍSTICA ${config.eucharisticPrayer}`],
            ]),
          )
        }
        break
    }
  }

  return deck
}

export function applyOverrides(slide: SlideModel, overrides: SlideOverrides): SlideModel {
  if (Object.keys(overrides).length === 0) return slide

  return {
    ...slide,
    shapes: slide.shapes.map((shape) => {
      const lines = overrides[shape.id]
      if (!lines || shape.kind !== 'text') return shape

      const originalParagraph = shape.paragraphs[0]
      const originalRun: SlideTextRun | undefined = originalParagraph?.runs[0]
      const run: SlideTextRun = originalRun ?? {
        text: '',
        fontSizePt: null,
        bold: false,
        italic: false,
        color: '#FFFFFF',
        fontFamily: 'Calibri',
      }

      return {
        ...shape,
        paragraphs: lines.map((line) => ({
          runs: [{ ...run, text: line }],
          alignment: originalParagraph?.alignment ?? 'left',
          level: originalParagraph?.level ?? 0,
          marginLeftEmu: originalParagraph?.marginLeftEmu ?? 0,
          lineSpacing: originalParagraph?.lineSpacing ?? null,
        })),
      }
    }),
  }
}
