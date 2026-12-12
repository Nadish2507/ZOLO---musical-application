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

    const identifierInput = (await screen.findByLabelText(/^username or email$/i)) as HTMLInputElement
    expect(identifierInput.placeholder).toBe('Enter your username or email')
    expect(identifierInput.value).toBe('')
    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement
    expect(passwordInput.placeholder).toBe('Your password')
    expect(passwordInput.value).toBe('')
    expect(passwordInput.type).toBe('password')

    // Invalid email format
    await user.type(identifierInput, 'bad@invalid')
    await user.type(passwordInput, '123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByText(/at least 6 characters/i)).toBeInTheDocument()

    // Invalid username containing spaces
    await user.clear(identifierInput)
    await user.type(identifierInput, 'bad user')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByText(/enter a valid username/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /toggle password visibility/i }))
    expect(passwordInput.type).toBe('text')
    await user.click(screen.getByRole('button', { name: /toggle password visibility/i }))
    expect(passwordInput.type).toBe('password')
  })

  it('validates RegisterPage fields, placeholders, and independent password visibility toggles', async () => {
    const user = userEvent.setup({ delay: null })
    const spy = vi.spyOn(authApi, 'register').mockRejectedValueOnce(new Error('Network Error'))
    renderAt('/register')

    const displayNameInput = (await screen.findByLabelText(/display name/i)) as HTMLInputElement
    const usernameInput = screen.getByLabelText(/^username$/i) as HTMLInputElement
    const emailInput = screen.getByLabelText(/^email$/i) as HTMLInputElement
    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement
    const confirmPasswordInput = screen.getByLabelText(/confirm password/i) as HTMLInputElement

    expect(displayNameInput.placeholder).toBe('Your name')
    expect(usernameInput.placeholder).toBe('Your username')
    expect(emailInput.placeholder).toBe('Your email')
    expect(displayNameInput.value).toBe('')
    expect(usernameInput.value).toBe('')
    expect(emailInput.value).toBe('')
    expect(passwordInput.type).toBe('password')
    expect(confirmPasswordInput.type).toBe('password')

    // Revealing Password must keep Confirm Password hidden
    await user.click(screen.getByRole('button', { name: /^toggle password visibility$/i }))
    expect(passwordInput.type).toBe('text')
    expect(confirmPasswordInput.type).toBe('password')

    // Hiding Password again and revealing Confirm Password independently
    await user.click(screen.getByRole('button', { name: /^toggle password visibility$/i }))
    expect(passwordInput.type).toBe('password')
    await user.click(screen.getByRole('button', { name: /^toggle password confirmation visibility$/i }))
    expect(confirmPasswordInput.type).toBe('text')
    expect(passwordInput.type).toBe('password')

    await user.type(displayNameInput, 'Alex Rivera')
    await user.type(usernameInput, 'alex_r')
    await user.type(emailInput, 'alex@zolo.app')
    await user.type(passwordInput, 'StrongPass123')
    await user.type(confirmPasswordInput, 'Mismatch123')
    await user.click(screen.getByRole('button', { name: /create account/i }))
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()

    await user.clear(confirmPasswordInput)
    await user.type(confirmPasswordInput, 'StrongPass123')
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
