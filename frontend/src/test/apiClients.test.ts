import axios, { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as adminApi from '@/api/admin'
import * as authApi from '@/api/auth'
import * as catalogApi from '@/api/catalog'
import { api } from '@/api/client'
import { getErrorMessage } from '@/api/errors'
import * as libraryApi from '@/api/library'
import { useAuthStore } from '@/stores/authStore'

describe('Phase 6 Axios API clients & error handling', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    vi.restoreAllMocks()
  })

  it('attaches Bearer token on outgoing requests when session exists', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'in-memory-jwt',
      user: {
        id: 7,
        email: 'a@zolo.app',
        username: 'azolo',
        displayName: 'A',
        roles: ['ROLE_USER'],
      },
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

  it('clears in-memory auth session when response interceptor receives HTTP 401', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired-jwt',
      user: {
        id: 7,
        email: 'a@zolo.app',
        username: 'azolo',
        displayName: 'A',
        roles: ['ROLE_USER'],
      },
    })

    const handlers = (
      api.interceptors.response as unknown as {
        handlers: Array<{ rejected: (error: unknown) => Promise<never> }>
      }
    ).handlers
    const rejected = handlers[0]!.rejected
    const err401 = new AxiosError('Unauthorized', 'ERR_BAD_RESPONSE', undefined, undefined, {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {},
    })

    await expect(rejected(err401)).rejects.toBe(err401)
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('formats server, network, generic Axios, and unknown errors accurately', () => {
    const serverErr = new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { message: 'Email is already registered.' },
    })
    expect(getErrorMessage(serverErr)).toBe('Email is already registered.')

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
    const delSpy = vi.spyOn(api, 'delete').mockResolvedValue({ data: undefined })

    await authApi.logout()
    await catalogApi.searchCatalogApi('nova')
    await catalogApi.requestSignedStreamUrl('glass-harbor', 'session-1')
    await libraryApi.likeSongApi('glass-harbor')
    await libraryApi.unlikeSongApi('glass-harbor')
    await adminApi.fetchAdminStats()

    expect(postSpy).toHaveBeenCalledWith('/api/auth/logout')
    expect(getSpy).toHaveBeenCalledWith('/api/search', { params: { q: 'nova' } })
    expect(postSpy).toHaveBeenCalledWith('/api/playback/songs/glass-harbor/stream', {
      sessionId: 'session-1',
    })
    expect(postSpy).toHaveBeenCalledWith('/api/library/likes/glass-harbor')
    expect(delSpy).toHaveBeenCalledWith('/api/library/likes/glass-harbor')
    expect(getSpy).toHaveBeenCalledWith('/api/admin/stats')
  })
})
