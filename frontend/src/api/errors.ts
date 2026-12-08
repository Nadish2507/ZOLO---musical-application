import axios from 'axios'
import type { ApiErrorResponse } from '@/types/auth'

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const message = error.response?.data?.message
    if (typeof message === 'string' && message.trim().length > 0) {
      return message
    }
    if (!error.response || error.code === 'ERR_NETWORK') {
      return 'The ZOLO service is not reachable. Start the API and try again.'
    }
    if (error.response.status === 401) {
      return 'Authentication is required.'
    }
    if (error.response.status === 403) {
      return 'You do not have permission to perform this action.'
    }
    return 'The request could not be completed.'
  }
  return 'Something went wrong. Try again.'
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return {}
  }
  const raw = error.response?.data?.fieldErrors
  if (!raw || typeof raw !== 'object') {
    return {}
  }
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string' && value.trim().length > 0) {
      result[key] = value
    }
  }
  return result
}
