import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createNote, listNotes } from '../api/notes'
import type { Note } from '../api/types'
import { ErrorBanner } from '../components/ErrorBanner'
import { Modal } from '../components/Modal'
import { NoteCard } from '../components/NoteCard'
import { NoteForm } from '../components/NoteForm'
import { ViewToggle } from '../components/ViewToggle'
import { inputClass, primaryButton } from '../components/ui'
import { describeError } from '../lib/errors'
import { notesKey } from '../lib/queryClient'
import {
  loadSort,
  loadViewMode,
  saveSort,
  saveViewMode,
  sortNotes,
  SORT_LABELS,
  type SortKey,
  type ViewMode,
} from '../lib/viewMode'

const bodyOf = (note: Note): string =>
  typeof note.content.body === 'string' ? note.content.body : ''

export function NotesPage() {
  const queryClient = useQueryClient()
  const notes = useQuery({ queryKey: notesKey, queryFn: ({ signal }) => listNotes(undefined, signal) })
  const [view, setView] = useState<ViewMode>(loadViewMode)
  const [sort, setSort] = useState<SortKey>(loadSort)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  const create = useMutation({
    mutationFn: ({ title, body }: { title: string; body: string }) =>
      createNote({ title, content: { body } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notesKey }),
  })

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = notes.data ?? []
    const filtered = q
      ? list.filter((n) => n.title.toLowerCase().includes(q) || bodyOf(n).toLowerCase().includes(q))
      : list
    return sortNotes(filtered, sort)
  }, [notes.data, query, sort])

  const onViewChange = (v: ViewMode) => {
    setView(v)
    saveViewMode(v)
  }
  const onSortChange = (s: SortKey) => {
    setSort(s)
    saveSort(s)
  }

  const listClass =
    view === 'list'
      ? 'flex flex-col gap-3'
      : view === 'masonry'
        ? 'columns-1 gap-4 sm:columns-2 lg:columns-3'
        : 'grid grid-cols-1 gap-4 md:grid-cols-2'

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-white">
          Your notes{' '}
          {notes.data && (
            <span className="text-base font-normal text-gray-400">
              ({visible.length} {visible.length === 1 ? 'note' : 'notes'})
            </span>
          )}
        </h2>
        <ViewToggle value={view} onChange={onViewChange} />
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <input
          type="search"
          aria-label="Search notes"
          placeholder="Search notes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={`${inputClass} sm:max-w-xs`}
        />
        <label htmlFor="notes-sort" className="sr-only">
          Sort notes
        </label>
        <select
          id="notes-sort"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortKey)}
          className={`${inputClass} w-auto`}
        >
          {Object.entries(SORT_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className={`${primaryButton} shrink-0 whitespace-nowrap sm:ml-auto`}
        >
          Create note
        </button>
      </div>

      {notes.isError && <ErrorBanner message={describeError(notes.error, 'Notes could not be loaded.')} />}
      {notes.isPending && (
        <p role="status" className="animate-pulse text-blue-300">
          Loading notes…
        </p>
      )}
      {notes.data && notes.data.length === 0 && (
        <p className="italic text-gray-400">No notes yet. Click “Create note” to write your first one.</p>
      )}
      {notes.data && notes.data.length > 0 && visible.length === 0 && (
        <p className="italic text-gray-400">No notes match "{query.trim()}".</p>
      )}
      {notes.data && visible.length > 0 && (
        <ul className={listClass} data-view={view}>
          {visible.map((note) => (
            <li key={note.id} className={view === 'masonry' ? 'mb-4 break-inside-avoid' : undefined}>
              <NoteCard note={note} variant={view === 'list' ? 'row' : 'card'} />
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <Modal label="Create a note" onClose={() => setCreating(false)}>
          <NoteForm
            heading="Create a note"
            submitLabel="Save note"
            busyLabel="Saving…"
            onCancel={() => setCreating(false)}
            onSubmit={async (title, body) => {
              await create.mutateAsync({ title, body })
              setCreating(false)
            }}
          />
        </Modal>
      )}
    </>
  )
}
