import axios, { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as adminApi from '@/api/admin'
import * as authApi from '@/api/auth'
import * as catalogApi from '@/api/catalog'
import {
  api,
  registerUnauthorizedHandler,
  resolveApiBaseUrl,
  type ZoloAxiosRequestConfig,
} from '@/api/client'
import { getErrorMessage, getFieldErrors } from '@/api/errors'
import * as libraryApi from '@/api/library'
import { useAuthStore } from '@/stores/authStore'

const TEST_USER = {
  id: 7,
  email: 'a@zolo.app',
  username: 'azolo',
  displayName: 'A',
  bio: 'Listener',
  roles: ['ROLE_USER'],
}

describe('Axios API clients, 401 refresh interceptor & error handling', () => {
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.setState({ isInitializing: false, hasInitialized: false })
    registerUnauthorizedHandler(null)
    api.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    registerUnauthorizedHandler(null)
  })

  it('normalizes Vite API base URL to always target /api cleanly', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('http://localhost:8080/api')
    expect(resolveApiBaseUrl('http://localhost:8080')).toBe('http://localhost:8080/api')
    expect(resolveApiBaseUrl('http://localhost:8080/')).toBe('http://localhost:8080/api')
    expect(resolveApiBaseUrl('http://localhost:8080/api/')).toBe('http://localhost:8080/api')
    expect(api.defaults.withCredentials).toBe(true)
  })

  it('attaches Bearer token on outgoing requests when session exists', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'in-memory-jwt',
      user: TEST_USER,
    })

    const handlers = (
      api.interceptors.request as unknown as {
        handlers: Array<{ fulfilled: (config: { headers: AxiosHeaders }) => { headers: AxiosHeaders } }>
      }
    ).handlers
    const fulfilled = handlers[0]!.fulfilled
    const config = fulfilled({ headers: new AxiosHeaders() })
    expect(config.headers.Authorization).toBe('Bearer in-memory-jwt')
  })

  it('clears in-memory auth session when refresh fails on HTTP 401 and invokes unauthorized handler', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired-jwt',
      user: TEST_USER,
    })
    const onUnauthorized = vi.fn()
    registerUnauthorizedHandler(onUnauthorized)

    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url?.includes('/auth/refresh')) {
        throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
          data: { message: 'Refresh token expired.' },
        })
      }
      throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        data: { message: 'Authentication is required.' },
      })
    })
    api.defaults.adapter = adapterSpy

    await expect(api.get('/auth/me')).rejects.toThrow()
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('refreshes token once on 401 and retries original request with new Bearer token', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'stale-jwt',
      user: TEST_USER,
    })

    let refreshCount = 0
    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url?.includes('/auth/refresh')) {
        refreshCount += 1
        return {
          data: { accessToken: 'fresh-jwt', user: TEST_USER },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (config.url === '/auth/me') {
        const authHeader = config.headers?.Authorization
        if (authHeader === 'Bearer stale-jwt') {
          throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config,
            data: { message: 'Authentication is required.' },
          })
        }
        return {
          data: TEST_USER,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected URL: ${config.url}`)
    })
    api.defaults.adapter = adapterSpy

    const me = await authApi.currentUser()
    expect(me).toEqual(TEST_USER)
    expect(refreshCount).toBe(1)
    expect(useAuthStore.getState().accessToken).toBe('fresh-jwt')
  })

  it('deduplicates concurrent 401 responses into a single /auth/refresh request', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired-jwt',
      user: TEST_USER,
    })

    let refreshCalls = 0
    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url?.includes('/auth/refresh')) {
        refreshCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 25))
        return {
          data: { accessToken: 'single-flight-jwt', user: TEST_USER },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (config.headers?.Authorization === 'Bearer expired-jwt') {
        throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
          data: { message: 'Authentication is required.' },
        })
      }
      return {
        data: { ok: config.url },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    })
    api.defaults.adapter = adapterSpy

    const results = await Promise.all([
      api.get('/auth/me'),
      api.get('/playlists'),
      api.get('/admin/health'),
    ])

    expect(refreshCalls).toBe(1)
    expect(results.map((r) => r.data)).toEqual([
      { ok: '/auth/me' },
      { ok: '/playlists' },
      { ok: '/admin/health' },
    ])
    expect(useAuthStore.getState().accessToken).toBe('single-flight-jwt')
  })

  it('prevents infinite refresh loops and excludes login, register, refresh, and wrong-current-password 401s', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'jwt-1',
      user: TEST_USER,
    })
    const onUnauthorized = vi.fn()
    registerUnauthorizedHandler(onUnauthorized)

    let refreshCalls = 0
    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      if (config.url?.includes('/auth/refresh')) {
        refreshCalls += 1
        return {
          data: { accessToken: 'jwt-2', user: TEST_USER },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (config.url?.includes('/users/password')) {
        throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
          data: { message: 'Current password is incorrect.' },
        })
      }
      throw new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', config, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        data: { message: 'Authentication is required.' },
      })
    })
    api.defaults.adapter = adapterSpy

    // Wrong current password must NOT trigger refresh or clear valid session
    await expect(
      authApi.changePassword({ currentPassword: 'wrong', newPassword: 'NewPassword123' }),
    ).rejects.toThrow()
    expect(refreshCalls).toBe(0)
    expect(useAuthStore.getState().accessToken).toBe('jwt-1')
    expect(onUnauthorized).not.toHaveBeenCalled()

    // Login 401 must NOT trigger refresh
    await expect(authApi.login({ identifier: 'a@zolo.app', password: 'wrong' })).rejects.toThrow()
    expect(refreshCalls).toBe(0)

    // Endpoint still returning 401 after 1 refresh must NOT loop infinitely
    await expect(
      api.get('/auth/me', { _retry: false } as ZoloAxiosRequestConfig),
    ).rejects.toThrow()
    expect(refreshCalls).toBe(1)
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('formats server messages, fieldErrors, network, generic Axios, and unknown errors accurately', () => {
    const serverErr = new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        message: 'Email is already registered.',
        fieldErrors: { email: 'Enter a valid email address.' },
      },
    })
    expect(getErrorMessage(serverErr)).toBe('Email is already registered.')
    expect(getFieldErrors(serverErr)).toEqual({ email: 'Enter a valid email address.' })

    const networkErr = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(getErrorMessage(networkErr)).toMatch(/not reachable/i)

    const fallbackAxiosErr = new AxiosError('Server Error', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 500,
      statusText: 'Internal Server Error',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {},
    })
    expect(getErrorMessage(fallbackAxiosErr)).toBe('The request could not be completed.')
    expect(getErrorMessage(new Error('unexpected'))).toBe('Something went wrong. Try again.')
    expect(axios.isAxiosError(serverErr)).toBe(true)
  })

  it('routes auth, catalog, library, and admin helpers through the centralized api client', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({ data: [] })
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({ data: { url: 'https://cdn.example/s' } })
    const putSpy = vi.spyOn(api, 'put').mockResolvedValue({ data: undefined })
    const delSpy = vi.spyOn(api, 'delete').mockResolvedValue({ data: undefined })

    await authApi.logout()
    await authApi.changePassword({ currentPassword: 'OldPassword1', newPassword: 'NewPassword2' })
    await catalogApi.searchCatalogApi('nova')
    await catalogApi.requestSignedStreamUrl('glass-harbor', 'session-1')
    await libraryApi.likeSongApi('glass-harbor')
    await libraryApi.unlikeSongApi('glass-harbor')
    await adminApi.verifyAdminHealth()
    await adminApi.fetchAdminStats()

    expect(postSpy).toHaveBeenCalledWith(
      '/auth/logout',
      undefined,
      expect.objectContaining({ _skipAuthRefresh: true }),
    )
    expect(putSpy).toHaveBeenCalledWith('/users/password', {
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword2',
    })
    expect(getSpy).toHaveBeenCalledWith('/search', { params: { q: 'nova' } })
    expect(postSpy).toHaveBeenCalledWith('/playback/songs/glass-harbor/stream', {
      sessionId: 'session-1',
    })
    expect(postSpy).toHaveBeenCalledWith('/library/likes/glass-harbor')
    expect(delSpy).toHaveBeenCalledWith('/library/likes/glass-harbor')
    expect(getSpy).toHaveBeenCalledWith('/admin/health')
    expect(getSpy).toHaveBeenCalledWith('/admin/stats')
  })
})
