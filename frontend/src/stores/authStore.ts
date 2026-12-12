import { create } from 'zustand'
import * as authApi from '@/api/auth'
import { useLibraryStore } from '@/stores/libraryStore'
import { useUiStore } from '@/stores/uiStore'
import type {
  AuthUser,
  LoginRequest,
  PasswordChangeRequest,
  ProfileUpdate,
  RegisterRequest,
} from '@/types/auth'

export function hasAdminRole(user: AuthUser | null): boolean {
  if (!user || !Array.isArray(user.roles)) {
    return false
  }
  return user.roles.some((role) => {
    const normalized = String(role).trim().toUpperCase()
    return normalized === 'ROLE_ADMIN' || normalized === 'ADMIN'
  })
}

interface AuthState {
  accessToken: string | null
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  isInitializing: boolean
  hasInitialized: boolean
  setSession: (session: { accessToken: string; user: AuthUser }) => void
  setUser: (user: AuthUser) => void
  clearSession: () => void
  initializeAuth: () => Promise<AuthUser | null>
  login: (request: LoginRequest) => Promise<AuthUser>
  register: (request: RegisterRequest) => Promise<{ established: boolean; user: AuthUser | null }>
  logout: () => Promise<void>
  fetchCurrentUser: () => Promise<AuthUser>
  updateProfile: (request: ProfileUpdate) => Promise<AuthUser>
  changePassword: (request: PasswordChangeRequest) => Promise<void>
}

let initializePromise: Promise<AuthUser | null> | null = null

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitializing: false,
  hasInitialized: false,

  setSession: ({ accessToken, user }) =>
    set({
      accessToken,
      user,
      isAuthenticated: Boolean(accessToken && user),
    }),

  setUser: (user) =>
    set((state) => ({
      user,
      isAuthenticated: Boolean(state.accessToken && user),
    })),

  clearSession: () => {
    set({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      isLoading: false,
    })
    useLibraryStore.getState().clearUserLibrary()
  },

  initializeAuth: async () => {
    if (get().hasInitialized) {
      return get().user
    }
    if (initializePromise) {
      return initializePromise
    }

    set({ isInitializing: true })
    initializePromise = (async () => {
      try {
        const refreshed = await authApi.refreshAccessToken()
        if (!refreshed?.accessToken) {
          get().clearSession()
          return null
        }

        set({
          accessToken: refreshed.accessToken,
          user: refreshed.user ?? null,
          isAuthenticated: Boolean(refreshed.accessToken && refreshed.user),
        })

        const freshUser = await authApi.currentUser()
        set({
          accessToken: refreshed.accessToken,
          user: freshUser,
          isAuthenticated: true,
        })
        void useLibraryStore.getState().hydrateUserLibrary()
        return freshUser
      } catch {
        get().clearSession()
        return null
      } finally {
        set({
          isInitializing: false,
          hasInitialized: true,
        })
        initializePromise = null
      }
    })()

    return initializePromise
  },

  login: async (request) => {
    set({ isLoading: true })
    try {
      const session = await authApi.login(request)
      set({
        accessToken: session.accessToken,
        user: session.user,
        isAuthenticated: true,
        hasInitialized: true,
      })
      void useLibraryStore.getState().hydrateUserLibrary()
      return session.user
    } finally {
      set({ isLoading: false })
    }
  },

  register: async (request) => {
    set({ isLoading: true })
    try {
      const session = await authApi.register(request)
      const established = Boolean(session?.accessToken && session?.user)
      if (established) {
        set({
          accessToken: session.accessToken,
          user: session.user,
          isAuthenticated: true,
          hasInitialized: true,
        })
        void useLibraryStore.getState().hydrateUserLibrary()
      } else {
        set({ hasInitialized: true })
      }
      return {
        established,
        user: session?.user ?? null,
      }
    } finally {
      set({ isLoading: false })
    }
  },

  logout: async () => {
    set({ isLoading: true })
    try {
      await authApi.logout()
    } catch {
      // Always revoke client-side in-memory session even if backend logout request fails
    } finally {
      get().clearSession()
      const ui = useUiStore.getState()
      ui.setMobileNavOpen(false)
      ui.setCreatePlaylistModalOpen(false)
      ui.openAddToPlaylistModal(null)
    }
  },

  fetchCurrentUser: async () => {
    set({ isLoading: true })
    try {
      const user = await authApi.currentUser()
      set((state) => ({
        user,
        isAuthenticated: Boolean(state.accessToken && user),
      }))
      return user
    } finally {
      set({ isLoading: false })
    }
  },

  updateProfile: async (request) => {
    set({ isLoading: true })
    try {
      const updated = await authApi.updateProfile(request)
      set((state) => ({
        user: updated,
        isAuthenticated: Boolean(state.accessToken && updated),
      }))
      return updated
    } finally {
      set({ isLoading: false })
    }
  },

  changePassword: async (request) => {
    set({ isLoading: true })
    try {
      await authApi.changePassword(request)
    } finally {
      set({ isLoading: false })
    }
  },
}))
