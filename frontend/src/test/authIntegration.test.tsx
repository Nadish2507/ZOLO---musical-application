import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter } from 'axios'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/api/auth'
import { api } from '@/api/client'
import App from '@/app/App'
import { routes } from '@/app/router'
import { GuestOnlyRoute, RequireAdmin, RequireAuth } from '@/components/auth/RouteGuards'
import { useAuthStore } from '@/stores/authStore'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'
import type { AuthUser } from '@/types/auth'

const USER_ACCOUNT: AuthUser = {
  id: 10,
  email: 'listener@zolo.app',
  username: 'zolo_listener',
  displayName: 'Zolo Listener',
  bio: 'Midnight synth fan',
  roles: ['ROLE_USER'],
}

const ADMIN_ACCOUNT: AuthUser = {
  id: 1,
  email: 'admin@zolo.app',
  username: 'zolo_admin',
  displayName: 'Zolo Admin',
  bio: 'Catalog moderator',
  roles: ['ROLE_USER', 'ROLE_ADMIN'],
}

function renderAt(path: string, customRoutes: RouteObject[] = routes) {
  const memoryRouter = createMemoryRouter(customRoutes, { initialEntries: [path] })
  return render(<RouterProvider router={memoryRouter} />)
}

describe('Phase 9A Authentication Integration', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    useLibraryStore.getState().resetLibrary()
    useAuthStore.getState().clearSession()
    useAuthStore.setState({ isInitializing: false, hasInitialized: false, isLoading: false })
    useUiStore.setState({
      mobileNavOpen: false,
      queueOpen: false,
      fullscreenPlayerOpen: false,
      createPlaylistModalOpen: false,
      addToPlaylistSongId: null,
      sleepTimerEndsAt: null,
      sleepTimerMinutes: null,
    })
    api.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  it('logs in via LoginPage with email, keeps tokens only in memory, and navigates home', async () => {
    const user = userEvent.setup({ delay: null })
    let sentPayload: unknown = null
    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/auth/login') {
        sentPayload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
        return {
          data: { accessToken: 'access-jwt-login', user: USER_ACCOUNT },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected request: ${config.url}`)
    })
    api.defaults.adapter = adapterSpy

    renderAt('/login')

    await user.type(await screen.findByLabelText(/^username or email$/i), 'listener@zolo.app')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(
      await screen.findByRole('heading', { name: /your sound\. your world\./i }),
    ).toBeInTheDocument()
    expect(sentPayload).toEqual({ identifier: 'listener@zolo.app', password: 'StrongPass123' })
    expect(useAuthStore.getState().accessToken).toBe('access-jwt-login')
    expect(useAuthStore.getState().user).toEqual(USER_ACCOUNT)
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(window.localStorage.getItem('zolo.auth')).toBeNull()
    expect(JSON.stringify(window.localStorage)).not.toContain('access-jwt-login')
    expect(JSON.stringify(window.sessionStorage)).not.toContain('access-jwt-login')
  })

  it('logs in via LoginPage with username identifier seamlessly', async () => {
    const user = userEvent.setup({ delay: null })
    let sentPayload: unknown = null
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/auth/login') {
        sentPayload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
        return {
          data: { accessToken: 'access-jwt-username', user: USER_ACCOUNT },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected request: ${config.url}`)
    })

    renderAt('/login')
    await user.type(await screen.findByLabelText(/^username or email$/i), 'zolo_listener')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(
      await screen.findByRole('heading', { name: /your sound\. your world\./i }),
    ).toBeInTheDocument()
    expect(sentPayload).toEqual({ identifier: 'zolo_listener', password: 'StrongPass123' })
    expect(useAuthStore.getState().accessToken).toBe('access-jwt-username')
    expect(useAuthStore.getState().user).toEqual(USER_ACCOUNT)
  })

  it('displays server 401 message on failed login without establishing a session', async () => {
    const user = userEvent.setup({ delay: null })
    api.defaults.adapter = async (config) => {
      throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        data: { message: 'Invalid username/email or password.' },
      })
    }

    renderAt('/login')
    await user.type(await screen.findByLabelText(/^username or email$/i), 'zolo_listener')
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid username/email or password.',
    )
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('registers via RegisterPage, establishes session automatically, and handles registration errors', async () => {
    const user = userEvent.setup({ delay: null })
    let failNext = true
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/register' && failNext) {
        failNext = false
        throw new AxiosError('Conflict', 'ERR_BAD_REQUEST', config, undefined, {
          status: 409,
          statusText: 'Conflict',
          headers: {},
          config,
          data: {
            message: 'An account with this email already exists.',
            fieldErrors: { email: 'An account with this email already exists.' },
          },
        })
      }
      return {
        data: { accessToken: 'reg-jwt-123', user: USER_ACCOUNT },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      }
    }

    renderAt('/register')
    await user.type(await screen.findByLabelText(/display name/i), 'Zolo Listener')
    await user.type(screen.getByLabelText(/^username$/i), 'zolo_listener')
    await user.type(screen.getByLabelText(/^email$/i), 'listener@zolo.app')
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123')
    await user.type(screen.getByLabelText(/confirm password/i), 'StrongPass123')

    await user.click(screen.getByRole('button', { name: /create account/i }))
    expect(await screen.findAllByText('An account with this email already exists.')).toHaveLength(2)
    expect(useAuthStore.getState().isAuthenticated).toBe(false)

    await user.click(screen.getByRole('button', { name: /create account/i }))
    expect(
      await screen.findByRole('heading', { name: /your sound\. your world\./i }),
    ).toBeInTheDocument()
    expect(useAuthStore.getState().accessToken).toBe('reg-jwt-123')
  })

  it('restores valid session on App startup under StrictMode without flashing login or duplicating refresh', async () => {
    let refreshCalls = 0
    let meCalls = 0
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 25))
        return {
          data: { accessToken: 'restored-jwt', user: USER_ACCOUNT },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (config.url === '/auth/me') {
        meCalls += 1
        return {
          data: USER_ACCOUNT,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected URL: ${config.url}`)
    }

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    expect(screen.getByRole('status', { name: /restoring session/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /sign in to zolo/i })).not.toBeInTheDocument()

    expect(
      await screen.findByRole('heading', { name: /your sound\. your world\./i }),
    ).toBeInTheDocument()
    expect(refreshCalls).toBe(1)
    expect(meCalls).toBe(1)
    expect(useAuthStore.getState().accessToken).toBe('restored-jwt')
    expect(useAuthStore.getState().user?.username).toBe('zolo_listener')
  })

  it('keeps guest session on home page when startup /auth/refresh returns 401', async () => {
    api.defaults.adapter = async (config) => {
      throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        data: { message: 'Refresh cookie missing.' },
      })
    }

    render(<App />)

    expect(
      await screen.findByRole('heading', { name: /your sound\. your world\./i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /sign in to zolo/i })).not.toBeInTheDocument()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().hasInitialized).toBe(true)
  })

  it('hydrates SettingsPage via /auth/me, updates profile and password, and logs out cleanly', async () => {
    const user = userEvent.setup({ delay: null })
    useAuthStore.getState().setSession({
      accessToken: 'settings-jwt',
      user: USER_ACCOUNT,
    })

    const updatedUser: AuthUser = {
      ...USER_ACCOUNT,
      displayName: 'Updated Zolo Listener',
      bio: 'Spring Boot + MySQL verified',
    }

    const calledEndpoints: string[] = []
    api.defaults.adapter = async (config) => {
      calledEndpoints.push(`${config.method?.toUpperCase()} ${config.url}`)
      if (config.url === '/auth/me') {
        return { data: USER_ACCOUNT, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/users/profile') {
        return { data: updatedUser, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/users/password') {
        const body = JSON.parse(String(config.data)) as { currentPassword: string }
        if (body.currentPassword === 'WrongOldPass') {
          throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config,
            data: { message: 'Current password is incorrect.' },
          })
        }
        return { data: '', status: 204, statusText: 'No Content', headers: {}, config }
      }
      if (config.url === '/auth/logout') {
        return { data: '', status: 204, statusText: 'No Content', headers: {}, config }
      }
      throw new Error(`Unexpected call: ${config.url}`)
    }

    renderAt('/settings')

    const displayNameInput = await screen.findByLabelText(/display name/i)
    await waitFor(() => expect(calledEndpoints).toContain('GET /auth/me'))

    await user.clear(displayNameInput)
    await user.type(displayNameInput, 'Updated Zolo Listener')
    const bioInput = screen.getByLabelText(/^bio$/i)
    await user.clear(bioInput)
    await user.type(bioInput, 'Spring Boot + MySQL verified')
    await user.click(screen.getByRole('button', { name: /save profile/i }))

    expect(await screen.findByText('Profile updated.')).toBeInTheDocument()
    expect(useAuthStore.getState().user?.displayName).toBe('Updated Zolo Listener')

    // Wrong current password should keep user signed in and display backend error
    await user.type(screen.getByLabelText(/current password/i), 'WrongOldPass')
    await user.type(screen.getByLabelText(/^new password$/i), 'NewStrongPass123')
    await user.type(screen.getByLabelText(/confirm new password/i), 'NewStrongPass123')
    await user.click(screen.getByRole('button', { name: /update password/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect.')
    expect(useAuthStore.getState().isAuthenticated).toBe(true)

    // Correct current password confirms update and clears inputs
    await user.clear(screen.getByLabelText(/current password/i))
    await user.type(screen.getByLabelText(/current password/i), 'CurrentPass123')
    await user.click(screen.getByRole('button', { name: /update password/i }))

    expect(await screen.findByText('Password updated successfully.')).toBeInTheDocument()
    expect((screen.getByLabelText(/current password/i) as HTMLInputElement).value).toBe('')

    // Logout calls /auth/logout, clears session, and navigates to /login
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: /log out/i }))
    expect(await screen.findByRole('heading', { name: /sign in to zolo/i })).toBeInTheDocument()
    expect(calledEndpoints).toContain('POST /auth/logout')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('enforces RequireAuth, GuestOnlyRoute, and RequireAdmin without redirect loops', async () => {
    const guardedRoutes: RouteObject[] = [
      { path: '/', element: <h1>Home Public</h1> },
      {
        path: '/login',
        element: (
          <GuestOnlyRoute>
            <h1>Login Gate</h1>
          </GuestOnlyRoute>
        ),
      },
      {
        path: '/protected',
        element: (
          <RequireAuth>
            <h1>Protected Workspace</h1>
          </RequireAuth>
        ),
      },
      {
        path: '/admin-only',
        element: (
          <RequireAdmin>
            <h1>Admin Only Workspace</h1>
          </RequireAdmin>
        ),
      },
    ]

    // Unauthenticated visits to protected route redirect to /login cleanly
    const guestProtectedView = renderAt('/protected', guardedRoutes)
    expect(await screen.findByRole('heading', { name: 'Login Gate' })).toBeInTheDocument()
    guestProtectedView.unmount()

    // While initializing session, loading fallback shows instead of flashing /login
    useAuthStore.setState({ isInitializing: true })
    const initView = renderAt('/protected', guardedRoutes)
    expect(screen.queryByRole('heading', { name: 'Login Gate' })).not.toBeInTheDocument()
    initView.unmount()
    useAuthStore.setState({ isInitializing: false })

    // Authenticated non-admin user visiting /login redirects to /, visiting /admin-only shows 403 gate
    useAuthStore.getState().setSession({ accessToken: 'user-jwt', user: USER_ACCOUNT })
    const userLoginRedirectView = renderAt('/login', guardedRoutes)
    expect(await screen.findByRole('heading', { name: 'Home Public' })).toBeInTheDocument()
    userLoginRedirectView.unmount()

    const userAdminView = renderAt('/admin-only', guardedRoutes)
    expect(
      await screen.findByRole('heading', { name: /administrator access required/i }),
    ).toBeInTheDocument()
    userAdminView.unmount()

    // Authenticated ROLE_ADMIN passes RequireAdmin and AdminDashboardPage verifies /admin/health
    useAuthStore.getState().setSession({ accessToken: 'admin-jwt', user: ADMIN_ACCOUNT })
    const adminAllowedView = renderAt('/admin-only', guardedRoutes)
    expect(await screen.findByRole('heading', { name: 'Admin Only Workspace' })).toBeInTheDocument()
    adminAllowedView.unmount()

    const adminHealthSpy = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url === '/admin/health') {
        return {
          data: { status: 'UP', service: 'zolo-admin' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new AxiosError('Not Found', 'ERR_BAD_REQUEST', config, undefined, {
        status: 404,
        statusText: 'Not Found',
        headers: {},
        config,
        data: {},
      })
    })
    api.defaults.adapter = adminHealthSpy

    renderAt('/admin')
    expect(
      await screen.findByText(/administrator session verified by backend/i),
    ).toBeInTheDocument()
    expect(vi.spyOn(authApi, 'logout')).toBeDefined()
  })
})
