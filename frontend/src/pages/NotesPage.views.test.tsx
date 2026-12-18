import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { baseHandlers, makeNote, mockApi } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

describe('NotesPage view modes', () => {
  it('switches between list, grid and masonry', async () => {
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: [makeNote()] } })
    renderApp('/')
    await screen.findByText('Groceries')
    const list = screen.getByRole('button', { name: 'List' })
    const grid = screen.getByRole('button', { name: 'Grid' })
    const masonry = screen.getByRole('button', { name: 'Masonry' })
    expect(list).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'list')

    await userEvent.click(grid)
    expect(grid).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'grid')

    await userEvent.click(masonry)
    expect(masonry).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list')).toHaveAttribute('data-view', 'masonry')
  })

  it('persists the view choice in localStorage', async () => {
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: [makeNote()] } })
    renderApp('/')
    await screen.findByText('Groceries')
    await userEvent.click(screen.getByRole('button', { name: 'Grid' }))
    expect(window.localStorage.getItem('notes:view')).toBe('grid')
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
    expect(screen.queryByText(/No notes match/)).not.toBeInTheDocument()
  })

  it('shows an empty-match state when the search matches nothing', async () => {
    mockApi({ ...baseHandlers({ authenticated: true }), 'GET /api/notes': { body: [makeNote()] } })
    renderApp('/')
    await screen.findByText('Groceries')

    await userEvent.type(screen.getByLabelText('Search notes'), 'zzzz')
    expect(screen.getByText(/No notes match/)).toBeInTheDocument()
  })
})
