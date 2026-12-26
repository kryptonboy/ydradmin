import { defineStore } from 'pinia'
import { createFetchWrapper, router } from '@/helpers'
import type { AuthStateData } from '@/types/states/AuthStateData'
import type { User } from '@/types/User'

const baseUrl = `${import.meta.env.VITE_API_URL}`

export const useAuthStore = defineStore('auth', {
  state: (): AuthStateData => ({
    user: null,
    returnUrl: null,
    isAuthChecked: false,
    isChecking: false,
  }),
  getters: {
    /** Rôles du compte connecté, lus sur /me (affichage seulement : l'API fait foi) */
    roles(state): string[] {
      return state.user?.roles ?? []
    },
    /** Médiateur sans être administrateur : l'admin se limite à la page Échanges */
    isMediatorOnly(): boolean {
      return this.roles.includes('ROLE_MEDIATOR') && !this.roles.includes('ROLE_ADMIN')
    },
  },
  actions: {
    async login(username: string, password: string) {
      const fetchWrapper = createFetchWrapper(this)

      this.isChecking = true
      try {
        await fetchWrapper.post(`${baseUrl}/login_check`, { username, password })
      } catch (error) {
        this.isChecking = false
        throw error
      }
      await this.checkSession()
      if (!this.user) {
        throw new Error(
          "Session non enregistrée : le navigateur a refusé le cookie, ou l'API n'est pas sur le même domaine que l'admin.",
        )
      }
      router.push(this.returnUrl || '/')
    },
    /** Le cookie de session est illisible ici : seul /me dit si l'on est connecté. */
    async checkSession() {
      this.isChecking = true
      try {
        this.user = await createFetchWrapper(this).get<User>(`${baseUrl}/me`)
      } catch {
        this.user = null
      } finally {
        this.isAuthChecked = true
        this.isChecking = false
      }
    },
    sessionExpired() {
      this.user = null
      this.isAuthChecked = true
      router.push('/login')
    },
    /** Seule l'API peut retirer le cookie : en cas d'échec, on reste connecté plutôt que de le masquer. */
    async logout() {
      const response = await fetch(`${baseUrl}/logout`, {
        method: 'POST',
        credentials: 'include',
      }).catch(() => null)
      if (!response?.ok && response?.status !== 401) {
        alert("Déconnexion impossible : l'API ne répond pas. Réessaie.")
        return
      }
      this.sessionExpired()
    },
  },
})

// Jeton des anciennes versions de l'admin : il ne doit plus rester lisible dans le navigateur.
try {
  localStorage.removeItem('token')
} catch {
  // stockage indisponible : rien à retirer
}
