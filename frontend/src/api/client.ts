import axios, { type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/stores/authStore'
import type { AuthResponse } from '@/types/auth'

export interface ZoloAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
  _skipAuthRefresh?: boolean
}

export function resolveApiBaseUrl(rawUrl?: string): string {
  const cleaned = (rawUrl ?? '').trim().replace(/\/+$/, '')
  if (!cleaned) {
    return 'http://localhost:8080/api'
  }
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL)

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

const EXCLUDED_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']

let inFlightRefresh: Promise<string> | null = null
let unauthorizedHandler: (() => void) | null = null

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

function isExcludedFromRefresh(url?: string): boolean {
  if (!url) {
    return false
  }
  return EXCLUDED_REFRESH_PATHS.some((path) => url.includes(path))
}

async function performSingleFlightRefresh(): Promise<string> {
  if (!inFlightRefresh) {
    inFlightRefresh = api
      .post<AuthResponse>('/auth/refresh', undefined, {
        _skipAuthRefresh: true,
      } as ZoloAxiosRequestConfig)
      .then(({ data }) => {
        useAuthStore.getState().setSession({
          accessToken: data.accessToken,
          user: data.user,
        })
        return data.accessToken
      })
      .finally(() => {
        inFlightRefresh = null
      })
  }
  return inFlightRefresh
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (typeof FormData !== 'undefined' && config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type']
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error)
    }

    const originalRequest = error.config as ZoloAxiosRequestConfig | undefined
    const requestUrl = originalRequest?.url
    const serverMessage =
      typeof (error.response?.data as { message?: unknown } | undefined)?.message === 'string'
        ? (error.response?.data as { message: string }).message
        : ''

    // Mistyped current password returns 401 from UserService without invalidating the session
    if (requestUrl?.includes('/users/password') && /current password/i.test(serverMessage)) {
      return Promise.reject(error)
    }

    if (requestUrl?.includes('/auth/refresh') || requestUrl?.includes('/auth/logout')) {
      useAuthStore.getState().clearSession()
      return Promise.reject(error)
    }

    if (
      !originalRequest ||
      originalRequest._retry ||
      originalRequest._skipAuthRefresh ||
      isExcludedFromRefresh(requestUrl)
    ) {
      if (!isExcludedFromRefresh(requestUrl)) {
        useAuthStore.getState().clearSession()
        unauthorizedHandler?.()
      }
      return Promise.reject(error)
    }

    originalRequest._retry = true

    let freshAccessToken: string
    try {
      freshAccessToken = await performSingleFlightRefresh()
    } catch {
      useAuthStore.getState().clearSession()
      unauthorizedHandler?.()
      return Promise.reject(error)
    }

    if (originalRequest.headers) {
      originalRequest.headers.Authorization = `Bearer ${freshAccessToken}`
    }
    return api.request(originalRequest)
  },
)
