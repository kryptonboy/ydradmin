import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores'

const BOSS = { id: 1, username: 'boss', avatar: '', roles: ['ROLE_ADMIN', 'ROLE_USER'] }

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status })

let api: ReturnType<typeof vi.fn<typeof fetch>>
let router: (typeof import('../router'))['router']

beforeEach(async () => {
  // Routeur neuf : chaque test est un premier chargement de l'admin
  vi.resetModules()
  router = (await import('../router')).router
  setActivePinia(createPinia())
  api = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', api)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("démarrage de l'admin", () => {
  it('ouvre la page demandée avec une session valable, puis la ferme quand elle expire', async () => {
    api.mockResolvedValueOnce(reply(200, BOSS))
    await router.push('/users')
    const auth = useAuthStore()
    expect(router.currentRoute.value.path).toBe('/users')
    expect(auth.user).toEqual(BOSS)

    // La session est vérifiée une fois, pas à chaque page
    await router.push('/decks')
    expect(api).toHaveBeenCalledOnce()

    api.mockResolvedValueOnce(reply(401, { message: 'Expired JWT Token' }))
    await auth.checkSession()
    expect(auth.user).toBeNull()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/login'))
  })

  it('demande de se connecter quand la session est expirée, sans parler de panne', async () => {
    api.mockResolvedValueOnce(reply(401))
    await router.push('/users')
    const auth = useAuthStore()

    expect(router.currentRoute.value.path).toBe('/login')
    expect(auth.returnUrl).toBe('/users')
    expect(auth.sessionError).toBeNull()
  })

  it("signale une panne, puis retrouve la session quand l'API revient", async () => {
    api.mockResolvedValueOnce(reply(500))
    await router.push('/users')
    const auth = useAuthStore()

    expect(router.currentRoute.value.path).toBe('/login')
    expect(auth.sessionError).toMatch(/API ne répond pas/)
    expect(api).toHaveBeenCalledOnce()

    api.mockResolvedValueOnce(reply(200, BOSS))
    await router.push('/users')
    expect(router.currentRoute.value.path).toBe('/users')
    expect(auth.sessionError).toBeNull()
  })
})
