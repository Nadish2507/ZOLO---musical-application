import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/api/auth'
import { routes } from '@/app/router'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'

function renderAt(path: string) {
  const memoryRouter = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 5 Auth validation & Settings', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useLibraryStore.getState().resetLibrary()
    useAuthStore.getState().clearSession()
    useUiStore.setState({ sleepTimerMinutes: null, sleepTimerEndsAt: null })
  })

  it('validates LoginPage fields and toggles password visibility without faking auth', async () => {
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(await screen.findByLabelText(/^email$/i), 'not-an-email')
    await user.type(screen.getByLabelText(/^password$/i), '123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByText(/at least 6 characters/i)).toBeInTheDocument()

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement
    expect(passwordInput.type).toBe('password')
    await user.click(screen.getByRole('button', { name: /toggle password visibility/i }))
    expect(passwordInput.type).toBe('text')
  })

  it('validates RegisterPage fields and shows API error when backend is unreachable', async () => {
    const user = userEvent.setup({ delay: null })
    const spy = vi.spyOn(authApi, 'register').mockRejectedValueOnce(new Error('Network Error'))
    renderAt('/register')

    await user.type(await screen.findByLabelText(/display name/i), 'Alex Rivera')
    await user.type(screen.getByLabelText(/^username$/i), 'alex_r')
    await user.type(screen.getByLabelText(/^email$/i), 'alex@zolo.app')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123')
    await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch123')
    await user.click(screen.getByRole('button', { name: /create account/i }))
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/confirm password/i))
    await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i)
    expect(useAuthStore.getState().user).toBeNull()
    spy.mockRestore()
  })

  it('updates playback quality, sleep timer, and handles logout in SettingsPage', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'mem-token',
      user: {
        id: 1,
        email: 'user@zolo.app',
        username: 'zolo_user',
        displayName: 'Zolo Listener',
        roles: ['ROLE_USER'],
      },
    })
    const logoutSpy = vi.spyOn(authApi, 'logout').mockResolvedValueOnce(undefined)

    renderAt('/settings')

    await user.selectOptions(await screen.findByLabelText(/streaming quality/i), '160')
    expect(useLibraryStore.getState().settings.streamingQuality).toBe('160')

    await user.selectOptions(screen.getByLabelText(/sleep timer duration/i), '30')
    expect(useUiStore.getState().sleepTimerMinutes).toBe(30)

    await user.click(within(screen.getByRole('main')).getByRole('button', { name: /log out/i }))
    expect(useAuthStore.getState().user).toBeNull()
    logoutSpy.mockRestore()
  })
})
