export interface AuthUser {
  id: number
  email: string
  username: string
  displayName: string
  bio?: string
  roles: string[]
}

export interface LoginRequest {
  email: string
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
