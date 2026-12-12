export interface AuthUser {
  id: number
  email: string
  username: string
  displayName: string
  bio?: string | null
  roles: string[]
}

export interface LoginRequest {
  identifier: string
  password: string
}

export interface RegisterRequest {
  email: string
  username: string
  password: string
  displayName: string
}

export interface AuthResponse {
  accessToken: string
  user: AuthUser
}

export interface ProfileUpdate {
  displayName: string
  bio: string
}

export interface PasswordChangeRequest {
  currentPassword: string
  newPassword: string
}

export interface ApiErrorResponse {
  timestamp?: string
  status?: number
  error?: string
  message?: string
  path?: string
  fieldErrors?: Record<string, string>
}
