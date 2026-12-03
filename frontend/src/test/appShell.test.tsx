import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/router'
import * as authApi from '@/api/auth'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('ZOLO AppShell & Phase 3 interactions', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    useAuthStore.getState().clearSession()
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      createPlaylistModalOpen: false,
    })
  })

  it('navigates via the global search input', async () => {
    const user = userEvent.setup()
    renderAt('/')

    const searchInput = screen.getByRole('searchbox', { name: /global music search/i })
    await user.type(searchInput, 'Afterglow{enter}')

    expect(await screen.findByRole('heading', { name: /results for "afterglow"/i })).toBeInTheDocument()
  })

  it('opens and closes the mobile navigation drawer', async () => {
    const user = userEvent.setup()
    renderAt('/')

    await user.click(screen.getByRole('button', { name: /open navigation menu/i }))
    expect(screen.getByRole('dialog', { name: /mobile navigation drawer/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /close menu/i }))
    expect(screen.queryByRole('dialog', { name: /mobile navigation drawer/i })).not.toBeInTheDocument()
  })

  it('creates a playlist from the sidebar and navigates to it', async () => {
    const user = userEvent.setup()
    renderAt('/')

    await user.click(screen.getByRole('button', { name: /create playlist/i }))
    const input = screen.getByRole('textbox', { name: /new playlist name/i })
    await user.type(input, 'Late Coding')
    await user.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByRole('heading', { name: 'Late Coding' })).toBeInTheDocument()
  })

  it('shows API-unavailable error on login without simulating a session', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(authApi, 'login').mockRejectedValueOnce(new Error('Network Error'))
    renderAt('/login')

    await user.type(await screen.findByLabelText(/^email$/i), 'listener@zolo.app')
    await user.type(screen.getByLabelText(/^password$/i), 'secret123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i)
    expect(useAuthStore.getState().user).toBeNull()
    spy.mockRestore()
  })
})
