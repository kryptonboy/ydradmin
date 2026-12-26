import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { router } from '@/helpers'
import { useAuthStore } from '@/stores'

const BOSS = { id: 1, username: 'boss', avatar: '', roles: ['ROLE_ADMIN', 'ROLE_USER'] }

/** Réponses successives de l'API : [statut, corps] */
function answers(...list: [number, unknown?][]) {
  const mock = vi.fn<typeof fetch>()
  for (const [status, body] of list) {
    mock.mockResolvedValueOnce(
      new Response(body === undefined ? null : JSON.stringify(body), { status }),
    )
  }
  vi.stubGlobal('fetch', mock)
  return mock
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(router, 'push').mockResolvedValue(undefined)
  vi.stubGlobal('alert', vi.fn())
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('session par cookie', () => {
  it('se connecte sans jamais recevoir ni garder de jeton', async () => {
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { getItem: () => null, setItem, removeItem() {} })
    answers([204], [200, BOSS])
    const auth = useAuthStore()

    await auth.login('boss', 'secret')

    expect(auth.user).toEqual(BOSS)
    expect(auth.$state).not.toHaveProperty('token')
    expect(setItem).not.toHaveBeenCalled()
    expect(router.push).toHaveBeenCalledWith('/')
  })

  it("signale un cookie refusé par le navigateur au lieu d'entrer", async () => {
    answers([204], [401, { error: 'Unauthenticated' }])
    const auth = useAuthStore()

    await expect(auth.login('boss', 'secret')).rejects.toThrow(/cookie/)
    expect(auth.user).toBeNull()
    expect(router.push).not.toHaveBeenCalled()
  })

  it("ne se dit déconnecté que si l'API a retiré le cookie", async () => {
    const auth = useAuthStore()
    auth.user = BOSS

    answers([500])
    await auth.logout()
    expect(auth.user).toEqual(BOSS)
    expect(alert).toHaveBeenCalledOnce()

    const mock = answers([204])
    await auth.logout()
    expect(mock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', credentials: 'include' })
    expect(auth.user).toBeNull()
    expect(router.push).toHaveBeenCalledWith('/login')
  })
})
