import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createApiError, getErrorMessage } from '../api-error'
import { createFetchWrapper } from '../fetch-wrapper'

const API_URL = 'http://api.test/api'
const USER = { id: 1, username: 'boss', avatar: '' }

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', API_URL)
})

function mockFetch(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        statusText: 'Status',
      }),
    ),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('createApiError', () => {
  it("extrait le message et les violations d'API Platform", () => {
    const error = createApiError(
      {
        detail: 'name: Ce champ est requis.',
        violations: [
          { propertyPath: 'name', message: 'Ce champ est requis.' },
          { propertyPath: 'name', message: 'Doublon ignoré' },
        ],
      },
      422,
      'Unprocessable Entity',
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(422)
    expect(error.message).toBe('name: Ce champ est requis.')
    expect(error.violations).toEqual({ name: 'Ce champ est requis.' })
  })

  it('retombe sur le statut HTTP quand le corps est vide', () => {
    expect(createApiError(null, 500, 'Internal Server Error').message).toBe('Internal Server Error')
    expect(getErrorMessage(undefined)).toBe('Erreur inconnue')
  })
})

describe('createFetchWrapper', () => {
  it('termine la session sur 401 quand un compte est connecté', async () => {
    mockFetch(401, { message: 'Expired JWT Token' })
    const sessionExpired = vi.fn()
    const wrapper = createFetchWrapper({ user: USER, sessionExpired })

    await expect(wrapper.get(`${API_URL}/cards`)).rejects.toThrow('Expired JWT Token')
    expect(sessionExpired).toHaveBeenCalledOnce()
  })

  it('ne déconnecte pas sur 403', async () => {
    mockFetch(403, { detail: 'Accès refusé' })
    const sessionExpired = vi.fn()
    const wrapper = createFetchWrapper({ user: USER, sessionExpired })

    await expect(wrapper.get(`${API_URL}/cards`)).rejects.toMatchObject({ status: 403 })
    expect(sessionExpired).not.toHaveBeenCalled()
  })

  it("envoie le cookie de session à l'API, sans jeton, et à elle seule", async () => {
    mockFetch(200, {})
    const wrapper = createFetchWrapper({ user: USER, sessionExpired: vi.fn() })

    await wrapper.get(`${API_URL}/cards`)
    const init = vi.mocked(fetch).mock.calls[0]?.[1]
    expect(init?.credentials).toBe('include')
    expect(init?.headers).not.toHaveProperty('Authorization')

    mockFetch(200, {})
    await wrapper.get('https://ailleurs.example/cards')
    expect(vi.mocked(fetch).mock.calls[0]?.[1]?.credentials).toBe('omit')
  })
})
