import { FetchError } from 'ofetch'

const LOGIN_PATH = '/api/v1/login'

type Method = 'GET' | 'POST'

// Goes to the login page when the session has ended.
export async function callApi<T>(method: Method, path: string, body?: object): Promise<T> {
  try {
    return await $fetch<T>(path, { method, body })
  } catch (error) {
    if (path !== LOGIN_PATH && isNotSignedIn(error)) {
      await navigateTo('/login')
    }
    throw error
  }
}

export function isNotSignedIn(error: unknown): boolean {
  return error instanceof FetchError && error.status === 401
}

export function errorMessage(error: unknown): string {
  if (error instanceof FetchError && error.data !== undefined && error.data.error !== undefined) {
    return error.data.error.message
  }
  return 'Splits cannot be reached. Check that the server is running.'
}
