# Plan: UI upgrade — view modes (Grid / List / Masonry), search, sort, persistence

Executor: qwen3.6-35B-A3B (fast, less reasoning). **Read this entire file before touching anything.**
This plan is written to be followed mechanically. Do not improvise, do not refactor beyond the files listed,
do not add new dependencies, do not touch the backend or any file not listed here.

Branch: create `ui/view-modes` from `main` before starting.
Every phase must leave `cd frontend && npm run lint && npm run typecheck && npm test` green.

---

## Context (what exists today)

Cloud Notes is a React 19 + Vite + Tailwind CSS v4 single-page app in `frontend/`. The notes page
(`frontend/src/pages/NotesPage.tsx`) renders a create form and a flat grid of note cards
(`grid grid-cols-1 gap-4 md:grid-cols-2`). Notes are edited/deleted inside `NoteCard`
(`frontend/src/components/NoteCard.tsx`). Styling lives in `frontend/src/components/ui.ts`
(class strings) and `frontend/src/index.css` (Tailwind v4 `@import "tailwindcss"`).
There is no search, no sort, no view switch, no persistence of any kind, and no empty/loading
polish beyond a pulsing text line.

The backend and trash page are **not** in scope.

## Research summary (view-mode patterns)

> Note: live web research was NOT possible — the web search/fetch tool returned HTTP 402
> (usage credits required) even after `ollama signin`. Recommendations below are based on
> established patterns from widely-used notes apps (Notion, Bear, Things, Obsidian-style
> galleries, Pinterest-style masonry), not on fresh research.

Established patterns for note libraries:

- **Grid (card) view** — the default. Good for visual scanning of many short notes. Downside:
  wastes space on long notes; no way to see a note's age without expanding it.
- **List (row) view** — dense rows: title, short excerpt (line-clamped), updated date, actions.
  Best for scannability when you have many notes; this is what Linear/Notion do.
- **Masonry (Pinterest-style columns)** — variable-height cards flow into CSS columns. Best for
  mixed-length notes; no vertical gaps. Downside: harder to compare across columns, and
  keyboard/screen-reader order goes down-then-across rather than row-by-row.
- **Timeline / board / tag views** — rejected: no tags/dates model exists in the backend, so
  those would be fake features. Not in scope.

**Recommended: Grid + List + Masonry, plus a search box, a sort dropdown, and localStorage
persistence of view + sort.** That is a real, useful upgrade that matches the existing data model.

## Goals / non-goals

Goals:

1. Notes page with three view modes (Grid / List / Masonry), switchable from the page, persisted
   in `localStorage`.
2. Search box filtering by title and body (client-side).
3. Sort dropdown: Last updated (default) / Date created / Title A–Z (client-side).
4. Note count, empty states that distinguish "no notes" from "no matches".
5. Modest visual polish (gradient background, better header, hover states) — nothing flashy.
6. All existing tests keep passing; new tests cover the new behavior.

Non-goals:

- No backend changes, no new API endpoints, no tags/folders/labels, no drag-and-drop,
  no per-note view settings, no new npm dependencies.
- Trash page and shared-note page unchanged.
- Do not restyle the note form, the auth pages, or the layout beyond the header polish listed here.

## Files to create / modify (the ONLY files you may touch)

Create:

- `frontend/src/lib/viewMode.ts`
- `frontend/src/components/ViewToggle.tsx`
- `frontend/src/pages/NotesPage.views.test.tsx`

Modify:

- `frontend/src/pages/NotesPage.tsx` (full rewrite — exact content below)
- `frontend/src/components/NoteCard.tsx` (small `variant` prop — diff below)
- `frontend/src/index.css` (small polish — full content below)
- `frontend/src/components/Layout.tsx` (small polish — diff below)

Everything else stays byte-identical.

---

## Phase 1 — foundation library and toggle component

### 1a. Create `frontend/src/lib/viewMode.ts`

Exact content:

```ts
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
```

### 1b. Create `frontend/src/components/ViewToggle.tsx`

Exact content:

