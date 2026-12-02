import type { Note } from '../api/types'

export type ViewMode = 'grid' | 'list' | 'masonry'
export type SortKey = 'updated' | 'created' | 'title'

export const SORT_LABELS: Record<SortKey, string> = {
  updated: 'Last updated',
  created: 'Date created',
  title: 'Title A–Z',
}

const VIEW_KEY = 'notes:view'
const SORT_KEY = 'notes:sort'

export function loadViewMode(): ViewMode {
  try {
    const v = window.localStorage.getItem(VIEW_KEY)
    return v === 'list' || v === 'masonry' || v === 'grid' ? v : 'grid'
  } catch {
    return 'grid'
  }
}

export function saveViewMode(v: ViewMode): void {
  try {
    window.localStorage.setItem(VIEW_KEY, v)
  } catch {
    // storage unavailable (private mode, etc.) — view just won't persist
  }
}

export function loadSort(): SortKey {
  try {
    const v = window.localStorage.getItem(SORT_KEY)
    return v === 'created' || v === 'title' || v === 'updated' ? v : 'updated'
  } catch {
    return 'updated'
  }
}

export function saveSort(s: SortKey): void {
  try {
    window.localStorage.setItem(SORT_KEY, s)
  } catch {
    // storage unavailable — sort just won't persist
  }
}

/** Returns a new sorted array (does not mutate the input). Dates compare as ISO strings. */
export function sortNotes(notes: Note[], sort: SortKey): Note[] {
  const copy = [...notes]
  if (sort === 'title') return copy.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'created') return copy.sort((a, b) => b.created_at.localeCompare(a.created_at))
  return copy.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}
