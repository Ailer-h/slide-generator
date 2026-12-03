export type SongCategory =
  | 'Abertura'
  | 'Ato penitencial'
  | 'Aclamação'
  | 'Ofertório'
  | 'Santo'
  | 'Cordeiro de Deus'
  | 'Comunhão'
  | 'Ação de graças'
  | 'Final'
  | 'Personalizada'

export interface SongSlide {
  linhas: string[]
  refrao: boolean
}

export interface SongJson {
  titulo: string
  slides: SongSlide[]
}

export interface SongOption {
  id: string
  label: string
  category: SongCategory
  song: SongJson
  uploaded?: boolean
}

interface BuiltinSongMeta {
  id: string
  file: string
  category: Exclude<SongCategory, 'Personalizada'>
}

const BUILTIN_SONGS: BuiltinSongMeta[] = [
  { id: 'abertura-1', file: 'abertura-1', category: 'Abertura' },
  { id: 'penitencial-1', file: 'penitencial-1', category: 'Ato penitencial' },
  { id: 'aleluia-1', file: 'aleluia-1', category: 'Aclamação' },
  { id: 'ofertorio-pao', file: 'ofertorio-pao', category: 'Ofertório' },
  { id: 'ofertorio-vinho', file: 'ofertorio-vinho', category: 'Ofertório' },
  { id: 'santo-1', file: 'santo-1', category: 'Santo' },
  { id: 'cordeiro-1', file: 'cordeiro-1', category: 'Cordeiro de Deus' },
  { id: 'comunhao-1', file: 'comunhao-1', category: 'Comunhão' },
  { id: 'acao-gracas-1', file: 'acao-gracas-1', category: 'Ação de graças' },
  { id: 'final-1', file: 'final-1', category: 'Final' },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseSongJson(value: unknown): SongJson {
  if (!isRecord(value)) {
    throw new Error('O JSON deve ser um objeto com "titulo" e "slides".')
  }

  const titulo = typeof value.titulo === 'string' ? value.titulo.trim() : ''
  if (!titulo) {
    throw new Error('O campo "titulo" é obrigatório.')
  }

  if (!Array.isArray(value.slides) || value.slides.length === 0) {
    throw new Error('O campo "slides" deve ter pelo menos um slide.')
  }

  const slides = value.slides.map((item, index) => {
    if (
      !isRecord(item) ||
      !Array.isArray(item.linhas) ||
      item.linhas.some((line) => typeof line !== 'string')
    ) {
      throw new Error(`Slide ${index + 1}: "linhas" deve ser uma lista de textos.`)
    }

    const linhas = item.linhas.map((line) => (line as string).trim()).filter(Boolean)
    if (linhas.length === 0) {
      throw new Error(`Slide ${index + 1}: informe ao menos uma linha.`)
    }

    return { linhas, refrao: item.refrao === true }
  })

  return { titulo, slides }
}

export async function loadBuiltinSongs(): Promise<SongOption[]> {
  return Promise.all(
    BUILTIN_SONGS.map(async (meta) => {
      const response = await fetch(`${import.meta.env.BASE_URL}songs/${meta.file}.json`)
      if (!response.ok) {
        throw new Error(`Não foi possível carregar a música "${meta.file}".`)
      }
      const song = parseSongJson(await response.json())
      return {
        id: meta.id,
        label: song.titulo,
        category: meta.category,
        song,
      }
    }),
  )
}

export function createUploadedSong(song: SongJson): SongOption {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return {
    id: `uploaded-${unique}`,
    label: song.titulo,
    category: 'Personalizada',
    song,
    uploaded: true,
  }
}

export function findSongById(songs: SongOption[], id: string): SongOption | undefined {
  return songs.find((song) => song.id === id)
}
