import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { router } from '@/helpers'
import { useAuthStore } from '@/stores'
import LoginView from '../LoginView.vue'

const BOSS = { id: 1, username: 'boss', avatar: '', roles: ['ROLE_ADMIN'] }
const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status })

let api: ReturnType<typeof vi.fn<typeof fetch>>

function render() {
  return mount(LoginView, { global: { stubs: { 'font-awesome-icon': true } } })
}

async function submit(wrapper: ReturnType<typeof render>) {
  await wrapper.find('input[name="username"]').setValue('boss')
  await wrapper.find('input[name="password"]').setValue('secret')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  await vi.waitFor(() =>
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined(),
  )
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(router, 'push').mockResolvedValue(undefined)
  api = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', api)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('page de connexion', () => {
  it.each([
    [401, 'Invalid credentials.'],
    [429, 'Too many failed login attempts.'],
  ])('affiche le refus %i, puis laisse réessayer', async (status, message) => {
    api.mockResolvedValueOnce(reply(status, { message }))
    const wrapper = render()
    await submit(wrapper)
    expect(wrapper.find('[role="alert"]').text()).toBe(message)

    api.mockResolvedValueOnce(reply(204)).mockResolvedValueOnce(reply(200, BOSS))
    await submit(wrapper)
    expect(router.push).toHaveBeenCalledWith('/')
  })

  it.each([
    ['réseau coupé', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['erreur 500', () => Promise.resolve(reply(500, { detail: 'Internal Server Error' }))],
  ])('explique en français une API injoignable (%s)', async (_, answer) => {
    api.mockImplementationOnce(answer)
    const wrapper = render()
    await submit(wrapper)
    expect(wrapper.find('[role="alert"]').text()).toBe(
      "L'API ne répond pas correctement : connexion impossible. Réessaie.",
    )
  })

  it('affiche que le navigateur a refusé le cookie', async () => {
    api.mockResolvedValueOnce(reply(204)).mockResolvedValueOnce(reply(401, {}))
    const wrapper = render()
    await submit(wrapper)
    expect(wrapper.find('[role="alert"]').text()).toContain('refusé le cookie')
  })

  it('propose de réessayer après une panne, et rouvre la page demandée', async () => {
    const auth = useAuthStore()
    auth.returnUrl = '/users'
    api.mockResolvedValueOnce(reply(500))
    await auth.checkSession()
    const wrapper = render()
    expect(wrapper.findAll('[role="alert"]')).toHaveLength(1)
    expect(wrapper.find('[role="alert"]').text()).toContain("L'API ne répond pas")

    api.mockResolvedValueOnce(reply(200, BOSS))
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(router.push).toHaveBeenCalledWith('/users')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
