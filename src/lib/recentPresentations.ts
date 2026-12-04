import {
  parsePresentationFile,
  type PresentationFile,
  type RecentPresentation,
} from './presentationFile'

const STORAGE_KEY = 'slide-generator-recent-presentations'
const MAX_ITEMS = 10

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function loadRecentPresentations(): RecentPresentation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []

    return value
      .map((item): RecentPresentation | null => {
        if (!isRecord(item)) return null
        try {
          const presentation = parsePresentationFile(item)
          return {
            ...presentation,
            id: typeof item.id === 'string' ? item.id : `recent-${presentation.exportedAt}`,
            createdAt:
              typeof item.createdAt === 'string' ? item.createdAt : presentation.exportedAt,
          }
        } catch {
          return null
        }
      })
      .filter((item): item is RecentPresentation => Boolean(item))
      .slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

export function saveRecentPresentation(
  file: PresentationFile,
  existingId?: string | null,
): RecentPresentation {
  const stored = loadRecentPresentations()
  const existing = existingId
    ? stored.find((item) => item.id === existingId)
    : undefined
  const item: RecentPresentation = {
    ...file,
    id: existing?.id ?? `recent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  }

  const next = [item, ...stored.filter((entry) => entry.id !== item.id)].slice(0, MAX_ITEMS)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // localStorage pode estar indisponível ou cheio; a apresentação continua aberta.
  }
  return item
}

export function deleteRecentPresentation(id: string): RecentPresentation[] {
  const next = loadRecentPresentations().filter((item) => item.id !== id)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Mantém a lista em memória mesmo se o armazenamento falhar.
  }
  return next
}
