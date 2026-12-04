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

export const SONG_CATEGORIES: SongCategory[] = [
  'Abertura',
  'Ato penitencial',
  'Aclamação',
  'Ofertório',
  'Santo',
  'Cordeiro de Deus',
  'Comunhão',
  'Ação de graças',
  'Final',
  'Personalizada',
]

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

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

const UPLOADED_SONGS_STORAGE_KEY = 'slide-generator-uploaded-songs'

function parseStoredSong(value: unknown): SongOption | null {
  if (!isRecord(value)) return null

  const id = typeof value.id === 'string' ? value.id.trim() : ''
  if (!id) return null

  try {
    const song = parseSongJson(value.song)
    const label =
      typeof value.label === 'string' && value.label.trim() ? value.label.trim() : song.titulo
    const category = SONG_CATEGORIES.includes(value.category as SongCategory)
      ? (value.category as SongCategory)
      : 'Personalizada'

    return { id, label, category, song, uploaded: true }
  } catch {
    return null
  }
}

/**
 * Músicas enviadas ou importadas ficam salvas no navegador para continuarem
 * disponíveis depois de recarregar a página.
 */
export function loadUploadedSongs(): SongOption[] {
  try {
    const raw = window.localStorage.getItem(UPLOADED_SONGS_STORAGE_KEY)
    if (!raw) return []

    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []

    const seen = new Set<string>()
    return value
      .map(parseStoredSong)
      .filter((song): song is SongOption => {
        if (!song || seen.has(song.id)) return false
        seen.add(song.id)
        return true
      })
  } catch {
    return []
  }
}

export function saveUploadedSongs(songs: SongOption[]): void {
  try {
    const uploaded = songs.filter((song) => song.uploaded)
    window.localStorage.setItem(UPLOADED_SONGS_STORAGE_KEY, JSON.stringify(uploaded))
  } catch {
    // localStorage pode estar indisponível ou cheio; a biblioteca continua em memória.
  }
}

export function parseSongLibraryImport(value: unknown): SongJson[] {
  const items = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.songs)
      ? value.songs
      : [value]

  const songs = items.map((item, index) => {
    try {
      return parseSongJson(item)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'JSON inválido.'
      throw new Error(`Música ${index + 1}: ${message}`, { cause })
    }
  })

  if (songs.length === 0) {
    throw new Error('Nenhuma música encontrada no arquivo.')
  }

  return songs
}

export function createSongLibraryExport(songs: SongOption[]) {
  return {
    format: 'slide-generator/song-library',
    version: 1,
    exportedAt: new Date().toISOString(),
    songs: songs.map((song) => song.song),
  }
}
