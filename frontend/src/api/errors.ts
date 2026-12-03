import axios from 'axios'

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message
    if (typeof message === 'string' && message.trim().length > 0) {
      return message
    }
    if (!error.response || error.code === 'ERR_NETWORK') {
      return 'The ZOLO service is not reachable. Start the API and try again.'
    }
    return 'The request could not be completed.'
  }
  return 'Something went wrong. Try again.'
}
