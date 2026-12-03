import { api } from '@/api/client'
import type { AuthResponse, LoginRequest, ProfileUpdate, RegisterRequest } from '@/types/auth'
import type { AuthUser } from '@/types/auth'

export async function login(request: LoginRequest): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/auth/login', request)
  return data
}

export async function register(request: RegisterRequest): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/auth/register', request)
  return data
}

export async function currentUser(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>('/api/auth/me')
  return data
}

export async function updateProfile(request: ProfileUpdate): Promise<AuthUser> {
  const { data } = await api.put<AuthUser>('/api/users/profile', request)
  return data
}

export async function logout(): Promise<void> {
  await api.post('/api/auth/logout')
}

export async function refreshAccessToken(): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/auth/refresh')
  return data
}
