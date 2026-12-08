import { api, type ZoloAxiosRequestConfig } from '@/api/client'
import type {
  AuthResponse,
  AuthUser,
  LoginRequest,
  PasswordChangeRequest,
  ProfileUpdate,
  RegisterRequest,
} from '@/types/auth'

export async function login(request: LoginRequest): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/login', request, {
    _skipAuthRefresh: true,
  } as ZoloAxiosRequestConfig)
  return data
}

export async function register(request: RegisterRequest): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/register', request, {
    _skipAuthRefresh: true,
  } as ZoloAxiosRequestConfig)
  return data
}

export async function currentUser(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>('/auth/me')
  return data
}

export async function updateProfile(request: ProfileUpdate): Promise<AuthUser> {
  const { data } = await api.put<AuthUser>('/users/profile', request)
  return data
}

export async function changePassword(request: PasswordChangeRequest): Promise<void> {
  await api.put('/users/password', request)
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout', undefined, {
    _skipAuthRefresh: true,
  } as ZoloAxiosRequestConfig)
}

export async function refreshAccessToken(): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/refresh', undefined, {
    _skipAuthRefresh: true,
  } as ZoloAxiosRequestConfig)
  return data
}
