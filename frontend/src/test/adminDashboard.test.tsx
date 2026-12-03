import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import * as adminApi from '@/api/admin'
import { routes } from '@/app/router'

function renderAdmin() {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: ['/admin'] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 5 AdminDashboardPage', () => {
  it('switches admin tabs, builds multi-artist credits, and surfaces API errors on submit', async () => {
    const user = userEvent.setup({ delay: null })
    const spy = vi.spyOn(adminApi, 'createAdminSong').mockRejectedValueOnce(new Error('Offline'))

    renderAdmin()
    expect(await screen.findByRole('heading', { name: /zolo admin dashboard/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /songs/i }))
    await user.click(screen.getByRole('button', { name: /add artist credit/i }))
    expect(screen.getByLabelText(/credit artist 2/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/song title/i), 'Test Horizon')
    await user.click(screen.getByRole('button', { name: /create song/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i)
    spy.mockRestore()
  }, 15000)

  it('loads admin tabs for artists, albums, genres, and users', async () => {
    const user = userEvent.setup()
    renderAdmin()

    await user.click(await screen.findByRole('tab', { name: /artists/i }))
    expect(screen.getByRole('heading', { name: /create artist/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /albums/i }))
    expect(screen.getByRole('heading', { name: /create album/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /genres/i }))
    expect(screen.getByRole('heading', { name: /create genre/i })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /users/i }))
    expect(screen.getByRole('heading', { name: /user management/i })).toBeInTheDocument()
  })
})
