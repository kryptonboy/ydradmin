import type { User } from '../User'

export interface AuthState {
  user: User | null
  /** Session refusée par l'API : l'interface repasse à la page de connexion. */
  sessionExpired: () => void
}
