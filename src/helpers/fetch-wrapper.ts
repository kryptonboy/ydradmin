import type { AuthState } from '@/types/states/AuthState'
import { createApiError } from './api-error'

export function createFetchWrapper(authState: AuthState) {
  /** La session est un cookie HttpOnly : il n'est envoyé qu'à l'API, jamais lu ici. */
  function credentials(url: string): RequestCredentials {
    return url.startsWith(import.meta.env.VITE_API_URL) ? 'include' : 'omit'
  }

  async function handleResponse<T>(response: Response): Promise<T> {
    const text = await response.text()
    let data: T | null = null

    try {
      data = text ? JSON.parse(text) : null
    } catch {}

    if (!response.ok) {
      // 401 = session expirée ; 403 = droits insuffisants (la session reste valide)
      if (response.status === 401 && authState.user) {
        authState.sessionExpired()
      }
      return Promise.reject(createApiError(data, response.status, response.statusText))
    }
    return data as T
  }

  function request(method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return async <T = any>(
      url: string,
      body?: unknown,
      isFormData: boolean = false,
    ): Promise<T> => {
      const headers: HeadersInit = {}
      const requestOptions: RequestInit = {
        method,
        headers,
        credentials: credentials(url),
      }

      if (body) {
        if (isFormData) {
          requestOptions.body = body as FormData
        } else {
          ;(requestOptions.headers as Record<string, string>)['Content-Type'] =
            'PATCH' === method ? 'application/merge-patch+json' : 'application/ld+json'
          ;(requestOptions.headers as Record<string, string>)['accept'] = 'application/ld+json'
          requestOptions.body = JSON.stringify(body)
        }
      }

      const response = await fetch(url, requestOptions)
      return handleResponse<T>(response)
    }
  }

  return {
    get: request('GET'),
    post: request('POST'),
    put: request('PUT'),
    delete: request('DELETE'),
    patch: request('PATCH'),
    /** Télécharge un fichier (ex. PDF) avec l'authentification : un lien direct n'enverrait pas l'en-tête Origin exigé par l'API. */
    getBlob: async (url: string): Promise<Blob> => {
      const response = await fetch(url, { credentials: credentials(url) })
      if (!response.ok) {
        if (response.status === 401 && authState.user) authState.sessionExpired()
        const text = await response.text()
        let data: unknown = null
        try {
          data = text ? JSON.parse(text) : null
        } catch {}
        return Promise.reject(createApiError(data, response.status, response.statusText))
      }
      return response.blob()
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    upload: async <T = any>(url: string, formData: FormData): Promise<T> => {
      const response = await fetch(url, {
        method: 'POST',
        credentials: credentials(url),
        body: formData,
      })

      return handleResponse<T>(response)
    },
  }
}