```tsx
import type { ViewMode } from '../lib/viewMode'

const MODES: Array<{ id: ViewMode; label: string }> = [
  { id: 'grid', label: 'Grid' },
  { id: 'list', label: 'List' },
  { id: 'masonry', label: 'Masonry' },
]

export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode
  onChange: (v: ViewMode) => void
}) {
  return (
    <div
      role="group"
      aria-label="Notes view"
      className="flex shrink-0 rounded-lg border border-gray-700 bg-gray-800 p-1"
    >
      {MODES.map((m) => {
        const active = value === m.id
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(m.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
              active ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'
            }`}
          >
            {m.label}
          </button>
        )
      })}
    </div>
  )
}
```

### 1c. Verify phase 1

```bash
cd frontend && npm run lint && npm run typecheck && npm test
```

All green. Commit: `git add -A && git commit -m "Add view-mode library and view toggle component"`.

---

## Phase 2 — NoteCard gets a `variant` prop (card | row)

### 2a. Modify `frontend/src/components/NoteCard.tsx`

**Exact edits (old → new):**

1. Change the signature line from:

```tsx
export function NoteCard({ note }: { note: Note }) {
```

to:

```tsx
export function NoteCard({ note, variant = 'card' }: { note: Note; variant?: 'card' | 'row' }) {
```

2. After the `const body = ...` line, add:

```tsx
const rootClass =
  variant === 'row'
    ? 'rounded-xl border border-gray-700 bg-gray-800 p-4 shadow-lg transition hover:border-blue-500'
    : `${cardClass} transition hover:border-blue-500`
```

3. Change the `<article className={...}>` in the **non-editing** return from:

```tsx
    <article className={`${cardClass} transition hover:border-blue-500`}>
```

to:

```tsx
    <article className={rootClass}>
```

4. Change the title heading className from:

```tsx
      <h3 className="mb-2 break-words text-xl font-bold text-white">{note.title}</h3>
```

to:

```tsx
      <h3 className={`mb-2 break-words font-bold text-white ${variant === 'row' ? 'text-lg' : 'text-xl'}`}>{note.title}</h3>
```

5. Change the body paragraph from:

```tsx
      {body && <p className="whitespace-pre-wrap break-words text-gray-200">{body}</p>}
```

to:

```tsx
      {body && (
        <p
          className={
            variant === 'row'
              ? 'line-clamp-2 whitespace-pre-wrap break-words text-sm text-gray-300'
              : 'whitespace-pre-wrap break-words text-gray-200'
          }
        >
          {body}
        </p>
      )}
```

The editing branch (`<article className={cardClass}>`) stays unchanged. Do not touch anything else.

### 2b. Verify phase 2

```bash
cd frontend && npm run lint && npm run typecheck && npm test
```

All green. Commit: `git add -A && git commit -m "Add card/row variant to NoteCard"`.

---

## Phase 3 — NotesPage: toolbar (search, sort, view), list rendering, empty states

### 3a. Rewrite `frontend/src/pages/NotesPage.tsx`

Exact content (complete file — overwrite it):

```tsx
import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createNote, listNotes } from '../api/notes'
import type { Note } from '../api/types'
import { ErrorBanner } from '../components/ErrorBanner'
import { NoteCard } from '../components/NoteCard'
import { NoteForm } from '../components/NoteForm'
import { ViewToggle } from '../components/ViewToggle'
import { cardClass, inputClass } from '../components/ui'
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
      <section className={`${cardClass} mb-8`}>
        <NoteForm
          heading="Create a note"
          submitLabel="Save note"
          busyLabel="Saving…"
          resetOnSuccess
          onSubmit={async (title, body) => {
            await create.mutateAsync({ title, body })
          }}
        />
      </section>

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

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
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
      </div>

      {notes.isError && <ErrorBanner message={describeError(notes.error, 'Notes could not be loaded.')} />}
      {notes.isPending && (
        <p role="status" className="animate-pulse text-blue-300">
          Loading notes…
        </p>
      )}
      {notes.data && notes.data.length === 0 && (
        <p className="italic text-gray-400">No notes yet. Create your first note above.</p>
      )}
      {notes.data && notes.data.length > 0 && visible.length === 0 && (
        <p className="italic text-gray-400">No notes match “{query.trim()}”.</p>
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
    </>
  )
}
```

### 3b. Verify phase 3

```bash
cd frontend && npm run lint && npm run typecheck && npm test
```

Existing `NotesPage.test.tsx` tests must still pass. Commit: `git add -A && git commit -m "Add search, sort and view-mode switching to NotesPage"`.

---

## Phase 4 — modest visual polish

### 4a. Rewrite `frontend/src/index.css`

Exact content (complete file):

```css
@import "tailwindcss";

html {
  color-scheme: dark;
}

body {
  @apply min-h-screen bg-gray-950 text-gray-100 antialiased;
  background-image: radial-gradient(ellipse 80% 50% at 50% -20%, rgba(59, 130, 246, 0.15), transparent);
}
```

### 4b. Modify `frontend/src/components/Layout.tsx`

1. Change:

```tsx
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
```

to:

```tsx
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
```

2. Change the brand paragraph from:

```tsx
          <p className="text-3xl font-bold text-blue-400">Cloud Notes</p>
```

to:

```tsx
          <p className="bg-gradient-to-r from-blue-300 to-blue-500 bg-clip-text text-3xl font-bold text-transparent">Cloud Notes</p>
```

### 4c. Verify phase 4

```bash
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
```

Commit: `git add -A && git commit -m "Polish page background and header"`.

---

## Phase 5 — new tests

### 5a. Create `frontend/src/pages/NotesPage.views.test.tsx`

Exact content (complete file):

```tsx
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { baseHandlers, makeNote, mockApi } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

describe('NotesPage view modes', () => {
  it('switches between grid, list and masonry', async () => {
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: [makeNote()] } })
    renderApp('/')
    await screen.findByText('Groceries')
    const grid = screen.getByRole('button', { name: 'Grid' })
    const list = screen.getByRole('button', { name: 'List' })
    const masonry = screen.getByRole('button', { name: 'Masonry' })
    expect(grid).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(list)
    expect(list).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'list')

    await userEvent.click(masonry)
    expect(masonry).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'masonry')
  })

  it('persists the view choice in localStorage', async () => {
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: [makeNote()] } })
    renderApp('/')
    await screen.findByText('Groceries')
    await userEvent.click(screen.getByRole('button', { name: 'List' }))
    expect(window.localStorage.getItem('notes:view')).toBe('list')
  })

  it('sorts by title A-Z', async () => {
    const notes = [
      makeNote({ id: 'a', title: 'Zebra', updated_at: '2026-01-03T00:00:00Z' }),
      makeNote({ id: 'b', title: 'Apple', updated_at: '2026-01-01T00:00:00Z' }),
    ]
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: notes } })
    renderApp('/')
    await screen.findByText('Zebra')
    const headings = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings()).toEqual(['Zebra', 'Apple']) // default sort: last updated first

    await userEvent.selectOptions(screen.getByLabelText('Sort notes'), 'title')
    expect(headings()).toEqual(['Apple', 'Zebra'])
  })

  it('filters notes by search text', async () => {
    const notes = [
      makeNote({ id: 'a', title: 'Groceries', content: { body: 'milk' } }),
      makeNote({ id: 'b', title: 'Ideas', content: { body: 'build things' } }),
    ]
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: notes } })
    renderApp('/')
    await screen.findByText('Groceries')

    await userEvent.type(screen.getByLabelText('Search notes'), 'ideas')
    expect(screen.queryByText('Groceries')).not.toBeInTheDocument()
    expect(screen.getByText('Ideas')).toBeInTheDocument()
    expect(screen.getByText(/No notes match/)).not.toBeInTheDocument()
  })

  it('shows an empty-match state when the search matches nothing', async () => {
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: [makeNote()] } })
    renderApp('/')
    await screen.findByText('Groceries')

    await userEvent.type(screen.getByLabelText('Search notes'), 'zzzz')
    expect(screen.getByText(/No notes match/)).toBeInTheDocument()
  })
})
```

### 5b. Verify phase 5

```bash
cd frontend && npm run lint && npm run typecheck && npm test
```

Commit: `git add -A && git commit -m "Add tests for view modes, sort and search"`.

---

## Acceptance criteria

- [ ] `cd frontend && npm run lint && npm run typecheck && npm test && npm run build` all pass.
- [ ] Notes page shows Grid / List / Masonry buttons; clicking switches the layout; choice persists across reload (localStorage keys `notes:view` and `notes:sort`).
- [ ] Search filters by title and body, case-insensitive, live as you type.
- [ ] Sort dropdown reorders by Last updated (default) / Date created / Title A–Z; choice persists.
- [ ] Note count shown next to the heading; empty-match state distinguishes "no notes" from "no matches".
- [ ] No backend changes; no new npm dependencies; no files outside the list above were modified.
- [ ] All pre-existing tests pass unchanged.

## Explicit do-NOT list for the executor

- Do NOT add or update npm packages.
- Do NOT edit `frontend/src/components/ui.ts`, `frontend/src/components/NoteForm.tsx`, `frontend/src/pages/TrashPage.tsx`, `frontend/src/pages/SharedNotePage.tsx`, `frontend/src/routes.tsx`, `frontend/src/AppProviders.tsx`, any `api/` file, any `context/` file, any test file except the new one.
- Do NOT change the default sort to something other than Last updated (default).
- Do NOT restyle the note form or auth pages.
- Do NOT "improve" the existing tests. If an existing test fails, STOP and report — do not edit it.
- Do NOT run `npm ci` (node_modules is already installed); use `npm run ...` only.
- Do NOT push, merge, or open a PR. Stop after phase 5 and report.

## Suggested manual check (after the build passes)

```bash
cd frontend && npm run dev
```

Open http://localhost:5173 (or the port Vite prints), sign in, and confirm: the three view buttons
switch the layout, the choice survives a reload, search filters live, the sort dropdown reorders,
and the header shows a gradient brand.
